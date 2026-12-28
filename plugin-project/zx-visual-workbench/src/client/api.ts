import type { CanvasResponse } from '../shared/canvasResponse'
import type { TableRef, TableSnapshot, TableSummary } from '../shared/dataCenter'
/**
 * Client API: typed calls to the host persistence routes over plain fetch.
 */

import type { DraftProgress, ProjectMeta, ProjectRevision, WorkbenchDoc } from '../shared/types'
import type { TemplateScope } from '../shared/editing'
import { readWorkbenchReceipt, type WorkbenchReceipt } from './sessionNavigation'

const PREFIX = 'api/zx-visual-workbench'

type Envelope<T> = ({ ok: true } & T) | { ok: false; error: { code: string; message: string } }

async function call<T>(name: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<Envelope<T>> {
  try {
    const response = await fetch(`${PREFIX}/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      ...(signal ? {signal} : {}),
    })
    return await response.json() as Envelope<T>
  } catch (error) {
    return { ok: false, error: { code: 'network', message: error instanceof Error ? error.message : String(error) } }
  }
}

export class ApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface TemplateMeta {
  id: string
  name: string
  description: string
  kind?: TemplateScope
}

interface SavedWorkbench {
  doc: WorkbenchDoc
  receipt: WorkbenchReceipt
}

export interface GalleryWorkspaceState {
  workspace?: { id: string; name: string }
  sessions: { id: string; name: string; updatedAt?: string }[]
  activeSessionId?: string
}

export interface GalleryDraftState {
  latest?: WorkbenchReceipt
  progress?: DraftProgress
  request?: { state: 'running' | 'failed' | 'cancelled' | 'done'; requestId: number; receipt?: WorkbenchReceipt; error?: string; retry?: boolean }
}

function unwrap<T>(envelope: Envelope<T>): T {
  if (!envelope.ok) throw new ApiError(envelope.error.code, envelope.error.message)
  return envelope
}

export const api = {
  async localTables(signal?: AbortSignal) {
    return unwrap(await call<{ tables: TableSummary[] }>('tables-list', { origin: 'local' }, signal)).tables
  },
  async localTable({datasetId, version}: TableRef, signal?: AbortSignal) {
    return unwrap(await call<{ table: TableSnapshot }>('tables-read', { origin: 'local', datasetId, version }, signal)).table
  },
  async keepLocalTable(name: string, rows: Record<string, unknown>[]) {
    return unwrap(await call<{ table: TableSummary }>('local-table-keep', {name, rows})).table
  },
  async removeLocalTable({datasetId, version}: TableRef) {
    unwrap(await call('local-table-remove', {datasetId, version}))
  },
  async galleryCreationSummary(sessionId: string, signal: AbortSignal) {
    return unwrap(await call<{ componentCount: number; templateName?: string }>('gallery-creation-summary', { sessionId }, signal))
  },
  async setGalleryCreation(sessionId: string, components: readonly import('../shared/types').CreationComponent[], templateId?: string): Promise<void> {
    unwrap(await call('gallery-creation-context', { sessionId, components, templateId }))
  },
  async setGalleryCanvas(sessionId: string, canvas: object | undefined, signal: AbortSignal): Promise<string | undefined> {
    return unwrap(await call<{ token?: string }>('gallery-canvas-context', { sessionId, ...canvas }, signal)).token
  },
  async canvasResult(sessionId: string, clientId: string, token: string, after: string | undefined, signal: AbortSignal) {
    return unwrap(await call<{ result?: CanvasResponse }>('canvas-result', { sessionId, clientId, token, after }, signal)).result
  },
  async releaseCanvas(sessionId: string, clientId: string) {
    unwrap(await call('canvas-release', { sessionId, clientId }, AbortSignal.timeout(5_000)))
  },
  async setGalleryDraftTarget(sessionId: string, target: { artifactId: string; revisionId: string; pageId: string } | undefined, signal: AbortSignal): Promise<void> {
    unwrap(await call('gallery-draft-target', { sessionId, ...target }, signal))
  },
  async galleryDraftState(sessionId: string, signal: AbortSignal): Promise<GalleryDraftState> {
    return unwrap(await call<GalleryDraftState>('gallery-draft-state', { sessionId }, signal))
  },
  async refineGalleryDraft(sessionId: string, text: string, lang: 'zh' | 'en', signal: AbortSignal, purpose?: 'description' | 'studio'): Promise<string> {
    return unwrap(await call<{ suggestion: string }>('gallery-draft-refine', { sessionId, text, lang, purpose }, signal)).suggestion
  },
  async retryGalleryDraft(sessionId: string, requestId: number, signal: AbortSignal): Promise<GalleryDraftState> {
    return unwrap(await call<GalleryDraftState>('gallery-draft-retry', { sessionId, requestId }, signal))
  },
  async listGalleryWorkbenches(signal: AbortSignal): Promise<WorkbenchReceipt[]> {
    const { artifacts } = unwrap(await call<{ artifacts: unknown }>('gallery-workbenches-list', {}, signal))
    if (!Array.isArray(artifacts)) throw new ApiError('response', 'Invalid gallery workbench list')
    return artifacts.map(value => readWorkbenchReceipt(value)).filter((receipt): receipt is WorkbenchReceipt => receipt !== undefined)
  },
  async galleryWorkspace(signal?: AbortSignal): Promise<GalleryWorkspaceState> {
    return unwrap(await call<GalleryWorkspaceState>('gallery-workspace-state', {}, signal))
  },
  async openGalleryWorkspace(signal: AbortSignal, legacyName?: string): Promise<GalleryWorkspaceState> {
    return unwrap(await call<GalleryWorkspaceState>('gallery-workspace-open', { name: legacyName }, signal))
  },
  async importData(file: File): Promise<{ rows: Record<string, unknown>[]; fields: string[] }> {
    if (file.size > 4 * 1024 * 1024) throw new ApiError('table-size', '数据文件超过 4 MiB 上限。')
    const bytes = new Uint8Array(await file.arrayBuffer())
    let binary = ''
    for (let offset = 0; offset < bytes.length; offset += 16384) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384))
    }
    return unwrap(await call<{ rows: Record<string, unknown>[]; fields: string[] }>('project-data-import', {
      name: file.name, contents: btoa(binary),
    }))
  },
  async listProjects(excludeTemplateSeeds = false, signal?: AbortSignal): Promise<ProjectMeta[]> {
    return unwrap<{ projects: ProjectMeta[] }>(await call('projects-list', { excludeTemplateSeeds }, signal)).projects
  },
  async getProject(id: string, signal?: AbortSignal): Promise<WorkbenchDoc> {
    return unwrap<{ doc: WorkbenchDoc }>(await call('project-get', { id }, signal)).doc
  },
  async saveProject(doc: WorkbenchDoc, label: string): Promise<ProjectMeta> {
    return unwrap<{ meta: ProjectMeta }>(await call('project-save', { doc, label })).meta
  },
  async deleteProject(id: string): Promise<void> {
    unwrap(await call('project-delete', { id }))
  },
  async duplicateProject(id: string, newId: string, name: string): Promise<WorkbenchDoc> {
    return unwrap<{ doc: WorkbenchDoc }>(await call('project-duplicate', { id, newId, name })).doc
  },
  async listRevisions(id: string): Promise<ProjectRevision[]> {
    return unwrap<{ revisions: ProjectRevision[] }>(await call('revisions-list', { id })).revisions
  },
  async restoreRevision(id: string, revisionId: string): Promise<WorkbenchDoc> {
    return unwrap<{ doc: WorkbenchDoc }>(await call('revisions-restore', { id, revisionId })).doc
  },
  async publish(id: string, version: string): Promise<void> {
    unwrap(await call('publish-create', { id, version }))
  },
  async listPublished(id: string): Promise<{ version: string; doc: WorkbenchDoc }[]> {
    return unwrap<{ published: { version: string; doc: WorkbenchDoc }[] }>(await call('publish-list', { id })).published
  },
  async listTemplates(gallery = false): Promise<TemplateMeta[]> {
    return unwrap<{ templates: TemplateMeta[] }>(await call('templates-list', { gallery })).templates
  },
  async saveTemplate(doc: WorkbenchDoc, name: string, kind: TemplateScope): Promise<TemplateMeta> {
    return unwrap<{ template: TemplateMeta }>(await call('template-save', { doc, name, kind })).template
  },
  async getTemplate(id: string, signal?: AbortSignal): Promise<WorkbenchDoc> {
    return unwrap<{ doc: WorkbenchDoc }>(await call('template-preview', { id }, signal)).doc
  },
  async seedTemplate(id: string): Promise<WorkbenchDoc> {
    return unwrap<{ doc: WorkbenchDoc }>(await call('templates-seed', { id })).doc
  },
  async saveSessionWorkbench(doc: WorkbenchDoc, { sessionId, artifactId, revisionId }: WorkbenchReceipt, fork = false): Promise<SavedWorkbench> {
    return unwrap(await call<SavedWorkbench>(fork ? 'session-artifact-fork' : 'session-artifact-save', { doc, sessionId, artifactId, revisionId }))
  },
  async listSessionWorkbenches(sessionId: string, signal?: AbortSignal): Promise<WorkbenchReceipt[]> {
    const { artifacts } = unwrap(await call<{ artifacts: unknown }>('session-artifacts-list', { sessionId }, signal))
    if (!Array.isArray(artifacts)) throw new ApiError('response', 'Invalid session workbench list')
    return artifacts.map(value => readWorkbenchReceipt(value, sessionId))
      .filter((receipt): receipt is WorkbenchReceipt => receipt !== undefined)
  },
  async exportProject(id: string): Promise<Record<string, string>> {
    return unwrap<{ files: Record<string, string> }>(await call('export-project', { id })).files
  },
}
