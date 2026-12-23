/** Check the pinned desktop Mnemon archive against the actual RC2 admission and session store. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { x } from 'tar'
import { buildCandidate } from '../../apps/desktop/scripts/pilot-candidate.ts'
import { resolveDesktopPilotPlugins } from '../../apps/desktop/scripts/pilot-preinstalled-plugins.ts'
import { assembleSystemAdmission } from '../../packages/core/system-prompt/src/admission.ts'
import SessionStore from '../../packages/core/session-store/src/index.ts'
import { MemorySessionDataService, createUnpublishedSession } from '../../packages/test-support/agent-loop-testkit/src/index.ts'
import { Context } from '../../vendor/cordis/src/index.ts'

const root = resolve(import.meta.dirname, '../..')
const plugin = resolveDesktopPilotPlugins(root).find(item => item.name === 'dsh-mnemon')
assert(plugin, 'Missing Mnemon in the selected desktop manifest')
const inputs = JSON.parse(readFileSync(join(root, 'apps/desktop/config/windows-packaging/pilot-inputs.json'), 'utf8'))
const pinned = inputs.candidates[plugin.name + '@' + plugin.version]
assert.equal(basename(plugin.tarball), pinned)
const digest = () => createHash('sha256').update(readFileSync(plugin.tarball)).digest('hex')
assert.equal(digest(), inputs.sha256[pinned])

// Only read the archived function after the candidate builder verified the pinned digest.
// Stub the text constants. No account, memory database, network, or actual prompt is needed.
function guidance(file, cwd) {
  mkdirSync(cwd)
  x({ cwd, file, strict: true, sync: true }, ['package/dist/index.js'])
  const js = readFileSync(join(cwd, 'package/dist/index.js'), 'utf8')
  const start = js.indexOf('function withoutMemoryViewContext(')
  const end = js.indexOf('function registerGuidance(', start)
  assert(start >= 0 && end > start, 'Review Mnemon prompt boundaries')
  return runInNewContext(js.slice(start, end) + ';applyMemoryViewGuidance', {
    SNAPSHOT_GUIDANCE: 'history', GUIDANCE_SECTION_NAME: 'mnemon:routing',
    STRATEGY_SECTION_NAME: 'mnemon:strategy', RUNTIME_MEMORY_CONTEXT_NAME: 'runtime',
  }, { timeout: 1000 })
}

const cases = [
  ['full', { guidance: { system: 'policy' } }, true, [148, 149, 150]],
  ['no-strategy', {}, true, [148, 150]],
  ['routing-off', {}, false, [148]],
  ['no-view', undefined, true, []],
]

async function check(ctx, label, apply) {
  for (const [scenario, view, routing, orders] of cases) {
    const prompt = apply({ sections: [{ name: 'host', order: 10, text: 'fixture' }], contexts: [] }, view, routing)
    const sections = Array.from(prompt.sections, ({ name, text, order }) => ({
      kind: 'active', name, order, text: text.trim(), replacement: undefined, complete: false,
    }))
    const result = assembleSystemAdmission({ sections: [], complete: false, needsRebuild: false }, sections)
    assert.equal(result.kind, 'append')
    assert.equal(result.messages.length, 1)
    const message = result.messages[0]
    const session = await createUnpublishedSession(ctx, { id: 'memory-' + label + '-' + scenario })
    const append = () => session.append('system/message', message, { surfaceOp: 'append' })
    if (label === 'original' && view !== undefined) {
      assert.throws(append, /session event "system\/message" carries non-JSON-serializable data/)
      assert.equal(session.seq, 0)
    } else {
      assert.deepEqual(message.source.sections.map(section => section.order), [10, ...orders])
      append()
      assert.equal(session.seq, 1)
      assert.equal(session.surface.nodes.length, 1)
    }
    console.log('OK', label, scenario, 'events', session.seq)
  }
}

const scratch = mkdtempSync(join(tmpdir(), 'zhixun-mnemon-'))
try {
  const candidate = buildCandidate(plugin, scratch, inputs.sha256[pinned])
  const ctx = new Context()
  try {
    await ctx.plugin(MemorySessionDataService)
    await ctx.plugin(SessionStore)
    await check(ctx, 'original', guidance(join(dirname(candidate.tarball), 'original.tgz'), join(scratch, 'original')))
    await check(ctx, 'candidate', guidance(candidate.tarball, join(scratch, 'candidate')))
    assert.equal(digest(), inputs.sha256[pinned])
  } finally {
    await ctx.fiber.dispose()
  }
} finally {
  rmSync(scratch, { recursive: true, force: true, maxRetries: 4 })
}
