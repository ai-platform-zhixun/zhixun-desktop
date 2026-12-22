import { COMPONENT_GRID, getDraftComponentGuidance } from './draftComponentGuidance.ts'
import type { Block, Page } from './types'

const { columns: COLUMNS, rows: MAX_ROWS, columnStep: COLUMN_STEP, rowStep: ROW_STEP, gap: CARD_GAP } = COMPONENT_GRID
const MIN_SCALE = 0.16
const MAX_SCALE = 3

export interface CanvasPoint { x: number; y: number }
export interface CanvasSize { width: number; height: number }
export type CanvasRect = CanvasPoint & CanvasSize
export type BlockPosition = CanvasPoint & { id: string; width?: number; height?: number }
export type BlockRect = BlockPosition & CanvasSize
export type CanvasView = CanvasPoint & { scale: number }
export interface ComponentSizeLimits { minWidth: number; minHeight: number; maxWidth: number; maxHeight: number }

export const DEFAULT_VIEW: CanvasView = { x: 24, y: 24, scale: 1 }

const span = (value: number, low: number, high: number) => Number.isFinite(value)
  ? Math.max(low, Math.min(high, Math.round(value)))
  : low
const coordinate = (value: number) => Number.isFinite(value) ? Math.max(-1_000_000, Math.min(value, 1_000_000)) : 0

export function componentSizeLimits(id: string, props?: Block['props']): ComponentSizeLimits {
  const { minColumns, minRows, maxColumns, maxRows } = getDraftComponentGuidance(id, props).geometry
  return { minWidth: minColumns * COLUMN_STEP - CARD_GAP, minHeight: minRows * ROW_STEP - CARD_GAP,
    maxWidth: maxColumns * COLUMN_STEP - CARD_GAP, maxHeight: maxRows * ROW_STEP - CARD_GAP }
}

/** Legacy dimensions can move toward the range one edit at a time. Unedited axes are left alone. */
export function constrainComponentSize(limits: ComponentSizeLimits, requested: Partial<CanvasSize>, current?: CanvasSize): Partial<CanvasSize> {
  return {
    ...(requested.width === undefined ? {} : { width: span(requested.width,
      Math.min(limits.minWidth, current?.width ?? limits.minWidth), Math.max(limits.maxWidth, current?.width ?? limits.maxWidth)) }),
    ...(requested.height === undefined ? {} : { height: span(requested.height,
      Math.min(limits.minHeight, current?.height ?? limits.minHeight), Math.max(limits.maxHeight, current?.height ?? limits.maxHeight)) }),
  }
}

export function sceneRects(page: Page): BlockRect[] {
  const occupied = new Set<number>()
  let cursor = 0
  return page.blocks.map(block => {
    const columns = page.layout === 'rows' ? COLUMNS : span(block.w, 1, COLUMNS)
    const rows = span(block.h, 3, MAX_ROWS)
    const gridWidth = columns * COLUMN_STEP - CARD_GAP
    const width = page.layout === 'rows'
      ? Math.min(gridWidth, componentSizeLimits(block.componentId, block.props).maxWidth) : gridWidth
    const height = rows * ROW_STEP - CARD_GAP
    if (page.positioning === 'freeform') return { id: block.id, x: coordinate(block.x), y: coordinate(block.y),
      width: Number.isFinite(block.width) ? span(block.width!, 84, 4000) : width,
      height: Number.isFinite(block.height) ? span(block.height!, 70, 4000) : height }
    const cells = Array.from({ length: rows * columns }, (_, index) => Math.floor(index / columns) * COLUMNS + index % columns)
    while (cursor % COLUMNS + columns > COLUMNS || cells.some(offset => occupied.has(cursor + offset))) cursor++
    const x = (cursor % COLUMNS) * COLUMN_STEP
    const y = Math.floor(cursor / COLUMNS) * ROW_STEP
    for (const cell of cells) occupied.add(cursor + cell)
    cursor += columns
    return { id: block.id, x, y, width, height }
  })
}

export function canvasBounds(rects: readonly CanvasRect[]): CanvasRect {
  if (rects.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const rect of rects) {
    left = Math.min(left, rect.x)
    top = Math.min(top, rect.y)
    right = Math.max(right, rect.x + rect.width)
    bottom = Math.max(bottom, rect.y + rect.height)
  }
  return { x: left, y: top, width: right - left, height: bottom - top }
}

export function appendOrigin(existing: readonly CanvasRect[]): CanvasPoint {
  if (existing.length === 0) return { x: 0, y: 0 }
  const bounds = canvasBounds(existing)
  return { x: Math.min(0, bounds.x), y: bounds.y + bounds.height + CARD_GAP }
}

export function zoomAround(view: CanvasView, point: CanvasPoint, requested: number): CanvasView {
  const scale = Math.max(Math.min(MIN_SCALE, view.scale), Math.min(MAX_SCALE, requested))
  const relative = scale / view.scale
  return { x: point.x + (view.x - point.x) * relative, y: point.y + (view.y - point.y) * relative, scale }
}

export function fitCanvas(rects: readonly CanvasRect[], size: CanvasSize, inset = 24): CanvasView {
  if (rects.length === 0 || size.width <= 0 || size.height <= 0) return DEFAULT_VIEW
  const bounds = canvasBounds(rects)
  const scale = Math.min(1, Math.max(1, size.width - 2 * inset) / Math.max(1, bounds.width), Math.max(1, size.height - 2 * inset) / Math.max(1, bounds.height))
  return {
    x: (size.width - bounds.width * scale) / 2 - bounds.x * scale,
    y: (size.height - bounds.height * scale) / 2 - bounds.y * scale,
    scale,
  }
}
