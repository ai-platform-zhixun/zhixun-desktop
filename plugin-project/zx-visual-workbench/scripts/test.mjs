import { echartsGLResolver } from './echarts-gl-resolver.mjs'
/**
 * Test runner: unit tests for shared pure logic and registry integrity, plus a
 * render smoke test of every registered component with sample and empty data
 * through react-dom/server (no browser required).
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { delimiter, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const pluginRoot = resolve(import.meta.dirname, '..')
const worktree = resolve(pluginRoot, '../..')
const esbuildPath = join(worktree, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js')
const esbuild = createRequire(import.meta.url)(esbuildPath)
const reactModules = join(worktree, 'node_modules/.pnpm/node_modules')
const spreadsheetEntry = join(worktree, 'node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs')

const work = join(pluginRoot, '.tmp-test')
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })

// Bundle the shared logic and the registry into CJS that node --test can load.
for (const [entry, name] of [
  ['src/shared/transforms.ts', 'transforms.cjs'],
  ['src/shared/schema.ts', 'schema.cjs'],
  ['src/client/registry/index.ts', 'registry.cjs'],
  ['src/host/storage.ts', 'storage.cjs'],
  ['src/host/projects.ts', 'projects.cjs'],
  ['src/host/routes.ts', 'routes.cjs'],
]) {
  await esbuild.build({
    plugins: [echartsGLResolver],
    entryPoints: [join(pluginRoot, entry)],
    outfile: join(work, name),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    alias: { xlsx: spreadsheetEntry },
    define: { 'import.meta.url': JSON.stringify(pathToFileURL(join(pluginRoot, 'dist/index.js')).href) },
    external: ['react', 'react-dom', 'react/jsx-runtime'],
    jsx: 'automatic',
    logLevel: 'warning',
  })
}

const suite = `
const test = require('node:test')
const assert = require('node:assert')
const { applyTransforms, bindRows, distinctValues, compareValues } = require(${JSON.stringify(join(work, 'transforms.cjs'))})
const { schemaDefault, schemaMerge, schemaPaths } = require(${JSON.stringify(join(work, 'schema.cjs'))})
const { registry } = require(${JSON.stringify(join(work, 'registry.cjs'))})

test('transform: aggregate sum groups rows', () => {
  const rows = [{ dept: 'a', n: 2 }, { dept: 'b', n: 3 }, { dept: 'a', n: 5 }]
  const out = applyTransforms(rows, [{ op: 'aggregate', groupField: 'dept', valueField: 'n', fn: 'sum' }])
  assert.deepStrictEqual(out, [{ dept: 'a', n: 7 }, { dept: 'b', n: 3 }])
})

test('transform: sort desc is deterministic', () => {
  const rows = [{ n: 1 }, { n: 3 }, { n: 2 }]
  const out = applyTransforms(rows, [{ op: 'sort', field: 'n', order: 'desc' }])
  assert.deepStrictEqual(out.map(r => r.n), [3, 2, 1])
})

test('transform: ratio computes share of total', () => {
  const out = applyTransforms([{ v: 1 }, { v: 3 }], [{ op: 'ratio', field: 'v', as: 'r' }])
  assert.strictEqual(out[0].r, 0.25)
  assert.strictEqual(out[1].r, 0.75)
})

test('transform: limit truncates', () => {
  const out = applyTransforms([{ n: 1 }, { n: 2 }, { n: 3 }], [{ op: 'limit', count: 2 }])
  assert.strictEqual(out.length, 2)
})

test('bindRows applies filter state before transforms', () => {
  const rows = [{ dept: 'a', n: 1 }, { dept: 'b', n: 2 }]
  const bound = bindRows(rows, { category: 'dept', value: 'n' }, [], { dept: 'a' })
  assert.strictEqual(bound.rows.length, 1)
  assert.strictEqual(bound.rows[0].n, 1)
})

test('distinctValues keeps first-seen order', () => {
  assert.deepStrictEqual(distinctValues([{ k: 'b' }, { k: 'a' }, { k: 'b' }], 'k'), ['b', 'a'])
})

test('compareValues compares numbers numerically', () => {
  assert.ok(compareValues(2, 10) < 0)
  assert.ok(compareValues('a', 'b') < 0)
})

test('schemaMerge fills defaults and drops unknown keys', () => {
  const schema = { type: 'object', properties: { a: { type: 'number', title: { zh: 'a', en: 'a' }, default: 1 }, b: { type: 'boolean', title: { zh: 'b', en: 'b' }, default: false } } }
  assert.deepStrictEqual(schemaMerge(schema, { a: 5, z: 9 }), { a: 5, b: false })
  assert.deepStrictEqual(schemaDefault(schema), { a: 1, b: false })
  assert.deepStrictEqual(schemaPaths(schema), ['a', 'b'])
})

test('registry: every definition is complete', () => {
  const all = registry.all()
  assert.ok(all.length >= 80, 'expected at least 80 components, got ' + all.length)
  for (const def of all) {
    assert.match(def.id, /^(chart|ui|process|widget|dsh-context)\\./, def.id)
    assert.strictEqual(typeof def.prepare, 'function', def.id)
    assert.strictEqual(typeof def.render, 'function', def.id)
    assert.ok(def.propsSchema.type === 'object', def.id + ' propsSchema')
    assert.ok(def.styleSchema.type === 'object', def.id + ' styleSchema')
    const sample = def.sample()
    assert.ok(Array.isArray(sample.rows) && (def.dataOptional || sample.rows.length > 0), def.id + ' sample rows')
    const data = def.prepare({ rows: sample.rows, mapping: sample.mapping, fields: Object.keys(sample.rows[0] ?? {}) }, {})
    assert.ok(data !== undefined && data !== null, def.id + ' prepare')
  }
})

test('registry: ids are unique and searchable', () => {
  const ids = registry.all().map(d => d.id)
  assert.strictEqual(new Set(ids).size, ids.length)
  assert.ok(registry.search('bar').length >= 1)
})
`
writeFileSync(join(work, 'suite.test.cjs'), suite)

const smoke = `
const test = require('node:test')
const assert = require('node:assert')
const React = require('react')
const { renderToString } = require('react-dom/server')
const { registry } = require(${JSON.stringify(join(work, 'registry.cjs'))})

test('render smoke: every component renders sample and empty data', () => {
  for (const def of registry.all()) {
    const sample = def.sample()
    const data = def.prepare({ rows: sample.rows, mapping: sample.mapping, fields: Object.keys(sample.rows[0] ?? {}) }, {})
    const props = {
      data, config: {}, style: {}, width: 480, height: 260,
      emit: () => {}, filter: {}, clearFilter: () => {},
    }
    const html = renderToString(React.createElement(def.render, props))
    assert.ok(typeof html === 'string' && html.length > 0, def.id + ' renders')
    const empty = def.prepare({ rows: [], mapping: sample.mapping, fields: [] }, {})
    renderToString(React.createElement(def.render, { ...props, data: empty }))
  }
})
`
let smokeAvailable = false
try {
  createRequire(join(reactModules, 'react-dom/package.json')).resolve('react-dom/server')
  smokeAvailable = true
} catch {
  console.log('react-dom/server not resolvable; skipping render smoke tests')
}
if (smokeAvailable) writeFileSync(join(work, 'smoke.test.cjs'), smoke)

const hostSuite = `
const test = require('node:test')
const assert = require('node:assert')
const os = require('node:os')
const path = require('node:path')
const { storageRootOf } = require(${JSON.stringify(join(work, 'storage.cjs'))})
const { ProjectStore } = require(${JSON.stringify(join(work, 'projects.cjs'))})
const { buildExportFiles } = require(${JSON.stringify(join(work, 'routes.cjs'))})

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
`
writeFileSync(join(work, 'host.test.cjs'), hostSuite)

const offlineSuite = `
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

test('offline delivery: built artifacts load no external resources', () => {
  const dist = ${JSON.stringify(join(pluginRoot, 'dist'))}
  for (const file of ['client.js', 'index.js']) {
    const text = fs.readFileSync(path.join(dist, file), 'utf8')
    const namespaces = ['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xlink',
      'http://www.w3.org/2000/xmlns/', 'http://www.w3.org/XML/1998/namespace']
    const resourceText = namespaces.reduce((bundle, namespace) => bundle.replaceAll(namespace, ''), text)
    assert.ok(!/https?:\\/\\//u.test(resourceText), file + ' contains an external URL')
    for (const api of ['XMLHttpRequest', 'WebSocket', '@import url(']) {
      assert.ok(!text.includes(api), file + ' uses runtime network API ' + api)
    }
    // The bundled Canvas renderer includes its default image factory, which
    // the range chart disables with setPlatformAPI. Browser coverage blocks
    // requests while exercising the chart with actual data.
    if (file === 'index.js') assert.ok(!text.includes('new Image('), file + ' loads images')
  }
})

test('offline delivery: map geometry is bundled, not fetched', () => {
  const client = fs.readFileSync(path.join(${JSON.stringify(join(pluginRoot, 'dist'))}, 'client.js'), 'utf8')
  const asset = JSON.parse(fs.readFileSync(${JSON.stringify(join(pluginRoot, 'src/assets/geo/china.json'))}, 'utf8'))
  assert.ok(client.includes('provinces'), 'china geo asset missing from client bundle')
  const sample = asset.provinces[0].paths[0].slice(0, 40)
  assert.ok(client.includes(sample), 'province path geometry missing from client bundle')
})
`
writeFileSync(join(work, 'offline.test.cjs'), offlineSuite)

const files = readdirSync(work).filter(file => file.endsWith('.test.cjs'))
execFileSync(process.execPath, ['--test', ...files.map(file => join(work, file))], {
  cwd: work,
  stdio: 'inherit',
  env: { ...process.env, NODE_PATH: [reactModules, join(worktree, 'node_modules')].join(delimiter) },
})
execFileSync(process.execPath, [join(pluginRoot, 'scripts/validate-templates.mjs')], {
  cwd: pluginRoot, stdio: 'inherit', windowsHide: true,
})
console.log('tests passed:', files.join(', '))
