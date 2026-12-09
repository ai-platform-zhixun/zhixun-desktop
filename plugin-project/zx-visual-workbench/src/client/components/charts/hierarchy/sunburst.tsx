/**
 * Sunburst chart (`chart.sunburst`): multi-ring hierarchy sweep with center
 * total, branch highlighting on hover, and selection plus drilldown on click.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, arcPath, colorAt, formatNumber, polar, textWidth, truncateToWidth } from '../../../registry/toolkit'
import type { HierarchyInput, SunburstSlice } from './layout'
import { buildHierarchy, layoutSunburst } from './layout'
import type { LegendItem } from './common'
import {
  ClearChip, EmptyState, SvgLegend, fitLegend, formatFull, hasActiveFilter,
  matchesFilter, percentText, setHighlight,
} from './common'

interface SunburstData {
  slices: SunburstSlice[]
  total: number
}

function prepareSunburst(bound: BoundData, config: Record<string, unknown>): SunburstData {
  const idField = bound.mapping['node']
  const parentField = bound.mapping['relation']
  const labelField = bound.mapping['label']
  const valueField = bound.mapping['value']
  const rows: HierarchyInput[] = []
  for (const entry of bound.rows) {
    const id = idField === undefined ? '' : String(entry[idField] ?? '')
    if (id === '') continue
    const label = labelField === undefined ? '' : String(entry[labelField] ?? '')
    rows.push({
      id,
      parent: parentField === undefined ? '' : String(entry[parentField] ?? ''),
      label: label === '' ? id : label,
      value: valueField === undefined ? 0 : Number(entry[valueField]) || 0,
    })
  }
  const forest = buildHierarchy(rows)
  const maxDepth = typeof config['maxDepth'] === 'number'
    ? Math.max(1, Math.min(8, Math.trunc(config['maxDepth'])))
    : 3
  const innerRadius = typeof config['innerRadius'] === 'number'
    ? Math.max(0, Math.min(0.8, config['innerRadius']))
    : 0.42
  return {
    slices: layoutSunburst(forest, { maxDepth, innerRadius }),
    total: forest.total,
  }
}

/** Collects a slice id plus every ancestor id using the rendered parent links. */
function branchOf(root: SVGSVGElement | null, id: string): Set<string> {
  const parents = new Map<string, string>()
  if (root !== null) {
    for (const el of root.querySelectorAll<SVGElement>('[data-key]')) {
      parents.set(el.dataset['key'] ?? '', el.dataset['parent'] ?? '')
    }
  }
  const active = new Set<string>()
  let cursor: string | null = id
  while (cursor !== null && cursor !== '' && !active.has(cursor)) {
    active.add(cursor)
    cursor = parents.get(cursor) ?? null
  }
  return active
}

