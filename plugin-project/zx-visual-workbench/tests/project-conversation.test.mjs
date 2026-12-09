import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const esbuild = createRequire(import.meta.url)(join(root, '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const core = resolve(root, '../../packages/core')
const toolsPackage = join(core, 'tools/lib/index.js')
const pipelinePackage = join(core, 'tools/lib/pipeline.js')

test('projects get separate native Session bindings that survive reload and share one concurrent create', async t => {
  const { store, reopen, native } = await fixture(t)
  const [one, alsoOne, two] = await Promise.all([store.open('one'), store.open('one'), store.open('two')])
  assert.deepEqual(one, alsoOne)
  assert.notEqual(one.workspaceId, two.workspaceId)
  assert.notEqual(one.sessionId, two.sessionId)
  assert.equal(native.created.size, 2)
  assert.deepEqual(await reopen().open('one'), one)
  assert.equal((await reopen().findBySession(two.sessionId)).projectId, 'two')
  assert.equal(await store.findBySession('ordinary-session'), undefined)
  await assert.rejects(store.open('unknown'), { code: 'not-found' })
  assert.equal(native.created.size, 2)
})

test('a refused project context and a context from a different project do not pollute the bound AI', async t => {
  const { store } = await fixture(t)
  const one = await store.open('one')
  const two = await store.open('two')
  const context = { pageId: 'page-one', pageName: 'First', selectedComponentId: 'chart.bar', sources: [{ id: 'real-source', name: 'Private data', fields: ['count'] }] }
  await assert.rejects(store.setContext('two', one.sessionId, context), { code: 'not-found' })
  await store.setContext('one', one.sessionId, context)
  assert.match(store.contextFor(one.sessionId), /page-one|First/)
  assert.match(store.contextFor(one.sessionId), /real-source|count/)
  assert.doesNotMatch(store.contextFor(two.sessionId), /real-source/)
  assert.equal((await store.readProjectSource(one.sessionId, 'real-source')).rows[0].count, 9)
  await assert.rejects(store.readProjectSource(two.sessionId, 'real-source'), { code: 'not-found' })
})

test('a native Session matching an unclaimed project identity cannot be adopted', async t => {
  const { store, native } = await fixture(t)
  native.hasSession = async () => true
  await assert.rejects(store.open('one'), { code: 'conflict' })
  assert.equal(native.created.size, 0)
})

test('native Agent scope exposes workbench tools only in bound projects and the gallery workspace', async t => {
  const { store, gallery, galleryPath, registerScope } = await fixture(t)
  const [{ Context }, { default: SystemPrompt }, { default: Tools, defineTool }, Native, { createScope, scopeTarget }] = await Promise.all([
    import(pathToFileURL(resolve(root, '../../vendor/cordis/lib/index.js'))),
    import(pathToFileURL(join(core, 'system-prompt/lib/index.js'))),
    import(pathToFileURL(toolsPackage)),
    import(pathToFileURL(join(core, 'tool-executor-native/lib/index.js'))),
    import(pathToFileURL(join(core, 'scope/lib/index.js'))),
  ])
  const ctx = new Context()
  const declaration = name => defineTool({ name, description: name, parameters: {}, output: {
    schema: { type: 'string' }, render: () => [],
  }, execute: async () => 'ok' })
  const signal = new AbortController().signal
  try {
    await ctx.plugin(SystemPrompt, {})
    await ctx.plugin(Tools)
    await ctx.plugin(Native)
    for (const name of ['visual_workbench', 'visual_workbench_catalog', 'pwsh']) ctx.tools.register(declaration(name))
    await ctx.plugin(owner => registerScope(owner, store, gallery))
    const bound = await store.open('one')
    const galleryState = await gallery.open('首个图表', signal)
    const makeAgent = async (id, cwd) => {
      const agent = { id, session: { id, header: { cwd } } }
      await ctx.plugin({ inject: ['tools', 'systemPrompt'], apply: owner => {
        agent.ctx = createScope(owner, agent).ctx
        agent.ctx.tools.register(declaration('local_terminal'))
      } })
      await ctx.serial(scopeTarget(agent), 'agent/created', { agent, source: 'new', signal })
      return agent
    }
    const project = await makeAgent(bound.sessionId)
    const galleryAgent = await makeAgent(galleryState.activeSessionId, galleryPath)
    // Native Session creation emits agent/created before attaching workspace membership.
    const creatingGalleryAgent = await makeAgent('native-gallery-creating', galleryPath)
    const normal = await makeAgent('regular-session')
    const projectToolSet = await ctx.tools.resolve({ agent: project, signal })
    const galleryToolSet = await ctx.tools.resolve({ agent: galleryAgent, signal })
    const creatingGalleryToolSet = await ctx.tools.resolve({ agent: creatingGalleryAgent, signal })
    const normalToolSet = await ctx.tools.resolve({ agent: normal, signal })
    const projectAssembly = await ctx.systemPrompt.assemble({ scope: project, toolSet: projectToolSet })
    const galleryAssembly = await ctx.systemPrompt.assemble({ scope: galleryAgent, toolSet: galleryToolSet })
    const creatingGalleryAssembly = await ctx.systemPrompt.assemble({ scope: creatingGalleryAgent, toolSet: creatingGalleryToolSet })
    const normalAssembly = await ctx.systemPrompt.assemble({ scope: normal, toolSet: normalToolSet })
    const workbenchTools = ['visual_workbench', 'visual_workbench_catalog']
    assert.deepEqual(projectAssembly.tools.map(tool => tool.name).sort(), workbenchTools)
    assert.deepEqual(galleryAssembly.tools.map(tool => tool.name).sort(), workbenchTools)
    assert.deepEqual(creatingGalleryAssembly.tools.map(tool => tool.name).sort(), workbenchTools)
    assert.ok(normalAssembly.tools.some(tool => tool.name === 'pwsh'))
    assert.ok(normalAssembly.tools.some(tool => tool.name === 'local_terminal'))
    assert.match(projectAssembly.sections[0].text, /数图工作台的项目助手/)
    assert.match(galleryAssembly.sections[0].text, /当前对话属于数图工作区/)
    assert.ok(ctx.tools.checkGuards({ name: 'local_terminal', agent: project }))
    assert.ok(ctx.tools.checkGuards({ name: 'local_terminal', agent: creatingGalleryAgent }))
    assert.equal(ctx.tools.checkGuards({ name: 'visual_workbench', agent: project }), undefined)
    assert.equal(ctx.tools.checkGuards({ name: 'local_terminal', agent: normal }), undefined)
  } finally {
    await ctx.fiber.dispose()
  }
})

async function fixture(t) {
  const temporary = await mkdtemp(join(tmpdir(), 'workbench-project-session-'))
  t.after(() => rm(temporary, { recursive: true, force: true }))
  const bundle = join(temporary, 'fixture.mjs')
  await esbuild.build({ stdin: { resolveDir: root, contents: `export * from './src/host/project-conversations'; export * from './src/host/project-conversation-native'; export * from './src/host/gallery-workspace'; export * from './src/host/storage';` },
    outfile: bundle, bundle: true, format: 'esm', platform: 'node', plugins: [{ name: 'tools-runtime', setup(build) {
      build.onResolve({ filter: /^@deepseek-ai\/dsh-tools(\/pipeline)?$/ }, ({ path }) => ({
        path: pathToFileURL(path.endsWith('/pipeline') ? pipelinePackage : toolsPackage).href, external: true,
      }))
    } }] })
  const { GalleryWorkspaceStore, ProjectConversationStore, storageRootOf, registerProjectConversationScope } = await import(pathToFileURL(bundle))
  const storage = storageRootOf(join(temporary, 'profile'))
  const projects = new Map([
    ['one', { id: 'one', name: 'One', dataSources: [{ id: 'real-source', name: 'Private data', rows: [{ count: 9 }] }] }],
    ['two', { id: 'two', name: 'Two', dataSources: [] }],
  ])
  const native = {
    created: new Map(),
    async workspace(path) { return { id: path, async attach() {} } },
    async hasSession(id) { return this.created.has(id) },
    async createSession(id, workspaceId) { assert.equal(this.created.has(id), false); this.created.set(id, workspaceId); return id },
  }
  const reopen = () => new ProjectConversationStore(storage, { get: async id => projects.get(id) }, native)
  const galleryPath = storage.resolve('gallery-workspace/workspace')
  const galleryNames = new Map()
  const galleryWorkspace = { id: 'gallery', name: '数图工作区', get sessionIds() { return [...galleryNames.keys()] } }
  const gallery = new GalleryWorkspaceStore(storage, {
    async findWorkspace(id, path) { return id === galleryWorkspace.id && path === galleryPath ? galleryWorkspace : undefined },
    async createWorkspace() { return galleryWorkspace },
    async createOrRecoverSession(_workspace, id, name) { galleryNames.set(id, name) },
    async listSessions() { return [...galleryNames.entries()].map(([id, name]) => ({ id, name })) },
  })
  return { store: reopen(), reopen, native, gallery, galleryPath, registerScope: registerProjectConversationScope }
}
