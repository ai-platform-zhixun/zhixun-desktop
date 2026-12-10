import { createHash, randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { StoreError } from './projects'
import { isRecord } from '../shared/schema'
import type { SessionCanvasContext } from '../shared/project-conversation'
import type { CreationComponent, WorkbenchDoc } from '../shared/types'
import { readJson, writeJson, type StorageRoot } from './storage'

const WORKSPACE_NAME = '数图工作区'
const RECORD_PATH = 'gallery-workspace/binding.json'
const WORKSPACE_PATH = 'gallery-workspace/workspace'

export interface GallerySession {
  id: string
  name: string
  updatedAt?: string
}

export interface GalleryWorkspaceState {
  workspace?: { id: string; name: string }
  sessions: GallerySession[]
  activeSessionId?: string
}

export interface NativeGalleryWorkspace {
  readonly id: string
  readonly name: string
  readonly sessionIds: readonly string[]
}

export interface NativeGalleryConversations {
  findWorkspace(id: string, path: string): Promise<NativeGalleryWorkspace | undefined>
  createWorkspace(path: string, name: string): Promise<NativeGalleryWorkspace>
  createOrRecoverSession(workspace: NativeGalleryWorkspace, sessionId: string, name?: string): Promise<void>
  listSessions(workspace: NativeGalleryWorkspace, signal: AbortSignal): Promise<GallerySession[]>
}

interface GalleryBinding {
  workspaceId: string
  activeSessionId?: string
  pending?: { id: string; name?: string }
  names?: Record<string, string>
}

export function sameHostPath(left: string, right: string): boolean {
  const pathKey = (path: string) => process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path)
  return pathKey(left) === pathKey(right)
}

/** The registry owns membership and titles; this binding records the selected native workspace and active Session. */
export class GalleryWorkspaceStore {
  private operation: Promise<unknown> = Promise.resolve()
  private readonly canvas = new Map<string, SessionCanvasContext>()
  private readonly creation = new Map<string, { components: CreationComponent[]; template?: WorkbenchDoc }>()

  constructor(private readonly storage: StorageRoot, private readonly native: NativeGalleryConversations) {}

  async state(signal: AbortSignal): Promise<GalleryWorkspaceState> {
    const binding = await this.getBinding()
    const workspace = binding === undefined ? undefined : await this.findWorkspace(binding)
    return binding === undefined || workspace === undefined ? { sessions: [] } : this.snapshot(binding, workspace, signal)
  }

