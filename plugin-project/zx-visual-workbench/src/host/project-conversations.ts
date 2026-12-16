import { CanvasSessions } from './canvas-sessions'
import { createHash } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import type { ProjectCanvasContext, ProjectConversationBinding } from '../shared/project-conversation'
import { isRecord } from '../shared/schema'
import type { DataSource, WorkbenchDoc } from '../shared/types'
import { StoreError } from './projects'
import { requiredText } from './session-artifacts'
import { readJson, writeJson, type StorageRoot } from './storage'

const SESSION_PREFIX = 'session-vw-'
const KEY_PATTERN = /^[0-9a-f]{32}$/u

function projectKey(id: string): string {
  return createHash('sha256').update(id).digest('hex').slice(0, 32)
}

function bindingPath(key: string): string {
  return `project-conversations/${key}/binding.json`
}

interface NativeProjectWorkspace {
  id: string
  attach(sessionId: string): Promise<void>
}

export interface NativeProjectConversations {
  workspace(path: string, name: string): Promise<NativeProjectWorkspace>
  hasSession(sessionId: string, path: string): Promise<boolean>
  createSession(sessionId: string, workspaceId: string): Promise<string>
}

interface ProjectDocuments {
  get(projectId: string): Promise<WorkbenchDoc | undefined>
}

function bounded(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 160) : ''
}

function fieldsOf(source: DataSource): string[] {
  const fields = new Set(source.fields ?? [])
  for (const row of source.rows) {
    for (const field of Object.keys(row)) fields.add(field)
    if (fields.size >= 128) break
  }
  return [...fields].slice(0, 128)
}

function parseContext(input: unknown): ProjectCanvasContext {
  if (!isRecord(input) || !Array.isArray(input.sources)) throw new StoreError('bad-request', '工作台上下文格式无效。')
  const sources = input.sources.slice(0, 24).filter(isRecord).map(source => ({
    id: bounded(source.id), name: bounded(source.name),
    fields: Array.isArray(source.fields) ? source.fields.slice(0, 128).map(bounded).filter(Boolean) : [],
  })).filter(source => source.id !== '')
  return {
    pageId: bounded(input.pageId), pageName: bounded(input.pageName), selectedComponentId: bounded(input.selectedComponentId),
    componentIds: Array.isArray(input.componentIds) ? input.componentIds.slice(0, 24).map(bounded).filter(Boolean) : [],
    selectedBlockIds: Array.isArray(input.selectedBlockIds) ? input.selectedBlockIds.slice(0, 60).map(bounded).filter(Boolean) : [],
    blocks: Array.isArray(input.blocks) ? input.blocks.slice(0, 60).filter(isRecord).map(block => ({
      id: bounded(block.id), componentId: bounded(block.componentId), title: bounded(block.title),
    })).filter(block => block.id && block.componentId) : [],
    sources,
  }
}

/** Own the mapping before creating the native Session so failed creation can retry the same identity. */
export class ProjectConversationStore {
  readonly canvas = new CanvasSessions()
  private readonly opens = new Map<string, Promise<ProjectConversationBinding>>()
  private readonly contexts = new Map<string, string>()

  constructor(private readonly storage: StorageRoot, private readonly projects: ProjectDocuments, private readonly native: NativeProjectConversations) {}

  open(projectId: string, studioDraft = false): Promise<ProjectConversationBinding> {
    const active = this.opens.get(projectId)
    if (active !== undefined) return active
    const opened = this.ensure(projectId, studioDraft).finally(() => { this.opens.delete(projectId) })
    this.opens.set(projectId, opened)
    return opened
  }

  async findBySession(sessionId: string): Promise<ProjectConversationBinding | undefined> {
    if (!sessionId.startsWith(SESSION_PREFIX)) return undefined
    const key = sessionId.slice(SESSION_PREFIX.length)
    if (!KEY_PATTERN.test(key)) return undefined
    const binding = await readJson<ProjectConversationBinding>(this.storage, bindingPath(key))
    return binding?.sessionId === sessionId && typeof binding.projectId === 'string'
      && typeof binding.workspaceId === 'string' && projectKey(binding.projectId) === key ? binding : undefined
  }

  async setContext(projectId: string, sessionId: string, raw: unknown): Promise<void> {
    const binding = await this.findBySession(sessionId)
    if (binding?.projectId !== projectId) throw new StoreError('not-found', '该会话未绑定到此工作台项目。')
    this.contexts.set(sessionId, JSON.stringify(parseContext(raw)))
  }

  contextFor(sessionId: string): string {
    return this.contexts.get(sessionId) ?? ''
  }

  async readProjectSource(sessionId: string, sourceId: string): Promise<{ projectId: string; rows: DataSource['rows'] }> {
    const binding = await this.findBySession(sessionId)
    if (binding === undefined) throw new StoreError('not-found', '该会话未绑定工作台项目。')
    const project = await this.projects.get(binding.projectId)
    const data = project?.dataSources.find(source => source.id === sourceId)
    if (data === undefined) throw new StoreError('not-found', '该工作台项目中没有指定的已保存数据源。')
    return { projectId: binding.projectId, rows: data.rows }
  }

  private async ensure(projectId: string, studioDraft: boolean): Promise<ProjectConversationBinding> {
    requiredText(projectId, '项目 ID')
    const doc = await this.projects.get(projectId)
    if (doc === undefined && !(studioDraft && /^wb-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu.test(projectId))) {
      throw new StoreError('not-found', '请先保存此工作台项目，再打开专属对话。')
    }
    const key = projectKey(projectId)
    const sessionId = `${SESSION_PREFIX}${key}`
    const directory = this.storage.resolve(`project-conversations/${key}/workspace`)
    const prior = await this.findBySession(sessionId)
    if (prior !== undefined && prior.projectId !== projectId) throw new StoreError('conflict', '此工作台的会话归属冲突。')
    const existing = await this.native.hasSession(sessionId, directory)
    if (existing && prior === undefined) throw new StoreError('conflict', '原生会话 ID 已由其他会话占用。')
    await mkdir(directory, { recursive: true })
    const workspace = await this.native.workspace(directory, doc?.name ?? 'AI 制图')
    const binding = { projectId, sessionId, workspaceId: workspace.id }
    if (prior?.workspaceId !== workspace.id) await writeJson(this.storage, bindingPath(key), binding)
    if (doc && !this.contexts.has(sessionId)) {
      const page = doc.pages?.[0]
      this.contexts.set(sessionId, JSON.stringify(parseContext({
        pageId: page?.id, pageName: page?.name, componentIds: page?.blocks.map(block => block.componentId), blocks: page?.blocks,
        sources: doc.dataSources.map(source => ({ id: source.id, name: source.name, fields: fieldsOf(source) })),
      })))
    }
    if (existing) await workspace.attach(sessionId)
    else if (await this.native.createSession(sessionId, workspace.id) !== sessionId) throw new StoreError('conflict', '宿主未能恢复该项目的固定会话。')
    return binding
  }
}
