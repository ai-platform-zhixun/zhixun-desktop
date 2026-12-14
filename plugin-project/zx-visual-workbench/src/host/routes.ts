import { isRecord } from '../shared/schema'
import { galleryTemplateCategory } from '../shared/galleryTemplates'
/**
 * Host fetch routes for the workbench client: project CRUD, revisions,
 * publishing, template seeding, and React plugin project export.
 */

import type { ProjectMeta, WorkbenchDoc } from '../shared/types'
import { ProjectStore, StoreError } from './projects'
import { readJson, type StorageRoot } from './storage'
import { readDocument, requiredText, type SessionArtifactStore } from './session-artifacts'
import { hasTemplateBlocks, listUserTemplates, readUserTemplate, saveUserTemplate } from './user-templates'
import { importWorkbenchTable } from './session-tables'
import { localTables } from './localTables'
import type { TableReader, TableRef } from '../shared/dataCenter'
import type { ProjectConversationStore } from './project-conversations'
import { latestGalleryDraft, type GalleryWorkspaceStore } from './gallery-workspace'
import { bundledTemplateKind } from './templates'
import type { GalleryRefinementInput } from './draft-refinement'
import { OFFICIAL_EXAMPLE_FILE } from '../shared/officialExamples'
import { readOfficialExampleFile } from './officialExamples'

interface ConnectionFace {
  fetch?: {
    register?(route: {
      path: string
      methods: readonly string[]
      requestBody: 'buffered'
      fetch: (request: Request) => Response | Promise<Response>
    }): () => void | Promise<void>
  }
}

interface EffectScope {
  effect(effect: () => () => void | Promise<void>, hint?: string): unknown
}

export const API_PREFIX = '/api/zx-visual-workbench'

export function reply(value: unknown): Response {
  return Response.json(value, { headers: { 'cache-control': 'no-store' } })
}

export function failure(code: string, message: string): Response {
  return reply({ ok: false, error: { code, message } })
}

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  try {
    const body: unknown = await request.json()
    if (typeof body === 'object' && body !== null && !Array.isArray(body)) return body as Record<string, unknown>
    return failure('zx-visual-workbench/bad-request', 'body is not a JSON object')
  } catch {
    return failure('zx-visual-workbench/bad-request', 'body is not JSON')
  }
}

export interface RouteDeps {
  enterpriseTables?: TableReader
  store: ProjectStore
  storage: StorageRoot
  templates: () => WorkbenchDoc[]
  sessions?: SessionArtifactStore
  projectConversations?: ProjectConversationStore
  galleryWorkspace?: GalleryWorkspaceStore
  maxDocumentBytes?: number
  componentIds?: () => Promise<ReadonlySet<string>>
  refineGalleryBrief?: (sessionId: string, input: GalleryRefinementInput, signal: AbortSignal) => Promise<string>
}

type Handler = (deps: RouteDeps, body: Record<string, unknown>, signal: AbortSignal) => Promise<unknown> | unknown

const HANDLERS: Record<string, Handler> = {}

function handle(name: string, handler: Handler): void {
  HANDLERS[name] = handler
}

async function archivedBoardCutoff(storage: StorageRoot): Promise<number> {
  const archive = await readJson<{ boardsThrough?: string }>(storage, 'gallery-workspace/library-archive.json')
  return Date.parse(archive?.boardsThrough ?? '') || 0
}

handle('projects-list', async (deps, body) => {
  const projects = await deps.store.list()
  if (body.excludeTemplateSeeds !== true) return { ok: true, projects }
  const cutoff = await archivedBoardCutoff(deps.storage)
  const realProjects = await Promise.all(projects.map(async project => {
    if (!project.studioTemplate && (project.studioKind === undefined || project.studioKind === 'board') && Date.parse(project.updatedAt) <= cutoff) return undefined
    if (project.revisionCount !== 1 || !project.id.startsWith('template-')) return project
    const [revision] = await deps.store.revisions(project.id)
    return revision?.label === 'seeded from template' ? undefined : project
  }))
  return { ok: true, projects: realProjects.filter(project => project !== undefined) }
})

handle('project-get', async (deps, body) => {
  const id = String(body['id'] ?? '')
  const doc = await deps.store.get(id)
  return doc === undefined ? { ok: false, error: { code: 'not-found', message: `project ${id} not found` } } : { ok: true, doc }
})

