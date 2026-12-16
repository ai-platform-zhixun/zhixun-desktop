import { ReferenceGuides, referenceGuides, referenceGuideProperties } from '../referenceGuides'
import { useId, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, scaleLinear, smoothPath, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS, GRID_DASH, LegendRow, Tip, itemClass, levels5, axisLabel, pctText } from './parts'
import type { LegendEntry } from './parts'
import { ZoomableLine } from './zoomableLine'

interface LineSeries {
  name: string
  values: number[]
  intervals?: ([number, number] | null)[]
  anomalies?: ReadonlySet<number>
}

export interface LineData {
  categories: string[]
  series: LineSeries[]
  total: number
}

function prepareLine(bound: BoundData, config: Record<string, unknown>): LineData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const seriesField = bound.mapping.series
  const categories: string[] = []
  const index = new Map<string, number>()
  const categoryAt = (key: string): number => {
    let i = index.get(key)
    if (i === undefined) {
      i = categories.length
      index.set(key, i)
      categories.push(key)
    }
    return i
  }
  let series: LineSeries[]
  if (typeof valueField === 'string' && typeof seriesField === 'string') {
    const bySeries = new Map<string, number[]>()
    for (const entry of bound.rows) {
      const name = String(entry[seriesField] ?? '')
      const values = bySeries.get(name) ?? []
      const i = categoryAt(String(entry[categoryField ?? ''] ?? ''))
      values[i] = Number(entry[valueField]) || 0
      bySeries.set(name, values)
    }
    series = [...bySeries.entries()].map(([name, values]) => ({
      name,
      values: categories.map((_, i) => values[i] ?? 0),
    }))
  } else {
    const fields = [valueField, seriesField].filter((f): f is string => typeof f === 'string')
    const slots: number[] = []
    for (const entry of bound.rows) {
      slots.push(typeof categoryField === 'string'
        ? categoryAt(String(entry[categoryField] ?? ''))
        : categoryAt(String(slots.length + 1)))
    }
    series = fields.map(field => {
      const values: number[] = new Array(categories.length).fill(0)
      bound.rows.forEach((entry, i) => { values[slots[i] ?? i] = Number(entry[field]) || 0 })
      return { name: field, values }
    })
  }
  const { lower, upper } = bound.mapping
  if (config['intervalBand'] === true && lower && upper) {
    const byName = new Map<string, ([number, number] | null)[]>()
    for (const item of series) byName.set(item.name, new Array(categories.length).fill(null))
    bound.rows.forEach((entry, position) => {
      const category = typeof categoryField === 'string' ? String(entry[categoryField] ?? '') : String(position + 1)
      const slot = index.get(category)
      const low = entry[lower]
      const high = entry[upper]
      const a = (typeof low === 'number' || typeof low === 'string' && low.trim() !== '') ? Number(low) : NaN
      const b = (typeof high === 'number' || typeof high === 'string' && high.trim() !== '') ? Number(high) : NaN
      if (slot === undefined || !Number.isFinite(a) || !Number.isFinite(b) || a > b) return
      const name = typeof seriesField === 'string' && typeof valueField === 'string' ? String(entry[seriesField] ?? '') : series[0]?.name
      if (name === undefined) return
      const intervals = byName.get(name)
      if (intervals) intervals[slot] = [a, b]
    })
    series = series.map(item => ({ ...item, intervals: byName.get(item.name) }))
  }
  if (config['showAnomalies'] === true) {
    const threshold = config['anomalyThreshold']
    const flagField = bound.mapping.anomaly
    const flagValue = normalizeFlag(config['anomalyValue'] ?? '异常')
    const hasThreshold = typeof threshold === 'number' && Number.isFinite(threshold)
    if (flagField || hasThreshold) {
      const marks = new Map(series.map(item => [item.name, new Set<number>()]))
      bound.rows.forEach((row, rowIndex) => {
        const category = categoryField ? String(row[categoryField] ?? '') : String(rowIndex + 1)
        const slot = index.get(category)
        if (slot === undefined) return
        for (const item of series) {
          const grouped = typeof valueField === 'string' && typeof seriesField === 'string'
          if (grouped && item.name !== String(row[seriesField] ?? '')) continue
          const value = row[grouped ? valueField : item.name]
          const number = typeof value === 'number' || typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
          const points = marks.get(item.name)!
          const flagged = flagField ? flagValue !== '' && normalizeFlag(row[flagField]) === flagValue : hasThreshold && number >= threshold
          if (Number.isFinite(number) && flagged) points.add(slot)
          else points.delete(slot)
        }
      })
      series = series.map(item => ({ ...item, anomalies: marks.get(item.name) }))
    }
  }
  const total = series.reduce((acc, s) => acc + s.values.reduce((a, b) => a + b, 0), 0)
  return { categories, series, total }
}

