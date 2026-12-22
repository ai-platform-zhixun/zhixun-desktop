import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, polar, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS, GRID_DASH, LegendRow, Tip, itemClass, pctText } from './parts'
import type { LegendEntry } from './parts'

interface RadarGroup {
  name: string
  values: number[]
}

interface RadarData {
  axes: string[]
  groups: RadarGroup[]
  max: number
}

function prepareRadar(bound: BoundData, _config: Record<string, unknown>): RadarData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const seriesField = bound.mapping.series
  const axes: string[] = []
  const index = new Map<string, number>()
  const axisAt = (key: string): number => {
    let i = index.get(key)
    if (i === undefined) {
      i = axes.length
      index.set(key, i)
      axes.push(key)
    }
    return i
  }
  let groups: RadarGroup[]
  if (typeof valueField === 'string' && typeof seriesField === 'string') {
    const bySeries = new Map<string, number[]>()
    for (const entry of bound.rows) {
      const name = String(entry[seriesField] ?? '')
      const values = bySeries.get(name) ?? []
      const i = axisAt(String(entry[categoryField ?? ''] ?? ''))
      values[i] = Number(entry[valueField]) || 0
      bySeries.set(name, values)
    }
    groups = [...bySeries.entries()].map(([name, values]) => ({
      name,
      values: axes.map((_, i) => values[i] ?? 0),
    }))
  } else {
    const fields = [valueField, seriesField].filter((f): f is string => typeof f === 'string')
    const slots: number[] = []
    for (const entry of bound.rows) {
      slots.push(typeof categoryField === 'string'
        ? axisAt(String(entry[categoryField] ?? ''))
        : axisAt(String(slots.length + 1)))
    }
    groups = fields.map(field => {
      const values: number[] = new Array(axes.length).fill(0)
      bound.rows.forEach((entry, i) => { values[slots[i] ?? i] = Number(entry[field]) || 0 })
      return { name: field, values }
    })
  }
  const all = groups.flatMap(g => g.values)
  const max = all.length > 0 ? Math.max(...all) : 0
  return { axes, groups, max: max > 0 ? max : 1 }
}

interface VertexTip {
  x: number
  y: number
  name: string
  value: string
  pct: string
}

interface RadarHover {
  key: string
  tip: VertexTip | null
}

function RadarSvg({ data, config, style, width, height, thumbnail, emit, filter, clearFilter }: ComponentRenderProps<RadarData>): ReactElement {
  const [hover, setHover] = useState<RadarHover | null>(null)
  const mode = config['mode'] === 'compare' ? 'compare' : 'single'
  const showArea = config['showArea'] !== false
  const showDots = config['showDots'] !== false
  const levels = typeof config['levels'] === 'number'
    ? Math.min(8, Math.max(2, Math.round(config['levels'])))
    : 5
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const shown = mode === 'single' ? data.groups.slice(0, 1) : data.groups
  const filterValues = Object.values(filter)
    .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number')
    .map(String)
  const offOf = (names: string[]): boolean =>
    filterValues.length > 0 && !names.some(name => filterValues.includes(name))
  if (data.axes.length === 0 || shown.length === 0) {
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <rect x={0} y={0} width={width} height={height} fill={THEME.card} rx={8} />
        <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={13} textAnchor="middle">暂无数据</text>
      </svg>
    )
  }
  const color = (si: number): string => (shown.length > 1 ? colorAt(si, style) : accent)
  const groupTotals = shown.map(g => g.values.reduce((a, b) => a + b, 0))
  const shownTotal = groupTotals.reduce((a, b) => a + b, 0)
  const legendEntries: LegendEntry[] = shown.map((g, si) => ({
    key: g.name,
    label: g.name,
    color: color(si),
    value: formatNumber(groupTotals[si] ?? 0),
    pct: pctText(groupTotals[si] ?? 0, shownTotal),
  }))
  const legendStep = width / Math.max(1, legendEntries.length)
  const showLegend = !thumbnail && legendEntries.length > 0 && legendStep >= 24
  const legendTwoLine = showLegend && height >= 110 && legendStep >= 40
  const legendH = showLegend ? (legendTwoLine ? 26 : 14) : 0
  const padT = thumbnail ? 0 : (showLegend ? legendH + 7 : 0) + Math.min(7, Math.round(height * 0.06))
  const cx = width / 2
  const cy = padT + (height - padT) / 2
  const radius = Math.max(12, Math.min(width / 2, (height - padT) / 2) - (thumbnail ? 6 : 26))
  const n = data.axes.length
  const angleAt = (i: number): number => (i * 360) / n
  const polygon = (values: number[], className?: string): ReactElement => {
    const pts = values.map((v, i) => {
      const [x, y] = polar(cx, cy, (Math.max(0, v) / data.max) * radius, angleAt(i))
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    return <polygon className={className} points={pts.join(' ')} />
  }
  const hoverKey = hover?.key ?? null
  return (
    <svg
      width={width}
      height={height}
      role="img"
      className={hoverKey !== null ? 'zx-viz zx-dim' : 'zx-viz'}
      style={{ display: 'block', overflow: 'visible' }}
      onMouseLeave={() => setHover(null)}
    >
      <style>{CHART_CSS}</style>
      {Array.from({ length: levels }, (_, level) => (
        <g key={`grid-${level}`} fill="none" stroke={THEME.grid} strokeWidth={1} strokeDasharray={GRID_DASH}>
          {polygon(new Array<number>(n).fill(data.max * ((level + 1) / levels)), 'zx-grid')}
        </g>
      ))}
      {data.axes.map((axis, i) => {
        const [ex, ey] = polar(cx, cy, radius, angleAt(i))
        const [lx, ly] = polar(cx, cy, radius + 16, angleAt(i))
        const anchor = lx > cx + 4 ? 'start' : lx < cx - 4 ? 'end' : 'middle'
        const avail = anchor === 'start' ? width - lx - 2 : anchor === 'end' ? lx - 2 : 2 * Math.min(lx, width - lx) - 4
        return (
          <g key={`axis-${axis}`} className={offOf([axis]) ? 'zx-off' : undefined}>
            <line x1={cx} y1={cy} x2={ex} y2={ey} stroke={THEME.grid} strokeWidth={1} />
            <text
              x={lx}
              y={Math.max(10, Math.min(ly + 3, height - 2))}
              fill={THEME.text}
              fontSize={10}
              textAnchor={anchor}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                emit('click', { category: axis })
                emit('selection', { category: axis })
              }}
            >
              {truncateToWidth(axis, Math.max(12, avail), 10)}
            </text>
          </g>
        )
      })}
      {shown.map((group, si) => (
        <g
          key={`group-${group.name}`}
          className={itemClass(hoverKey !== null && hoverKey === group.name, offOf([group.name]))}
          onMouseEnter={() => setHover(prev => ({ key: group.name, tip: prev?.key === group.name ? prev.tip : null }))}
        >
          <g fill={color(si)} fillOpacity={showArea ? 0.18 : 0} stroke={color(si)} strokeWidth={2}>
            {polygon(group.values)}
          </g>
          {showDots && group.values.map((v, i) => {
            const [x, y] = polar(cx, cy, (Math.max(0, v) / data.max) * radius, angleAt(i))
            return (
              <circle
                key={`dot-${group.name}-${i}`}
                cx={x}
                cy={y}
                r={3.2}
                fill={color(si)}
                stroke={THEME.card}
                strokeWidth={1.2}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => {
                  setHover({
                    key: group.name,
                    tip: {
                      x,
                      y,
                      name: `${data.axes[i]}/${group.name}`,
                      value: formatNumber(v),
                      pct: pctText(v, groupTotals[si] ?? 1),
                    },
                  })
                  emit('hover', { category: data.axes[i], series: group.name, value: v })
                }}
                onClick={() => {
                  emit('click', { category: data.axes[i], series: group.name, value: v })
                  emit('selection', { category: data.axes[i] })
                }}
              />
            )
          })}
        </g>
      ))}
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
          y={12}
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

