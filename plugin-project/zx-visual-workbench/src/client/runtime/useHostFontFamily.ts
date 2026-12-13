import { useSyncExternalStore } from 'react'
import { DEFAULT_FONT_STACK } from '../registry/toolkit'

const listeners = new Set<() => void>()
let observer: MutationObserver | undefined
let current = DEFAULT_FONT_STACK

function readHostFont(): string {
  return typeof document !== 'undefined' && document.body
    ? getComputedStyle(document.body).getPropertyValue('--dsw-font-family').trim() || DEFAULT_FONT_STACK
    : DEFAULT_FONT_STACK
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (!observer) {
    current = readHostFont()
    // The host theme writes both font roles to the body style.
    observer = new MutationObserver(() => {
      const next = readHostFont()
      if (next === current) return
      current = next
      for (const notify of listeners) notify()
    })
    observer.observe(document.body, { attributes: true, attributeFilter: ['style'] })
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      observer?.disconnect()
      observer = undefined
    }
  }
}

/** Resolved font stack for SVG/canvas engines and isolated example documents. */
export function useHostFontFamily(): string {
  return useSyncExternalStore(subscribe, () => observer ? current : readHostFont(), () => DEFAULT_FONT_STACK)
}