handle('project-save', async (deps, body) => {
  const doc = body['doc'] as WorkbenchDoc | undefined
  if (doc === undefined || typeof doc.id !== 'string' || doc.id === '') {
    return { ok: false, error: { code: 'bad-request', message: 'doc with id is required' } }
  }
  const label = typeof body['label'] === 'string' ? body['label'] : 'manual save'
  const meta = await deps.store.save(doc, label)
  return { ok: true, meta }
})

handle('project-delete', async (deps, body) => {
  await deps.store.remove(String(body['id'] ?? ''))
  return { ok: true }
})

handle('project-duplicate', async (deps, body) => {
  const id = String(body['id'] ?? '')
  const newId = String(body['newId'] ?? '')
  const name = typeof body['name'] === 'string' ? body['name'] : '副本'
  const doc = await deps.store.duplicate(id, newId, name)
  return doc === undefined ? { ok: false, error: { code: 'not-found', message: `project ${id} not found` } } : { ok: true, doc }
})

handle('revisions-list', async (deps, body) => {
  return { ok: true, revisions: await deps.store.revisions(String(body['id'] ?? '')) }
})

handle('revisions-restore', async (deps, body) => {
  const doc = await deps.store.restore(String(body['id'] ?? ''), String(body['revisionId'] ?? ''))
  return doc === undefined ? { ok: false, error: { code: 'not-found', message: 'revision not found' } } : { ok: true, doc }
})

handle('publish-create', async (deps, body) => {
  return { ok: true, result: await deps.store.publish(String(body['id'] ?? ''), String(body['version'] ?? '1.0.0')) }
})

handle('publish-list', async (deps, body) => {
  return { ok: true, published: await deps.store.published(String(body['id'] ?? '')) }
})

function usableTemplateFactory(componentIds?: ReadonlySet<string>) {
  return (doc: WorkbenchDoc | undefined): doc is WorkbenchDoc => hasTemplateBlocks(doc)
    && (!componentIds || doc.pages.every(page => page.blocks.every(block => componentIds.has(block.componentId))))
}

handle('templates-list', async (deps, body) => {
  const usable = usableTemplateFactory(await deps.componentIds?.())
  const bundled = deps.templates().filter(usable).map(doc => ({ id: doc.id, name: doc.name, description: doc.description, kind: bundledTemplateKind(doc.id) }))
  const templates = [...bundled, ...await listUserTemplates(deps.storage, usable)]
  return { ok: true, templates: body.gallery === true
    ? templates.filter(item => item.kind === 'workbench' && galleryTemplateCategory(item.id))
    : templates }
})

handle('template-save', async (deps, body) => {
  const kind = body['kind']
  if (kind !== 'group' && kind !== 'workbench') throw new StoreError('bad-request', '请选择组件组或工作台模板。')
  const template = await saveUserTemplate(deps.storage, readDocument(body['doc']), requiredText(body['name'], '模板名称'), kind, deps.maxDocumentBytes ?? 4 * 1024 * 1024)
  return { ok: true, template }
})

async function requireUsableTemplate(deps: RouteDeps, id: string): Promise<WorkbenchDoc> {
  const doc = deps.templates().find(item => item.id === id) ?? await readUserTemplate(deps.storage, id)
  if (!usableTemplateFactory(await deps.componentIds?.())(doc)) throw new StoreError('not-found', '此模板缺少可用画布。')
  return doc
}

handle('template-preview', async (deps, body) => ({
  ok: true, doc: await requireUsableTemplate(deps, requiredText(body.id, '模板 ID')),
}))

handle('templates-seed', async (deps, body) => {
  const id = String(body['id'] ?? '')
  const template = deps.templates().find(doc => doc.id === id)
  if (template !== undefined) {
    await deps.store.seedTemplate(template)
    return { ok: true, doc: template }
  }
  const doc = await readUserTemplate(deps.storage, id)
  return doc === undefined ? { ok: false, error: { code: 'not-found', message: 'template not found' } } : { ok: true, doc }
})

handle('project-data-import', (_deps, body) => ({
  ok: true,
  ...importWorkbenchTable(requiredText(body['name'], '文件名'), body['contents']),
}))