export const sunburstChart = defineComponent<SunburstData>({
  id: 'chart.sunburst',
  kind: 'chart',
  source: 'self',
  name: { zh: '旭日图', en: 'Sunburst' },
  description: {
    zh: '多层环形旭日图，按层级递归汇总占比，中心显示总计，悬停高亮分支，点击选中并下钻。',
    en: 'Multi-ring sunburst with recursive proportional spans, center total, branch highlighting on hover, and click selection with drilldown.',
  },
  keywords: ['sunburst', 'ring', '旭日', '环形', '层级', '占比'],
  version: '1.0.0',
  variants: [
    { zh: '多层旭日图', en: 'Multi-ring sunburst' },
    { zh: '留白中心旭日图', en: 'Sunburst with center hole' },
  ],
  fields: [
    { key: 'node', label: { zh: '节点标识', en: 'Node id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '父节点标识', en: 'Parent id' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '节点名称', en: 'Node label' }, role: 'label', required: false },
    { key: 'value', label: { zh: '数值', en: 'Value' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      maxDepth: { type: 'number', title: { zh: '最大层数', en: 'Max depth' }, default: 3, min: 1, max: 8 },
      showLabels: { type: 'boolean', title: { zh: '显示标签', en: 'Show labels' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      innerRadius: { type: 'number', title: { zh: '内圈留白', en: 'Inner radius' }, default: 0.42, min: 0, max: 0.8, step: 0.02 },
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
    { type: 'click', label: { zh: '点击扇区', en: 'Slice click' }, payload: '{ id, label, value, ratio }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ id, label, value }' },
    { type: 'drilldown', label: { zh: '下钻节点', en: 'Node drilldown' }, payload: '{ id, label, total }' },
    { type: 'hover', label: { zh: '悬停扇区', en: 'Slice hover' }, payload: '{ id, label, depth }' },
  ],
  sample: () => ({
    rows: [
      { id: 'compute', parent: '', label: '算力资源', value: 3200 },
      { id: 'train', parent: 'compute', label: '训练集群', value: 1240 },
      { id: 'train-gpu', parent: 'train', label: 'GPU 服务器', value: 980 },
      { id: 'train-net', parent: 'train', label: '高速网络', value: 260 },
      { id: 'infer', parent: 'compute', label: '推理集群', value: 1860 },
      { id: 'infer-a', parent: 'infer', label: '在线推理', value: 1420 },
      { id: 'infer-b', parent: 'infer', label: '批量推理', value: 440 },
      { id: 'storage', parent: 'compute', label: '存储', value: 100 },
      { id: 'human', parent: '', label: '人力投入', value: 1920 },
      { id: 'rd', parent: 'human', label: '研发', value: 980 },
      { id: 'delivery', parent: 'human', label: '交付', value: 620 },
      { id: 'ops', parent: 'human', label: '运维', value: 320 },
    ],
    mapping: { node: 'id', relation: 'parent', label: 'label', value: 'value' },
  }),
  prepare: prepareSunburst,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    if (data.slices.length === 0 || data.total <= 0) return <EmptyState width={width} height={height} />
    const showLabels = config['showLabels'] !== false
    const showLegend = config['showLegend'] !== false
    const depthTotals = new Map<number, number>()
    for (const slice of data.slices) depthTotals.set(slice.depth, (depthTotals.get(slice.depth) ?? 0) + slice.value)
    const legendItems: LegendItem[] = [...depthTotals.entries()].map(([depth, value]) => ({
      key: `depth:${depth}`,
      label: `层级 ${depth + 1}`,
      value: `${formatFull(value)} · ${percentText(data.total > 0 ? (value / data.total) * 100 : 0)}`,
      color: colorAt(depth, style),
    }))
    const legendFit = fitLegend(legendItems, width - 8, height)
    const legendH = showLegend ? legendFit.strip : 0
    const cx = width / 2
    const cy = (height - legendH) / 2
    const radius = Math.max(8, Math.min(width, height - legendH) / 2 - 8)
    const dimmed = hasActiveFilter(filter)
    const active = dimmed
      ? new Set(data.slices.filter(slice => matchesFilter(filter, [slice.id, slice.label])).map(slice => slice.id))
      : null
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {data.slices.map(slice => {
          const outer = radius * slice.outerRadius
          const inner = radius * slice.innerRadius
          const mid = (slice.startAngle + slice.endAngle) / 2
          const span = ((slice.endAngle - slice.startAngle) * Math.PI) / 180
          const labelRadius = (inner + outer) / 2
          const [lx, ly] = polar(cx, cy, labelRadius, mid)
          const opacity = active === null || active.has(slice.id) ? 1 : 0.2
          return (
            <g key={slice.id} data-key={slice.id} data-parent={slice.parentId ?? ''} data-group={`depth:${slice.depth}`} data-full={String(opacity)} opacity={opacity}>
              <path
                d={arcPath(cx, cy, outer, inner, slice.startAngle, slice.endAngle)}
                fill={colorAt(slice.depth, style)}
                stroke={THEME.bg}
                strokeWidth={1}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  const ratio = data.total > 0 ? slice.total / data.total : 0
                  emit('click', { id: slice.id, label: slice.label, value: slice.value, ratio })
                  emit('selection', { id: slice.id, label: slice.label, value: slice.value })
                  emit('drilldown', { id: slice.id, label: slice.label, total: slice.total })
                }}
                onMouseEnter={event => {
                  const branch = branchOf(event.currentTarget.ownerSVGElement, slice.id)
                  branch.add(`depth:${slice.depth}`)
                  setHighlight(event.currentTarget.ownerSVGElement, branch)
                  emit('hover', { id: slice.id, label: slice.label, depth: slice.depth })
                }}
                onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              >
                <title>{`${slice.label} · ${formatNumber(slice.total)}`}</title>
              </path>
              {showLabels && span * labelRadius > 22 && (() => {
                const text = truncateToWidth(slice.label, Math.max(10, Math.min(64, span * labelRadius * 1.6, width - 8)), 10)
                const half = textWidth(text, 10) / 2
                return (
                  <text
                    x={Math.max(half + 2, Math.min(lx, width - half - 2))}
                    y={Math.max(9, Math.min(ly + 3, height - legendH - 2))}
                    fill={THEME.tip}
                    fontSize={10}
                    textAnchor="middle"
                    style={{ pointerEvents: 'none' }}
                  >
                    {text}
                  </text>
                )
              })()}
            </g>
          )
        })}
        <circle cx={cx} cy={cy} r={radius * (data.slices[0]?.innerRadius ?? 0.42)} fill={THEME.bg} />
        <text x={cx} y={cy - 4} fill={THEME.textDim} fontSize={11} textAnchor="middle">总计</text>
        <text x={cx} y={cy + 14} fill={THEME.title} fontSize={15} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(data.total)}</text>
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
              const depth = Number(key.slice('depth:'.length))
              const members = [key, ...data.slices.filter(slice => slice.depth === depth).map(slice => slice.id)]
              setHighlight(root, new Set(members))
            }}
            onLeave={root => setHighlight(root, null)}
          />
        )}
        {dimmed && <ClearChip width={width} y={8} onClear={clearFilter} />}
      </svg>
    )
  },
})
