/**
 * Pure data preparation for `chart.heatmap`: deterministic date handling,
 * five-step level grading, calendar/matrix aggregation, and the canvas-filling
 * chrome plan (label margins, legend placement). These functions never touch
 * the DOM so node tests can call them directly.
 */

import { textWidth, truncateToWidth } from '../../../registry/toolkit'
import type { BoundData } from '../../../../shared/transforms'

export const LEVELS = 5

/** Legend band names for the five grading levels, coolest first. */
export const LEVEL_NAMES = ['低', '中低', '中', '中高', '高']

const DAY_MS = 86400000

export interface HeatCell {
  /** `YYYY-MM-DD` in calendar mode, empty string in matrix mode. */
  date: string
  /** Weekday index in calendar mode, category label in matrix mode. */
  row: string
  /** Week column index in calendar mode, series label in matrix mode. */
  col: string
  value: number
  level: number
  has: boolean
}

export interface CalendarGrid {
  weeks: number
  /** Week-major cells: `weeks` columns × 7 weekday rows. */
  cells: HeatCell[]
  monthLabels: { week: number; text: string }[]
}

export interface MatrixGrid {
  rows: string[]
  cols: string[]
  /** Row-major `rows.length × cols.length` cells; null where no value exists. */
  cells: (HeatCell | null)[]
}

export interface HeatmapData {
  mode: 'calendar' | 'matrix'
  min: number
  max: number
  /** Cells carrying a value; 0 renders the empty state. */
  count: number
  /** Row field name used to match incoming filters. */
  keyField: string
  calendar: CalendarGrid | null
  matrix: MatrixGrid | null
}

/** Deterministic five-step grading: equal values land on the middle level. */
export function heatLevel(value: number, min: number, max: number): number {
  if (max <= min) return 2
  const t = (value - min) / (max - min)
  return Math.min(LEVELS - 1, Math.max(0, Math.floor(t * LEVELS)))
}

export function clampInt(value: unknown, fallback: number, low: number, high: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(high, Math.max(low, Math.round(value)))
}

/** Normalizes a date-like value to `YYYY-MM-DD`, or null when unparseable. */
export function dayKey(value: unknown): string | null {
  const text = typeof value === 'string' ? value : String(value ?? '')
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  if (match) return `${match[1]}-${match[2]}-${match[3]}`
  const stamp = Date.parse(text)
  return Number.isFinite(stamp) ? new Date(stamp).toISOString().slice(0, 10) : null
}

/** Days since 1970-01-01 for a `YYYY-MM-DD` key. */
export function dayIndex(key: string): number {
  const parts = key.split('-')
  return Math.round(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) / DAY_MS)
}

export function keyFromIndex(index: number): string {
  return new Date(index * DAY_MS).toISOString().slice(0, 10)
}

/** True when no filter is active or the cell key participates in the filter. */
export function cellSelected(filter: Record<string, unknown>, keyField: string, key: string): boolean {
  const entries = Object.entries(filter).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (entries.length === 0) return true
  return entries.some(([field, value]) => (field === '*' || field === keyField) && String(value) === key)
}

type ReadValue = (row: Record<string, unknown>) => number

/** Anchor day for the missing-time fallback: undated rows unfold as consecutive days. */
const FALLBACK_ANCHOR = '2026-01-05'

