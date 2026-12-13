import type { Block } from './types'
import { isRecord } from './schema'

export interface DesignArea {
  id: string
  title: string
  intent: string
  suggestion: string
  question: string
  options: string[]
  answer: string
  deferred: boolean
  columns: number
  weight: number
  blockIds: string[]
}

export interface DesignFlow {
  version: 1
  goal: string
  width: number
  height: number
  scroll: boolean
  areas: DesignArea[]
  focus: string
  layoutConfirmed?: boolean
  rowHeights?: number[]
  examples?: Record<string, { dataset: string; aggregate?: unknown }>
  checked: boolean
  samples: unknown[]
}

const label = (v: unknown): v is string => typeof v === 'string' && v.length <= 500
const dim = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const list = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => label(x) && x.trim()) && new Set(v).size === v.length
export function validDesign(v: unknown): v is DesignFlow {
  if (!isRecord(v) || v.version !== 1 || !label(v.goal) || !label(v.focus) || !dim(v.width, 320, 4000) ||
    !dim(v.height, 320, 4000) || typeof v.scroll !== 'boolean' || typeof v.checked !== 'boolean' ||
    !Array.isArray(v.samples) || v.samples.length > 6 || !Array.isArray(v.areas) || v.areas.length > 24) return false
  if (v.layoutConfirmed !== undefined && typeof v.layoutConfirmed !== 'boolean') return false
  if (v.examples !== undefined && (!isRecord(v.examples) || Object.values(v.examples).some(item =>
    !isRecord(item) || !label(item.dataset)))) return false
  if (!(v.areas.every(a => isRecord(a) && label(a.id) && /^[a-z0-9_-]{1,64}$/i.test(a.id)
    && label(a.title) && a.title.trim() && label(a.intent) && label(a.suggestion) && label(a.question)
    && label(a.answer) && list(a.options) && (a.question ? a.options.length >= 2 && a.options.length <= 4 : !a.options.length)
    && typeof a.deferred === 'boolean' && dim(a.columns, 1, 12) && dim(a.weight, 1, 24) && list(a.blockIds))
    && list(v.areas.map(a => a.title.trim())) && list(v.areas.map(a => a.id)) && list(v.areas.flatMap(a => a.blockIds))
    && (!v.focus || v.areas.some(a => a.id === v.focus)))) return false
  if (v.rowHeights === undefined) return true
  const { rows, height, gap } = designGrid(v as unknown as DesignFlow)
  return Array.isArray(v.rowHeights) && v.rowHeights.length === rows.length && rows.length > 0
    && v.rowHeights.every(h => dim(h, 90, height))
    && v.rowHeights.reduce((sum, h) => sum + h, 0) + gap * (rows.length - 1) === height
}

export function designGrid(flow: DesignFlow) {
  const gap = 12
  const rows: DesignArea[][] = []
  for (const area of flow.areas) {
    const row = rows.at(-1)
    if (!row || row.reduce((n, a) => n + a.columns, 0) + area.columns > 12) rows.push([area])
    else row.push(area)
  }
  const weights = rows.map(row => Math.max(...row.map(a => a.weight)))
  const sum = weights.reduce((n, w) => n + w, 0)
  const height = flow.scroll ? Math.max(flow.height, sum * 42 + gap * (rows.length - 1)) : flow.height
  return { gap, rows, height, weights, sum }
}

export function designRects(flow: DesignFlow) {
  const { gap, rows, height, weights, sum } = designGrid(flow)
  let y = 0
  const rects = rows.flatMap((row, i) => {
    const h = flow.rowHeights?.[i] ?? Math.floor((height - gap * (rows.length - 1)) * weights[i]! / sum)
    const columns = row.reduce((n, a) => n + a.columns, 0)
    let x = 0
    const boxes = row.map(area => {
      const w = Math.floor((flow.width - (row.length - 1) * gap) * area.columns / columns)
      const box = { id: area.id, x, y, width: w, height: h }
      x += w + gap
      return box
    })
    y += h + gap
    return boxes
  })
  return { rects, height }
}

export function designIssue(a: DesignArea, blocks: Block[]) {
  return a.blockIds.some(id => !blocks.some(b => b.id === id))
}

export function areaPrompt(area: DesignArea) {
  return '设计区域「' + area.title + '」'
}