  open(name: string | undefined, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      let binding = await this.getBinding()
      let workspace = binding === undefined ? undefined : await this.findWorkspace(binding)
      if (workspace === undefined || binding === undefined) {
        const path = this.storage.resolve(WORKSPACE_PATH)
        await mkdir(path, { recursive: true })
        workspace = await this.native.createWorkspace(path, WORKSPACE_NAME)
        binding = { ...binding, workspaceId: workspace.id }
        await this.persist(binding)
      }
      if (binding.pending !== undefined) binding = await this.finishPending(binding, workspace)
      const current = await this.snapshot(binding, workspace, signal)
      if (name === undefined || current.sessions.length > 0) return current
      return this.addSession(binding, workspace, name, signal)
    })
  }

  createSession(name: string | undefined, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      const { binding, workspace } = await this.requireWorkspace()
      if (binding.pending !== undefined) return this.snapshot(await this.finishPending(binding, workspace), workspace, signal)
      return this.addSession(binding, workspace, name, signal)
    })
  }

  selectSession(sessionId: string, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    return this.queue(async () => {
      const { binding, workspace } = await this.requireWorkspace()
      const current = await this.snapshot(binding, workspace, signal)
      if (!current.sessions.some(session => session.id === sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
      if (binding.activeSessionId !== sessionId) await this.persist({ ...binding, activeSessionId: sessionId })
      return { ...current, activeSessionId: sessionId }
    })
  }

  async ownsSessionDirectory(cwd: string | undefined): Promise<boolean> {
    if (cwd === undefined || !sameHostPath(cwd, this.storage.resolve(WORKSPACE_PATH))) return false
    const binding = await this.getBinding()
    // The native Agent starts before the registry records its workspace membership.
    return binding !== undefined && await this.findWorkspace(binding) !== undefined
  }

  /** Stores the explicitly selected component variants for a native gallery session. */
  async setCreation(sessionId: string, input: unknown, template?: WorkbenchDoc): Promise<void> {
    const { workspace } = await this.requireWorkspace()
    if (!workspace.sessionIds.includes(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
    if (!Array.isArray(input) || input.length > 12) throw new StoreError('bad-request', '最多选择 12 个组件。')
    const picks: CreationComponent[] = input.map(entry => {
      if (!isRecord(entry) || typeof entry.id !== 'string' || !/^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+$/u.test(entry.id) || entry.id.length > 100) {
        throw new StoreError('bad-request', '组件选择格式有误。')
      }
      const props = isRecord(entry.props) ? Object.fromEntries(Object.entries(entry.props).slice(0, 24).filter(([key, value]) =>
        /^[a-z][a-z0-9]{0,48}$/iu.test(key) && (typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)
          || typeof value === 'string' && value.length <= 120))) as CreationComponent['props'] : undefined
      return { id: entry.id, ...(props ? { props } : {}) }
    })
    const context = { components: picks, ...(template ? { template } : {}) }
    await writeJson(this.storage, this.creationPath(sessionId), context)
    this.creation.set(sessionId, context)
  }

  async containsSession(sessionId: string): Promise<boolean> {
    const binding = await this.getBinding()
    if (!binding) return false
    return (await this.findWorkspace(binding))?.sessionIds.includes(sessionId) === true
  }

  async setCanvas(sessionId: string, context: SessionCanvasContext | undefined): Promise<void> {
    const { workspace } = await this.requireWorkspace()
    if (!workspace.sessionIds.includes(sessionId)) throw new StoreError('not-found', '该会话不属于数图工作区。')
    if (context) this.canvas.set(sessionId, context)
    else this.canvas.delete(sessionId)
  }

  canvasFor(sessionId: string): SessionCanvasContext | undefined {
    return this.canvas.get(sessionId)
  }

  /** Restores selections written by the gallery before the Agent starts. */
  async loadCreation(sessionId: string): Promise<void> {
    if (this.creation.has(sessionId)) return
    const context = await readJson<CreationComponent[] | { components: CreationComponent[]; template?: WorkbenchDoc }>(this.storage, this.creationPath(sessionId))
    if (this.creation.has(sessionId) || context === undefined) return
    if (Array.isArray(context)) this.creation.set(sessionId, { components: context })
    else if (Array.isArray(context.components)) this.creation.set(sessionId, context)
  }

  creationFor(sessionId: string): readonly CreationComponent[] {
    return this.creation.get(sessionId)?.components ?? []
  }

  creationTemplateFor(sessionId: string): WorkbenchDoc | undefined {
    return this.creation.get(sessionId)?.template
  }

  private creationPath(sessionId: string): string {
    return `gallery-workspace/creation/${createHash('sha256').update(sessionId).digest('hex')}.json`
  }

  private queue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.operation.then(operation)
    this.operation = next.catch(() => {})
    return next
  }

  private getBinding(): Promise<GalleryBinding | undefined> {
    return readJson<GalleryBinding>(this.storage, RECORD_PATH)
  }

  private persist(binding: GalleryBinding): Promise<void> {
    return writeJson(this.storage, RECORD_PATH, binding)
  }

  private findWorkspace(binding: GalleryBinding): Promise<NativeGalleryWorkspace | undefined> {
    return this.native.findWorkspace(binding.workspaceId, this.storage.resolve(WORKSPACE_PATH))
  }

  private async requireWorkspace(): Promise<{ binding: GalleryBinding; workspace: NativeGalleryWorkspace }> {
    const binding = await this.getBinding()
    const workspace = binding === undefined ? undefined : await this.findWorkspace(binding)
    if (binding === undefined || workspace === undefined) throw new StoreError('not-found', '请先创建数图工作区。')
    return { binding, workspace }
  }

  private async addSession(binding: GalleryBinding, workspace: NativeGalleryWorkspace, name: string | undefined, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    const pending = { id: `session-vw-gallery-${randomUUID()}`, ...(name === undefined ? {} : { name }) }
    const next = { ...binding, pending }
    await this.persist(next)
    return this.snapshot(await this.finishPending(next, workspace), workspace, signal)
  }

  private async finishPending(binding: GalleryBinding, workspace: NativeGalleryWorkspace): Promise<GalleryBinding> {
    const { pending, ...record } = binding
    if (pending === undefined) return binding
    await this.native.createOrRecoverSession(workspace, pending.id, pending.name)
    const completed = {
      ...record, activeSessionId: pending.id,
      ...(pending.name === undefined ? {} : { names: { ...record.names, [pending.id]: pending.name } }),
    }
    await this.persist(completed)
    return completed
  }

  private async snapshot(binding: GalleryBinding, workspace: NativeGalleryWorkspace, signal: AbortSignal): Promise<GalleryWorkspaceState> {
    const members = new Set(workspace.sessionIds)
    const sessions = (await this.native.listSessions(workspace, signal))
      .filter(session => members.has(session.id) && session.id !== binding.pending?.id)
      .map(session => ({ ...session, name: session.name || binding.names?.[session.id] || '' }))
    const current = sessions.find(session => session.id === binding.activeSessionId) ?? sessions[0]
    return {
      workspace: { id: workspace.id, name: workspace.name }, sessions,
      ...(current === undefined ? {} : { activeSessionId: current.id }),
    }
  }
}
