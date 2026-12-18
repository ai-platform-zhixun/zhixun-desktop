import assert from 'node:assert/strict'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import test from 'node:test'
import { indexServer } from '../src/host/project-index.ts'

async function project(t, files) {
  const base = await realpath(tmpdir())
  const fixture = await mkdtemp(join(base, 'zx-index-test-'))
  t.after(async () => {
    assert.equal(await realpath(fixture), fixture)
    assert.match(relative(base, fixture), /^zx-index-test-[a-z0-9]+$/i)
    await rm(fixture, { recursive: true, force: true })
  })
  for (const [path, code] of Object.entries(files)) {
    const file = join(fixture, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, code)
  }
  return fixture
}

async function openIndex(t, root) {
  const index = await indexServer(root)
  t.after(() => index.search.close())
  return index
}

test('a nested anonymous callback owns its calls, not the outer function', async t => {
  const root=await project(t,{'src/view.ts':'function show(){}\nfunction View(){setTimeout(()=>show(), 5)}'})
  const index=await openIndex(t,root)
  const callers=Array.from(index.calls.get('src/view.ts#show').incoming)
  assert.equal(callers.length,1)
  assert.notEqual(callers[0],'src/view.ts#View')
  assert.equal(index.symbols.get(callers[0]).startLine,2)
})

test('desktop scans production roots and follows a workspace import without reading linked packages', async t => {
  const root = await project(t, {
    'apps/desktop/src/main.ts': "import { launch } from '@app/layout'\nexport function start() { launch() }",
    'apps/desktop/renderer/view.js': 'export const draw = () => true',
    'packages/client/layout/package.json': '{"name":"@app/layout"}',
    'packages/client/layout/src/index.ts': 'export const launch = () => true',
    'plugin-project/dsh-worktable/01_content/src/main.tsx': 'export const Drawer = () => <main />',
    'plugin-project/zx-visual-workbench/src/client/sessionNavigation.ts': [
      'function readWorkbenchReceipt() { return true }',
      'export function loadSessionWorkbench() { return readWorkbenchReceipt() }',
    ].join('\n'),
    'plugin-project/.candidate/src/ignore.ts': 'export const leaked = () => 0',
    'plugin-project/zx-office/dist/src/bundle.js': 'export const leaked = () => 0',
    'apps/desktop/src/test/data.ts': 'export const leaked = () => 0',
    'apps/desktop/src/unsafe.spec.tsx': 'export const leaked = () => 0',
    'apps/desktop/src/vendor/module.js': 'export const leaked = () => 0',
    'apps/desktop/src/node_modules/lib/index.js': 'export const leaked = () => 0',
    'apps/desktop/src/.private/config.js': 'export const leaked = () => 0',
    'apps/desktop/src/preview-asset.generated.ts': 'export const leaked = () => 0',
    'apps/desktop/src/config.local.ts': 'export const leaked = () => 0',
    'outside/src/secret.js': 'export const leaked = () => 0',
  })
  await symlink(join(root, 'outside'), join(root, 'packages/linked'), 'junction')
  await symlink(join(root, 'outside/src'), join(root, 'apps/desktop/src/linked'), 'junction')
  const index = await openIndex(t, root)
  assert.equal(index.kind, 'desktop')
  assert.equal(index.files, 5)
  assert.deepEqual(index.search.find('leaked'), [])
  assert.deepEqual([...index.calls.get('apps/desktop/src/main.ts#start').outgoing], ['packages/client/layout/src/index.ts#launch'])
  const first = index.topics[0]
  assert.equal(first.evidence[0].name, 'loadSessionWorkbench')
  assert.ok(index.calls.get(first.evidence[0].uid).outgoing.has(first.evidence[1].uid))
  const query = '从对话历史找回以前做的图，在哪里校验修订号？'
  assert.ok(index.topicDefinitions.find(item => item.id === first.id).terms.some(term => query.includes(term)))
})

