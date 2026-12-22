/**
 * Custom series chart (`chart.custom`).
 *
 * A configurable mini combo chart that demonstrates the custom-series
 * capability: line/bar/area/dot rendering with an optional reference band
 * (min/max), a threshold line, and per-point value markers. A five-level
 * dashed grid backs the plot; the color-dot legend and the series hover dim
 * everything else to 0.35 in both directions.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'

interface CustomSeries {
  name: string
  /** Values aligned to `CustomData.categories`; missing rows are 0. */
  values: number[]
}

interface CustomData {
  categories: string[]
  series: CustomSeries[]
  min: number
  max: number
  total: number
}

function prepareCustom(bound: BoundData): CustomData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const seriesField = bound.mapping.series
  const categories: string[] = []
  const seriesNames: string[] = []
  const matrix = new Map<string, Map<string, number>>()
  if (categoryField !== undefined && valueField !== undefined) {
    for (const row of bound.rows) {
      const category = String(row[categoryField] ?? '')
      const value = Number(row[valueField])
      const series = seriesField === undefined ? (valueField) : String(row[seriesField] ?? '')
      if (category === '' || series === '' || !Number.isFinite(value)) continue
      if (!categories.includes(category)) categories.push(category)
      if (!seriesNames.includes(series)) seriesNames.push(series)
      const bySeries = matrix.get(series) ?? new Map<string, number>()
      bySeries.set(category, (bySeries.get(category) ?? 0) + value)
      matrix.set(series, bySeries)
    }
  }
  const series = seriesNames.map(name => {
    const byCategory = matrix.get(name) ?? new Map<string, number>()
    return { name, values: categories.map(category => byCategory.get(category) ?? 0) }
  })
  const flat = series.flatMap(entry => entry.values)
  return {
    categories,
    series,
    min: flat.length === 0 ? 0 : Math.min(0, ...flat),
    max: flat.length === 0 ? 0 : Math.max(0, ...flat),
    total: flat.reduce((acc, value) => acc + value, 0),
  }
}

/** Font size that keeps `text` inside `avail` px without truncating it. */
function fitFontSize(text: string, avail: number, font: number): number {
  const need = textWidth(text, font)
  return need <= avail ? font : Math.max(7, Math.floor((font * avail) / Math.max(1, need)))
}

