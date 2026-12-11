import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const repo = resolve(root, '../..')
const esbuild = createRequire(import.meta.url)(join(repo, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))

async function fixture(t) {
  const temp = await mkdtemp(join(tmpdir(), 'zx-draft-refine-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const bundle = join(temp, 'refine.mjs')
  const llm = pathToFileURL(join(repo, 'packages/llm/llm/lib/index.js')).href
  await esbuild.build({ stdin: { contents: `export * from './src/host/draft-refinement.ts'`, resolveDir: root },
    outfile: bundle, format: 'esm', platform: 'node', bundle: true, plugins: [{ name: 'repo-llm', setup(build) {
      build.onResolve({ filter: /^@deepseek-ai\/dsh-llm$/ }, () => ({ path: llm, external: true }))
    } }] })
  return import(pathToFileURL(bundle))
}

test('requirement refinement uses the current session model and returns a suggestion without running tools', async t => {
  const { refineGalleryBrief } = await fixture(t)
  let request
  const target = { provider: 'local-fixture', model: 'current-selection' }
  const id = 'owned-draft-session'
  const ctx = { get(key) {
    if (key === 'agents') return { get(sessionId) { assert.equal(sessionId, id); return { model: { current: () => target } } } }
    if (key === 'llm') return { async *stream(options) {
      request = options
      yield { type: 'reasoning-delta', index: 0, text: 'hidden reasoning' }
      yield { type: 'text-delta', index: 1, text: '{"suggestion":"建议先展示各岗位积压排行，再放岗位明细。"}' }
    } }
  } }
  const currentCards = [{ title: '岗位积压', componentId: 'chart.bar' }]
  const result = await refineGalleryBrief(ctx, id, { text: '让负责人定位招聘卡在哪些岗位', lang: 'zh', componentIds: ['chart.bar'],
    currentCards }, new AbortController().signal)
  assert.equal(result, '建议先展示各岗位积压排行，再放岗位明细。')
  assert.equal(request.model, target.model)
  assert.equal(request.provider, target.provider)
  assert.equal(request.sessionId, id)
  assert.equal(request.tools, undefined)
  assert.match(request.system, /Apply corrections only to the affected requirement/u)
  assert.match(request.system, /concrete options as choices to confirm/u)
  assert.deepEqual(JSON.parse(request.messages[0].content[0].text), {
    original: '让负责人定位招聘卡在哪些岗位', selectedComponents: ['chart.bar'], currentCards,
  })
})

test('requirement refinement provides recoverable errors for absent models, malformed results, and cancelled requests', async t => {
  const { refineGalleryBrief } = await fixture(t)
  const input = { text: '', lang: 'zh', componentIds: [] }
  const controller = new AbortController()
  await assert.rejects(refineGalleryBrief({ get: () => undefined }, 'session', input, controller.signal), error => error.code === 'unavailable')
  const ctx = { get: key => key === 'agents' ? { get: () => ({ model: { current: () => ({ provider: 'a', model: 'b' }) } }) }
    : { async *stream() { yield { type: 'text-delta', index: 0, text: '{"suggestion":""}' } } } }
  await assert.rejects(refineGalleryBrief(ctx, 'session', input, controller.signal), error => error.code === 'refinement-unavailable')
  controller.abort()
  await assert.rejects(refineGalleryBrief(ctx, 'session', input, controller.signal), error => error.name === 'AbortError')
})
