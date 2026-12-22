import type { CanvasResult } from './canvasOperations'
import type { WorkbenchDoc } from './types'

/** Transient editor data. Never store a working copy in the transcript or in the version index. */
export interface CanvasSnapshot {
  clientId: string
  revision: number
  doc: WorkbenchDoc
  recentBlockIds?: readonly string[]
  protectedBlockIds?: readonly string[]
  filters?: Record<string, unknown>
}

export type CanvasResponse = CanvasResult & {
  requestId: string
  revision: number
  docId: string
  pageId: string
}

export interface CanvasBridge extends Omit<CanvasSnapshot, 'doc' | 'clientId'> {
  onResult: (response: CanvasResponse) => void
  onSelect?: (ids: string[]) => void
}
