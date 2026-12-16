/**
 * Shared chart toolkit: dark-first palette, scale helpers, and SVG geometry
 * used by the chart, process, and widget components.
 */

export const PALETTE = [
  '#2879ef', '#00b6a5', '#00c653', '#ff9d00', '#f86b12', '#ed3a98', '#8a4cf0', '#8dbdff', '#94a3b8', '#cecfd3',
]

export const CHART_COLORS = {
  blue: 'var(--zx-blue, #2879ef)',
  teal: 'var(--zx-teal, #00b6a5)',
  green: 'var(--zx-green, #00c653)',
  amber: 'var(--zx-amber, #ff9d00)',
  orange: 'var(--zx-orange, #f86b12)',
  pink: 'var(--zx-pink, #ed3a98)',
  purple: 'var(--zx-purple, #8a4cf0)',
  trend: 'var(--zx-trend, #8dbdff)',
  slate: 'var(--zx-slate, #94a3b8)',
  muted: 'var(--zx-muted, #cecfd3)',
}

const SERIES = Object.values(CHART_COLORS)

export const THEME = {
  bg: 'var(--zx-canvas, #19191a)',
  card: 'var(--zx-surface, #232324)',
  tile: 'var(--zx-tile, #2b2b2d)',
  cardBorder: 'var(--zx-border, #414144)',
  title: 'var(--zx-ink, #f4f4f5)',
  text: 'var(--zx-muted, #cecfd3)',
  textDim: 'var(--zx-slate, #94a3b8)',
  accent: '#2879ef',
  grid: 'var(--zx-track, #404043)',
  focus: CHART_COLORS.blue,
  tip: 'var(--zx-tip, #19191a)',
  danger: '#f86b12',
  ok: '#00c653',
  warn: '#ff9d00',
}

export const GRID_DASH = '2 3'

export function tint(color: string, intensity: number): string {
  return `color-mix(in srgb, ${color} ${intensity}%, ${THEME.card})`
}

export function colorAt(index: number, style?: Record<string, unknown>): string {
  const custom = Array.isArray(style?.palette) ? (style?.palette as string[]).filter(color => typeof color === 'string' && color !== '') : []
  const palette = custom.length > 0 ? custom : SERIES
  return palette[index % palette.length]
}

/** Resolve the workbench's CSS colors before passing them to a Canvas chart. */
export function resolveCanvasColor(color: string, css: CSSStyleDeclaration): string {
  const token = /^var\((--[^,]+),\s*([^)]*)\)$/u.exec(color)
  return token ? css.getPropertyValue(token[1]).trim() || token[2] : color
}

/** Linear scale mapping [min,max] to [0,size]; equal min/max map to the middle. */
export function scaleLinear(min: number, max: number, size: number): (value: number) => number {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max === min) return () => size / 2
  return value => ((value - min) / (max - min)) * size
}

/** Nice axis ticks: returns up to `count` rounded tick values within [min,max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return []
  if (min === max) return [min]
  const span = max - min
  const step = niceStep(span / Math.max(2, count))
  const start = Math.ceil(min / step) * step
  const ticks: number[] = []
  for (let value = start; value <= max && ticks.length < 20; value += step) {
    const rounded = Math.round(value * 1e9) / 1e9
    if (rounded >= min && rounded <= max) ticks.push(rounded)
  }
  return ticks
}

function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1
  const power = Math.pow(10, Math.floor(Math.log10(raw)))
  const fraction = raw / power
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return nice * power
}

/** Formats a number compactly for axis labels and stat displays. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '-'
  const abs = Math.abs(value)
  if (abs >= 1e8) return `${(value / 1e8).toFixed(1)}亿`
  if (abs >= 1e4) return `${(value / 1e4).toFixed(1)}万`
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(abs < 1 ? 2 : 1)
}

/** Rough rendered width in px of `text` at `fontSize`; CJK glyphs count as one em. */
export function textWidth(text: string, fontSize: number): number {
  let width = 0
  for (const ch of String(text)) {
    const code = ch.codePointAt(0) ?? 0
    if (code >= 0x2e80 || code >= 0xff00) width += fontSize
    else if (ch === ' ') width += fontSize * 0.3
    else if (ch >= '0' && ch <= '9') width += fontSize * 0.58
    else if (ch >= 'A' && ch <= 'Z') width += fontSize * 0.66
    else width += fontSize * 0.53
  }
  return width
}

