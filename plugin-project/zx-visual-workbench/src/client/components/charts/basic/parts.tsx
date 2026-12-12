/**
 * Shared legend, tooltip, and hover-dim parts for the basic chart family.
 * All pieces render as plain SVG groups so charts stay dependency-free and
 * keep their element/event contracts.
 */

import type { ReactElement } from 'react'
import { THEME, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
export { GRID_DASH } from '../../../registry/toolkit'

/** Hover dim, legend highlight, and tabular-numeric rules embedded into chart SVGs. */
export const CHART_CSS = [
  '.zx-item{transition:opacity .12s ease}',
  '.zx-dim .zx-item{opacity:.35}',
  '.zx-dim .zx-item.zx-on{opacity:1}',
  '.zx-off{opacity:.28}',
  '.zx-legend-item{cursor:pointer}',
  `.zx-legend-item .zx-name{fill:${THEME.text}}`,
  `.zx-legend-item.zx-on .zx-name{fill:${THEME.title};font-weight:600}`,
  `.zx-legend-item.zx-on .zx-dot{stroke:${THEME.accent};stroke-width:1}`,
  '.zx-num{font-variant-numeric:tabular-nums}',
].join('')

/** Class list for a data mark: dimmed to 0.35 while another key is hovered. */
export function itemClass(on: boolean, off: boolean): string {
  return 'zx-item' + (on ? ' zx-on' : '') + (off ? ' zx-off' : '')
}

export interface LegendEntry {
  key: string
  label: string
  color: string
  value: string
  pct: string
}

export interface LegendProps {
  entries: LegendEntry[]
  x: number
  y: number
  width: number
  /** Second line with the absolute quantity when the row has room. */
  twoLine: boolean
  hoverKey: string | null
  offOf: (key: string) => boolean
  onHover: (key: string | null) => void
  onSelect?: (key: string) => void
}

/** A compact wrapping legend that keeps every name available in the chart frame. */
export function CompactLegend(props: Omit<LegendProps, 'twoLine'> & { height: number }): ReactElement {
  return (
    <foreignObject x={props.x} y={props.y} width={props.width} height={props.height}>
      <div style={{ height: '100%', overflow: 'auto', display: 'flex', flexWrap: 'wrap', alignContent: 'start', gap: '2px 6px' }}>
        {props.entries.map(entry => (
          <button
            key={entry.key} type="button" title={[entry.label, entry.value, entry.pct].filter(Boolean).join(' · ')}
            onMouseEnter={() => props.onHover(entry.key)} onMouseLeave={() => props.onHover(null)}
            onFocus={() => props.onHover(entry.key)} onBlur={() => props.onHover(null)}
            onClick={() => props.onSelect?.(entry.key)}
            style={{
              maxWidth: '100%', display: 'inline-flex', alignItems: 'baseline', gap: 5, border: 0, borderRadius: 3,
              padding: '2px 3px', cursor: 'pointer', font: 'inherit', fontSize: 11, color: THEME.text, textAlign: 'start',
              background: props.hoverKey === entry.key ? THEME.tile : 'transparent', opacity: props.offOf(entry.key) ? 0.6 : 1,
            }}
          >
            <span aria-hidden="true" style={{ width: 8, height: 8, flex: 'none', alignSelf: 'center', borderRadius: 2, background: entry.color }} />
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{entry.label}</span>
            {entry.pct && <span className="zx-num" style={{ color: THEME.textDim }}>{entry.pct}</span>}
          </button>
        ))}
      </div>
    </foreignObject>
  )
}

function legendParts(on: boolean, off: boolean): string {
  return 'zx-legend-item' + (on ? ' zx-on' : '') + (off ? ' zx-off' : '')
}

/** One legend row spread horizontally: dot, name, right-aligned share and quantity. */
export function LegendRow(props: LegendProps): ReactElement {
  const step = props.width / Math.max(1, props.entries.length)
  return (
    <g>
      {props.entries.map((entry, i) => {
        const cx = props.x + i * step
        const pctW = textWidth(entry.pct, 10)
        const valueW = textWidth(entry.value, 10)
        const nameW = Math.max(4, step - 13 - pctW - 7)
        return (
          <g
            key={entry.key}
            data-zx-key={entry.key}
            className={legendParts(props.hoverKey === entry.key, props.offOf(entry.key))}
            onMouseEnter={() => props.onHover(entry.key)}
            onMouseLeave={() => props.onHover(null)}
            onClick={props.onSelect === undefined ? undefined : () => props.onSelect?.(entry.key)}
          >
            <title>{`${entry.label} · ${entry.value} · ${entry.pct}`}</title>
            <rect className="zx-dot" x={cx} y={props.y} width={8} height={8} rx={2} fill={entry.color} />
            <text className="zx-name" x={cx + 13} y={props.y + 7} fontSize={10} fontWeight={600} fill={THEME.text}>
              {truncateToWidth(entry.label, nameW, 10)}
            </text>
            <text
              className="zx-num"
              x={Math.max(pctW + 1, cx + step - 3)}
              y={props.y + 7}
              fontSize={10}
              textAnchor="end"
              fill={THEME.textDim}
            >
              {entry.pct}
            </text>
            {props.twoLine && (
              <text
                className="zx-num"
                x={Math.max(valueW + 1, cx + step - 3)}
                y={props.y + 20}
                fontSize={10}
                textAnchor="end"
                fill={THEME.textDim}
              >
                {entry.value}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

/** Two-line rows need at least 23px pitch; single lines compress to fit the height. */
export function legendPitch(twoLine: boolean, count: number, height: number): number {
  return twoLine
    ? Math.min(30, Math.max(23, (height - 10) / Math.max(1, count)))
    : Math.min(16, Math.max(10, (height - 8) / Math.max(1, count)))
}

/** Vertical span of one legend row including text ascenders and descenders. */
export function legendSpan(twoLine: boolean): number {
  return twoLine ? 24 : 11
}

/** Vertical legend list beside a pie: dot, name, right-aligned share and quantity. */
export function LegendColumn(props: LegendProps & { height: number; rowHitArea?: boolean }): ReactElement {
  const pitch = legendPitch(props.twoLine, props.entries.length, props.height)
  return (
    <g>
      {props.entries.map((entry, i) => {
        const rowY = props.y + i * pitch
        const pctW = textWidth(entry.pct, 10)
        const valueW = textWidth(entry.value, 10)
        const nameW = Math.max(4, props.width - 13 - pctW - 7)
        return (
          <g
            key={entry.key}
            data-zx-key={entry.key}
            className={legendParts(props.hoverKey === entry.key, props.offOf(entry.key))}
            onMouseEnter={() => props.onHover(entry.key)}
            onMouseLeave={() => props.onHover(null)}
            onClick={props.onSelect === undefined ? undefined : () => props.onSelect?.(entry.key)}
          >
            <title>{`${entry.label} · ${entry.value} · ${entry.pct}`}</title>
            {props.rowHitArea && <rect x={props.x} y={rowY} width={props.width} height={pitch} fill="transparent" />}
            <rect className="zx-dot" x={props.x} y={rowY} width={8} height={8} rx={2} fill={entry.color} />
            <text className="zx-name" x={props.x + 13} y={rowY + 7} fontSize={10} fontWeight={600} fill={THEME.text}>
              {truncateToWidth(entry.label, nameW, 10)}
            </text>
            <text
              className="zx-num"
              x={Math.max(props.x + pctW + 1, props.x + props.width)}
              y={rowY + 7}
              fontSize={10}
              textAnchor="end"
              fill={THEME.textDim}
            >
              {entry.pct}
            </text>
            {props.twoLine && (
              <text
                className="zx-num"
                x={Math.max(props.x + valueW + 1, props.x + props.width)}
                y={rowY + 20}
                fontSize={10}
                textAnchor="end"
                fill={THEME.textDim}
              >
                {entry.value}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

export interface TipProps {
  x: number
  y: number
  width: number
  height: number
  name: string
  value: string
  pct: string
}

/** Compact `name · value · share` bubble clamped inside the canvas; only the name truncates. */
export function Tip(props: TipProps): ReactElement {
  const tail = ` · ${props.value}${props.pct ? ` · ${props.pct}` : ''}`
  const name = truncateToWidth(props.name, Math.max(8, props.width - 18 - textWidth(tail, 10)), 10)
  const shown = `${name}${tail}`
  const w = Math.min(Math.max(28, props.width - 4), textWidth(shown, 10) + 14)
  const x = Math.max(2, Math.min(props.width - w - 2, props.x - w / 2))
  const y = Math.max(2, Math.min(props.height - 22, props.y - 26))
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={20} rx={3} fill={THEME.tip} stroke={THEME.cardBorder} strokeWidth={1} />
      <text className="zx-num" x={x + 7} y={y + 13} fontSize={10} fill={THEME.textDim}>
        {shown}
      </text>
    </g>
  )
}

/** Rendered text bounds; clamping and verification share this estimate. */
export function textBox(x: number, y: number, text: string, fontSize: number, anchor?: string): { x0: number; x1: number; y0: number; y1: number } {
  const w = textWidth(text, fontSize)
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
  return { x0, x1: x0 + w, y0: y - fontSize * 0.85, y1: y + fontSize * 0.3 }
}

/** Five scale levels 0, 1/4, 1/2, 3/4, 1 of [min,max], matching the benchmark tick grid. */
export function levels5(min: number, max: number): number[] {
  return [0, 1, 2, 3, 4].map(k => min + ((max - min) * k) / 4)
}

/** Axis label for a fractional level: integer labels on coarse scales. */
export function axisLabel(value: number, step: number): string {
  return formatNumber(step >= 1 ? Math.round(value) : Math.round(value * 100) / 100)
}

/** Rounded share percent text for legends and tooltips. */
export function pctText(value: number, total: number): string {
  return total > 0 ? `${Math.round((value / total) * 100)}%` : '0%'
}
