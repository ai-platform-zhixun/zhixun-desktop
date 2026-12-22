/**
 * Geographic flow arcs (`chart.lines`).
 *
 * Connects built-in region anchor points with quadratic-bezier arcs whose
 * width follows `value`. Optional endpoint dots and a dash-flow SVG `<animate>`
 * (SMIL nodes live and die with their path — no JS timers to clean up). A
 * color-dot legend keyed by source region links to arc hover: focusing a
 * region or an arc dims everything else to 0.35.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, truncateToWidth } from '../../../registry/toolkit'

const VIEW_W = 1000
const VIEW_H = 720

/** Built-in schematic anchor points, shared with the region map layout. */
const REGION_COORD: Record<string, [number, number]> = {
  新疆: [188, 160],
  西藏: [196, 378],
  西北: [432, 238],
  内蒙古: [548, 94],
  东北: [862, 162],
  华北: [658, 236],
  华东: [872, 400],
  华中: [668, 430],
  西南: [458, 478],
  华南: [698, 618],
}

const REGION_NAMES = Object.keys(REGION_COORD)

interface Arc {
  source: string
  target: string
  value: number
  d: string
  width: number
  color: string
  from: [number, number]
  to: [number, number]
}

interface LinesData {
  arcs: Arc[]
  max: number
  /** Rows dropped because a region name was not in the built-in table. */
  skipped: string[]
  count: number
}

function arcPathD(
  from: [number, number],
  to: [number, number],
  arcHeight: number,
): string {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const dist = Math.sqrt(dx * dx + dy * dy) || 1
  const offset = (dist * arcHeight) / 100
  const cx = (from[0] + to[0]) / 2 + (-dy / dist) * offset
  const cy = (from[1] + to[1]) / 2 + (dx / dist) * offset
  return `M ${from[0]} ${from[1]} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to[0]} ${to[1]}`
}

function prepareLines(bound: BoundData, config: Record<string, unknown>): LinesData {
  const arcHeight = typeof config['arcHeight'] === 'number' && Number.isFinite(config['arcHeight'])
    ? Math.max(0, Math.min(100, config['arcHeight'] as number))
    : 30
  const sourceField = bound.mapping.relation ?? bound.mapping.category
  const targetField = bound.mapping.detail ?? bound.mapping.label
  const valueField = bound.mapping.value
  const entries: { source: string; target: string; value: number }[] = []
  const skipped: string[] = []
  let count = 0
  if (sourceField !== undefined && targetField !== undefined && valueField !== undefined) {
    for (const row of bound.rows) {
      const source = String(row[sourceField] ?? '').trim()
      const target = String(row[targetField] ?? '').trim()
      const value = Number(row[valueField])
      if (source === '' || target === '' || !Number.isFinite(value)) continue
      count += 1
      if (REGION_COORD[source] === undefined || REGION_COORD[target] === undefined) {
        skipped.push(`${source}→${target}`)
        continue
      }
      entries.push({ source, target, value })
    }
  }
  entries.sort((left, right) => right.value - left.value)
  const max = Math.max(1, ...entries.map(entry => entry.value))
  const arcs = entries.map(entry => {
    const from = REGION_COORD[entry.source] ?? [0, 0]
    const to = REGION_COORD[entry.target] ?? [0, 0]
    const sourceIndex = REGION_NAMES.indexOf(entry.source)
    return {
      ...entry,
      from,
      to,
      d: arcPathD(from, to, arcHeight),
      width: 3 + (14 * Math.max(0, entry.value)) / max,
      color: colorAt(sourceIndex < 0 ? 0 : sourceIndex),
    }
  })
  return { arcs, max, skipped, count }
}

