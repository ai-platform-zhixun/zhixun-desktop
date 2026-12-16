import type { Block, WorkbenchDoc } from '../../shared/types'

interface Change {
  before: WorkbenchDoc
  after: WorkbenchDoc
  origin: 'manual' | 'assistant' | 'restore'
}

export interface CanvasHistory {
  past: readonly Change[]
  future: readonly Change[]
}

/** History belongs to one open copy. Immutable edits share untouched rows and cards. */
export function createHistory(): CanvasHistory {
  return { past: [], future: [] }
}

export function recordChange(history: CanvasHistory, before: WorkbenchDoc, after: WorkbenchDoc,
  origin: Change['origin'] = 'manual'): CanvasHistory {
  if (before === after) return history
  if (before.id !== after.id) return createHistory()
  return { past: [...history.past.slice(-39), { before, after, origin }], future: [] }
}

export function moveHistory(history: CanvasHistory, direction: 'undo' | 'redo') {
  if (direction === 'undo') {
    const last = history.past.at(-1)
    if (last) return { doc: last.before, history: { past: history.past.slice(0, -1), future: [...history.future, last] } }
  } else {
    const last = history.future.at(-1)
    if (last) return { doc: last.after, history: { past: [...history.past, last], future: history.future.slice(0, -1) } }
  }
  return undefined
}

const same = (a: unknown, b: unknown): boolean => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b)
const colorKeys = ['highlightTop', 'highlightColor', 'colorMode', 'accent', 'color', 'palette', 'colors', 'textColor', 'backgroundColor']

/** Invert only color fields on the intended cards, including absent defaults, retaining later unrelated edits. */
export function restoreColors(history: CanvasHistory, current: WorkbenchDoc, pageId: string, ids: readonly string[]):
  { doc?: WorkbenchDoc; conflict?: boolean; targetIds?: string[] } {
  const page = current.pages.find(item => item.id === pageId)
  if (!page) return {}
  const requested = new Set(ids)
  const changes = [...history.past].reverse()
  for (const entry of [...changes.filter(c => c.origin === 'assistant'), ...changes.filter(c => c.origin === 'manual')]) {
    const old = entry.before.pages.find(item => item.id === pageId)
    const updated = entry.after.pages.find(item => item.id === pageId)
    if (!old || !updated || old === updated) continue
    let conflict = false
    const targets: string[] = []
    const blocks = page.blocks.map((block): Block => {
      if (requested.size && !requested.has(block.id)) return block
      const prior = old.blocks.find(item => item.id === block.id)
      const next = updated.blocks.find(item => item.id === block.id)
      if (!prior || !next || next === prior || next.componentId !== block.componentId || next.componentId !== prior.componentId) return block
      let result = block
      for (const section of ['style', 'props'] as const) {
        const a = prior[section] ?? {}
        const b = next[section] ?? {}
        const live = block[section] ?? {}
        const properties = { ...live }
        let touched = false
        for (const key of colorKeys) {
          if (same(a[key], b[key]) || same(a[key], live[key])) continue
          if (!same(live[key], b[key])) conflict = true
          if (Object.hasOwn(a, key)) properties[key] = a[key]
          else delete properties[key]
          touched = true
        }
        if (touched) result = { ...result, [section]: properties }
      }
      if (result !== block) targets.push(block.id)
      return result
    })
    if (targets.length) return {
      doc: { ...current, pages: current.pages.map(item => item === page ? { ...item, blocks } : item) },
      conflict, targetIds: targets,
    }
  }
  return {}
}