function normalizeFlag(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value).normalize('NFKC').trim().toLowerCase() : ''
}

interface PointTip {
  x: number
  y: number
  name: string
  value: string
  pct: string
}

interface LineHover {
  key: string
  tip: PointTip | null
}

function LineSvg({ data, config, style, width, height, emit, filter, clearFilter }: ComponentRenderProps<LineData>): ReactElement {
  const [hover, setHover] = useState<LineHover | null>(null)
  const areaId = useId().replace(/:/gu, '')
  const mode = config['mode'] === 'multi' ? 'multi' : 'single'
  const area = config['area'] === true
  const gradientArea = area && config['areaFill'] === 'gradient'
  const smooth = config['smooth'] === true
  const showPoints = config['showPoints'] !== false
  const showGrid = config['showGrid'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const shown = mode === 'single' ? data.series.slice(0, 1) : data.series
  const filterValues = Object.values(filter)
    .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number')
    .map(String)
  const offOf = (names: string[]): boolean =>
    filterValues.length > 0 && !names.some(name => filterValues.includes(name))
  const categoryFilter = filterValues.some(v => data.categories.includes(v))
  if (shown.length === 0 || data.categories.length === 0) {
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <rect x={0} y={0} width={width} height={height} fill={THEME.card} rx={8} />
        <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={13} textAnchor="middle">暂无数据</text>
      </svg>
    )
  }
  const guides = referenceGuides(config)
  const values = [...shown.flatMap(s => s.values), ...guides.extent]
  let yMin = typeof config['yMin'] === 'number' ? config['yMin'] : Math.min(...values)
  let yMax = typeof config['yMax'] === 'number' ? config['yMax'] : Math.max(...values)
  if (!(yMax > yMin)) {
    yMin -= 1
    yMax += 1
  }
  const seriesTotals = shown.map(s => s.values.reduce((a, b) => a + b, 0))
  const legendEntries: LegendEntry[] = shown.map((s, si) => ({
    key: s.name,
    label: s.name,
    color: shown.length > 1 ? colorAt(si, style) : accent,
    value: formatNumber(seriesTotals[si] ?? 0),
    pct: pctText(seriesTotals[si] ?? 0, data.total),
  }))
  const legendStep = width / Math.max(1, legendEntries.length)
  const showLegend = legendEntries.length > 0 && legendStep >= 24
  const legendTwoLine = showLegend && height >= 110 && legendStep >= 40
  const legendH = showLegend ? (legendTwoLine ? 26 : 14) : 0
  const tickStep = (yMax - yMin) / 4
  const ticks = levels5(yMin, yMax)
  const tickLabelW = Math.max(...ticks.map(tick => textWidth(axisLabel(tick, tickStep), 10)))
  const padL = Math.round(Math.min(44, Math.max(tickLabelW + 10, 18), Math.max(18, width * 0.35)))
  const padR = Math.round(Math.min(12, Math.max(6, width * 0.05)))
  const padT = (showLegend ? legendH + 7 : 0) + Math.min(7, Math.round(height * 0.06))
  const padB = Math.max(18, Math.min(24, Math.round(height * 0.3)))
  const plotW = Math.max(10, width - padL - padR)
  const plotH = Math.max(10, height - padT - padB)
  const gx0 = padL
  const gx1 = padL + plotW
  const gy0 = padT
  const gy1 = padT + plotH
  const n = data.categories.length
  const xAt = (i: number): number => (n <= 1 ? gx0 + plotW / 2 : gx0 + (i * plotW) / (n - 1))
  const yScale = scaleLinear(yMin, yMax, plotH)
  const yAt = (v: number): number => gy1 - yScale(v)
  const labelStep = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 40))))
  const color = (si: number): string => (shown.length > 1 ? colorAt(si, style) : accent)
  const hoverKey = hover?.key ?? null
  return (
    <svg
      width={width}
      height={height}
      role="img"
      className={hoverKey !== null ? 'zx-viz zx-dim' : 'zx-viz'}
      style={{ display: 'block', overflow: 'visible' }}
      onMouseLeave={() => {
        setHover(null)
        emit('hover', { category: null })
      }}
    >
      <style>{CHART_CSS}</style>
      {guides.extent.length > 0 && <ReferenceGuides guides={guides} x0={gx0} x1={gx1} y0={gy0} y1={gy1} position={yAt} />}
      {gradientArea && <defs>
        {shown.map((series, index) => (
          <linearGradient key={series.name} id={`${areaId}-${index}`} x1="0%" x2="0%" y1="0%" y2="100%">
            <stop offset="0%" stopColor={color(index)} stopOpacity={0.45} />
            <stop offset="100%" stopColor={color(index)} stopOpacity={0.04} />
          </linearGradient>
        ))}
      </defs>}
      {showGrid && ticks.map((tick, i) => (
        <line
          key={`grid-${tick}`}
          className="zx-grid"
          x1={gx0}
          y1={yAt(tick)}
          x2={gx1}
          y2={yAt(tick)}
          stroke={THEME.grid}
          strokeWidth={1}
          strokeDasharray={i === 0 ? undefined : GRID_DASH}
        />
      ))}
      {ticks.map(tick => (
        <text
          key={`tick-${tick}`}
          className="zx-num"
          x={gx0 - 6}
          y={Math.max(9, Math.min(yAt(tick) + 3, height - 2))}
          fill={THEME.textDim}
          fontSize={10}
          textAnchor="end"
        >
          {axisLabel(tick, tickStep)}
        </text>
      ))}
      {data.categories.map((category, i) => (i % labelStep === 0 || i === n - 1) && (() => {
        const tickLabel = truncateToWidth(category, 54, 10)
        const half = textWidth(tickLabel, 10) / 2
        return (
          <text
            key={`x-${i}`}
            className="zx-num"
            x={Math.max(half + 2, Math.min(xAt(i), width - half - 2))}
            y={gy1 + 15}
            fill={THEME.textDim}
            fontSize={10}
            textAnchor="middle"
          >
            {tickLabel}
          </text>
        )
      })())}
      {shown.map((s, si) => {
        const pts: Array<[number, number]> = s.values.map((v, i) => [xAt(i), yAt(v)])
        const line = smooth
          ? smoothPath(pts)
          : pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ')
        return (
          <g
            key={`line-${s.name}`}
            className={itemClass(hoverKey !== null && hoverKey === s.name, categoryFilter ? false : offOf([s.name]))}
            onMouseEnter={() => setHover(prev => ({ key: s.name, tip: prev?.key === s.name ? prev.tip : null }))}
          >
            {area && pts.length > 0 && (
              <path d={`${line} L ${xAt(n - 1)} ${gy1} L ${xAt(0)} ${gy1} Z`}
                fill={gradientArea ? `url(#${areaId}-${si})` : color(si)} opacity={gradientArea ? undefined : 0.16} />
            )}
            <path d={line} fill="none" stroke={color(si)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {s.values.map((v, i) => {
              const category = data.categories[i] ?? String(i + 1)
              const px = xAt(i)
              const py = yAt(v)
              const hitR = Math.max(2, Math.min(11, px, width - px, py, height - py))
              return (
                <g
                  key={`pt-${s.name}-${i}`}
                  className={categoryFilter || offOf([s.name, category]) ? 'zx-off' : undefined}
                >
                  <circle
                    cx={px}
                    cy={py}
                    r={hitR}
                    fill="transparent"
                    style={{ pointerEvents: 'all', cursor: 'pointer' }}
                    onMouseEnter={() => {
                      setHover({
                        key: s.name,
                        tip: {
                          x: px,
                          y: py,
                          name: shown.length > 1 ? `${category}/${s.name}` : category,
                          value: formatNumber(v),
                          pct: pctText(v, data.total),
                        },
                      })
                      emit('hover', { category, series: s.name, value: v })
                    }}
                    onClick={() => {
                      emit('click', { category, series: s.name, value: v })
                      emit('selection', { category })
                    }}
                  />
                  {showPoints && (
                    <circle cx={px} cy={py} r={3.2} fill={color(si)} stroke={THEME.card} strokeWidth={1.5} pointerEvents="none" />
                  )}
                </g>
              )
            })}
          </g>
        )
      })}
      {showLegend && (
        <LegendRow
          entries={legendEntries}
          x={0}
          y={7}
          width={width}
          twoLine={legendTwoLine}
          hoverKey={hoverKey}
          offOf={key => offOf([key])}
          onHover={key => setHover(key === null ? null : { key, tip: null })}
          onSelect={key => emit('selection', { category: key })}
        />
      )}
      {hover?.tip != null && (
        <Tip x={hover.tip.x} y={hover.tip.y} width={width} height={height} name={hover.tip.name} value={hover.tip.value} pct={hover.tip.pct} />
      )}
      {filterValues.length > 0 && (
        <text
          x={width - 6}
          y={14}
          fill={THEME.accent}
          fontSize={10}
          textAnchor="end"
          style={{ cursor: 'pointer' }}
          onClick={clearFilter}
        >
          ✕ 清除筛选
        </text>
      )}
    </svg>
  )
}

