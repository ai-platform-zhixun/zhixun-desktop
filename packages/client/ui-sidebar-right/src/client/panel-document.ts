import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'

/** An already authorized preview. No filesystem address or conversational authority. */
export type PanelContent =
  | { readonly kind: 'pdf'; readonly data: Uint8Array<ArrayBuffer>; readonly missingFonts?: readonly string[] }
  | { readonly kind: 'image'; readonly url: string }
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'unavailable'; readonly message: string }

export interface PanelDocument {
  readonly id: number
  readonly panel: string
  readonly name: string
  readonly signal: AbortSignal
  readonly read: (signal: AbortSignal) => Promise<PanelContent>
  readonly close: () => void
}

/** One temporary document for the active panel. It never enters a Session's tab history. */
export function createPanelDocuments(active: () => string | null, toggle: (open: boolean) => void) {
  let sequence = 0
  const current = createSnapshotStore<PanelDocument | undefined>(undefined)
  return {
    current,
    open(panel: string, name: string, read: PanelDocument['read']): () => void {
      if (active() !== panel || !panel || !name) throw new Error('No active panel for this document')
      const previous = current.getSnapshot()
      const lifetime = new AbortController()
      const close = (): void => {
        if (lifetime.signal.aborted) return
        if (current.getSnapshot()?.signal === lifetime.signal) {
          current.set(undefined)
          toggle(false)
        }
        lifetime.abort()
      }
      current.set({ id: ++sequence, panel, name, read, signal: lifetime.signal, close })
      if (previous === undefined) toggle(true)
      else previous.close()
      return close
    },
    sync(): void {
      const document = current.getSnapshot()
      if (document && document.panel !== active()) document.close()
    },
  }
}
