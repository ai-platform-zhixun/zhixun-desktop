import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { StoreError } from './projects'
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