export const lineChart = defineComponent<LineData>({
  id: 'chart.line',
  kind: 'chart',
  source: 'self',
  name: { zh: '折线图', en: 'Line chart' },
  description: {
    zh: '折线图，支持单系列、多系列、面积填充与平滑曲线，悬浮数据点显示数值提示，点击下钻分类。',
    en: 'Line chart with single or multi series, area fill and smoothing, hover value tooltips and category selection.',
  },
  keywords: ['line', 'area', 'trend', '折线', '面积', '趋势', '时间序列'],
  version: '1.0.0',
  variants: [
    { zh: '单系列', en: 'Single series' },
    { zh: '多系列', en: 'Multi series' },
    { zh: '面积图', en: 'Area' },
    { zh: '多系列面积', en: 'Multi area' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类/时间字段', en: 'Category / time field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true, multiple: true },
    { key: 'series', label: { zh: '系列字段', en: 'Series field' }, role: 'series', required: false },
    { key: 'lower', label: { zh: '区间下限', en: 'Lower bound' }, role: 'value', required: false },
    { key: 'upper', label: { zh: '区间上限', en: 'Upper bound' }, role: 'value', required: false },
    { key: 'anomaly', label: { zh: '异常标记字段', en: 'Anomaly flag field' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      rangeZoom: {
        type: 'boolean',
        title: { zh: '渲染方式', en: 'Renderer' },
        labels: {
          false: { zh: '原生 SVG', en: 'Native SVG' },
          true: { zh: 'ECharts', en: 'ECharts' },
        },
        description: { zh: '选择 ECharts 后可拖动时间轴查看局部趋势，按数据原有顺序显示。', en: 'ECharts adds a range slider to inspect part of the series in source order.' },
        default: false,
      },
      ...referenceGuideProperties,
      referenceLabels: { type: 'boolean', title: { zh: '显示参考标注', en: 'Show reference labels' }, default: false },
      showAnomalies: { type: 'boolean', title: { zh: '显示异常点', en: 'Show anomalies' }, default: false },
      anomalyThreshold: { type: 'number', title: { zh: '异常阈值', en: 'Anomaly threshold' },
        description: { zh: '未绑定异常标记字段时，标出达到或超过阈值的数据点。', en: 'Without a bound flag field, mark values at or above this threshold.' } },
      anomalyValue: { type: 'string', title: { zh: '异常标记值', en: 'Anomaly flag value' }, default: '异常',
        description: { zh: '绑定了异常标记字段时使用此值，例如异常、1 或 true。', en: 'Match this value in the bound flag field, such as 异常, 1, or true.' } },
      mode: {
        type: 'enum',
        title: { zh: '系列模式', en: 'Series mode' },
        default: 'single',
        options: [
          { value: 'single', label: { zh: '单系列', en: 'Single' } },
          { value: 'multi', label: { zh: '多系列', en: 'Multi' } },
        ],
      },
      area: { type: 'boolean', title: { zh: '面积填充', en: 'Area fill' }, default: false },
      areaFill: {
        type: 'enum', title: { zh: '面积配色', en: 'Area shading' }, default: 'solid',
        options: [
          { value: 'solid', label: { zh: '纯色', en: 'Solid' } },
          { value: 'gradient', label: { zh: '渐变', en: 'Gradient' } },
        ],
      },
      smooth: { type: 'boolean', title: { zh: '平滑曲线', en: 'Smooth curve' }, default: false },
      showPoints: { type: 'boolean', title: { zh: '显示数据点', en: 'Show points' }, default: true },
      showGrid: { type: 'boolean', title: { zh: '显示网格线', en: 'Show grid' }, default: true },
      yMin: {
        type: 'number',
        title: { zh: 'Y 轴最小值', en: 'Y axis minimum' },
        description: { zh: '留空时自动取数据范围', en: 'Empty means automatic data range' },
      },
      yMax: {
        type: 'number',
        title: { zh: 'Y 轴最大值', en: 'Y axis maximum' },
        description: { zh: '留空时自动取数据范围', en: 'Empty means automatic data range' },
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '系列配色', en: 'Series palette' }, default: [] },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬浮数据点', en: 'Point hover' }, payload: '{ category, series, value }' },
    { type: 'click', label: { zh: '点击数据点', en: 'Point click' }, payload: '{ category, series, value }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category }' },
  ],
  sample: () => ({
    rows: [
      { month: '1月', metric: '销售额', amount: 326 },
      { month: '2月', metric: '销售额', amount: 298 },
      { month: '3月', metric: '销售额', amount: 372 },
      { month: '4月', metric: '销售额', amount: 415 },
      { month: '5月', metric: '销售额', amount: 468 },
      { month: '6月', metric: '销售额', amount: 512 },
      { month: '1月', metric: '成本', amount: 214 },
      { month: '2月', metric: '成本', amount: 205 },
      { month: '3月', metric: '成本', amount: 238 },
      { month: '4月', metric: '成本', amount: 256 },
      { month: '5月', metric: '成本', amount: 281 },
      { month: '6月', metric: '成本', amount: 302 },
    ],
    mapping: { category: 'month', value: 'amount', series: 'metric' },
  }),
  prepare: prepareLine,
  render: props => props.config['rangeZoom'] === true && !props.thumbnail
    && props.data.categories.length >= 2 && props.data.series.length > 0
    && props.width >= 140 && props.height >= 100
    ? <ZoomableLine {...props} />
    : <LineSvg {...props} />,
})