function tableReader(deps: RouteDeps, origin: unknown): TableReader {
  if (origin === 'local') return localTables(deps.storage)
  if (origin === 'enterprise' && deps.enterpriseTables) return deps.enterpriseTables
  throw new StoreError('table-unavailable', '数据来源不可用。')
}

function tableRef(body: Record<string, unknown>): TableRef {
  return { datasetId: requiredText(body.datasetId, '数据集'), version: requiredText(body.version, '数据版本') }
}

handle('tables-list', async (deps, body, signal) => ({
  ok: true, tables: await tableReader(deps, body.origin).list(signal),
}))
handle('tables-read', async (deps, body, signal) => ({
  ok: true, table: await tableReader(deps, body.origin).read(tableRef(body), signal),
}))
handle('local-table-keep', async (deps, body) => ({
  ok: true, table: await localTables(deps.storage).keep(requiredText(body.name, '表格名称', 255), body.rows),
}))
handle('local-table-remove', async (deps, body) => {
  await localTables(deps.storage).remove(tableRef(body))
  return { ok: true }
})

function sessionStore(deps: RouteDeps): SessionArtifactStore {
  if (deps.sessions === undefined) throw new StoreError('unavailable', '会话成果存储暂不可用。')
  return deps.sessions
}

function optionalRevision(body: Record<string, unknown>): string | undefined {
  return body['revisionId'] === undefined ? undefined : requiredText(body['revisionId'], 'revisionId')
}

// Exact Fetch routes run only for the authenticated desktop owner. The store
// still requires the persisted session owner for every artifact operation.
handle('session-artifact-get', async (deps, body) => {
  const sessionId = requiredText(body['sessionId'], 'sessionId')
  const result = sessionStore(deps).get(sessionId, requiredText(body['artifactId'], 'artifactId'), optionalRevision(body))
  const binding = await deps.projectConversations?.findBySession(sessionId)
  const gallerySession = binding === undefined && await deps.galleryWorkspace?.containsSession(sessionId) === true
  return { ok: true, ...result, ...(binding === undefined ? { gallerySession } : { projectId: binding.projectId }) }
})

handle('session-artifact-save', async (deps, body, signal) => ({
  ok: true,
  ...await sessionStore(deps).save(requiredText(body['sessionId'], 'sessionId'), requiredText(body['artifactId'], 'artifactId'), optionalRevision(body), readDocument(body['doc']), signal),
}))

handle('session-artifact-fork', async (deps, body, signal) => {
  const store = sessionStore(deps)
  const sessionId = requiredText(body['sessionId'], 'sessionId')
  store.get(sessionId, requiredText(body['artifactId'], 'artifactId'), requiredText(body['revisionId'], 'revisionId'))
  return { ok: true, ...await store.create(sessionId, readDocument(body['doc']), signal) }
})

handle('session-artifacts-list', (deps, body) => ({
  ok: true,
  artifacts: sessionStore(deps).list(requiredText(body['sessionId'], 'sessionId')),
}))

function galleryStore(deps: RouteDeps): GalleryWorkspaceStore {
  if (deps.galleryWorkspace === undefined) throw new StoreError('unavailable', '数图工作区服务暂不可用。')
  return deps.galleryWorkspace
}

handle('gallery-workspace-state', async (deps, _body, signal) => ({
  ok: true, ...await galleryStore(deps).state(signal),
}))

handle('gallery-workspace-open', async (deps, body, signal) => ({
  ok: true, ...await galleryStore(deps).open(body['name'] === undefined ? undefined : requiredText(body['name'], '会话名称', 100), signal),
}))

handle('gallery-session-create', async (deps, body, signal) => ({
  ok: true, ...await galleryStore(deps).createSession(body['name'] === undefined ? undefined : requiredText(body['name'], '会话名称', 100), signal),
}))

handle('gallery-session-select', async (deps, body, signal) => ({
  ok: true, ...await galleryStore(deps).selectSession(requiredText(body['sessionId'], '会话 ID'), signal),
}))

handle('gallery-creation-summary', async (deps, body) => {
  const store = galleryStore(deps)
  const id = requiredText(body.sessionId, '会话 ID')
  if (!await store.containsSession(id)) throw new StoreError('not-found', '该会话不属于数图工作区。')
  await store.loadCreation(id)
  return { ok: true, componentCount: store.creationFor(id).length, templateName: store.creationTemplateFor(id)?.name }
})

