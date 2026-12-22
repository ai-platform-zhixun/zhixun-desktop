/**
 * Shared render helpers for the chart groups: empty state, filter chip, hover
 * highlight dimming, and the compact SVG legend (8×8 rounded color dot, name,
 * right-aligned value) with two-way legend ↔ shape hover linking. JSX only —
 * no module side effects, no DOM queries outside event handlers. Label
 * truncation uses the registry toolkit's `truncateToWidth` directly.
 */

import type { ReactElement } from 'react'
import { THEME, textWidth, truncateToWidth } from '../../../registry/toolkit'

/** Opacity applied to non-hovered shapes and legend rows during hover linking. */
export const HOVER_DIM = 0.35

/** Empty-data placeholder sized to the render box. */
export function EmptyState({ width, height }: { width: number; height: number }): ReactElement {
  return (
    <svg width={width} height={height} role="img" style={{ display: 'block' }}>
      <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={13} textAnchor="middle">暂无数据</text>
    </svg>
  )
}

/** Filter-clear chip pinned inside the top-right corner of a `width`-wide render box. */
export function ClearChip({ width, y, onClear }: { width: number; y: number; onClear: () => void }): ReactElement {
  const w = Math.max(28, Math.min(92, width - 4))
  const x = Math.max(2, width - w - 8)
  return (
    <g role="button" tabIndex={0} aria-label="清除筛选" style={{ cursor: 'pointer' }} onClick={onClear} onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onClear()
      }
    }}>
      <rect x={x} y={y} width={w} height={24} rx={12} fill={THEME.card} stroke={THEME.cardBorder} />
      <text x={x + w / 2} y={y + 16} fill={THEME.text} fontSize={11} textAnchor="middle">
        {truncateToWidth('清除筛选 ✕', w - 12, 11)}
      </text>
    </g>
  )
}

/** True when the block received at least one concrete filter value. */
export function hasActiveFilter(filter: Record<string, unknown>): boolean {
  return Object.values(filter).some(value => value !== undefined && value !== null && value !== '')
}

/**
 * Whether an item matches the routed filter: an item matches when one of its
 * values equals one of the filter values; an empty filter matches everything.
 */
export function matchesFilter(filter: Record<string, unknown>, values: Array<string | number>): boolean {
  const entries = Object.entries(filter).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (entries.length === 0) return true
  const targets = new Set(values.map(value => String(value)))
  return entries.some(([, value]) => targets.has(String(value)))
}

/**
 * Dims every `[data-key]` element of an SVG tree whose key is not in `active`,
 * restoring each element's `data-full` opacity when `active` is null. Hover
 * handlers pass the hovered item's own key plus its legend key (and any member
 * keys) so legend rows and shapes light up together and everything else fades
 * to `HOVER_DIM`.
 */
export function setHighlight(root: SVGSVGElement | null, active: Set<string> | null): void {
  if (root === null) return
  for (const el of root.querySelectorAll<SVGElement>('[data-key]')) {
    const key = el.dataset['key'] ?? ''
    el.setAttribute('opacity', active === null || active.has(key) ? (el.dataset['full'] ?? '1') : String(HOVER_DIM))
  }
}

/** Full-digit number text for legend values and stat readouts; never abbreviated. */
export function formatFull(value: number): string {
  if (!Number.isFinite(value)) return '-'
  return String(Math.round(value * 100) / 100)
}

/** Whole-percent text for legend values; sub-1% shares keep one significant digit. */
export function percentText(pct: number): string {
  if (pct > 0 && pct < 1) return '<1%'
  return `${Math.round(pct)}%`
}

/** Legend row item: 8×8 rounded color dot, name, right-aligned value text. */
export interface LegendItem {
  key: string
  label: string
  /** Right-aligned value text, e.g. `1,280` or `1280 · 42%`. Never truncated. */
  value: string
  color: string
  /** Rendered opacity carried as `data-full` for hover restore; default 1. */
  full?: number
}

interface LegendRowItem {
  item: LegendItem
  x: number
  width: number
  label: string
}

interface LegendPlan {
  rows: LegendRowItem[][]
  rowH: number
  fontSize: number
}

function planLegend(items: LegendItem[], width: number, rowH: number, fontSize: number): LegendPlan {
  const rows: LegendRowItem[][] = []
  let row: LegendRowItem[] = []
  let used = 0
  for (const item of items) {
    const valueW = textWidth(item.value, fontSize)
    const want = 12 + Math.min(72, textWidth(item.label, fontSize)) + 4 + valueW + 2
    const itemW = Math.min(Math.max(14 + valueW, want), Math.max(14 + valueW, width))
    const labelBudget = itemW - 12 - 4 - valueW - 2
    if (row.length > 0 && used + itemW > width) {
      rows.push(row)
      row = []
      used = 0
    }
    row.push({
      item,
      x: used,
      width: itemW,
      label: labelBudget >= 6 ? truncateToWidth(item.label, labelBudget, fontSize) : '',
    })
    used += itemW + 4
  }
  if (row.length > 0) rows.push(row)
  return { rows, rowH, fontSize }
}

