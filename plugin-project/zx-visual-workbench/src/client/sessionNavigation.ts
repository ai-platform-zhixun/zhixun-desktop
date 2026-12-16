import type { WorkbenchDoc } from '../shared/types'

/** Durable tool metadata locates one immutable workbench revision. */
export interface WorkbenchReceipt {
  sessionId: string
  artifactId: string
  revisionId: string
  title: string
  gallerySession?: boolean
  baseRevisionId?: string
  pageId?: string
}

/** A loaded revision ready to open in the workbench panel. */
export interface WorkbenchOpen extends WorkbenchReceipt {
  doc: WorkbenchDoc
  projectId?: string
  /** Page requested by the reader when opening the original revision for editing. */
  canvasPageId?: string
}

/**
 * Carry a reviewed page into the canvas while preserving the original workbench revision.
 * @param open Loaded revision displayed in the draft review.
 * @param pageId Page selected in that review.
 * @returns An open request only if the page belongs to that revision.
 */
export function openWorkbenchPreviewPage(open: WorkbenchOpen, pageId: string): WorkbenchOpen | undefined {
  if (open.doc.pages.some(page => page.id === pageId)) return { ...open, canvasPageId: pageId }
}

interface WorkbenchSessionList {
  byId: Record<string, { id: string; title?: string; retainedBy: { mainView?: number } }>
}

export type UseWorkbenchSessions = <T>(select: (snapshot: WorkbenchSessionList) => T) => T

/** Select the Session kept by the conversation main view, using the host's list snapshot. */
export function selectActiveWorkbenchSession(snapshot: WorkbenchSessionList): string | undefined {
  return Object.values(snapshot.byId).find(session => (session.retainedBy.mainView ?? 0) > 0)?.id
}

const listeners = new Set<() => void>()
let pending: WorkbenchOpen | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isWorkbenchDoc(value: unknown): value is WorkbenchDoc {
  return isRecord(value)
    && nonempty(value.id)
    && nonempty(value.name)
    && isRecord(value.theme)
    && isRecord(value.dependencies)
    && Array.isArray(value.dataSources)
    && Array.isArray(value.interactions)
    && Array.isArray(value.pages)
    && value.pages.length > 0
    && value.pages.every(page => isRecord(page) && Array.isArray(page.blocks) && Array.isArray(page.filters))
}

/** Decode recorded tool metadata, optionally using the rendering Session as the owner. */
export function readWorkbenchReceipt(value: unknown, ownerSessionId?: string): WorkbenchReceipt | undefined {
  if (!isRecord(value)) return undefined
  const { sessionId, artifactId, revisionId, title } = value
  if (!nonempty(sessionId) || !nonempty(artifactId) || !nonempty(revisionId) || !nonempty(title)) return undefined
  if (ownerSessionId !== undefined && sessionId !== ownerSessionId) return undefined
  return { sessionId, artifactId, revisionId, title,
    ...(nonempty(value.pageId) ? { pageId: value.pageId } : {}),
    ...(nonempty(value.baseRevisionId) && nonempty(value.pageId) ? { baseRevisionId: value.baseRevisionId } : {}) }
}

/** Fetch the exact revision recorded on a tool card and validate the returned reference. */
export async function loadSessionWorkbench(receipt: WorkbenchReceipt, request: typeof fetch = fetch, signal?: AbortSignal): Promise<WorkbenchOpen> {
  const { sessionId, artifactId, revisionId } = receipt
  const response = await request('api/zx-visual-workbench/session-artifact-get', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId, artifactId, revisionId }),
    signal: signal ?? null,
  })
  const result: unknown = await response.json()
  if (!response.ok || !isRecord(result) || result.ok !== true) {
    const error = isRecord(result) && isRecord(result.error) ? result.error.message : undefined
    throw new Error(nonempty(error) ? error : 'Could not load the workbench revision')
  }
  const stored = readWorkbenchReceipt(result.receipt, sessionId)
  if (stored === undefined || stored.artifactId !== artifactId || stored.revisionId !== revisionId
    || !isWorkbenchDoc(result.doc) || result.doc.id !== artifactId) {
    throw new Error('The returned workbench revision does not match the requested result')
  }
  return { ...stored, ...(result.gallerySession === true ? { gallerySession: true } : {}),
    ...(receipt.baseRevisionId ? { baseRevisionId: receipt.baseRevisionId } : {}),
    ...(receipt.pageId ? { pageId: receipt.pageId } : {}),
    doc: result.doc, ...(nonempty(result.projectId) ? { projectId: result.projectId } : {}) }
}

/** Read the pending navigation request for the React workbench. */
export function getWorkbenchOpen(): WorkbenchOpen | undefined {
  return pending
}

/** Subscribe to atomic navigation requests. */
export function subscribeWorkbenchOpen(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Publish a loaded revision before opening the workbench panel. */
export function publishWorkbenchOpen(open: WorkbenchOpen | undefined): void {
  if (pending === open) return
  pending = open
  for (const listener of listeners) listener()
}
