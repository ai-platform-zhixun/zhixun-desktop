import { ReferenceGuides, referenceGuides } from '../referenceGuides'
import { useState } from 'react'
import type { ReactElement } from 'react'
import type { SchemaNode } from '../../../../shared/schema'
import type { ComponentRenderProps } from '../../../registry/types'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS, CompactLegend, GRID_DASH, axisLabel, itemClass, levels5 } from './parts'

export interface CartesianPoint {
  value: number
  base?: number
  raw?: number
  tone?: 'positive' | 'negative' | 'total'
}

export interface CartesianData {
  categories: string[]
  series: {
    name: string
    kind: 'bar' | 'line' | 'area' | 'scatter'
    axis: 'left' | 'right'
    points: (CartesianPoint | null)[]
  }[]
  layout?: 'waterfall' | 'histogram'
  stackBars?: boolean
  rightPercent?: boolean
  message?: string
}

export const cartesianStyle: SchemaNode = {
  type: 'object',
  properties: {
    accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
    palette: { type: 'colors', title: { zh: '系列配色', en: 'Series colors' }, default: [] },
  },
}

export const cartesianEvents = [
  { type: 'hover', label: { zh: '悬停分类', en: 'Category hover' }, payload: '{ category, value }' },
  { type: 'selection', label: { zh: '选择分类', en: 'Select category' }, payload: '{ category, value }' },
  { type: 'click', label: { zh: '点击分类', en: 'Category click' }, payload: '{ category, value }' },
  { type: 'drilldown', label: { zh: '查看分类明细', en: 'Drill into category' }, payload: '{ category, value }' },
] satisfies import('../../../registry/types').ComponentEventSpec[]