handle('gallery-creation-context', async (deps, body) => {
  const template = body.templateId === undefined ? undefined : await requireUsableTemplate(deps, requiredText(body.templateId, '模板 ID'))
  const useSample = template?.dataSources.length && template.dataSources.every(source =>
    source.classification === 'sample' && source.dataset?.status === 'sample')
  const structure: WorkbenchDoc | undefined = template && (useSample ? template : {
    ...template, pages: template.pages.map(page => ({
      ...page,
      filters: page.filters.map(({ id, label, field }) => ({ id, label, field, options: [] })),
      blocks: page.blocks.map(({ binding, ...block }) => ({ ...block, binding: {
        sourceId: binding.sourceId, mapping: binding.mapping, pending: true,
        transforms: binding.transforms.filter(step => step.op !== 'filter' && step.op !== 'fill'),
      } })),
    })),
    dataSources: template.dataSources.map((source, index) => ({
      id: source.id, name: `待绑定数据 ${index + 1}`, kind: 'inline', rows: [], classification: 'pending',
      fields: source.fields ?? [...new Set(source.rows.flatMap(row => Object.keys(row)))],
    })),
  })
  await galleryStore(deps).setCreation(requiredText(body.sessionId, '会话 ID'), body.components, structure)
  return { ok: true }
})

handle('gallery-workbenches-list', async (deps, _body, signal) => {
  const gallery = await galleryStore(deps).state(signal)
  const store = sessionStore(deps)
  const cutoff = await archivedBoardCutoff(deps.storage)
  const artifacts = gallery.sessions.flatMap(session => store.list(session.id))
    .filter(receipt => !(Date.parse(receipt.updatedAt) <= cutoff))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  return { ok: true, artifacts }
})

handle('gallery-draft-target', async (deps, body, signal) => {
  const sessionId = requiredText(body.sessionId, '会话 ID')
  const gallery = galleryStore(deps)
  signal.throwIfAborted()
  if (body.artifactId === undefined) {
    await gallery.setDraftTarget(sessionId, undefined, signal)
    return { ok: true }
  }
  const { doc, receipt } = sessionStore(deps).get(sessionId, requiredText(body.artifactId, '成果 ID'), requiredText(body.revisionId, '版本 ID'))
  const page = doc.pages.find(item => item.id === body.pageId)
  if (!page || doc.dataSources.some(source => source.rows.length > 0)) throw new StoreError('not-found', '此页面不是可修改的样式草稿。')
  await gallery.setDraftTarget(sessionId, { artifactId: receipt.artifactId, revisionId: receipt.revisionId, pageId: page.id }, signal)
  return { ok: true }
})

handle('gallery-draft-refine', async (deps, body, signal) => {
  const sessionId = requiredText(body.sessionId, '会话 ID')
  const gallery = galleryStore(deps)
  if (!await gallery.containsSession(sessionId) || gallery.canvasFor(sessionId)) {
    throw new StoreError('not-found', '该会话没有处于数图草稿阶段。')
  }
  if (!deps.refineGalleryBrief) throw new StoreError('unavailable', 'AI 构图建议暂不可用。')
  if (typeof body.text !== 'string' || body.text.length > 6000 || body.lang !== 'zh' && body.lang !== 'en') {
    throw new StoreError('bad-request', '请提供有效的展示需求和语言。')
  }
  await gallery.loadCreation(sessionId)
  signal.throwIfAborted()
  const template = gallery.creationTemplateFor(sessionId)?.name
  const target = gallery.draftTargetFor(sessionId)
  const page = target && sessionStore(deps).get(sessionId, target.artifactId, target.revisionId).doc.pages
    .find(entry => entry.id === target.pageId)
  const input: GalleryRefinementInput = { text: body.text, lang: body.lang, componentIds: gallery.creationFor(sessionId).map(component => component.id),
    ...(body.purpose === 'description' || body.purpose === 'studio' ? { purpose:body.purpose } : {}),
    ...(template ? { template } : {}),
    ...(page ? { currentCards: page.blocks.slice(0, 24).map(({ title, componentId }) => ({
      componentId, ...(title !== undefined ? { title } : {}),
    })) } : {}) }
  return { ok: true, suggestion: await deps.refineGalleryBrief(sessionId, input, signal) }
})