test('single src resolves extensionless TSX imports to overload implementations and keeps names in other files distinct', async t => {
  const root = await project(t, {
    'src/main.tsx': "import { load as lookup } from './read'\nexport const View = () => <div>{lookup(1)}</div>",
    'src/read.ts': [
      'export function load(id: number): number',
      'export function load(id: string): string',
      'export function load(id: number | string) { return id }',
    ].join('\n'),
    'src/other.js': 'export function load() { return false }',
    'src/dynamic.js': 'export const run = target => target.load()',
  })
  const index = await openIndex(t, root)
  assert.equal(index.kind, 'generic')
  assert.deepEqual(index.topics, [])
  const definitions = [...index.symbols.values()].filter(symbol => symbol.name === 'load')
  assert.equal(definitions.length, 2)
  assert.equal(index.symbols.get('src/read.ts#load').startLine, 3)
  assert.deepEqual([...index.calls.get('src/read.ts#load').incoming], ['src/main.tsx#View'])
  assert.equal(index.calls.get('src/other.js#load').incoming.size, 0)
  assert.equal(index.callCount, 1)
})

test('generic monorepo resolves JSX, JS and nested src packages without requiring root src', async t => {
  const root = await project(t, {
    'apps/ui/src/app.jsx': "import { read } from '../../../packages/data/src/index.js'\nexport function App() { return <span>{read()}</span> }",
    'packages/data/src/index.js': 'export function read() { return 42 }',
    'packages/data/src/read.test.js': 'export const check = () => true',
    'packages/docs/samples/app.ts': 'export const example = () => true',
  })
  const index = await openIndex(t, root)
  assert.equal(index.kind, 'generic')
  assert.equal(index.files, 2)
  assert.deepEqual([...index.calls.get('apps/ui/src/app.jsx#App').outgoing], ['packages/data/src/index.js#read'])
})

test('server selection excludes unrelated package sources and unresolved starter topics', async t => {
  const root = await project(t, {
    'src/server.ts': "import { verify } from '../packages/protocol/src/index.js'\nexport const serve = () => verify()",
    'packages/protocol/src/index.ts': 'export const verify = () => true',
    'packages/unused/src/index.ts': 'export const verify = () => false',
  })
  const index = await openIndex(t, root)
  assert.equal(index.kind, 'server')
  assert.equal(index.files, 2)
  assert.equal(index.callCount, 1)
  assert.deepEqual(index.topicDefinitions, [])
})

test('unsupported layouts and oversized files fail explicitly', async t => {
  const root = await project(t, { 'dist/app.js': 'const value = 1' })
  await assert.rejects(indexServer(root), /源码/)
  await mkdir(join(root, 'src'))
  await writeFile(join(root, 'src/huge.ts'), ' '.repeat(2 * 1024 * 1024 + 1))
  await assert.rejects(indexServer(root), /上限/)
})

test('computed expressions never appear as symbol names, and calling a returned function does not call the getter', async t => {
  const root = await project(t, {
    'src/read.ts': [
      'export class Reader {',
      "  ['sensitive literal'.trim()]() {}",
      '  get action() { return () => 1 }',
      '  read() { return 2 }',
      '}',
      'export function run(reader: Reader) { reader.action(); reader.read() }',
    ].join('\n'),
  })
  const index = await openIndex(t, root)
  assert.ok(!JSON.stringify([...index.symbols.values()]).includes('sensitive literal'))
  assert.deepEqual([...index.calls.get('src/read.ts#run').outgoing], ['src/read.ts#Reader.read'])
})

test('duplicate workspace names and type-only imports must not introduce direct calls', async t => {
  const root = await project(t, {
    'apps/ui/src/app.ts': [
      "import { load } from '@app/data'",
      "import type { save } from '../../../packages/a/src/index.js'",
      'export function run() { load(); save() }',
    ].join('\n'),
    'packages/a/package.json': '{"name":"@app/data"}',
    'packages/a/src/index.ts': 'export function load() {}\nexport function save() {}',
    'packages/b/package.json': '{"name":"@app/data"}',
    'packages/b/src/index.ts': 'export function load() {}',
  })
  const index = await openIndex(t, root)
  assert.equal(index.callCount, 0)
})