export const customChart = defineComponent<CustomData>({
  id: 'chart.custom',
  kind: 'chart',
  source: 'self',
  name: { zh: '自定义系列图', en: 'Custom series chart' },
  description: {
    zh: '可配置的迷你组合图：折线/柱状/面积/散点，支持五级刻度虚线网格、参考区间带、阈值线、数据点数值标记与色点图例联动。',
    en: 'Configurable mini combo chart (line/bar/area/dot) with a five-level dashed grid, a reference band, threshold line, per-point value markers and a linked color-dot legend.',
  },
  keywords: ['custom', 'combo', 'series', 'threshold', 'band', '自定义', '组合图', '阈值', '参考区间'],
  version: '1.0.0',
  variants: [
    { zh: '折线', en: 'Line' },
    { zh: '柱状', en: 'Bar' },
    { zh: '面积', en: 'Area' },
    { zh: '散点', en: 'Dot' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'series', label: { zh: '系列字段', en: 'Series field' }, role: 'series', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      chartType: {
        type: 'enum',
        title: { zh: '图形类型', en: 'Chart type' },
        default: 'line',
        options: [
          { value: 'line', label: { zh: '折线', en: 'Line' } },
          { value: 'bar', label: { zh: '柱状', en: 'Bar' } },
          { value: 'area', label: { zh: '面积', en: 'Area' } },
          { value: 'dot', label: { zh: '散点', en: 'Dot' } },
        ],
      },
      showSpark: { type: 'boolean', title: { zh: '显示数值标记', en: 'Show value markers' }, default: false },
      showBand: { type: 'boolean', title: { zh: '显示参考区间', en: 'Show reference band' }, default: false },
      bandMin: { type: 'number', title: { zh: '区间下限', en: 'Band min' }, default: 0 },
      bandMax: { type: 'number', title: { zh: '区间上限', en: 'Band max' }, default: 100 },
      showThreshold: { type: 'boolean', title: { zh: '显示阈值线', en: 'Show threshold line' }, default: false },
      threshold: { type: 'number', title: { zh: '阈值', en: 'Threshold' }, default: 50 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '系列配色', en: 'Series palette' }, default: [] },
      valueFormat: {
        type: 'enum',
        title: { zh: '数值格式', en: 'Value format' },
        default: 'auto',
        options: [
          { value: 'auto', label: { zh: '自动', en: 'Auto' } },
          { value: 'plain', label: { zh: '原始值', en: 'Plain' } },
        ],
      },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬停数据点', en: 'Point hover' }, payload: '{ category, series, value }' },
    { type: 'click', label: { zh: '点击数据点', en: 'Point click' }, payload: '{ category, series, value }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category, series }' },
  ],
  sample: () => ({
    rows: [
      { month: '1月', metric: 62, line: '华东' }, { month: '1月', metric: 48, line: '华南' }, { month: '1月', metric: 35, line: '华北' },
      { month: '2月', metric: 71, line: '华东' }, { month: '2月', metric: 52, line: '华南' }, { month: '2月', metric: 33, line: '华北' },
      { month: '3月', metric: 68, line: '华东' }, { month: '3月', metric: 61, line: '华南' }, { month: '3月', metric: 40, line: '华北' },
      { month: '4月', metric: 80, line: '华东' }, { month: '4月', metric: 58, line: '华南' }, { month: '4月', metric: 44, line: '华北' },
      { month: '5月', metric: 86, line: '华东' }, { month: '5月', metric: 66, line: '华南' }, { month: '5月', metric: 42, line: '华北' },
      { month: '6月', metric: 92, line: '华东' }, { month: '6月', metric: 74, line: '华南' }, { month: '6月', metric: 51, line: '华北' },
      { month: '7月', metric: 88, line: '华东' }, { month: '7月', metric: 79, line: '华南' }, { month: '7月', metric: 55, line: '华北' },
      { month: '8月', metric: 97, line: '华东' }, { month: '8月', metric: 83, line: '华南' }, { month: '8月', metric: 60, line: '华北' },
    ],
    mapping: { category: 'month', value: 'metric', series: 'line' },
  }),
  prepare: prepareCustom,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverCell, setHoverCell] = useState<string | null>(null)
    const [hoverSeries, setHoverSeries] = useState<string | null>(null)
    if (width <= 0 || height <= 0) return null
    const chartType = config['chartType'] === 'bar' || config['chartType'] === 'area' || config['chartType'] === 'dot'
      ? (config['chartType'] as string)
      : 'line'
    const showSpark = config['showSpark'] === true
    const showBand = config['showBand'] === true
    const showThreshold = config['showThreshold'] === true
    const bandMin = typeof config['bandMin'] === 'number' ? (config['bandMin'] as number) : 0
    const bandMax = typeof config['bandMax'] === 'number' ? (config['bandMax'] as number) : 100
    const threshold = typeof config['threshold'] === 'number' ? (config['threshold'] as number) : 0
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
    const filterSeries = typeof filter['series'] === 'string' ? String(filter['series']) : ''
    const filterCategory = typeof filter['category'] === 'string' ? String(filter['category']) : ''
    const seriesFocus = hoverSeries ?? (filterSeries !== '' ? filterSeries : null)
    const categoryFocus = filterCategory !== '' ? filterCategory : null
    const markOpacity = (series: string, category: string): number => {
      if (hoverCell !== null) return hoverCell === `${series}|${category}` ? 1 : 0.35
      if (seriesFocus !== null) return series === seriesFocus ? 1 : 0.35
      if (categoryFocus !== null) return category === categoryFocus ? 1 : 0.35
      return 1
    }
    const lineOpacity = (series: string): number => {
      if (hoverCell !== null) return hoverCell.startsWith(`${series}|`) ? 1 : 0.35
      if (seriesFocus !== null) return series === seriesFocus ? 1 : 0.35
      return 1
    }
    if (data.categories.length === 0 || data.series.length === 0) {
      return (
        <svg width={width} height={height} role="img">
          <rect x={0} y={0} width={width} height={height} rx={8} fill={THEME.card} />
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }
    const padL = 7
    const padR = 49
    const padT = 21
    const padB = 21
    const plotW = Math.max(10, width - padL - padR)
    const plotH = Math.max(10, height - padT - padB)
    const lo = Math.min(data.min, showBand ? Math.min(bandMin, bandMax) : data.min, showThreshold ? threshold : data.min)
    const hi = Math.max(data.max, showBand ? Math.max(bandMin, bandMax) : data.max, showThreshold ? threshold : data.max)
    const span = Math.max(1e-9, hi - lo)
    const yOf = (value: number): number => padT + plotH - ((value - lo) / span) * plotH
    const band = plotW / Math.max(1, data.categories.length)
    const xOf = (index: number): number => padL + band * (index + 0.5)
    const ticks = [0, 1, 2, 3, 4].map(step => lo + ((hi - lo) * step) / 4)
    const seriesCount = Math.max(1, data.series.length)
    const baseY = yOf(Math.max(lo, Math.min(hi, 0)))
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {ticks.map(tick => (
          <g key={tick} pointerEvents="none">
            <line x1={padL} y1={yOf(tick)} x2={padL + plotW} y2={yOf(tick)} stroke={THEME.grid} strokeWidth={1} strokeDasharray="2 3" opacity={0.7} />
            <text
              x={padL + plotW + 6}
              y={Math.max(9, Math.min(yOf(tick) + 3, height - 2))}
              fill={THEME.textDim}
              fontSize={fitFontSize(format(tick), Math.max(10, width - padL - plotW - 8), 10)}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {format(tick)}
            </text>
          </g>
        ))}
        {showBand && (
          <g pointerEvents="none">
            <rect x={padL} y={Math.min(yOf(bandMin), yOf(bandMax))} width={plotW}
              height={Math.max(1, Math.abs(yOf(bandMin) - yOf(bandMax)))} fill={accent} opacity={0.1} />
            <line x1={padL} y1={yOf(bandMin)} x2={padL + plotW} y2={yOf(bandMin)} stroke={accent} strokeWidth={1} strokeDasharray="4 4" opacity={0.6} />
            <line x1={padL} y1={yOf(bandMax)} x2={padL + plotW} y2={yOf(bandMax)} stroke={accent} strokeWidth={1} strokeDasharray="4 4" opacity={0.6} />
            {(() => {
              const values = `${format(Math.min(bandMin, bandMax))}~${format(Math.max(bandMin, bandMax))}`
              const avail = Math.max(16, width - padL - 6)
              const valueFont = fitFontSize(values, avail, 10)
              const prefix = truncateToWidth('参考区间', Math.max(0, avail - textWidth(values, valueFont) - 4), 10)
              return (
                <text
                  x={padL + 4}
                  y={Math.max(11, Math.min(yOf(bandMin), yOf(bandMax)) - 4)}
                  fill={accent}
                  opacity={0.9}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  <tspan fontSize={10}>{prefix === '' ? '' : `${prefix} `}</tspan>
                  <tspan fontSize={valueFont}>{values}</tspan>
                </text>
              )
            })()}
          </g>
        )}
        {showThreshold && (
          <g pointerEvents="none">
            <line x1={padL} y1={yOf(threshold)} x2={padL + plotW} y2={yOf(threshold)} stroke={THEME.warn} strokeWidth={1.4} strokeDasharray="6 4" />
            {(() => {
              const label = `阈值 ${format(threshold)}`
              const font = fitFontSize(label, Math.max(16, width - padL - 6), 10)
              return (
                <text
                  x={padL + 4}
                  y={Math.max(11, yOf(threshold) - 4)}
                  fill={THEME.warn}
                  fontSize={font}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {label}
                </text>
              )
            })()}
          </g>
        )}
        {chartType === 'bar' && data.series.map((series, si) => {
          const each = (band * 0.72) / seriesCount
          return series.values.map((value, ci) => {
            const category = data.categories[ci] ?? String(ci + 1)
            const top = Math.min(yOf(value), baseY)
            const h = Math.max(1, Math.abs(yOf(value) - baseY))
            return (
              <rect
                key={`${series.name}-${ci}`}
                x={xOf(ci) - (band * 0.72) / 2 + si * each}
                y={top}
                width={Math.max(1, each * 0.86)}
                height={h}
                rx={2}
                fill={colorAt(si, style)}
                opacity={markOpacity(series.name, category) * 0.9}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => {
                  setHoverCell(`${series.name}|${category}`)
                  emit('hover', { category, series: series.name, value })
                }}
                onMouseLeave={() => {
                  setHoverCell(null)
                  emit('hover', { category: null, series: null, value: null })
                }}
                onClick={() => {
                  emit('click', { category, series: series.name, value })
                  emit('selection', { category, series: series.name })
                }}
              >
                <title>{`${category} · ${series.name}：${format(value)}`}</title>
              </rect>
            )
          })
        })}
        {data.series.map((series, si) => {
          const color = colorAt(si, style)
          const points: Array<[number, number]> = series.values.map((value, ci) => [xOf(ci), yOf(value)])
          const line = points.map(point => `${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(' ')
          return (
            <g key={series.name} data-series={series.name}>
              {chartType === 'area' && points.length > 1 && (
                <polygon
                  points={`${line} ${xOf(points.length - 1).toFixed(1)},${baseY.toFixed(1)} ${padL + band / 2},${baseY.toFixed(1)}`}
                  fill={color}
                  opacity={lineOpacity(series.name) * 0.18}
                  pointerEvents="none"
                />
              )}
              {(chartType === 'line' || chartType === 'area') && points.length > 1 && (
                <polyline
                  points={line}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  opacity={lineOpacity(series.name)}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoverSeries(series.name)
                    emit('hover', { category: null, series: series.name, value: null })
                  }}
                  onMouseLeave={() => {
                    setHoverSeries(null)
                    emit('hover', { category: null, series: null, value: null })
                  }}
                />
              )}
              {points.map((point, ci) => {
                const value = series.values[ci] ?? 0
                const category = data.categories[ci] ?? String(ci + 1)
                return (
                  <g key={ci} data-mark={`${series.name}|${category}`} opacity={markOpacity(series.name, category)}>
                    {(chartType === 'line' || chartType === 'area' || chartType === 'dot') && (
                      <circle
                        cx={point[0]}
                        cy={point[1]}
                        r={chartType === 'dot' ? 4.5 : 3}
                        fill={chartType === 'dot' ? color : THEME.bg}
                        stroke={color}
                        strokeWidth={chartType === 'dot' ? 0 : 1.6}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => {
                          setHoverCell(`${series.name}|${category}`)
                          emit('hover', { category, series: series.name, value })
                        }}
                        onMouseLeave={() => {
                          setHoverCell(null)
                          emit('hover', { category: null, series: null, value: null })
                        }}
                        onClick={() => {
                          emit('click', { category, series: series.name, value })
                          emit('selection', { category, series: series.name })
                        }}
                      >
                        <title>{`${category} · ${series.name}：${format(value)}`}</title>
                      </circle>
                    )}
                    {showSpark && (() => {
                      const text = format(value)
                      const half = textWidth(text, 10) / 2
                      return (
                        <text
                          x={Math.max(half + 2, Math.min(point[0], width - half - 2))}
                          y={Math.max(11, point[1] - 8)}
                          fill={THEME.textDim}
                          fontSize={10}
                          textAnchor="middle"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                          pointerEvents="none"
                        >
                          {text}
                        </text>
                      )
                    })()}
                  </g>
                )
              })}
            </g>
          )
        })}
        {data.categories.map((category, ci) => {
          const text = truncateToWidth(category, Math.max(12, band - 2), 10)
          const half = textWidth(text, 10) / 2
          return (
            <text
              key={category}
              x={Math.max(half + 2, Math.min(xOf(ci), width - half - 2))}
              y={padT + plotH + 15}
              fill={categoryFocus === category ? THEME.title : THEME.textDim}
              fontSize={10}
              textAnchor="middle"
              pointerEvents="none"
            >
              {text}
            </text>
          )
        })}
        {data.series.length > 1 && (
          <g>
            {data.series.map((series, si) => {
              const legendX = padL + si * 84
              if (legendX + 24 > width) return null
              const on = seriesFocus === series.name
              return (
                <g
                  key={series.name}
                  data-legend-key={series.name}
                  transform={`translate(${legendX}, 2)`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoverSeries(series.name)
                    emit('hover', { category: null, series: series.name, value: null })
                  }}
                  onMouseLeave={() => {
                    setHoverSeries(null)
                    emit('hover', { category: null, series: null, value: null })
                  }}
                  onClick={() => {
                    emit('click', { category: null, series: series.name, value: null })
                    emit('selection', { category: null, series: series.name })
                  }}
                >
                  <rect x={0} y={0} width={8} height={8} rx={2} fill={colorAt(si, style)} />
                  <text
                    x={12}
                    y={8}
                    fill={on ? THEME.title : THEME.textDim}
                    fontSize={10}
                    fontWeight={on ? 700 : 400}
                  >
                    {truncateToWidth(series.name, Math.max(8, width - legendX - 16), 10)}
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
                setHoverCell(null)
                setHoverSeries(null)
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
