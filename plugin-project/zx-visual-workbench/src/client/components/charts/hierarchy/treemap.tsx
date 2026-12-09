/**
 * Squarified treemap chart (`chart.treemap`): deterministic rectangle tiling
 * with optional two-level grouping. Block labels are budgeted per block
 * (truncated name, optional value line, whole line boxes inside the block), a
 * bottom legend rows every colored category, and legend ↔ block hover links
 * both ways with the rest dimmed.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber } from '../../../registry/toolkit'
import type { BlockTextLine, Rect } from './layout'
import { LAYOUT_VIEW, fitScale, planBlockText, squarify } from './layout'
import type { LegendItem } from './common'
import {
  ClearChip, EmptyState, SvgLegend, fitLegend, formatFull, hasActiveFilter,
  matchesFilter, percentText, setHighlight,
} from './common'

interface TreemapCell {
  key: string
  label: string
  group: string
  value: number
  ratio: number
  x: number
  y: number
  w: number
  h: number
  colorIndex: number
}

interface TreemapGroupBand {
  name: string
  x: number
  y: number
  w: number
  h: number
}

interface TreemapData {
  cells: TreemapCell[]
  bands: TreemapGroupBand[]
  total: number
}

function prepareTreemap(bound: BoundData, config: Record<string, unknown>): TreemapData {
  const categoryField = bound.mapping['category']
  const valueField = bound.mapping['value']
  const groupField = bound.mapping['group']
  const pad = typeof config['padding'] === 'number'
    ? Math.max(0, Math.min(24, config['padding']))
    : 6
  const grouped = new Map<string, Array<{ key: string; value: number }>>()
  const totals = new Map<string, number>()
  for (const entry of bound.rows) {
    const category = categoryField === undefined ? '' : String(entry[categoryField] ?? '')
    if (category === '') continue
    const group = groupField === undefined ? '' : String(entry[groupField] ?? '')
    const value = valueField === undefined ? 0 : Number(entry[valueField]) || 0
    const items = grouped.get(group) ?? []
    const existing = items.find(item => item.key === category)
    if (existing === undefined) items.push({ key: category, value })
    else existing.value += value
    grouped.set(group, items)
    totals.set(group, (totals.get(group) ?? 0) + value)
  }
  const entries = [...grouped.entries()]
  const total = entries.reduce(
    (acc, [, items]) => acc + items.reduce((a, item) => a + Math.max(0, item.value), 0),
    0,
  )
  const multi = entries.length > 1
  const outer: Rect = { x: pad, y: pad, w: LAYOUT_VIEW.width - 2 * pad, h: LAYOUT_VIEW.height - 2 * pad }
  const groupRects = squarify(entries.map(([name]) => ({ key: name, value: totals.get(name) ?? 0 })), outer)
  const cells: TreemapCell[] = []
  const bands: TreemapGroupBand[] = []
  const titleSpace = multi ? 22 : 0
  let flatIndex = 0
  entries.forEach(([name, items], groupIndex) => {
    const rect = groupRects.find(candidate => candidate.key === name)
    if (rect === undefined) return
    if (multi) bands.push({ name, x: rect.x, y: rect.y, w: rect.w, h: rect.h })
    const inset = multi ? pad / 2 + 1 : 0
    const area: Rect = {
      x: rect.x + inset,
      y: rect.y + inset + titleSpace,
      w: rect.w - 2 * inset,
      h: rect.h - 2 * inset - titleSpace,
    }
    for (const cell of squarify(items, area)) {
      cells.push({
        key: `${name}|${cell.key}`,
        label: cell.key,
        group: name,
        value: cell.value,
        ratio: total > 0 ? cell.value / total : 0,
        x: cell.x,
        y: cell.y,
        w: cell.w,
        h: cell.h,
        colorIndex: multi ? groupIndex : flatIndex,
      })
      if (!multi) flatIndex += 1
    }
  })
  return { cells, bands, total }
}

export const treemapChart = defineComponent<TreemapData>({
  id: 'chart.treemap',
  kind: 'chart',
  source: 'self',
  name: { zh: '矩形树图', en: 'Treemap' },
  description: {
    zh: '确定性 squarified 矩形树图，支持两层分组，块内标签按块宽高预算截断、小组件块只留主标签，底部图例与块悬停双向联动。',
    en: 'Deterministic squarified treemap with optional two-level grouping, per-block budgeted labels (truncated name, optional value line), and two-way legend ↔ block hover linking.',
  },
  keywords: ['treemap', 'squarified', '矩形树图', '占比', '分组'],
  version: '1.0.0',
  variants: [
    { zh: '单层矩形树图', en: 'Flat treemap' },
    { zh: '分组矩形树图', en: 'Grouped treemap' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showValues: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: false },
      showLabels: { type: 'boolean', title: { zh: '显示标签', en: 'Show labels' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      padding: { type: 'number', title: { zh: '间距', en: 'Padding' }, default: 6, min: 0, max: 24 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '配色', en: 'Palette' }, default: [] },
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击矩形', en: 'Cell click' }, payload: '{ category, group, value, ratio }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category, group }' },
    { type: 'hover', label: { zh: '悬停矩形', en: 'Cell hover' }, payload: '{ category, group, value, ratio }' },
  ],
  sample: () => ({
    rows: [
      { category: '模型推理', group: '算力资源', value: 1860 },
      { category: '训练集群', group: '算力资源', value: 1240 },
      { category: '数据存储', group: '算力资源', value: 520 },
      { category: '研发人力', group: '人力投入', value: 980 },
      { category: '实施交付', group: '人力投入', value: 620 },
      { category: '运维支持', group: '人力投入', value: 320 },
      { category: '云服务', group: '采购成本', value: 560 },
      { category: '软件授权', group: '采购成本', value: 280 },
    ],
    mapping: { category: 'category', value: 'value', group: 'group' },
  }),
  prepare: prepareTreemap,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    if (data.cells.length === 0) return <EmptyState width={width} height={height} />
    const showLabels = config['showLabels'] !== false
    const showValues = config['showValues'] === true
    const showLegend = config['showLegend'] !== false
    const dimmed = hasActiveFilter(filter)
    const active = dimmed
      ? new Set(data.cells.filter(cell => matchesFilter(filter, [cell.label, cell.group])).map(cell => cell.key))
      : null

    const multi = data.bands.length > 0
    const legendItems: LegendItem[] = []
    const legendKeyOf = (cell: TreemapCell): string => (multi ? `group:${cell.group}` : cell.key)
    const memberKeys = new Map<string, string[]>()
    for (const cell of data.cells) {
      const key = legendKeyOf(cell)
      const members = memberKeys.get(key) ?? []
      members.push(cell.key)
      memberKeys.set(key, members)
    }
    if (multi) {
      for (const band of data.bands) {
        const members = data.cells.filter(cell => cell.group === band.name)
        const value = members.reduce((acc, cell) => acc + cell.value, 0)
        legendItems.push({
          key: `group:${band.name}`,
          label: band.name,
          value: `${formatFull(value)} · ${percentText(data.total > 0 ? (value / data.total) * 100 : 0)}`,
          color: colorAt(members[0]?.colorIndex ?? 0, style),
        })
      }
    } else {
      for (const cell of data.cells) {
        legendItems.push({
          key: cell.key,
          label: cell.label,
          value: `${formatFull(cell.value)} · ${percentText(cell.ratio * 100)}`,
          color: colorAt(cell.colorIndex, style),
        })
      }
    }
    const legendFit = fitLegend(legendItems, width - 8, height, false)
    const legendH = showLegend ? legendFit.strip : 0
    const fit = fitScale(width, Math.max(10, height - legendH))
    const legendY = legendFit.y

    const cellRect = (cell: TreemapCell): Rect => ({
      x: cell.x * fit.k + fit.ox + 1,
      y: cell.y * fit.k + fit.oy + 1,
      w: Math.max(0, cell.w * fit.k - 2),
      h: Math.max(0, cell.h * fit.k - 2),
    })
    const textLines = (rect: Rect, label: string, value: string | null): BlockTextLine[] => planBlockText(rect, {
      label,
      value: value ?? undefined,
      padding: 4,
      labelFont: 11,
      valueFont: 10,
    })

    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {data.bands.map(band => {
          const x = band.x * fit.k + fit.ox
          const y = band.y * fit.k + fit.oy
          const w = Math.max(0, band.w * fit.k)
          const h = Math.max(0, band.h * fit.k)
          const titleRect: Rect = { x, y, w, h: Math.min(22 * fit.k, h) }
          return (
            <g key={band.name}>
              <rect x={x} y={y} width={w} height={h} rx={4} fill={THEME.tip} stroke={THEME.cardBorder} />
              {textLines(titleRect, band.name, null).map((line, li) => (
                <text
                  key={li}
                  data-band-text={band.name}
                  x={line.x}
                  y={line.y}
                  fill={THEME.textDim}
                  fontSize={line.fontSize}
                  style={{ pointerEvents: 'none' }}
                >
                  {line.text}
                </text>
              ))}
            </g>
          )
        })}
        {data.cells.map(cell => {
          const rect = cellRect(cell)
          const opacity = active === null || active.has(cell.key) ? 1 : 0.2
          const lines = textLines(rect, cell.label, showValues ? formatFull(cell.value) : null)
          return (
            <g
              key={cell.key}
              data-key={cell.key}
              data-group={legendKeyOf(cell)}
              data-full={String(opacity)}
              opacity={opacity}
              style={{ cursor: 'pointer' }}
              onMouseEnter={event => {
                setHighlight(event.currentTarget.ownerSVGElement, new Set([cell.key, legendKeyOf(cell)]))
                emit('hover', { category: cell.label, group: cell.group, value: cell.value, ratio: cell.ratio })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              onClick={() => {
                emit('click', { category: cell.label, group: cell.group, value: cell.value, ratio: cell.ratio })
                emit('selection', { category: cell.label, group: cell.group })
              }}
            >
              <title>{`${cell.group} · ${cell.label} · ${formatNumber(cell.value)}`}</title>
              <rect
                x={rect.x}
                y={rect.y}
                width={rect.w}
                height={rect.h}
                rx={3}
                fill={colorAt(cell.colorIndex, style)}
                opacity={0.88}
              />
              {showLabels && lines.map((line, li) => (
                <text
                  key={li}
                  x={line.x}
                  y={line.y}
                  fill={li === 0 ? THEME.title : THEME.text}
                  fontSize={line.fontSize}
                  style={{ pointerEvents: 'none', fontVariantNumeric: li === 0 ? undefined : 'tabular-nums' }}
                >
                  {line.text}
                </text>
              ))}
            </g>
          )
        })}
        {showLegend && (
          <SvgLegend
            items={legendItems}
            x={4}
            y={legendY}
            width={width - 8}
            rowH={legendFit.rowH}
            fontSize={legendFit.fontSize}
            onEnter={(key, root) => {
              const members = memberKeys.get(key) ?? []
              setHighlight(root, new Set([key, ...members]))
              const cell = data.cells.find(candidate => legendKeyOf(candidate) === key)
              if (cell !== undefined) {
                emit('hover', { category: multi ? key.slice(6) : cell.label, group: cell.group, value: cell.value, ratio: cell.ratio })
              }
            }}
            onLeave={root => setHighlight(root, null)}
            onClick={key => {
              const cell = data.cells.find(candidate => legendKeyOf(candidate) === key)
              if (cell === undefined) return
              emit('click', { category: cell.label, group: cell.group, value: cell.value, ratio: cell.ratio })
              emit('selection', { category: multi ? key.slice(6) : cell.label, group: cell.group })
            }}
          />
        )}
        {dimmed && <ClearChip width={width} y={8} onClear={clearFilter} />}
      </svg>
    )
  },
})