export const radarChart = defineComponent<RadarData>({
  id: 'chart.radar',
  kind: 'chart',
  source: 'self',
  name: { zh: '雷达图', en: 'Radar chart' },
  description: {
    zh: '雷达图，支持单组展示与多组对比，多边形网格、轴标签与半透明填充，点击轴或顶点选中指标。',
    en: 'Radar chart with single and compare modes, polygon grid, axis labels, translucent fills and axis selection.',
  },
  keywords: ['radar', 'spider', 'compare', '雷达', '蛛网', '指标对比'],
  version: '1.0.0',
  variants: [
    { zh: '单组', en: 'Single' },
    { zh: '多组对比', en: 'Compare' },
    { zh: '面积填充', en: 'Area fill' },
    { zh: '散点标记', en: 'Dots' },
  ],
  fields: [
    { key: 'category', label: { zh: '指标字段', en: 'Metric field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true, multiple: true },
    { key: 'series', label: { zh: '系列字段', en: 'Series field' }, role: 'series', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '展示形式', en: 'Mode' },
        default: 'single',
        options: [
          { value: 'single', label: { zh: '单组', en: 'Single' } },
          { value: 'compare', label: { zh: '多组对比', en: 'Compare' } },
        ],
      },
      showArea: { type: 'boolean', title: { zh: '面积填充', en: 'Area fill' }, default: true },
      showDots: { type: 'boolean', title: { zh: '显示顶点', en: 'Show dots' }, default: true },
      levels: {
        type: 'number',
        title: { zh: '网格层数', en: 'Grid levels' },
        default: 5,
        min: 2,
        max: 8,
        step: 1,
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
    { type: 'hover', label: { zh: '悬浮顶点', en: 'Vertex hover' }, payload: '{ category, series, value }' },
    { type: 'click', label: { zh: '点击轴或顶点', en: 'Axis / vertex click' }, payload: '{ category, series, value }' },
    { type: 'selection', label: { zh: '选中指标', en: 'Metric selection' }, payload: '{ category }' },
  ],
  sample: () => ({
    rows: [
      { metric: '响应速度', model: '当前版本', score: 88 },
      { metric: '准确率', model: '当前版本', score: 92 },
      { metric: '稳定性', model: '当前版本', score: 85 },
      { metric: '易用性', model: '当前版本', score: 76 },
      { metric: '扩展性', model: '当前版本', score: 81 },
      { metric: '安全性', model: '当前版本', score: 90 },
      { metric: '响应速度', model: '目标值', score: 95 },
      { metric: '准确率', model: '目标值', score: 96 },
      { metric: '稳定性', model: '目标值', score: 94 },
      { metric: '易用性', model: '目标值', score: 88 },
      { metric: '扩展性', model: '目标值', score: 90 },
      { metric: '安全性', model: '目标值', score: 95 },
    ],
    mapping: { category: 'metric', value: 'score', series: 'model' },
  }),
  prepare: prepareRadar,
  render: props => <RadarSvg {...props} />,
})
