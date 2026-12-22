/**
 * Parallel coordinates chart (`chart.parallel`): one polyline per row across
 * numeric axes, either wide (one column per axis) or long (series column names
 * the axis). Axes scale with per-axis min-max normalization or a shared domain;
 * hover highlights a row, clicks emit label selection, and the brush rail
 * filters rows into value bands per axis.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, truncateToWidth } from '../../../registry/toolkit'
import type { LegendItem } from '../hierarchy/common'
import { SvgLegend, fitLegend, formatFull, percentText, setHighlight } from '../hierarchy/common'

interface ParallelAxis {
  field: string
  min: number
  max: number
}

interface ParallelRow {
  label: string
  group: string
  /** One value per axis; null where the row has no value on that axis. */
  values: (number | null)[]
}

interface ParallelData {
  axes: ParallelAxis[]
  rows: ParallelRow[]
  globalMin: number
  globalMax: number
  /** Label field name used to match incoming filters. */
  keyField: string
}

/** Finite numeric cell value, or null for empty and non-numeric cells. */
function numericValue(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

function axisOf(field: string, values: number[]): ParallelAxis {
  let min = Infinity
  let max = -Infinity
  for (const value of values) {
    if (value < min) min = value
    if (value > max) max = value
  }
  if (!Number.isFinite(min)) {
    min = 0
    max = 0
  }
  return { field, min, max }
}

function limitAxes(data: ParallelData, limit: number): ParallelData {
  if (limit < 1 || data.axes.length <= limit) return data
  return {
    ...data,
    axes: data.axes.slice(0, limit),
    rows: data.rows.map(row => ({ ...row, values: row.values.slice(0, limit) })),
  }
}

/** Wide layout: every numeric column except the label/group columns is an axis. */
function prepareWide(bound: BoundData, labelField: string, groupField: string): ParallelData {
  const fields = bound.fields.length > 0
    ? bound.fields
    : (bound.rows[0] === undefined ? [] : Object.keys(bound.rows[0]))
  const axisFields = fields.filter(field => field !== labelField && field !== groupField
    && bound.rows.some(row => numericValue(row[field]) !== null))
  const rows: ParallelRow[] = bound.rows.map((row, index) => ({
    label: labelField === '' ? `#${index + 1}` : String(row[labelField] ?? `#${index + 1}`),
    group: groupField === '' ? (labelField === '' ? `#${index + 1}` : String(row[labelField] ?? `#${index + 1}`)) : String(row[groupField] ?? ''),
    values: axisFields.map(field => numericValue(row[field])),
  }))
  const axes = axisFields.map((field, ai) => axisOf(field, rows.map(row => row.values[ai]).filter((v): v is number => v !== null)))
  return finishData(axes, rows, labelField)
}

/** Long layout: the series column names the axis, one row per label × axis. */
function prepareLong(bound: BoundData, labelField: string, groupField: string): ParallelData {
  const seriesField = bound.mapping.series ?? ''
  const valueField = bound.mapping.value ?? ''
  const axisNames: string[] = []
  const axisSeen = new Set<string>()
  const labels: string[] = []
  const labelSeen = new Set<string>()
  const cells = new Map<string, number>()
  const groups = new Map<string, string>()
  for (const row of bound.rows) {
    const value = valueField === '' ? null : numericValue(row[valueField])
    if (value === null) continue
    const label = labelField === '' ? `#${labels.length + 1}` : String(row[labelField] ?? '')
    const axis = seriesField === '' ? '' : String(row[seriesField] ?? '')
    if (!labelSeen.has(label)) {
      labelSeen.add(label)
      labels.push(label)
    }
    if (!axisSeen.has(axis)) {
      axisSeen.add(axis)
      axisNames.push(axis)
    }
    if (!groups.has(label)) groups.set(label, groupField === '' ? label : String(row[groupField] ?? ''))
    const key = `${label}\u0000${axis}`
    cells.set(key, (cells.get(key) ?? 0) + value)
  }
  const rows: ParallelRow[] = labels.map(label => ({
    label,
    group: groups.get(label) ?? label,
    values: axisNames.map(axis => cells.get(`${label}\u0000${axis}`) ?? null),
  }))
  const axes = axisNames.map((field, ai) => axisOf(field, rows.map(row => row.values[ai]).filter((v): v is number => v !== null)))
  return finishData(axes, rows, labelField)
}

function finishData(axes: ParallelAxis[], rows: ParallelRow[], keyField: string): ParallelData {
  let globalMin = Infinity
  let globalMax = -Infinity
  for (const axis of axes) {
    if (axis.min < globalMin) globalMin = axis.min
    if (axis.max > globalMax) globalMax = axis.max
  }
  if (!Number.isFinite(globalMin)) {
    globalMin = 0
    globalMax = 0
  }
  return { axes, rows, globalMin, globalMax, keyField }
}

function prepareParallel(bound: BoundData, config: Record<string, unknown>): ParallelData {
  const labelField = bound.mapping.label ?? bound.mapping.category ?? ''
  const groupField = bound.mapping.group ?? ''
  const longLayout = bound.mapping.series !== undefined && bound.mapping.value !== undefined
  const raw = longLayout ? prepareLong(bound, labelField, groupField) : prepareWide(bound, labelField, groupField)
  const limit = typeof config['axisCount'] === 'number' && Number.isFinite(config['axisCount'])
    ? Math.max(0, Math.round(config['axisCount']))
    : 0
  return limitAxes(raw, limit)
}

export const parallelChart = defineComponent<ParallelData>({
  id: 'chart.parallel',
  kind: 'chart',
  source: 'self',
  name: { zh: '平行坐标图', en: 'Parallel coordinates' },
  description: {
    zh: '多轴折线平行坐标图，每行数据一条跨轴折线，同组同色，轴刻度可归一化，悬停高亮行，轴侧色块刷选筛选。',
    en: 'Parallel coordinates with one cross-axis polyline per row, group colors, normalized or shared axis scales, hover highlight and per-axis brush filtering.',
  },
  keywords: ['parallel', 'coordinates', 'multivariate', 'profile', '平行坐标', '多维', '画像', '对比'],
  version: '1.0.0',
  variants: [
    { zh: '归一化多轴折线', en: 'Normalized axes' },
    { zh: '统一刻度多轴折线', en: 'Shared scale' },
  ],
  fields: [
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '数值字段（多轴）', en: 'Value fields (axes)' }, role: 'value', required: true, multiple: true },
    { key: 'series', label: { zh: '轴字段（长表）', en: 'Axis field (long layout)' }, role: 'series', required: false },
    { key: 'group', label: { zh: '分组字段（同色）', en: 'Group field (shared color)' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      axisCount: {
        type: 'number',
        title: { zh: '轴数量', en: 'Axis count' },
        default: 0,
        min: 0,
        max: 12,
        step: 1,
        description: { zh: '0 表示按数据自适应', en: '0 adapts to the data' },
      },
      showBrush: { type: 'boolean', title: { zh: '显示刷选', en: 'Show brush' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      normalize: { type: 'boolean', title: { zh: '轴刻度归一化', en: 'Normalize axes' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '折线配色', en: 'Line palette' }, default: [] },
      lineWidth: { type: 'number', title: { zh: '折线宽度', en: 'Line width' }, default: 1.5, min: 0.5, max: 6 },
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
    { type: 'hover', label: { zh: '悬停折线', en: 'Line hover' }, payload: '{ label, group }' },
    { type: 'click', label: { zh: '点击折线', en: 'Line click' }, payload: '{ label }' },
    { type: 'selection', label: { zh: '选中行', en: 'Row selection' }, payload: '{ label }' },
    { type: 'filter', label: { zh: '轴刷选筛选', en: 'Axis brush filter' }, payload: '{ field, value }' },
  ],
  sample: () => ({
    rows: [
      { name: '工程师·甲', level: 'P6', 技术深度: 86, 工程质量: 90, 沟通协作: 76, 交付效率: 82, 系统设计: 88, 学习能力: 79 },
      { name: '工程师·乙', level: 'P6', 技术深度: 74, 工程质量: 81, 沟通协作: 88, 交付效率: 90, 系统设计: 70, 学习能力: 84 },
      { name: '工程师·丙', level: 'P7', 技术深度: 92, 工程质量: 86, 沟通协作: 82, 交付效率: 74, 系统设计: 94, 学习能力: 88 },
      { name: '工程师·丁', level: 'P5', 技术深度: 68, 工程质量: 72, 沟通协作: 79, 交付效率: 86, 系统设计: 62, 学习能力: 90 },
      { name: '工程师·戊', level: 'P7', 技术深度: 88, 工程质量: 92, 沟通协作: 70, 交付效率: 68, 系统设计: 90, 学习能力: 76 },
      { name: '工程师·己', level: 'P5', 技术深度: 72, 工程质量: 68, 沟通协作: 92, 交付效率: 88, 系统设计: 66, 学习能力: 82 },
      { name: '工程师·庚', level: 'P6', 技术深度: 80, 工程质量: 84, 沟通协作: 74, 交付效率: 78, 系统设计: 82, 学习能力: 86 },
      { name: '工程师·辛', level: 'P5', 技术深度: 64, 工程质量: 76, 沟通协作: 84, 交付效率: 80, 系统设计: 68, 学习能力: 78 },
    ],
    mapping: { label: 'name', value: '技术深度', group: 'level' },
  }),
  prepare: prepareParallel,
  render: ({ data, config, style, width, height, thumbnail, emit, filter, clearFilter }) => {
    const normalize = config['normalize'] !== false
    const showBrush = config['showBrush'] !== false
    const showLegend = config['showLegend'] !== false
    const lineWidth = typeof style['lineWidth'] === 'number' && Number.isFinite(style['lineWidth']) ? style['lineWidth'] : 1.5
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
    const filtersActive = Object.entries(filter).some(([, value]) => value !== undefined && value !== null && value !== '')

    if (data.axes.length === 0 || data.rows.length === 0) {
      return (
        <svg width={width} height={height} role="img" style={{ display: 'block', fontFamily: FONT_STACK }}>
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }

    const groupNames: string[] = []
    const groupIndex = new Map<string, number>()
    const groupCounts = new Map<string, number>()
    for (const row of data.rows) {
      if (!groupIndex.has(row.group)) {
        groupIndex.set(row.group, groupNames.length)
        groupNames.push(row.group)
      }
      groupCounts.set(row.group, (groupCounts.get(row.group) ?? 0) + 1)
    }
    const legendItems: LegendItem[] = groupNames.map(group => {
      const count = groupCounts.get(group) ?? 0
      return {
        key: `group:${group}`,
        label: group === '' ? '未分组' : group,
        value: `${formatFull(count)} · ${percentText(data.rows.length > 0 ? (count / data.rows.length) * 100 : 0)}`,
        color: colorAt(groupIndex.get(group) ?? 0, style),
      }
    })
    const legendFit = fitLegend(legendItems, width - 8, height)
    const legendH = showLegend ? legendFit.strip : 0
    const padLeft = thumbnail ? 10 : 42
    const padRight = thumbnail ? 10 : 52
    const padTop = thumbnail ? 10 : 22
    const padBottom = (thumbnail ? 10 : 16) + legendH
    const plotW = Math.max(20, width - padLeft - padRight)
    const plotH = Math.max(20, height - padTop - padBottom)
    const axisCount = data.axes.length
    const xOf = (index: number): number => axisCount === 1
      ? padLeft + plotW / 2
      : padLeft + (index * plotW) / (axisCount - 1)
    const yOf = (axisIndex: number, value: number): number => {
      const axis = data.axes[axisIndex]
      const low = normalize ? axis.min : data.globalMin
      const high = normalize ? axis.max : data.globalMax
      const t = high > low ? (value - low) / (high - low) : 0.5
      return padTop + (1 - Math.min(1, Math.max(0, t))) * plotH
    }
    const matchesFilter = (row: ParallelRow): boolean => Object.entries(filter).every(([field, raw]) => {
      if (raw === undefined || raw === null || raw === '') return true
      const text = String(raw)
      if (field === data.keyField || field === 'label' || field === 'category' || field === '*') return text === row.label
      const axisIndex = data.axes.findIndex(axis => axis.field === field)
      if (axisIndex < 0) return true
      const value = row.values[axisIndex]
      if (value === null) return false
      const range = text.split('~')
      if (range.length === 2 && Number.isFinite(Number(range[0])) && Number.isFinite(Number(range[1]))) {
        return value >= Number(range[0]) && value <= Number(range[1])
      }
      return text === String(value)
    })
    const clearChip = filtersActive ? (
      <g style={{ cursor: 'pointer' }} onClick={() => clearFilter()}>
        <rect x={Math.max(0, width - 78)} y={0} width={76} height={18} rx={9} fill={THEME.card} stroke={THEME.cardBorder} />
        <text x={Math.max(38, width - 40)} y={13} fill={THEME.text} fontSize={10} textAnchor="middle">清除筛选</text>
      </g>
    ) : null

    return (
      <svg width={width} height={height} role="img" style={{ display: 'block', overflow: 'visible', fontFamily: FONT_STACK }}>
        <style>
          {'.zx-parallel-line{transition:opacity .12s ease,stroke-width .12s ease}.zx-parallel-line:hover{opacity:1 !important;stroke-width:' + String(lineWidth * 2) + '}.zx-parallel-brush{cursor:pointer}.zx-parallel-brush:hover{opacity:.85}'}
        </style>
        {[0, 0.25, 0.5, 0.75, 1].map(level => (
          <line
            key={`grid-${level}`}
            x1={padLeft}
            y1={padTop + level * plotH}
            x2={padLeft + plotW}
            y2={padTop + level * plotH}
            stroke={THEME.grid}
            strokeWidth={1}
            strokeDasharray="2 3"
          />
        ))}
        {data.axes.map((axis, ai) => {
          const x = xOf(ai)
          const labelWidth = Math.min(plotW / Math.max(1, data.axes.length - 1) - 4, Math.min(x, width - x) * 2 - 2)
          const low = normalize ? axis.min : data.globalMin
          const high = normalize ? axis.max : data.globalMax
          return (
            <g key={axis.field}>
              <line x1={x} y1={padTop} x2={x} y2={padTop + plotH} stroke={THEME.grid} strokeWidth={1} />
              <text x={x} y={padTop - 8} fill={THEME.text} fontSize={10} textAnchor="middle">
                {labelWidth >= 8 ? truncateToWidth(axis.field, labelWidth, 10) : ''}
              </text>
              {[0, 0.25, 0.5, 0.75, 1].map(level => {
                const tick = high - (high - low) * level
                return (
                  <text
                    key={level}
                    x={x - 5}
                    y={padTop + level * plotH + 3}
                    fill={THEME.textDim}
                    fontSize={9}
                    textAnchor="end"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {format(tick)}
                  </text>
                )
              })}
              {showBrush && [0, 1, 2].map(band => {
                const lo = low + ((high - low) * band) / 3
                const hi = low + ((high - low) * (band + 1)) / 3
                const y1 = yOf(ai, hi)
                const y2 = yOf(ai, lo)
                return (
                  <g
                    key={band}
                    className="zx-parallel-brush"
                    onClick={() => emit('filter', { field: axis.field, value: `${lo}~${hi}` })}
                  >
                    <title>{`${axis.field} 筛选 ${format(lo)}~${format(hi)}`}</title>
                    <rect
                      x={x + 3}
                      y={Math.min(y1, y2)}
                      width={6}
                      height={Math.max(4, Math.abs(y2 - y1))}
                      rx={2}
                      fill={THEME.accent}
                      opacity={0.18 + band * 0.12}
                    />
                  </g>
                )
              })}
            </g>
          )
        })}
        {data.rows.map((row, ri) => {
          const points: string[] = []
          let lastX = 0
          let lastY = 0
          row.values.forEach((value, ai) => {
            if (value === null) return
            const x = xOf(ai)
            const y = yOf(ai, value)
            points.push(`${x},${y}`)
            lastX = x
            lastY = y
          })
          if (points.length === 0) return null
          const color = colorAt(groupIndex.get(row.group) ?? ri, style)
          const dimmed = filtersActive && !matchesFilter(row)
          const summary = [row.label, ...data.axes.map((axis, ai) => {
            const value = row.values[ai]
            return `${axis.field} ${value === null ? '-' : format(value)}`
          })].join('\n')
          return (
            <g
              key={`row:${ri}`}
              data-key={`row:${ri}`}
              data-group={`group:${row.group}`}
              data-full={String(dimmed ? 0.08 : 0.78)}
              className="zx-parallel-line"
              opacity={dimmed ? 0.08 : 0.78}
              style={{ cursor: 'pointer' }}
              onMouseEnter={event => {
                setHighlight(event.currentTarget.ownerSVGElement, new Set([`row:${ri}`, `group:${row.group}`]))
                emit('hover', { label: row.label, group: row.group })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              onClick={() => {
                emit('click', { label: row.label, group: row.group })
                emit('selection', { label: row.label })
              }}
            >
              <title>{summary}</title>
              {points.length === 1 ? (
                <circle cx={lastX} cy={lastY} r={lineWidth + 1.5} fill={color} />
              ) : (
                <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth={lineWidth} strokeLinejoin="round" />
              )}
              {data.rows.length <= 12 && axisCount > 1 && !dimmed && (
                <text x={lastX + 7} y={lastY + 3} fill={THEME.text} fontSize={9}>{truncateToWidth(row.label, Math.max(12, width - lastX - 11), 9)}</text>
              )}
            </g>
          )
        })}
        {showLegend && (
          <SvgLegend
            items={legendItems}
            x={4}
            y={legendFit.y}
            width={width - 8}
            rowH={legendFit.rowH}
            fontSize={legendFit.fontSize}
            backdrop={legendFit.overlay}
            onEnter={(key, root) => {
              const group = key.slice('group:'.length)
              const members = [`group:${group}`]
              data.rows.forEach((row, ri) => { if (row.group === group) members.push(`row:${ri}`) })
              setHighlight(root, new Set(members))
            }}
            onLeave={root => setHighlight(root, null)}
          />
        )}
        {clearChip}
      </svg>
    )
  },
})