/** Wrapped-row height of a legend laid out with `SvgLegend` at the same size. */
export function legendHeight(items: LegendItem[], width: number, rowH = 14, fontSize = 10): number {
  return planLegend(items, width, rowH, fontSize).rows.length * rowH
}

export interface LegendFit {
  rowH: number
  fontSize: number
  rows: number
  /** Height reserved under the plot; 0 when the legend overlays the plot. */
  strip: number
  /** Top edge of the legend block. */
  y: number
  overlay: boolean
}

/**
 * Fits a legend into a render box: the largest font whose wrapped rows still
 * leave the plot room becomes a bottom strip hugging the canvas edge; when
 * nothing fits and `allowOverlay` holds, the legend overlays the bottom plot
 * area instead. `allowOverlay: false` keeps the legend under the plot at every
 * size, compressing rows instead (rect-tiling charts need text boxes clear of
 * the blocks).
 */
export function fitLegend(items: LegendItem[], width: number, height: number, allowOverlay = true): LegendFit {
  const attempts: Array<[number, number]> = [[10, 14], [8, 11], [6, 9]]
  const rowsFor = (font: number, rowH: number): number =>
    Math.max(1, Math.round(legendHeight(items, width, rowH, font) / rowH))
  for (const [font, rowH] of attempts) {
    const rows = rowsFor(font, rowH)
    const strip = rows * rowH + 4
    if (strip <= height * 0.45) {
      return { rowH, fontSize: font, rows, strip, y: height - strip + 2, overlay: false }
    }
  }
  const rows = rowsFor(6, 9)
  const budget = allowOverlay ? height - 4 : height * 0.5 - 4
  const rowH = Math.max(5, Math.min(9, budget / rows))
  const blockH = rows * rowH
  return {
    rowH,
    fontSize: Math.max(5, Math.min(6, rowH - 3)),
    rows,
    strip: allowOverlay ? 0 : blockH + 4,
    y: allowOverlay ? Math.max(2, height - blockH - 2) : height - (blockH + 4) + 2,
    overlay: allowOverlay,
  }
}

export interface SvgLegendProps {
  items: LegendItem[]
  /** Left edge of the legend block. */
  x: number
  /** Top edge of the first legend row. */
  y: number
  /** Total width the rows may occupy; items wrap at the right edge. */
  width: number
  rowH?: number
  fontSize?: number
  /** Legend row hovered: receive its key plus the hovered SVG root. */
  onEnter?: (key: string, root: SVGSVGElement | null) => void
  onLeave?: (root: SVGSVGElement | null) => void
  onClick?: (key: string) => void
  /** Paint a card backdrop behind the rows when the legend overlays the plot. */
  backdrop?: boolean
}

/**
 * Compact legend rows: 8×8 rounded color dot, item name, right-aligned value,
 * wrapped within `width`. Every row carries `data-key`/`data-full` so
 * `setHighlight` links legend hover and shape hover in both directions.
 */
export function SvgLegend(props: SvgLegendProps): ReactElement {
  const rowH = props.rowH ?? 14
  const fontSize = props.fontSize ?? 10
  const plan = planLegend(props.items, props.width, rowH, fontSize)
  return (
    <g data-legend="1">
      {props.backdrop === true && (
        <rect
          x={props.x - 2}
          y={props.y - 2}
          width={props.width + 4}
          height={plan.rows.length * rowH + 4}
          fill={THEME.bg}
          opacity={0.86}
        />
      )}
      {plan.rows.map((row, ri) => row.map(entry => {
        const full = entry.item.full ?? 1
        const rowY = props.y + ri * rowH
        return (
          <g
            key={entry.item.key}
            data-key={entry.item.key}
            data-full={String(full)}
            data-legend-item="1"
            opacity={full}
            style={{ cursor: props.onClick !== undefined || props.onEnter !== undefined ? 'pointer' : 'default' }}
            onMouseEnter={event => { props.onEnter?.(entry.item.key, event.currentTarget.ownerSVGElement) }}
            onMouseLeave={event => { props.onLeave?.(event.currentTarget.ownerSVGElement) }}
            onClick={() => { props.onClick?.(entry.item.key) }}
          >
            <title>{`${entry.item.label} ${entry.item.value}`}</title>
            <rect x={props.x + entry.x} y={rowY + (rowH - 8) / 2} width={8} height={8} rx={2} fill={entry.item.color} />
            {entry.label !== '' && (
              <text
                x={props.x + entry.x + 12}
                y={rowY + rowH / 2 + fontSize * 0.35}
                fill={THEME.text}
                fontSize={fontSize}
              >
                {entry.label}
              </text>
            )}
            <text
              x={props.x + entry.x + entry.width - 2}
              y={rowY + rowH / 2 + fontSize * 0.35}
              fill={THEME.title}
              fontSize={fontSize}
              textAnchor="end"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {entry.item.value}
            </text>
          </g>
        )
      }))}
    </g>
  )
}
