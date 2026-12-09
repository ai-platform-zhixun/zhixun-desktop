
const test = require('node:test')
const assert = require('node:assert')
const os = require('node:os')
const path = require('node:path')
const { storageRootOf } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\storage.cjs")
const { ProjectStore } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\projects.cjs")
const { buildExportFiles } = require("D:\\AI_Project\\zhixun-desktop\\plugin-project\\zx-visual-workbench\\.tmp-test\\routes.cjs")

function makeDoc(id) {
  return {
    id, name: 'n', description: '', version: '1.0.0',
    theme: { mode: 'dark', accent: '#4c8dff', density: 'comfortable' },
    pages: [{ id: 'p', name: 'p', layout: 'grid', blocks: [], filters: [] }],
    dataSources: [], interactions: [], dependencies: {}, updatedAt: '',
  }
}

test('project store: save, list, revisions, restore, duplicate, publish', async () => {
  const root = storageRootOf(path.join(os.tmpdir(), 'zx-vwb-test-' + process.pid))
  const store = new ProjectStore(root, { maxRevisions: 3, maxDocumentBytes: 1 << 20 })
  const meta = await store.save(makeDoc('a'), 'first')
  assert.strictEqual(meta.revisionCount, 1)
  await store.save({ ...makeDoc('a'), name: 'renamed' }, 'second')
  const metas = await store.list()
  assert.strictEqual(metas.length, 1)
  assert.strictEqual(metas[0].name, 'renamed')
  const revisions = await store.revisions('a')
  assert.strictEqual(revisions.length, 2)
  const restored = await store.restore('a', revisions[0].id)
  assert.strictEqual(restored.name, 'n')
  const copy = await store.duplicate('a', 'b', 'copy')
  assert.strictEqual(copy.id, 'b')
  assert.strictEqual(copy.name, 'copy')
  const published = await store.publish('a', '1.0.1')
  assert.strictEqual(published.ok, true)
  assert.strictEqual((await store.published('a')).length, 1)
  await store.remove('b')
  assert.strictEqual((await store.list()).length, 1)
  await root.remove('')
})

test('project store: rejects oversized documents', async () => {
  const root = storageRootOf(path.join(os.tmpdir(), 'zx-vwb-test-big-' + process.pid))
  const store = new ProjectStore(root, { maxRevisions: 3, maxDocumentBytes: 128 })
  await assert.rejects(() => store.save(makeDoc('big'), 'x'), /document-too-large|bytes/u)
  await root.remove('')
})

test('export files cover a standalone plugin skeleton', () => {
  const files = buildExportFiles(makeDoc('x'))
  assert.ok(files['package.json'].includes('zx-workbench-x'))
  assert.ok(files['cordis.patch.yml'].includes('zx-workbench-x'))
  assert.ok(files['workbench.json'].includes('"id": "x"'))
})
