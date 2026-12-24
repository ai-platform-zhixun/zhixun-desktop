import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkCleanTree } from '../../../scripts/zhixun-research-zip.mjs'
import { load } from 'js-yaml'
import { researchModel } from '../src/research-model.ts'

const config = { baseURL: 'https://example.org/v1/', model: 'org/model:1', apiKey: 'fixture-secret' }
test('separates the research credential from the model catalog and employee identity', () => {
  const result = researchModel('\uFEFF' + JSON.stringify(config))
  assert.equal(result.key, config.apiKey)
  assert.ok(!result.overlay.includes(config.apiKey))
  const [catalog, defaults] = load(result.overlay)
  assert.deepEqual(Object.keys(catalog.config.providers), ['research'])
  assert.equal(catalog.config.providers.research.baseURL, 'https://example.org/v1')
  assert.equal(catalog.config.providers.research.apiKeyEnv, 'DSH_RESEARCH_API_KEY')
  assert.equal(defaults.config.model, config.model)
  assert.equal(defaults.config.provider, 'research')
})
test('empty template permits local entry and malformed settings never echo the key', () => {
  const empty = researchModel(JSON.stringify({ baseURL: '', model: '', apiKey: '' }))
  assert.equal(empty.key, '')
  assert.doesNotMatch(empty.overlay, /mimo|litellm/i)
  for (const text of ['{fixture-secret', 'null', '[]', ...[
    { model: '' }, { apiKey: '' }, { apiKey: 'a\nb' }, { model: 'a\nb' },
    { baseURL: 'file:///D:/' }, { baseURL: 'https://a:b@example.org' }, { baseURL: 'https://example.org/v1?key=a' },
    { baseURL: 'https://example.org/v1/chat/completions' },
  ].map(part => JSON.stringify({ ...config, ...part }))]) {
    assert.throws(() => researchModel(text), error => error.message.includes('model.json') && !error.message.includes(config.apiKey))
  }
})

test('rejects personal files and already-opened desktops before archiving', () => {
  const root = mkdtempSync(join(tmpdir(), 'rd-zip-'))
  try {
    for (const name of ['model.json', 'local-data', '.env.local', '.npmrc']) {
      const path = join(root, name)
      writeFileSync(path, 'synthetic')
      assert.throws(() => checkCleanTree(root), /Unsafe archive input/u)
      rmSync(path)
    }
    checkCleanTree(root)
  } finally { rmSync(root, { force: true, recursive: true }) }
})
