/** Startup-page preference shared by the Workspace service and its Settings row. */

import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'

/** Pages a client can open when its startup catalogs become ready. */
export const STARTUP_SESSIONS = ['welcome', 'last-session'] as const

/** The startup page a browser elects to open. */
export type StartupSession = typeof STARTUP_SESSIONS[number]

/** Browser storage key holding the elected startup page. */
const STORAGE_KEY = 'dsh.workspace.startupSession'

/**
 * The elected startup page when the stored value is one this client accepts.
 * @param value - value rehydrated from browser storage.
 * @returns the accepted value, or undefined for a missing or foreign one.
 */
export function startupSessionOf(value: unknown): StartupSession | undefined {
  return STARTUP_SESSIONS.find(candidate => candidate === value)
}

/**
 * Create the startup-page store, replacing a stored value this client does not accept.
 * @param fallback - startup page used before the user elects one.
 * @returns the store shared by startup selection and the Settings row.
 */
export function createStartupSessionStore(fallback: StartupSession): SnapshotStore<StartupSession> {
  const store = createSnapshotStore<StartupSession>(fallback, { persist: { name: STORAGE_KEY } })
  const stored: unknown = store.getSnapshot()
  if (startupSessionOf(stored) === undefined) store.set(fallback)
  return store
}

/**
 * The startup page a client opens before the user elects one.
 * @param desktopPilot - whether the branded Desktop document supplies this client.
 * @returns the welcome page for the branded Desktop; the last Session otherwise.
 */
export function defaultStartupSession(desktopPilot: boolean): StartupSession {
  return desktopPilot ? 'welcome' : 'last-session'
}
