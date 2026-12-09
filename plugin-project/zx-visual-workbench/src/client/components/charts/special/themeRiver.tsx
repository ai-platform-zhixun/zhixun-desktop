/**
 * Theme river chart (`chart.theme-river`).
 *
 * Multi-theme flow bands stacked around a centered baseline (simplified
 * silhouette offset). `prepare` sorts time keys, builds the stacked value
 * ranges per series, and the renderer fills smooth upper/lower boundaries
 * with one color per theme. A five-level dashed grid and a color-dot legend
 * back the plot; hovering a band or its legend dot dims everything else to
 * 0.35 in both directions.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'

interface RiverBand {
  name: string
  /** Per-time stacked range in value space. */
  lower: number[]
  upper: number[]
  total: number
  /** Time index where the band is thickest; used for label placement. */
  peakIndex: number
}

interface RiverData {
  times: string[]
  bands: RiverBand[]
  /** Half of the largest stacked total; the vertical domain is [-half, half]. */
  half: number
}

function timeRank(value: string): number | null {
  const numeric = Number(value)
  if (Number.isFinite(numeric)) return numeric
  const stamp = Date.parse(value)
  return Number.isFinite(stamp) ? stamp : null
}

function compareTimeKeys(left: string, right: string): number {
  const a = timeRank(left)
  const b = timeRank(right)
  if (a !== null && b !== null) return a - b
  if (a !== null) return -1
  if (b !== null) return 1
  return left === right ? 0 : left < right ? -1 : 1
}

function prepareRiver(bound: BoundData, config: Record<string, unknown>): RiverData {
  const timeField = bound.mapping.time ?? bound.mapping.category
  const seriesField = bound.mapping.series
  const valueField = bound.mapping.value
  const times: string[] = []
  const seriesNames: string[] = []
  const matrix = new Map<string, Map<string, number>>()
  if (timeField !== undefined && seriesField !== undefined && valueField !== undefined) {
    for (const row of bound.rows) {
      const time = String(row[timeField] ?? '')
      const series = String(row[seriesField] ?? '')
      const value = Number(row[valueField])
      if (time === '' || series === '' || !Number.isFinite(value)) continue
      if (!times.includes(time)) times.push(time)
      if (!seriesNames.includes(series)) seriesNames.push(series)
      const byTime = matrix.get(series) ?? new Map<string, number>()
      byTime.set(time, (byTime.get(time) ?? 0) + value)
      matrix.set(series, byTime)
    }
  }
  times.sort(compareTimeKeys)
  const offsetRaw = Math.trunc(typeof config['sortOffset'] === 'number' ? (config['sortOffset'] as number) : 0)
  const rotate = seriesNames.length === 0 ? 0 : ((offsetRaw % seriesNames.length) + seriesNames.length) % seriesNames.length
  const order = seriesNames.slice(rotate).concat(seriesNames.slice(0, rotate))
  const bands = order.map(name => {
    const byTime = matrix.get(name) ?? new Map<string, number>()
    return { name, values: times.map(time => byTime.get(time) ?? 0) }
  })
  const lower: number[][] = bands.map(() => [])
  const upper: number[][] = bands.map(() => [])
  let half = 1
  for (let t = 0; t < times.length; t += 1) {
    const total = bands.reduce((acc, band) => acc + (band.values[t] ?? 0), 0)
    half = Math.max(half, Math.abs(total) / 2)
    let cursor = -total / 2
    for (let s = 0; s < bands.length; s += 1) {
      const value = Math.max(0, bands[s]?.values[t] ?? 0)
      lower[s]?.push(cursor)
      cursor += value
      upper[s]?.push(cursor)
    }
  }
  return {
    times,
    half,
    bands: bands.map((band, index) => {
      const lows = lower[index] ?? []
      const ups = upper[index] ?? []
      let peakIndex = 0
      let peak = -1
      for (let i = 0; i < ups.length; i += 1) {
        const thickness = (ups[i] ?? 0) - (lows[i] ?? 0)
        if (thickness > peak) {
          peak = thickness
          peakIndex = i
        }
      }
      return {
        name: band.name,
        lower: lows,
        upper: ups,
        total: band.values.reduce((acc, value) => acc + value, 0),
        peakIndex,
      }
    }),
  }
}

