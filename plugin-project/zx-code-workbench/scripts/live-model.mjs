import assert from 'node:assert/strict'
import { readFile, realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { AgentModel, modelSelectionProjectionDefinition } from '@deepseek-ai/dsh-agent'
import LlmRuntime, { BlockAssembler } from '@deepseek-ai/dsh-llm'
import { resolveSessionModel } from '../src/host/sessions.ts'

/**
 * Run two standalone diagnostics with the desktop's configured MiMo adapter.
 * Only the fixed question and a search-term instruction enter the model call.
 */
export async function probeLiveTerms(question) {
  const requireDesktop = createRequire(new URL('../../../apps/desktop/package.json', import.meta.url))
  const requireCli = createRequire(new URL('../../../apps/cli/package.json', import.meta.url))
  const { load } = requireDesktop('js-yaml')
  const { Context } = await import(pathToFileURL(requireDesktop.resolve('@deepseek-ai/cordis')))
  const adapter = await import(pathToFileURL(requireCli.resolve('@deepseek-ai/dsh-llm-pi-ai')))
  const desktopPatch = load(await readFile(new URL('../../../apps/desktop/resources/desktop-pilot.patch.yml', import.meta.url), 'utf8'))
  const route = desktopPatch.find(entry => entry.id === 'agent-default-model').config
  const profile = desktopPatch.find(entry => entry.id === 'llm-pi-ai').config.providers[route.provider]
  assert(profile && process.env[profile.apiKeyEnv], 'Desktop model credentials are unavailable in the current process.')
  const alternate = profile.models.find(model => model.id !== route.model)
  assert(alternate, 'The desktop configuration does not offer a second model on the configured route.')
  const root = await realpath(fileURLToPath(new URL('../', import.meta.url)))
  const events = []
  const session = {
    header: { cwd: root },
    append(type, data) { events.push({ type, data }) },
  }
  const projection = modelSelectionProjectionDefinition
  const model = new AgentModel(() => events.reduce(projection.apply, projection.init()), session, route)
  const binding = { workspaceId: 'zx-code-m0-workspace', sessionId: 'zx-code-m0-diagnostic', canonicalRoot: root }
  const host = {
    workspaceRegistry: {
      get: id => id === binding.workspaceId ? { path: root, sessionIds: [binding.sessionId] } : undefined,
      archivedSessionIds: [],
    },
    sessionController: { resolveAgent: async () => ({ agent: { id: binding.sessionId, session, model } }) },
  }
  const ctx = new Context()
  try {
    await ctx.plugin(LlmRuntime)
    await ctx.plugin(adapter, { providers: { [route.provider]: profile } })
    const results = []
    for (const modelId of [route.model, alternate.id]) {
      if (modelId !== route.model) model.select({ provider: route.provider, model: modelId })
      const signal = AbortSignal.timeout(45_000)
      const result = await resolveSessionModel(host, binding, signal)
      assert.equal(result.status, 'ready')
      assert.equal(result.selection.model, modelId)
      const assembler = new BlockAssembler()
      const routeIdentity = { provider: result.selection.provider, model: modelId }
      try {
        for await (const chunk of ctx.llm.stream({
          ...result.selection, signal, maxTokens: 900,
          system: 'Convert the Chinese question to a JSON array of 6 to 10 short English source-code search terms. Use names a programmer might write, including field names in camelCase, operation names and fragments of error messages. Include alternative terms for the main domain concepts and the condition being checked. Do not just translate the sentence. Do not answer the question or invent file paths.',
          messages: [{ role: 'user', content: [{ type: 'text', text: question }] }],
        })) assembler.push(chunk)
        signal.throwIfAborted()
      } catch {
        results.push({ ...routeIdentity, status: signal.aborted ? 'timeout' : 'provider-error' })
        continue
      }
      try {
        const raw = assembler.blocks().filter(block => block.type === 'text').map(block => block.text).join('').trim()
        const terms = JSON.parse(raw.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/giu, ''))
        assert(Array.isArray(terms) && terms.length >= 1 && terms.length <= 12
          && terms.every(term => typeof term === 'string' && /^[a-z0-9_ -]{1,80}$/iu.test(term)))
        results.push({ ...routeIdentity, status: 'responded', terms })
      } catch {
        results.push({ ...routeIdentity, status: 'invalid-terms' })
      }
    }
    return results
  } finally {
    await ctx.fiber.dispose()
  }
}