function prepareCalendar(bound: BoundData, config: Record<string, unknown>, readValue: ReadValue): HeatmapData {
  const timeField = bound.mapping.time ?? ''
  const totals = new Map<string, number>()
  const undated: number[] = []
  for (const row of bound.rows) {
    const key = timeField === '' ? null : dayKey(row[timeField])
    const value = readValue(row)
    if (!Number.isFinite(value)) continue
    if (key === null) {
      undated.push(value)
      continue
    }
    totals.set(key, (totals.get(key) ?? 0) + value)
  }
  if (totals.size === 0 && undated.length > 0) {
    const anchor = dayIndex(FALLBACK_ANCHOR)
    undated.forEach((value, index) => totals.set(keyFromIndex(anchor + index), value))
  }
  const empty: HeatmapData = {
    mode: 'calendar', min: 0, max: 0, count: 0, keyField: timeField, calendar: null, matrix: null,
  }
  if (totals.size === 0) return empty
  let min = Infinity
  let max = -Infinity
  for (const value of totals.values()) {
    if (value < min) min = value
    if (value > max) max = value
  }
  const keys = [...totals.keys()].sort()
  const weeks = clampInt(config['weeks'], 12, 2, 26)
  const latest = dayIndex(keys[keys.length - 1])
  const end = latest + (6 - ((latest + 3) % 7))
  const start = end - (weeks * 7 - 1)
  const cells: HeatCell[] = []
  for (let week = 0; week < weeks; week += 1) {
    for (let day = 0; day < 7; day += 1) {
      const date = keyFromIndex(start + week * 7 + day)
      const value = totals.get(date) ?? 0
      const has = totals.has(date)
      cells.push({ date, row: String(day), col: String(week), value, level: has ? heatLevel(value, min, max) : 0, has })
    }
  }
  const monthLabels: { week: number; text: string }[] = []
  let month = ''
  for (let week = 0; week < weeks; week += 1) {
    const text = `${Number(cells[week * 7].date.slice(5, 7))}月`
    if (text !== month) {
      month = text
      monthLabels.push({ week, text })
    }
  }
  return { mode: 'calendar', min, max, count: totals.size, keyField: timeField, calendar: { weeks, cells, monthLabels }, matrix: null }
}

function prepareMatrix(bound: BoundData, readValue: ReadValue): HeatmapData {
  const categoryField = bound.mapping.category ?? ''
  const seriesField = bound.mapping.series ?? ''
  const timeField = bound.mapping.time ?? ''
  const rowKeyField = categoryField !== '' ? categoryField : timeField
  const rowsList: string[] = []
  const colsList: string[] = []
  const rowSeen = new Set<string>()
  const colSeen = new Set<string>()
  const totals = new Map<string, number>()
  for (const [index, row] of bound.rows.entries()) {
    const value = readValue(row)
    if (!Number.isFinite(value)) continue
    // Missing category degrades to the time label, then to row order; a missing
    // series collapses to one column named after the value field.
    const rowKey = categoryField !== ''
      ? String(row[categoryField] ?? '')
      : timeField !== '' ? String(row[timeField] ?? '') : `#${index + 1}`
    const colKey = seriesField !== '' ? String(row[seriesField] ?? '') : (bound.mapping.value ?? '')
    if (!rowSeen.has(rowKey)) {
      rowSeen.add(rowKey)
      rowsList.push(rowKey)
    }
    if (!colSeen.has(colKey)) {
      colSeen.add(colKey)
      colsList.push(colKey)
    }
    const key = `${rowKey}\u0000${colKey}`
    totals.set(key, (totals.get(key) ?? 0) + value)
  }
  const empty: HeatmapData = {
    mode: 'matrix', min: 0, max: 0, count: 0, keyField: rowKeyField, calendar: null, matrix: null,
  }
  if (totals.size === 0) return empty
  let min = Infinity
  let max = -Infinity
  for (const value of totals.values()) {
    if (value < min) min = value
    if (value > max) max = value
  }
  const cells: (HeatCell | null)[] = []
  for (const rowKey of rowsList) {
    for (const colKey of colsList) {
      const value = totals.get(`${rowKey}\u0000${colKey}`)
      cells.push(value === undefined
        ? null
        : { date: '', row: rowKey, col: colKey, value, level: heatLevel(value, min, max), has: true })
    }
  }
  return {
    mode: 'matrix', min, max, count: totals.size, keyField: rowKeyField,
    calendar: null, matrix: { rows: rowsList, cols: colsList, cells },
  }
}

/** Pure transform from bound rows to heatmap render data. */
export function prepareHeatmap(bound: BoundData, config: Record<string, unknown>): HeatmapData {
  const valueField = bound.mapping.value ?? ''
  const readValue: ReadValue = row => (valueField === '' ? NaN : Number(row[valueField]))
  return config['mode'] === 'matrix'
    ? prepareMatrix(bound, readValue)
    : prepareCalendar(bound, config, readValue)
}

// ---------------------------------------------------------------------------
// Canvas-filling chrome plan
// ---------------------------------------------------------------------------

export interface HeatLegendText {
  label: string
  value: string
}

export interface HeatLayoutPlan {
  /** Fixed margin reserved for row/day labels. */
  padLeft: number
  /** Fixed margin reserved for column/month labels. */
  padTop: number
  /** Bottom legend strip height; 0 when the legend overlays the cell area. */
  legendStrip: number
  /** Legend drawn over the bottom cell rows instead of below the grid. */
  legendOverlay: boolean
  labelFont: number
  legendFont: number
  legendRowH: number
  /** Wrapped legend row count. */
  legendRows: number
  /** Cell grid covering the canvas after the fixed margins. */
  grid: { x: number; y: number; w: number; h: number }
  /** Achieved `grid` area share of the canvas. */
  coverage: number
}