/** Font size that keeps `text` inside `avail` px without truncating it. */
function fitFontSize(text: string, avail: number, font: number): number {
  const need = textWidth(text, font)
  return need <= avail ? font : Math.max(7, Math.floor((font * avail) / Math.max(1, need)))
}

/** Catmull-Rom / polyline segment chain (no leading move), for band outlines. */
function chain(points: Array<[number, number]>, smooth: boolean): string {
  if (!smooth) {
    return points.slice(1).map(point => ` L ${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join('')
  }
  let out = ''
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    if (p1 === undefined || p2 === undefined) continue
    const c1x = p1[0] + ((p2[0] - (p0?.[0] ?? p1[0])) / 3) * 0.5
    const c1y = p1[1] + ((p2[1] - (p0?.[1] ?? p1[1])) / 3) * 0.5
    const c2x = p2[0] - (((p3?.[0] ?? p2[0]) - p1[0]) / 3) * 0.5
    const c2y = p2[1] - (((p3?.[1] ?? p2[1]) - p1[1]) / 3) * 0.5
    out += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return out
}

export const themeRiverChart = defineComponent<RiverData>({
  id: 'chart.theme-river',
  kind: 'chart',
  source: 'self',
  name: { zh: '主题河流图', en: 'Theme river' },
  description: {
    zh: '多主题流带随时间起伏的河流图，居中对称堆叠、平滑边界填充，每主题一色，五级刻度虚线网格与色点图例联动，支持悬停与点击选中。',
    en: 'Theme river with centered silhouette stacking, smooth filled boundaries, one color per theme, a five-level dashed grid, a linked color-dot legend, hover and click selection.',
  },
  keywords: ['themeRiver', 'river', 'stream', 'stacked', '河流', '主题', '流带', '时序'],
  version: '1.0.0',
  variants: [
    { zh: '平滑流带', en: 'Smooth bands' },
    { zh: '折线流带', en: 'Linear bands' },
  ],
  fields: [
    { key: 'time', label: { zh: '时间字段', en: 'Time field' }, role: 'time', required: true },
    { key: 'series', label: { zh: '主题字段', en: 'Theme field' }, role: 'series', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showLabels: { type: 'boolean', title: { zh: '显示主题标签', en: 'Show labels' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示主题图例', en: 'Show legend' }, default: true },
      smooth: { type: 'boolean', title: { zh: '平滑边界', en: 'Smooth bands' }, default: true },
      sortOffset: {
        type: 'number',
        title: { zh: '主题排序偏移', en: 'Theme sort offset' },
        default: 0,
        min: -20,
        max: 20,
        step: 1,
        description: { zh: '按位旋转主题堆叠顺序', en: 'Rotates the theme stacking order' },
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '主题配色', en: 'Theme palette' }, default: [] },
      bandOpacity: { type: 'number', title: { zh: '流带透明度', en: 'Band opacity' }, default: 0.82, min: 0.2, max: 1, step: 0.05 },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬停主题', en: 'Theme hover' }, payload: '{ series, value }' },
    { type: 'click', label: { zh: '点击主题', en: 'Theme click' }, payload: '{ series, value }' },
    { type: 'selection', label: { zh: '选中主题', en: 'Theme selection' }, payload: '{ series }' },
  ],
  sample: () => ({
    rows: [
      { quarter: '2025Q1', topic: '云服务', revenue: 420 },
      { quarter: '2025Q1', topic: '数据平台', revenue: 260 },
      { quarter: '2025Q1', topic: '智能硬件', revenue: 320 },
      { quarter: '2025Q2', topic: '云服务', revenue: 510 },
      { quarter: '2025Q2', topic: '数据平台', revenue: 330 },
      { quarter: '2025Q2', topic: '智能硬件', revenue: 280 },
      { quarter: '2025Q3', topic: '云服务', revenue: 640 },
      { quarter: '2025Q3', topic: '数据平台', revenue: 420 },
      { quarter: '2025Q3', topic: '智能硬件', revenue: 360 },
      { quarter: '2025Q4', topic: '云服务', revenue: 720 },
      { quarter: '2025Q4', topic: '数据平台', revenue: 520 },
      { quarter: '2025Q4', topic: '智能硬件', revenue: 410 },
      { quarter: '2026Q1', topic: '云服务', revenue: 830 },
      { quarter: '2026Q1', topic: '数据平台', revenue: 610 },
      { quarter: '2026Q1', topic: '智能硬件', revenue: 470 },
      { quarter: '2026Q2', topic: '云服务', revenue: 950 },
      { quarter: '2026Q2', topic: '数据平台', revenue: 700 },
      { quarter: '2026Q2', topic: '智能硬件', revenue: 520 },
    ],
    mapping: { time: 'quarter', series: 'topic', value: 'revenue' },
  }),
  prepare: prepareRiver,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    if (width <= 0 || height <= 0) return null
    const showLabels = config['showLabels'] !== false
    const showLegend = config['showLegend'] !== false
    const smooth = config['smooth'] !== false
    const opacity = typeof style['bandOpacity'] === 'number' ? Math.max(0.2, Math.min(1, style['bandOpacity'] as number)) : 0.82
    const filterSeries = typeof filter['series'] === 'string' ? String(filter['series']) : ''
    const filterCategory = typeof filter['category'] === 'string' ? String(filter['category']) : ''
    const focusKey = hoverKey ?? (filterSeries !== '' ? filterSeries : filterCategory !== '' ? filterCategory : null)
    const dim = (name: string): number => (focusKey === null ? 1 : name === focusKey ? 1 : 0.35)
    if (data.times.length === 0 || data.bands.length === 0) {
      return (
        <svg width={width} height={height} role="img">
          <rect x={0} y={0} width={width} height={height} rx={8} fill={THEME.card} />
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }
    const legendH = showLegend && width >= 140 && height >= 70 ? 14 : 0
    const padL = 7
    const padR = 42
    const padT = 14 + legendH
    const padB = 21
    const plotW = Math.max(10, width - padL - padR)
    const plotH = Math.max(10, height - padT - padB)
    const xOf = (index: number): number =>
      data.times.length === 1 ? padL + plotW / 2 : padL + (plotW * index) / (data.times.length - 1)
    const yOf = (value: number): number => padT + plotH / 2 - (value / data.half) * (plotH / 2 - 3)
    const labelStep = Math.max(1, Math.ceil(data.times.length / 8))
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {[0, 1, 2, 3, 4].map(step => {
          const value = -data.half + (data.half * step) / 2
          const label = formatNumber(value)
          return (
            <g key={step} pointerEvents="none">
              <line
                x1={padL}
                y1={yOf(value)}
                x2={padL + plotW}
                y2={yOf(value)}
                stroke={THEME.grid}
                strokeWidth={1}
                strokeDasharray="2 3"
                opacity={0.7}
              />
              <text
                x={padL + plotW + 6}
                y={Math.max(9, Math.min(yOf(value) + 3, height - 2))}
                fill={THEME.textDim}
                fontSize={fitFontSize(label, Math.max(10, width - padL - plotW - 8), 10)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {label}
              </text>
            </g>
          )
        })}
        {data.bands.map((band, index) => {
          const color = colorAt(index, style)
          const upperPoints: Array<[number, number]> = band.upper.map((value, i) => [xOf(i), yOf(value)])
          const lowerPoints: Array<[number, number]> = band.lower.map((value, i) => [xOf(i), yOf(value)])
          const first = upperPoints[0]
          const lastLower = lowerPoints[lowerPoints.length - 1]
          const d = data.times.length === 1 || first === undefined || lastLower === undefined
            ? ''
            : `M ${first[0].toFixed(1)} ${first[1].toFixed(1)}${chain(upperPoints, smooth)} L ${lastLower[0].toFixed(1)} ${lastLower[1].toFixed(1)}${chain([...lowerPoints].reverse(), smooth)} Z`
          const peakX = xOf(band.peakIndex)
          const peakY = yOf(((band.upper[band.peakIndex] ?? 0) + (band.lower[band.peakIndex] ?? 0)) / 2)
          const peakThickness = Math.abs(yOf(band.lower[band.peakIndex] ?? 0) - yOf(band.upper[band.peakIndex] ?? 0))
          return (
            <g
              key={band.name}
              data-key={band.name}
              opacity={dim(band.name)}
              onMouseEnter={() => {
                setHoverKey(band.name)
                emit('hover', { series: band.name, value: band.total })
              }}
              onMouseLeave={() => {
                setHoverKey(null)
                emit('hover', { series: null, value: null })
              }}
            >
              {d === '' ? (
                <rect
                  x={padL + plotW / 2 - 40}
                  y={yOf(band.upper[0] ?? 0)}
                  width={80}
                  height={Math.max(1, Math.abs(yOf(band.lower[0] ?? 0) - yOf(band.upper[0] ?? 0)))}
                  fill={color}
                  opacity={opacity}
                  style={{ cursor: 'pointer' }}
                  onClick={() => { emit('click', { series: band.name, value: band.total }); emit('selection', { series: band.name }) }}
                >
                  <title>{`${band.name}：${formatNumber(band.total)}`}</title>
                </rect>
              ) : (
                <path
                  d={d}
                  fill={color}
                  stroke={THEME.bg}
                  strokeWidth={1}
                  opacity={opacity}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    emit('click', { series: band.name, value: band.total })
                    emit('selection', { series: band.name })
                  }}
                >
                  <title>{`${band.name}：${formatNumber(band.total)}`}</title>
                </path>
              )}
              {showLabels && peakThickness > 15 && (() => {
                const text = truncateToWidth(band.name, Math.max(12, plotW - 4), 11)
                const half = textWidth(text, 11) / 2
                return (
                  <text
                    x={Math.max(padL + half + 2, Math.min(peakX, padL + plotW - half - 2))}
                    y={peakY + 4}
                    fill={THEME.title}
                    fontSize={11}
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {text}
                  </text>
                )
              })()}
            </g>
          )
        })}
        {data.times.map((time, index) => index % labelStep === 0 ? (() => {
          const text = truncateToWidth(time, Math.max(12, (plotW / Math.max(1, data.times.length - 1)) * labelStep - 2), 10)
          const half = textWidth(text, 10) / 2
          return (
            <text
              key={time}
              x={Math.max(half + 2, Math.min(xOf(index), width - half - 2))}
              y={padT + plotH + 15}
              fill={focusKey !== null && time === focusKey ? THEME.title : THEME.textDim}
              fontSize={10}
              textAnchor="middle"
              pointerEvents="none"
            >
              {text}
            </text>
          )
        })() : null)}
        {legendH > 0 && (
          <g>
            {data.bands.map((band, index) => {
              const x = padL + index * 84
              if (x + 24 > width) return null
              const on = focusKey === band.name
              return (
                <g
                  key={band.name}
                  data-legend-key={band.name}
                  transform={`translate(${x}, 1)`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoverKey(band.name)
                    emit('hover', { series: band.name, value: band.total })
                  }}
                  onMouseLeave={() => {
                    setHoverKey(null)
                    emit('hover', { series: null, value: null })
                  }}
                  onClick={() => {
                    emit('click', { series: band.name, value: band.total })
                    emit('selection', { series: band.name })
                  }}
                >
                  <rect x={0} y={0} width={8} height={8} rx={2} fill={colorAt(index, style)} />
                  <text
                    x={12}
                    y={8}
                    fill={on ? THEME.title : THEME.textDim}
                    fontSize={10}
                    fontWeight={on ? 700 : 400}
                  >
                    {truncateToWidth(band.name, Math.max(8, Math.min(68, width - x - 16)), 10)}
                  </text>
                </g>
              )
            })}
          </g>
        )}
        {(filterSeries !== '' || filterCategory !== '') && (() => {
          const chipW = Math.min(122, Math.max(40, width - 4))
          const chipX = Math.max(2, width - chipW - 2)
          return (
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setHoverKey(null)
                clearFilter()
              }}
            >
              <rect x={chipX} y={4} width={chipW} height={20} rx={10} fill={THEME.card} stroke={THEME.cardBorder} />
              <text x={chipX + chipW / 2} y={18} fill={THEME.text} fontSize={10} textAnchor="middle">
                {truncateToWidth('清除筛选 ×', chipW - 12, 10)}
              </text>
            </g>
          )
        })()}
      </svg>
    )
  },
})