/** Truncates a label to `maxChars` characters with an ellipsis. */
export function truncateLabel(text: string, maxChars: number): string {
  const value = String(text)
  return value.length > maxChars ? `${value.slice(0, Math.max(1, maxChars))}…` : value
}

/** Truncates `text` with an ellipsis so it renders within `maxWidth` px at `fontSize`. */
export function truncateToWidth(text: string, maxWidth: number, fontSize: number): string {
  const value = String(text)
  if (textWidth(value, fontSize) <= maxWidth) return value
  let out = ''
  for (const ch of value) {
    if (textWidth(`${out}${ch}…`, fontSize) > maxWidth) break
    out += ch
  }
  return out === '' ? '…' : `${out}…`
}

export interface ArcSlice {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Points on a circle; angles in degrees, 0 at 12 o'clock, clockwise. */
export function polar(cx: number, cy: number, radius: number, angleDeg: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)]
}

/** SVG arc path for a donut/pie slice between two angles in degrees. */
export function arcPath(cx: number, cy: number, outer: number, inner: number, startAngle: number, endAngle: number): string {
  const spread = endAngle - startAngle
  if (spread <= 0) return ''
  if (spread >= 359.99) {
    return [
      `M ${cx - outer} ${cy}`,
      `A ${outer} ${outer} 0 1 1 ${cx + outer} ${cy}`,
      `A ${outer} ${outer} 0 1 1 ${cx - outer} ${cy}`,
      'Z',
      `M ${cx - inner} ${cy}`,
      `A ${inner} ${inner} 0 1 0 ${cx + inner} ${cy}`,
      `A ${inner} ${inner} 0 1 0 ${cx - inner} ${cy}`,
      'Z',
    ].join(' ')
  }
  const large = spread > 180 ? 1 : 0
  const [ox1, oy1] = polar(cx, cy, outer, startAngle)
  const [ox2, oy2] = polar(cx, cy, outer, endAngle)
  const [ix2, iy2] = polar(cx, cy, inner, endAngle)
  const [ix1, iy1] = polar(cx, cy, inner, startAngle)
  return [
    `M ${ox1} ${oy1}`,
    `A ${outer} ${outer} 0 ${large} 1 ${ox2} ${oy2}`,
    `L ${ix2} ${iy2}`,
    `A ${inner} ${inner} 0 ${large} 0 ${ix1} ${iy1}`,
    'Z',
  ].join(' ')
}

/** Rounded rectangle path with per-corner radius. */
export function roundedRect(x: number, y: number, w: number, h: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2))
  return [
    `M ${x + r} ${y}`,
    `H ${x + w - r}`,
    `A ${r} ${r} 0 0 1 ${x + w} ${y + r}`,
    `V ${y + h - r}`,
    `A ${r} ${r} 0 0 1 ${x + w - r} ${y + h}`,
    `H ${x + r}`,
    `A ${r} ${r} 0 0 1 ${x} ${y + h - r}`,
    `V ${y + r}`,
    `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
    'Z',
  ].join(' ')
}

/** Catmull-Rom smoothing through points, emitted as cubic bezier segments. */
export function smoothPath(points: Array<[number, number]>, tension = 0.5): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`
  let path = `M ${points[0][0]} ${points[0][1]}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1x = p1[0] + ((p2[0] - p0[0]) * tension) / 3
    const c1y = p1[1] + ((p2[1] - p0[1]) * tension) / 3
    const c2x = p2[0] - ((p3[0] - p1[0]) * tension) / 3
    const c2y = p2[1] - ((p3[1] - p1[1]) * tension) / 3
    path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`
  }
  return path
}

/** Deterministic pseudo-random generator for jittered layouts (force graphs). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0xffffffff
  }
}

export const DEFAULT_FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif"
export const FONT_STACK = `var(--dsw-font-family, ${DEFAULT_FONT_STACK})`
export const CODE_FONT_STACK = "var(--ds-font-family-code, 'SF Mono', Consolas, Menlo, Courier, 'PingFang SC', 'Microsoft YaHei')"