/** Legend rows when `items` wrap within `width`; mirrors `SvgLegend` item sizing. */
function legendRowCount(items: HeatLegendText[], width: number, font: number): number {
  let rows = 1
  let used = 0
  for (const item of items) {
    const valueW = textWidth(item.value, font)
    const want = 12 + Math.min(72, textWidth(item.label, font)) + 4 + valueW + 2
    const itemW = Math.min(Math.max(14 + valueW, want), Math.max(14 + valueW, width))
    if (used > 0 && used + itemW > width) {
      rows += 1
      used = 0
    }
    used += itemW + 4
  }
  return rows
}

/** Label text fitting `budget`, keeping one whole character before any ellipsis. */
export function fitHeatLabel(text: string, budget: number, font: number): string {
  const cut = truncateToWidth(text, budget, font)
  if (cut !== '…') return cut
  const first = [...text][0] ?? ''
  return first !== '' && textWidth(first, font) <= budget ? first : ''
}

/**
 * Plans the heatmap chrome so the cell grid fills the canvas: fixed label
 * margins and a bottom legend strip when the grid can still cover the target
 * share of `width × height`, otherwise the legend overlays the bottom cell
 * rows. Candidate margins shrink from generous labels to minimal ones, so the
 * first plan meeting the coverage target wins and small canvases keep their
 * fill ratio at the cost of shorter labels.
 *
 * @param width canvas width in px
 * @param height canvas height in px
 * @param rowLabelW natural width of the widest row label at font 10
 * @param legend legend texts used for wrapping and strip height
 * @returns chrome margins, legend placement, and the cell grid box
 */
export function planHeatLayout(
  width: number,
  height: number,
  rowLabelW: number,
  legend: HeatLegendText[],
): HeatLayoutPlan {
  const lefts: Array<{ pad: number; font: number }> = []
  for (const font of [10, 9, 8]) {
    lefts.push({ pad: Math.round(Math.min(120, Math.max(16, rowLabelW * (font / 10) + 8))), font })
  }
  lefts.push({ pad: 20, font: 8 }, { pad: 14, font: 7 }, { pad: 10, font: 6 }, { pad: 7, font: 6 })
  const tops: Array<{ pad: number; font: number }> = [
    { pad: 14, font: 10 }, { pad: 12, font: 9 }, { pad: 10, font: 8 },
    { pad: 8, font: 7 }, { pad: 7, font: 6 }, { pad: 6, font: 6 },
  ]
  const target = 0.82
  let best: HeatLayoutPlan | null = null
  for (const overlay of [false, true]) {
    const legendOrder: Array<[number, number]> = overlay
      ? [[8, 11], [6, 9], [10, 14]]
      : [[10, 14], [8, 11], [6, 9]]
    for (const left of lefts) {
      for (const top of tops) {
        for (const [legendFont, legendRowH] of legendOrder) {
          const legendRows = legendRowCount(legend, width - 4, legendFont)
          const grid = {
            x: left.pad,
            y: top.pad,
            w: width - left.pad,
            h: height - top.pad - (overlay ? 0 : legendRows * legendRowH + 4),
          }
          if (grid.w <= 6 || grid.h <= 6) continue
          const coverage = (grid.w * grid.h) / (width * height)
          const plan: HeatLayoutPlan = {
            padLeft: left.pad,
            padTop: top.pad,
            legendStrip: overlay ? 0 : legendRows * legendRowH + 4,
            legendOverlay: overlay,
            labelFont: left.font,
            legendFont,
            legendRowH,
            legendRows,
            grid,
            coverage,
          }
          if (coverage >= target) return plan
          if (best === null || coverage > best.coverage) best = plan
        }
      }
    }
  }
  return best ?? {
    padLeft: 0,
    padTop: 0,
    legendStrip: 0,
    legendOverlay: false,
    labelFont: 6,
    legendFont: 6,
    legendRowH: 9,
    legendRows: legendRowCount(legend, width - 4, 6),
    grid: { x: 0, y: 0, w: width, h: height },
    coverage: 1,
  }
}