export function numericValue(value: unknown): number | undefined {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

function axisDomain(series: CartesianData['series'], axis: 'left' | 'right'): [number, number] {
  let min = 0
  let max = 0
  for (const item of series) {
    if (item.axis !== axis) continue
    for (const point of item.points) {
      if (!point) continue
      min = Math.min(min, point.value, point.base ?? 0)
      max = Math.max(max, point.value, point.base ?? 0)
    }
  }
  return [min, min === max ? 1 : max]
}

export function CartesianPlot({ data, config, style, width, height, thumbnail = false, emit, selection }: ComponentRenderProps<CartesianData>): ReactElement {
  const [hovered, setHovered] = useState<number>()
  const { categories, series, layout } = data
  if (categories.length === 0 || !series.some(item => item.points.some(point => point !== null))) {
    return <svg width={width} height={height} role="img">
      {!thumbnail && <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">{data.message ?? '暂无数据'}</text>}
    </svg>
  }
  const dual = series.some(item => item.axis === 'right')
  const guides = referenceGuides(config)
  const hasLeft = series.some(item => item.axis === 'left') || guides.extent.length > 0
  const leftUnit = typeof config['leftUnit'] === 'string' ? config['leftUnit'] : ''
  const rightUnit = data.rightPercent ? '%' : typeof config['rightUnit'] === 'string' ? config['rightUnit'] : ''
  const [leftMin, leftMax] = axisDomain(series, 'left')
  const leftDomain: [number, number] = [Math.min(leftMin, ...guides.extent), Math.max(leftMax, ...guides.extent)]
  const rightDomain: [number, number] = data.rightPercent ? [0, 100] : axisDomain(series, 'right')
  const leftTicks = levels5(...leftDomain)
  const rightTicks = levels5(...rightDomain)
  const leftStep = (leftDomain[1] - leftDomain[0]) / 4
  const rightStep = (rightDomain[1] - rightDomain[0]) / 4
  const gutter = (ticks: number[], step: number, unit: string) =>
    Math.min(width * 0.18, 8 + Math.max(...ticks.map(tick => textWidth(axisLabel(tick, step) + unit, 10))))
  const left = thumbnail || !hasLeft ? 9 : gutter(leftTicks, leftStep, leftUnit)
  const right = width - (thumbnail ? 9 : dual ? gutter(rightTicks, rightStep, rightUnit) : 10)
  const hasLegend = !thumbnail && layout === undefined && height >= 90
  const top = hasLegend ? 26 : 9
  const bottom = Math.max(top + 1, height - (thumbnail ? 9 : 24))
  const band = Math.max(1, right - left) / categories.length
  const center = (index: number) => left + (index + 0.5) * band
  const y = (value: number, axis: 'left' | 'right') => {
    const [min, max] = axis === 'left' ? leftDomain : rightDomain
    return bottom - (bottom - top) * ((value / 2 - min / 2) / (max / 2 - min / 2))
  }
  const barCount = series.filter(item => item.kind === 'bar').length
  const layerFor = { area: 0, bar: 1, line: 2, scatter: 2 }
  const layers = series.map((item, index) => ({ item, index }))
    .sort((left, right) => layerFor[left.item.kind] - layerFor[right.item.kind])
  const barWidth = band * (layout === 'histogram' ? 0.98 : 0.72) / (data.stackBars ? 1 : Math.max(1, barCount))
  const active = (index: number) => hovered === index || selection === categories[index]
  const getTip = (index: number) => [
    categories[index],
    ...series.flatMap(item => {
      const point = item.points[index]
      if (!point) return []
      const val = formatNumber(point.raw ?? point.value)
      const unit = item.axis === 'right' ? rightUnit : leftUnit
      return [`${item.name} ${val}${unit}`]
    }),
  ]
  const payload = (index: number) => {
    const main = series[0]?.points[index]
    return { category: categories[index], value: main?.raw ?? main?.value ?? null }
  }
  const select = (index: number) => {
    const next = selection === categories[index] ? { category: null, value: null } : payload(index)
    emit('click', next)
    emit('selection', next)
  }
  const labelStep = Math.max(1, Math.ceil(46 / band))
  const labelFor = (value: number, step: number, unit: string) => axisLabel(value, step) + unit
  return <svg width={width} height={height} role="img" className="zx-viz" style={{ display: 'block' }}
    onMouseLeave={() => { setHovered(undefined); emit('hover', { category: null }) }}>
    <style>{CHART_CSS}</style>
    {guides.extent.length > 0 && <ReferenceGuides guides={guides} x0={left} x1={right} y0={top} y1={bottom} position={value => y(value, 'left')} />}
    {leftTicks.map((tick, index) => {
      const at = top + (bottom - top) * (1 - index / 4)
      return <g key={index}>
        <line x1={left} x2={right} y1={at} y2={at} stroke={THEME.grid} strokeDasharray={GRID_DASH} />
        {!thumbnail && <>
          {hasLeft && <text x={left - 4} y={at + 3} textAnchor="end" fill={THEME.textDim} fontSize={10}>{labelFor(tick, leftStep, leftUnit)}</text>}
          {dual && <text x={right + 4} y={at + 3} fill={THEME.textDim} fontSize={10}>{labelFor(rightTicks[index], rightStep, rightUnit)}</text>}
        </>}
      </g>
    })}
    {layout === 'waterfall' && series[0].points.map((point, index, points) => {
      if (!point || index + 1 >= points.length || !points[index + 1]) return null
      const at = y(point.value, 'left')
      return <line key={index} x1={center(index) + barWidth / 2} x2={center(index + 1) - barWidth / 2}
        y1={at} y2={at} stroke={THEME.textDim} strokeDasharray={GRID_DASH} />
    })}
    {layers.map(({ item, index: seriesIndex }) => {
      const color = colorAt(seriesIndex, style)
      if (item.kind !== 'bar') {
        const segments: { x: number; y: number }[][] = []
        let current: { x: number; y: number }[] | undefined
        item.points.forEach((point, index) => {
          if (!point) { current = undefined; return }
          if (!current) { current = []; segments.push(current) }
          current.push({ x: center(index), y: y(point.value, item.axis) })
        })
        const baseline = y(0, item.axis)
        const paths = segments.map(segment => {
          const path = segment.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join(' ')
          return item.kind === 'area' ? `${path} L${segment[segment.length - 1].x} ${baseline} L${segment[0].x} ${baseline} Z` : path
        })
        return <g key={seriesIndex}>
          {item.kind !== 'scatter' && <path data-chart-mark={item.kind} d={paths.join(' ')}
            fill={item.kind === 'area' ? color : 'none'} fillOpacity={0.25} stroke={color} strokeWidth={2} strokeLinejoin="round" />}
          {item.points.map((point, index) => point && <circle key={index} cx={center(index)} cy={y(point.value, item.axis)}
            data-chart-mark={item.kind === 'scatter' ? 'scatter' : undefined}
            r={active(index) ? 5 : item.kind === 'scatter' ? 3.5 : 2.5} fill={color} />)}
        </g>
      }
      const barIndex = series.slice(0, seriesIndex).filter(entry => entry.kind === 'bar').length
      return <g key={seriesIndex}>{item.points.map((point, index) => {
        if (!point) return null
        const end = y(point.value, item.axis)
        const base = y(point.base ?? 0, item.axis)
        const fill = point.tone === 'positive' ? THEME.ok : point.tone === 'negative' ? THEME.danger : color
        return <rect key={index} data-chart-mark="bar" className={itemClass(active(index), false)}
          x={center(index) + (data.stackBars ? -0.5 : barIndex - barCount / 2) * barWidth} width={barWidth}
          y={Math.min(base, end)} height={Math.abs(base - end)} rx={layout === 'histogram' ? 0 : 2} fill={fill}
          opacity={hovered === undefined || active(index) ? 1 : 0.48} />
      })}</g>
    })}
    {!thumbnail && categories.map((category, index) => {
      const tip = getTip(index)
      return <g key={index}>
        {index % labelStep === 0 && <text x={center(index)} y={bottom + 15} textAnchor="middle" fill={THEME.text} fontSize={10}>
          {truncateToWidth(category, Math.max(10, band * labelStep - 4), 10)}
        </text>}
        <rect x={left + index * band} y={top} width={band} height={bottom - top} fill="transparent"
          role={layout === 'histogram' ? undefined : 'button'} tabIndex={0} aria-label={tip.join('，')}
          aria-pressed={layout === 'histogram' ? undefined : selection === category}
          onMouseEnter={() => { setHovered(index); if (layout !== 'histogram') emit('hover', payload(index)) }}
          onFocus={() => setHovered(index)} onBlur={() => setHovered(undefined)}
          onClick={layout === 'histogram' ? undefined : () => select(index)}
          onDoubleClick={layout === 'histogram' ? undefined : () => emit('drilldown', payload(index))}
          onKeyDown={event => { if (layout !== 'histogram' && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); select(index) } }}>
          <title>{tip.join('\n')}</title>
        </rect>
      </g>
    })}
    {hasLegend && <CompactLegend entries={series.map((item, index) => ({
      key: String(index), label: item.name, color: colorAt(index, style), value: '', pct: '',
    }))} x={left} y={2} width={Math.max(1, right - left)} height={20} hoverKey={null} offOf={() => false} onHover={() => {}} />}
  </svg>
}
