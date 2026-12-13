import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const esbuild = createRequire(import.meta.url)(join(root, '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const sheetjs = join(root, '../../node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs')

test('entry restores a blank selection without allowing cross-workspace reads', async t => {
  const { post, reload } = await fixture(t)
  await post('gallery-workspace-open')
  const { activeSessionId: sessionId } = await post('gallery-session-create')
  const components = [{ id: 'chart.bar' }]
  await post('gallery-creation-context', { sessionId, components })
  const next = reload()
  assert.deepEqual(await next.post('gallery-creation-summary', { sessionId }), { ok: true, componentCount: 1 })
  assert.deepEqual(next.gallery.creationFor(sessionId), components)
  assert.equal((await next.post('gallery-creation-summary', { sessionId: 'foreign' })).ok, false)
})

test('the template route keeps bundled example datasets and strips business records', async t => {
  const { post, reload, templates } = await fixture(t)
  const profile = templates.find(doc => doc.id === 'template-employee-portrait')
  const business = structuredClone(profile)
  business.id = 'custom-fixture'
  business.dataSources[0].classification = 'internal'
  business.dataSources[0].dataset.status = 'ready'
  templates.push(business)
  await post('gallery-workspace-open')
  const { activeSessionId: sessionId } = await post('gallery-session-create')
  assert.deepEqual(await post('gallery-creation-context', { sessionId, components: [], templateId: profile.id }), { ok: true })
  const next = reload()
  await next.gallery.loadCreation(sessionId)
  assert.deepEqual(next.gallery.creationTemplateFor(sessionId), profile)

  assert.deepEqual(await post('gallery-creation-context', { sessionId, components: [], templateId: business.id }), { ok: true })
  const updated = reload()
  await updated.gallery.loadCreation(sessionId)
  const scrubbed = updated.gallery.creationTemplateFor(sessionId)
  assert.ok(scrubbed.dataSources.every(source => source.rows.length === 0 && source.classification === 'pending'))
  assert.ok(scrubbed.pages[0].blocks.every(block => !block.binding.datasetId && !block.binding.version))
  assert.deepEqual(scrubbed.pages[0].filters[0].options, [])
})

test('provisioning is idempotent and creating an untitled chat leaves the native title unpinned', async t => {
  const { post, native, reload } = await fixture(t)
  const [opened, repeated] = await Promise.all([post('gallery-workspace-open'), post('gallery-workspace-open')])
  assert.equal(opened.workspace?.name, '数图工作区')
  assert.deepEqual(opened, repeated)
  assert.deepEqual(opened.sessions, [])
  assert.deepEqual(native.created, [])
  const created = await post('gallery-session-create')
  const id = created.activeSessionId
  assert.ok(id)
  assert.equal(native.sessions.get(id).name, '')
  assert.equal(created.sessions.find(chat => chat.id === id).name, '')
  native.sessions.get(id).name = '根据首条消息生成的标题'
  const restored = await reload().post('gallery-workspace-open')
  assert.equal(restored.activeSessionId, id)
  assert.equal(restored.sessions[0].name, '根据首条消息生成的标题')
  assert.deepEqual(native.created, [id])
})

test('gallery routes create one native workspace and first session, preserving the active native session after reload', async t => {
  const { post, native, reload } = await fixture(t)
  assert.deepEqual(await post('gallery-workspace-state'), { ok: true, sessions: [] })
  const [first, repeated] = await Promise.all([
    post('gallery-workspace-open', { name: '首次分析' }), post('gallery-workspace-open', { name: '并发请求' }),
  ])
  assert.deepEqual(first, repeated)
  assert.equal(first.workspace.name, '数图工作区')
  assert.equal(first.sessions.length, 1)
  assert.equal(first.sessions[0].name, '首次分析')
  assert.equal(first.activeSessionId, first.sessions[0].id)
  assert.equal(native.created.length, 1)

  const second = await post('gallery-session-create', { name: '第二次分析' })
  assert.equal(second.workspace.id, first.workspace.id)
  assert.notEqual(second.activeSessionId, first.activeSessionId)
  assert.equal(second.sessions.length, 2)
  const refused = await post('gallery-session-select', { sessionId: 'foreign-session' })
  assert.equal(refused.error.code, 'zx-visual-workbench/not-found')
  assert.equal(native.sessions.has('foreign-session'), true)
  const selected = await post('gallery-session-select', { sessionId: first.activeSessionId })
  assert.equal(selected.activeSessionId, first.activeSessionId)
  native.sessions.get(first.activeSessionId).name = '智询中改过的标题'
  const restored = await reload().post('gallery-workspace-state')
  assert.equal(restored.activeSessionId, first.activeSessionId)
  assert.equal(restored.sessions.find(row => row.id === first.activeSessionId).name, '智询中改过的标题')
  assert.deepEqual([...native.workspaces.keys()], [first.workspace.id])
})

test('a partially created native first session is recovered under its original identity', async t => {
  const { post, native, reload } = await fixture(t)
  native.failAfterFirstCreate = true
  const interrupted = await post('gallery-workspace-open', { name: '保留会话名称' })
  assert.equal(interrupted.ok, false)
  const pending = native.created[0]
  const restored = await reload().post('gallery-workspace-open', { name: '重试使用旧名称' })
  assert.equal(restored.activeSessionId, pending)
  assert.deepEqual(restored.sessions.map(s => s.name), ['保留会话名称'])
  assert.deepEqual(native.created, [pending])
})

test('same native titles are persisted as distinct names without changing session identity', async t => {
  const { post, native, reload, gallery } = await fixture(t)
  const first = await post('gallery-workspace-open', { name: '差旅统计' })
  const second = await post('gallery-session-create', { name: '差旅统计 (2)' })
  const third = await post('gallery-session-create')
  native.sessions.get(third.activeSessionId).name = '差旅统计'
  await gallery.titleChanged(third.activeSessionId, native.workspaces.get(first.workspace.id).path, t.signal)
  const fourth = await post('gallery-session-create', { name: '差旅统计' })
  assert.equal(native.sessions.get(third.activeSessionId).name, '差旅统计 (3)')
  assert.equal(native.sessions.get(fourth.activeSessionId).name, '差旅统计 (4)')
  native.sessions.get(fourth.activeSessionId).name = '差旅统计 (2)'
  const restored = await reload().post('gallery-workspace-state')
  assert.equal(restored.activeSessionId, fourth.activeSessionId)
  assert.deepEqual(restored.sessions.filter(row => row.id !== fourth.activeSessionId).map(row => row.name), ['差旅统计', '差旅统计 (2)', '差旅统计 (3)'])
  assert.equal(new Set(restored.sessions.map(session => session.name)).size, 4)
  assert.equal(native.sessions.get(fourth.activeSessionId).name, '差旅统计 (4)')
  assert.equal((await post('gallery-session-select', { sessionId: third.activeSessionId })).activeSessionId, third.activeSessionId)
  assert.equal(native.sessions.get(second.activeSessionId).name, '差旅统计 (2)')
  native.sessions.get(first.activeSessionId).name = '差旅统计 (3)'
  await gallery.titleChanged(first.activeSessionId, native.workspaces.get(first.workspace.id).path, t.signal)
  assert.equal(native.sessions.get(third.activeSessionId).name, '差旅统计 (3)')
  assert.notEqual(native.sessions.get(first.activeSessionId).name, '差旅统计 (3)')
  assert.equal(native.sessions.get('foreign-session').name, 'Other workspace')
})

test('numbering a long duplicate retains the suffix within the native title byte limit', async t => {
  const { post, native } = await fixture(t)
  const title = '长'.repeat(26)
  await post('gallery-workspace-open', { name: title })
  const duplicate = await post('gallery-session-create', { name: title })
  const renamed = native.sessions.get(duplicate.activeSessionId).name
  assert.equal(renamed, `${'长'.repeat(25)} (2)`)
  assert.ok(Buffer.byteLength(renamed, 'utf8') <= 80)
})

test('a direct draft cannot save an empty frame or leave part of the requested layout unresolved', async t => {
  const { gallery, post } = await fixture(t)
  await post('gallery-workspace-open')
  const { activeSessionId: sessionId } = await post('gallery-session-create')
  const signal = t.signal
  gallery.beginDraftTurn(sessionId, 1, { fullDraft: true, draft: true, force: true, local: false, allowQuestion: false,
    goal: {}, mode: 'draft', remainingQuestions: 0, requirements: '直接出稿', constraints: '直接出稿', latestRequirement: '直接出稿', newArtifact: false })
  const write = () => assert.fail('An incomplete draft must fail before writing')
  assert.throws(() => gallery.runDraft(sessionId, { kind: 'draft', design: { action: 'frame' } }, signal, write), /直接出稿/u)
  assert.throws(() => gallery.runDraft(sessionId, { kind: 'draft', design: { action: 'plan',
    areas: [{ id: 'trend' }, { id: 'detail' }] }, charts: [{ areaId: 'trend', componentId: 'chart.line' }] }, signal, write), /全部 charts/u)
})

test('a failed full draft can retry just the reported area while preserving shared rows', async t => {
  const { gallery, post, DraftAreaError } = await fixture(t)
  await post('gallery-workspace-open')
  const { activeSessionId: sessionId } = await post('gallery-session-create')
  gallery.beginDraftTurn(sessionId, 1, { fullDraft: true, draft: true, force: true, local: false, allowQuestion: false,
    goal: {}, mode: 'draft', remainingQuestions: 0, requirements: '直接出稿', constraints: '直接出稿', latestRequirement: '直接出稿', newArtifact: false })
  const trend = { areaId: 'trend', componentId: 'chart.line', dataset: 'shared' }
  const shared = { id: 'shared', rows: [{ 人数: 1 }] }
  const design = { action: 'plan', areas: [{ id: 'trend' }, { id: 'detail' }] }
  await assert.rejects(gallery.runDraft(sessionId, { kind: 'draft', design, views: [
    trend, { areaId: 'detail', componentId: 'chart.pie', dataset: 'shared' },
  ], draftExamples: [shared] }, t.signal, async () => { throw new DraftAreaError('invalid-draft-example', 'detail', '需要分组。') }), /repairAreaId="detail"/u)
  const repair = { kind: 'draft', repairAreaId: 'detail', views: [{ componentId: 'ui.table', dataset: 'shared' }] }
  const expected = { receipt: {}, doc: {} }
  assert.throws(() => gallery.runDraft(sessionId, { ...repair, draftExamples: [{ ...shared, rows: [{ 人数: 2 }] }] }, t.signal,
    async () => assert.fail('Shared rows must be protected')), /其他区域引用/u)
  assert.equal(await gallery.runDraft(sessionId, repair, t.signal, async input => {
    assert.deepEqual(input.design, design)
    assert.deepEqual(input.views, [trend, { ...repair.views[0], areaId: 'detail' }])
    assert.deepEqual(input.draftExamples, [shared])
    return expected
  }), expected)
})

async function fixture(t) {
  const temporary = await mkdtemp(join(tmpdir(), 'workbench-gallery-test-'))
  t.after(() => rm(temporary, { recursive: true, force: true }))
  const bundle = join(temporary, 'fixture.mjs')
  await esbuild.build({ stdin: { resolveDir: root, contents: `export * from './src/host/gallery-workspace'; export * from './src/host/routes'; export * from './src/host/storage'; export * from './src/shared/datasetTemplates'; export { DraftAreaError } from './src/host/draft-view';` },
    outfile: bundle, bundle: true, format: 'esm', platform: 'node', alias: { xlsx: sheetjs } })
  const { GalleryWorkspaceStore, storageRootOf, mountRoutes, createDatasetTemplates, DraftAreaError } = await import(pathToFileURL(bundle))
  const templates = createDatasetTemplates()
  const storage = storageRootOf(join(temporary, 'profile'))
  const native = {
    workspaces: new Map(), sessions: new Map([['foreign-session', { id: 'foreign-session', name: 'Other workspace' }]]), created: [],
    async findWorkspace(id, path) {
      const workspace = this.workspaces.get(id)
      return workspace?.path === path ? workspace : undefined
    },
    async createWorkspace(path, name) {
      const existing = [...this.workspaces.values()].find(workspace => workspace.path === path)
      if (existing) return existing
      const workspace = { id: 'native-gallery-workspace', path, name, sessionIds: [] }
      this.workspaces.set(workspace.id, workspace)
      return workspace
    },
    async createOrRecoverSession(workspace, id, name) {
      if (!this.sessions.has(id)) {
        this.created.push(id)
        this.sessions.set(id, { id, name: '', updatedAt: new Date().toISOString() })
        workspace.sessionIds.push(id)
      }
      if (this.failAfterFirstCreate) {
        this.failAfterFirstCreate = false
        throw new Error('fixture title write interrupted')
      }
      if (name !== undefined) this.sessions.get(id).name = name
    },
    async listSessions(workspace) {
      return workspace.sessionIds.map(id => this.sessions.get(id))
    },
    async renameSessionTitle(workspace, id, previous, title) {
      const session = this.sessions.get(id)
      if (!workspace.sessionIds.includes(id) || session?.name !== previous) return false
      session.name = title
      return true
    },
  }
  const reload = () => {
    const galleryWorkspace = new GalleryWorkspaceStore(storage, native)
    const routes = new Map()
    assert.equal(mountRoutes({ effect: effect => effect() }, { fetch: { register(route) {
      routes.set(route.path, route.fetch)
      return () => routes.delete(route.path)
    } } }, { storage, templates: () => templates, galleryWorkspace }), true)
    return { gallery: galleryWorkspace, async post(route, data = {}) {
      const path = `/api/zx-visual-workbench/${route}`
      assert.ok(routes.has(path), 'missing gallery route ' + path)
      return (await routes.get(path)(new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(data) }))).json()
    } }
  }
  return { ...reload(), native, reload, templates, DraftAreaError }
}
