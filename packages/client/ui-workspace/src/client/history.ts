import type { SessionListState } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceSnapshot } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { WorkspaceViewState } from './stores.ts'
import { deriveFlat, mainSessionId, orderWorkspaceSessions, sessionTitle, type SessionNode } from './tree.ts'

type ActiveHistorySession = Pick<SessionNode, 'id' | 'title' | 'blank'>

/** A single native Workspace's session rows and openable current Session. */
export interface WorkspaceHistory {
  readonly ready: boolean
  readonly rows: readonly SessionNode[]
  readonly active?: ActiveHistorySession
}

const EMPTY_HISTORY: WorkspaceHistory = { ready: false, rows: [] }
const NO_STATUSES = new Map()

/** Read the same membership, order, visibility and selection as the Workspace browser. */
export function workspaceHistorySources(
  workspaces: HostObservable<WorkspaceSnapshot>,
  sessions: HostObservable<SessionListState>,
  view: HostObservable<WorkspaceViewState>,
): (workspaceId: string) => HostObservable<WorkspaceHistory> | undefined {
  const sources = new Map<string, HostObservable<WorkspaceHistory>>()
  return workspaceId => {
    if (workspaceId === '') return undefined
    const known = sources.get(workspaceId)
    if (known) return known
    let lastWorkspaces: WorkspaceSnapshot | undefined
    let lastSessions: SessionListState | undefined
    let lastView: WorkspaceViewState | undefined
    let history = EMPTY_HISTORY
    const source: HostObservable<WorkspaceHistory> = {
      getSnapshot: () => {
        const workspaceState = workspaces.getSnapshot()
        const list = sessions.getSnapshot()
        const preferences = view.getSnapshot()
        if (workspaceState === lastWorkspaces && list === lastSessions && preferences === lastView) return history
        lastWorkspaces = workspaceState
        lastSessions = list
        lastView = preferences
        const workspace = workspaceState.items.find(item => item.workspaceId === workspaceId)
        if (!workspace || workspaceState.phase !== 'ready' || list.phase !== 'ready') {
          history = EMPTY_HISTORY
          return history
        }
        const current = mainSessionId(list)
        const session = current === undefined ? undefined : list.byId[current]
        const active = session !== undefined && session.origin !== 'subagent' && workspace.sessionIds.includes(session.id)
          && !workspaceState.archivedSessionIds.includes(session.id)
          ? { id: session.id, title: sessionTitle(session), blank: session.blank } : undefined
        const rowState = {
          pinnedSessionIds: workspaceState.pinnedSessionIds,
          archivedSessionIds: workspaceState.archivedSessionIds,
          archivedFilter: preferences.archivedFilter ?? 'default',
        }
        const order = orderWorkspaceSessions(workspace, list, preferences.orderBy, preferences.sessionOrderByAccount[workspaceId],
          rowState, session?.blank === true ? session.id : undefined)
        history = {
          ready: true,
          rows: deriveFlat(list, order, rowState, NO_STATUSES),
          ...(active === undefined ? {} : { active }),
        }
        return history
      },
      subscribe: listener => {
        const stops = [workspaces.subscribe(listener), sessions.subscribe(listener), view.subscribe(listener)]
        return () => stops.forEach(stop => stop())
      },
    }
    sources.set(workspaceId, source)
    return source
  }
}