handle('gallery-draft-state', async (deps, body) => {
  const sessionId = requiredText(body.sessionId, '会话 ID')
  const gallery = galleryStore(deps)
  if (!await gallery.containsSession(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
  return { ok: true, latest: latestGalleryDraft(sessionStore(deps), sessionId)?.receipt, request: gallery.draftStatus(sessionId),
    progress: gallery.draftProgress(sessionId) }
})

handle('gallery-draft-retry', async (deps, body, signal) => {
  const sessionId = requiredText(body.sessionId, '会话 ID')
  const gallery = galleryStore(deps)
  if (!await gallery.containsSession(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
  const requestId = body.requestId
  if (typeof requestId !== 'number' || !Number.isSafeInteger(requestId) || requestId < 1) throw new StoreError('bad-request', '草稿请求 ID 无效。')
  await gallery.retryDraft(sessionId, requestId, signal)
  return { ok: true, latest: latestGalleryDraft(sessionStore(deps), sessionId)?.receipt, request: gallery.draftStatus(sessionId),
    progress: gallery.draftProgress(sessionId) }
})

handle('gallery-canvas-context', async (deps, body, signal) => {
  const sessionId = requiredText(body.sessionId, '会话 ID')
  const gallery = galleryStore(deps)
  if (body.artifactId === undefined) {
    await gallery.setCanvas(sessionId, undefined, signal)
    deps.projectConversations?.canvas.release(sessionId)
    return { ok: true }
  }
  const { doc: saved, receipt } = sessionStore(deps).get(sessionId, requiredText(body.artifactId, '成果 ID'), requiredText(body.revisionId, '版本 ID'))
  const snapshot = body.snapshot === undefined ? undefined : deps.projectConversations?.canvas.prepare(sessionId, receipt.artifactId,
    receipt.revisionId, requiredText(body.pageId, '页面 ID'), body.selectedBlockIds, body.snapshot, deps.maxDocumentBytes ?? 4 * 1024 * 1024)
  const doc = snapshot?.doc ?? saved
  const page = doc.pages.find(item => item.id === body.pageId)
  if (!page) throw new StoreError('not-found', '此版本没有指定页面。请先保存画布。')
  const ids = new Set(Array.isArray(body.selectedBlockIds) ? body.selectedBlockIds.slice(0, 60) : [])
  await gallery.setCanvas(sessionId, {
    artifactId: receipt.artifactId, revisionId: receipt.revisionId, pageId: page.id,
    selectedBlockIds: page.blocks.filter(block => ids.has(block.id)).map(block => block.id),
    blocks: page.blocks.slice(0, 60).map(block => ({ id: block.id, componentId: block.componentId,
      ...(block.title !== undefined ? { title: block.title.slice(0, 200) } : {}),
      sourceId: block.binding.sourceId, mapping: block.binding.mapping })),
    sources: doc.dataSources.slice(0, 24).map(source => ({ id: source.id, name: source.name,
      fields: (source.fields ?? Object.keys(source.rows[0] ?? {})).slice(0, 128) })),
  }, signal)
  if (!snapshot) deps.projectConversations?.canvas.release(sessionId)
  const token = snapshot?.commit(() => sessionStore(deps).currentRevision(sessionId, receipt.artifactId) === receipt.revisionId)
  return { ok: true, token }
})

handle('canvas-result', async (deps, body, signal) => {
  const canvas = deps.projectConversations?.canvas
  if (!canvas) throw new StoreError('unavailable', '画布会话服务暂不可用。')
  const result = await canvas.result(requiredText(body.sessionId, '会话 ID'), requiredText(body.clientId, '编辑器标识'),
    requiredText(body.token, '画布标识'), body.after, signal)
  return { ok: true, result }
})

handle('canvas-release', async (deps, body, signal) => {
  const sessionId = requiredText(body.sessionId, '会话 ID')
  if (deps.projectConversations?.canvas.release(sessionId, requiredText(body.clientId, '编辑器标识')) && deps.galleryWorkspace?.canvasFor(sessionId)) {
    await deps.galleryWorkspace.setCanvas(sessionId, undefined, signal)
  }
  return { ok: true }
})

handle('project-conversation-open', async (deps, body) => {
  const service = deps.projectConversations
  if (service === undefined) throw new StoreError('unavailable', '智询项目会话服务暂不可用。')
  const id = requiredText(body['projectId'], '项目 ID')
  const binding = await service.open(id, body.studioDraft === true)
  if (body['context'] !== undefined) await service.setContext(id, binding.sessionId, body['context'])
  return { ok: true, binding }
})

handle('project-conversation-context', async (deps, body) => {
  const service = deps.projectConversations
  if (service === undefined) throw new StoreError('unavailable', '智询项目会话服务暂不可用。')
  const id = requiredText(body.projectId, '项目 ID')
  const sessionId = requiredText(body.sessionId, '会话 ID')
  const context = body.context
  if (!isRecord(context)) throw new StoreError('bad-request', '工作台上下文格式无效。')
  await service.setContext(id, sessionId, context)
  const snapshot = body.snapshot === undefined ? undefined : service.canvas.prepare(sessionId, id, 'project',
    requiredText(context.pageId, '页面 ID'), context.selectedBlockIds, body.snapshot, deps.maxDocumentBytes ?? 4 * 1024 * 1024)
  return { ok: true, token: snapshot?.commit() }
})

handle('export-project', async (deps, body) => {
  const id = String(body['id'] ?? '')
  const doc = await deps.store.get(id)
  if (doc === undefined) return { ok: false, error: { code: 'not-found', message: `project ${id} not found` } }
  return { ok: true, files: buildExportFiles(doc) }
})

/** Generates a standalone React plugin project file map from a workbench document. */
export function buildExportFiles(doc: WorkbenchDoc): Record<string, string> {
  return {
    'package.json': `${JSON.stringify({
      name: `zx-workbench-${doc.id.replace(/[^a-z0-9-]/giu, '-')}`,
      version: doc.version,
      type: 'module',
      main: './dist/index.js',
      exports: { '.': './dist/index.js', './client': './dist/client.js' },
      scripts: { build: 'node scripts/build.mjs' },
      peerDependencies: { react: '18.3.1', 'react-dom': '18.3.1' },
      dsh: { bundle: { patch: './cordis.patch.yml' }, client: { platform: 'web', inject: [] } },
    }, null, 2)}\n`,
    'cordis.patch.yml': `- insert:\n    - id: zx-workbench-${doc.id.replace(/[^a-z0-9-]/giu, '-')}\n      name: zx-workbench-${doc.id.replace(/[^a-z0-9-]/giu, '-')}\n      config: {}\n`,
    'workbench.json': `${JSON.stringify(doc, null, 2)}\n`,
    'README.md': `# ${doc.name}\n\n${doc.description}\n\n由数图工作台导出的 React 插件工程。组件渲染依赖 zx-visual-workbench 组件库，\n构建时通过 \`zx-visual-workbench/client\` 注册表解析组件。\n`,
  }
}

type BoundHandler = (body: Record<string, unknown>, signal: AbortSignal) => Promise<unknown> | unknown

function bind(deps: RouteDeps, name: string): BoundHandler | undefined {
  const handler = HANDLERS[name]
  if (handler === undefined) return undefined
  return (body, signal) => handler(deps, body, signal)
}

export function mountRoutes(scope: EffectScope, connection: ConnectionFace | undefined, deps: RouteDeps): boolean {
  const register = connection?.fetch?.register
  if (typeof register !== 'function') return false
  try {
    scope.effect(() => register({ path: `${API_PREFIX}/${OFFICIAL_EXAMPLE_FILE}`, methods: ['GET'],
      requestBody: 'buffered', fetch: readOfficialExampleFile }), 'zx-visual-workbench packaged examples')
  } catch {
    return false
  }
  for (const name of Object.keys(HANDLERS)) {
    const handler = bind(deps, name)
    if (handler === undefined) continue
    const path = `${API_PREFIX}/${name}`
    try {
      scope.effect(() => register({
        path,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async request => {
          const body = await readBody(request)
          if (body instanceof Response) return body
          try {
            return reply(await handler(body, request.signal))
          } catch (error) {
            if (error instanceof StoreError) return failure(`zx-visual-workbench/${error.code}`, error.message)
            return failure('zx-visual-workbench/internal', error instanceof Error ? error.message : String(error))
          }
        },
      }), `zx-visual-workbench route ${name}`)
    } catch {
      return false
    }
  }
  return true
}

export type { ProjectMeta }
