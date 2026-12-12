import { realpath } from 'node:fs/promises'
import { relative } from 'node:path'
import type { Agent, ModelSelection } from '@deepseek-ai/dsh-agent'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type { WorkspaceId } from '@deepseek-ai/dsh-workspace/types'

export interface ProjectSessionBinding {
  workspaceId: WorkspaceId
  sessionId: SessionId
  canonicalRoot: string
}

interface SessionModelHost {
  workspaceRegistry: {
    get(id: WorkspaceId): { path: string; sessionIds: readonly SessionId[] } | undefined
    readonly archivedSessionIds: readonly SessionId[]
  }
  sessionController: {
    resolveAgent(id: SessionId): Promise<{ agent: Pick<Agent, 'id' | 'session' | 'model'> } | { error: unknown }>
  }
}

type SessionModelResult =
  | { status: 'ready'; selection: Readonly<ModelSelection> }
  | { status: 'unbound' | 'unavailable' | 'no-model' }

/**
 * Snapshot the active model selection for one turn without changing host preferences.
 * @param host - The host-owned workspace registry and session controller.
 * @param binding - The server-loaded project binding previously authorized for the caller.
 * @param signal - Cancellation for the current turn.
 * @returns A detached model route or the reason the caller can only use local retrieval.
 */
export async function resolveSessionModel(
  host: SessionModelHost,
  binding: ProjectSessionBinding,
  signal?: AbortSignal,
): Promise<SessionModelResult> {
  const currentWorkspace = () => {
    const workspace = host.workspaceRegistry.get(binding.workspaceId)
    return workspace?.sessionIds.includes(binding.sessionId)
      && !host.workspaceRegistry.archivedSessionIds.includes(binding.sessionId) ? workspace : undefined
  }
  const workspace = currentWorkspace()
  signal?.throwIfAborted()
  if (!workspace || !await matchesRoot(workspace.path, binding.canonicalRoot)) return { status: 'unbound' }
  signal?.throwIfAborted()
  const resolution = await host.sessionController.resolveAgent(binding.sessionId)
  signal?.throwIfAborted()
  if ('error' in resolution) return { status: 'unavailable' }
  const { agent } = resolution
  const cwd = agent.session.header.cwd
  if (agent.id !== binding.sessionId || cwd === undefined || !await matchesRoot(cwd, binding.canonicalRoot)
    || currentWorkspace()?.path !== workspace.path) return { status: 'unbound' }
  signal?.throwIfAborted()
  const selection = agent.model.current()
  return selection === undefined ? { status: 'no-model' } : { status: 'ready', selection: { ...selection } }
}

async function matchesRoot(path: string, canonicalRoot: string): Promise<boolean> {
  try {
    return relative(canonicalRoot, await realpath(path)) === ''
  } catch {
    return false
  }
}