export const linesChart = defineComponent<LinesData>({
  id: 'chart.lines',
  kind: 'chart',
  source: 'self',
  name: { zh: '路径流向图', en: 'Flow arcs' },
  description: {
    zh: '地理区域间的流向弧线图，弧线粗细按数值缩放，支持流向动画、端点标记、色点图例联动、悬停提示与点击选中。',
    en: 'Geographic flow arcs between built-in region anchors, width-scaled by value, with optional flow animation, endpoint dots, a linked color-dot legend, hover tooltips and click selection.',
  },
  keywords: ['lines', 'arc', 'flow', 'migration', '路径', '流向', '弧线', '迁徙'],
  version: '1.0.0',
  variants: [
    { zh: '静态弧线', en: 'Static arcs' },
    { zh: '流动动画', en: 'Animated flow' },
  ],
  fields: [
    { key: 'relation', label: { zh: '起点区域', en: 'Source region' }, role: 'relation', required: true },
    { key: 'detail', label: { zh: '终点区域', en: 'Target region' }, role: 'detail', required: true },
    { key: 'value', label: { zh: '流量字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      arcHeight: { type: 'number', title: { zh: '弧线高度', en: 'Arc height' }, default: 30, min: 0, max: 100, unit: '%' },
      showPoints: { type: 'boolean', title: { zh: '显示端点', en: 'Show points' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示流向图例', en: 'Show legend' }, default: true },
      animated: { type: 'boolean', title: { zh: '流动动画', en: 'Animated flow' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '弧线配色', en: 'Arc palette' }, default: [] },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬停弧线', en: 'Arc hover' }, payload: '{ source, target, value }' },
    { type: 'click', label: { zh: '点击弧线', en: 'Arc click' }, payload: '{ source, target, value }' },
    { type: 'selection', label: { zh: '选中流向', en: 'Flow selection' }, payload: '{ source, target }' },
  ],
  sample: () => ({
    rows: [
      { from: '华东', to: '华南', flow: 3200 },
      { from: '华北', to: '华东', flow: 2800 },
      { from: '华中', to: '华东', flow: 2100 },
      { from: '西南', to: '华南', flow: 1650 },
      { from: '东北', to: '华北', flow: 1280 },
      { from: '西北', to: '华北', flow: 960 },
      { from: '新疆', to: '西北', flow: 720 },
      { from: '西藏', to: '西南', flow: 430 },
      { from: '内蒙古', to: '华北', flow: 880 },
      { from: '华南', to: '华东', flow: 1900 },
    ],
    mapping: { relation: 'from', detail: 'to', value: 'flow' },
  }),
  prepare: prepareLines,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    if (width <= 0 || height <= 0) return null
    const showPoints = config['showPoints'] !== false
    const showLegend = config['showLegend'] !== false
    const animated = config['animated'] !== false
    const activeRaw = filter['source'] ?? filter['target'] ?? filter['category']
    const active = typeof activeRaw === 'string' ? activeRaw : ''
    const focusKey = hoverKey ?? (active !== '' ? `r:${active}` : null)
    const dimOf = (arc: Arc): number => {
      if (focusKey === null) return 1
      if (focusKey.startsWith('r:')) return arc.source === focusKey.slice(2) || arc.target === focusKey.slice(2) ? 1 : 0.35
      return focusKey === `a:${arc.source}>${arc.target}` ? 1 : 0.35
    }
    const legendRegions = REGION_NAMES.filter(name => data.arcs.some(arc => arc.source === name || arc.target === name))
    if (data.count === 0 || data.arcs.length === 0) {
      return (
        <svg width={width} height={height} role="img">
          <rect x={0} y={0} width={width} height={height} rx={8} fill={THEME.card} />
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        style={{ display: 'block' }}
      >
        {REGION_NAMES.map(name => {
          const coord = REGION_COORD[name]
          if (coord === undefined) return null
          return (
            <g key={name} pointerEvents="none">
              <circle cx={coord[0]} cy={coord[1]} r={12} fill={THEME.card} stroke={THEME.cardBorder} strokeWidth={2} />
              <text x={coord[0]} y={coord[1] - 22} fill={THEME.textDim} fontSize={20} textAnchor="middle">{name}</text>
            </g>
          )
        })}
        {data.arcs.map((arc, index) => (
          <g key={`${arc.source}-${arc.target}-${index}`} data-key={`a:${arc.source}>${arc.target}`} opacity={dimOf(arc)}>
            <path
              d={arc.d}
              fill="none"
              stroke={arc.color}
              strokeWidth={arc.width}
              strokeLinecap="round"
              opacity={focusKey !== null && dimOf(arc) === 1 ? 1 : 0.8}
              strokeDasharray={animated ? '14 22' : undefined}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => {
                setHoverKey(`a:${arc.source}>${arc.target}`)
                emit('hover', { source: arc.source, target: arc.target, value: arc.value })
              }}
              onMouseLeave={() => {
                setHoverKey(null)
                emit('hover', { source: null, target: null, value: null })
              }}
              onClick={() => {
                emit('click', { source: arc.source, target: arc.target, value: arc.value })
                emit('selection', { source: arc.source, target: arc.target })
              }}
            >
              <title>{`${arc.source} → ${arc.target}：${formatNumber(arc.value)}`}</title>
              {animated && (
                <animate
                  attributeName="stroke-dashoffset"
                  from="36"
                  to="0"
                  dur={`${Math.max(1.2, 2.6 - (arc.value / data.max) * 1.4).toFixed(2)}s`}
                  repeatCount="indefinite"
                />
              )}
            </path>
            {showPoints && (
              <g pointerEvents="none">
                <circle cx={arc.from[0]} cy={arc.from[1]} r={6} fill={arc.color} />
                <circle cx={arc.to[0]} cy={arc.to[1]} r={6} fill={THEME.bg} stroke={arc.color} strokeWidth={3} />
              </g>
            )}
          </g>
        ))}
        {showLegend && legendRegions.length > 0 && (
          <g>
            {legendRegions.map((name, index) => {
              const col = index % 5
              const row = Math.floor(index / 5)
              const x = 24 + col * 92
              const y = 28 + row * 30
              const on = focusKey === `r:${name}` || (focusKey !== null && focusKey.startsWith('a:') && focusKey.slice(2).startsWith(`${name}>`))
              return (
                <g
                  key={name}
                  data-legend-key={name}
                  transform={`translate(${x}, ${y})`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoverKey(`r:${name}`)
                    emit('hover', { source: name, target: null, value: null })
                  }}
                  onMouseLeave={() => {
                    setHoverKey(null)
                    emit('hover', { source: null, target: null, value: null })
                  }}
                  onClick={() => {
                    emit('click', { source: name, target: null, value: null })
                    emit('selection', { source: name, target: null })
                  }}
                >
                  <rect x={0} y={0} width={14} height={14} rx={3} fill={colorAt(Math.max(0, REGION_NAMES.indexOf(name)), style)} />
                  <text x={20} y={12} fill={on ? THEME.title : THEME.textDim} fontSize={16} fontWeight={on ? 700 : 400}>
                    {truncateToWidth(name, 60, 16)}
                  </text>
                </g>
              )
            })}
          </g>
        )}
        {active !== '' && (
          <g style={{ cursor: 'pointer' }} onClick={() => { setHoverKey(null); clearFilter() }}>
            <rect x={VIEW_W - 230} y={16} width={214} height={44} rx={22} fill={THEME.card} stroke={THEME.cardBorder} strokeWidth={2} />
            <text x={VIEW_W - 123} y={45} fill={THEME.text} fontSize={20} textAnchor="middle">{`清除筛选：${active} ×`}</text>
          </g>
        )}
      </svg>
    )
  },
})
