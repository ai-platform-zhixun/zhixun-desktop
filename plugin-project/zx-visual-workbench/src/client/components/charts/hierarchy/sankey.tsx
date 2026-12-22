/**
 * Sankey flow chart (`chart.sankey`): multi-level flows with BFS layering,
 * deterministic column placement, cubic-bezier ribbons sized by value,
 * related-flow highlighting on hover, and click selection.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
import type { SankeyFlowLayout, SankeyLinkInput, SankeyNodeLayout } from './sankeyLayout'
import { layoutSankey } from './sankeyLayout'
import { fitScale } from './layout'
import type { LegendItem } from './common'
import {
  ClearChip, EmptyState, SvgLegend, fitLegend, formatFull, hasActiveFilter,
  matchesFilter, percentText, setHighlight,
} from './common'

interface SankeyData {
  nodes: SankeyNodeLayout[]
  flows: SankeyFlowLayout[]
  levelCount: number
  total: number
}

function prepareSankey(bound: BoundData, config: Record<string, unknown>): SankeyData {
  const sourceField = bound.mapping['source'] ?? bound.mapping['relation']
  const targetField = bound.mapping['target'] ?? bound.mapping['label']
  const valueField = bound.mapping['value']
  const links: SankeyLinkInput[] = []
  for (const entry of bound.rows) {
    const source = sourceField === undefined ? '' : String(entry[sourceField] ?? '')
    const target = targetField === undefined ? '' : String(entry[targetField] ?? '')
    if (source === '' || target === '') continue
    links.push({
      source,
      target,
      value: valueField === undefined ? 0 : Number(entry[valueField]) || 0,
    })
  }
  const levels = typeof config['levels'] === 'number'
    ? Math.max(2, Math.min(8, Math.trunc(config['levels'])))
    : 4
  const nodeWidth = typeof config['nodeWidth'] === 'number'
    ? Math.max(4, Math.min(40, config['nodeWidth']))
    : 16
  return layoutSankey(links, { levels, nodeWidth })
}

function flowKey(flow: Pick<SankeyFlowLayout, 'source' | 'target'>): string {
  return `flow:${flow.source}>${flow.target}`
}

export const sankeyChart = defineComponent<SankeyData>({
  id: 'chart.sankey',
  kind: 'chart',
  source: 'self',
  name: { zh: '桑基图', en: 'Sankey' },
  description: {
    zh: '多级流向桑基图，无入边节点为起点分层排布，缎带宽度按流量映射，悬停高亮相关流，点击选中。',
    en: 'Multi-level sankey with BFS layering from source nodes, value-sized ribbons, related-flow highlighting on hover, and click selection.',
  },
  keywords: ['sankey', 'flow', '桑基', '流向', '流量'],
  version: '1.0.0',
  variants: [
    { zh: '多级流向', en: 'Multi-level flow' },
    { zh: '带数值流向', en: 'Flow with values' },
  ],
  fields: [
    { key: 'source', label: { zh: '来源字段', en: 'Source field' }, role: 'relation', required: true },
    { key: 'target', label: { zh: '目标字段', en: 'Target field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '流量字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      levels: { type: 'number', title: { zh: '层级数', en: 'Levels' }, default: 4, min: 2, max: 8 },
      showValues: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      nodeWidth: { type: 'number', title: { zh: '节点宽度', en: 'Node width' }, default: 16, min: 4, max: 40 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '配色', en: 'Palette' }, default: [] },
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      flowOpacity: { type: 'number', title: { zh: '缎带透明度', en: 'Flow opacity' }, default: 0.32, min: 0.08, max: 0.9, step: 0.02 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点或缎带', en: 'Node or ribbon click' }, payload: '{ id, label, value } 或 { source, target, value }' },
    { type: 'selection', label: { zh: '选中节点或流向', en: 'Node or flow selection' }, payload: '{ id, label, value } 或 { source, target, value }' },
    { type: 'hover', label: { zh: '悬停节点或缎带', en: 'Node or ribbon hover' }, payload: '{ id, label, value } 或 { source, target, value }' },
  ],
  sample: () => ({
    rows: [
      { source: '年度预算', target: '研发中心', value: 4800 },
      { source: '年度预算', target: '交付中心', value: 3200 },
      { source: '年度预算', target: '职能支持', value: 1600 },
      { source: '研发中心', target: '平台建设', value: 2200 },
      { source: '研发中心', target: '算法预研', value: 1600 },
      { source: '研发中心', target: '工具链', value: 1000 },
      { source: '交付中心', target: '行业项目', value: 2100 },
      { source: '交付中心', target: '客户成功', value: 1100 },
      { source: '职能支持', target: '人力行政', value: 900 },
      { source: '职能支持', target: '市场品牌', value: 700 },
    ],
    mapping: { source: 'source', target: 'target', value: 'value' },
  }),
  prepare: prepareSankey,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    if (data.nodes.length === 0) return <EmptyState width={width} height={height} />
    const showValues = config['showValues'] !== false
    const showLegend = config['showLegend'] !== false
    const flowOpacity = typeof style['flowOpacity'] === 'number' ? style['flowOpacity'] : 0.32
    const nodeIndex = new Map(data.nodes.map((node, index) => [node.id, index]))
    const legendItems: LegendItem[] = data.nodes.map((node, index) => ({
      key: node.id,
      label: node.label,
      value: `${formatFull(node.value)} · ${percentText(data.total > 0 ? (node.value / data.total) * 100 : 0)}`,
      color: colorAt(index, style),
    }))
    const legendFit = fitLegend(legendItems, width - 8, height)
    const legendH = showLegend ? legendFit.strip : 0
    const fit = fitScale(width, Math.max(10, height - legendH))
    const px = (x: number): number => x * fit.k + fit.ox
    const py = (y: number): number => y * fit.k + fit.oy
    const columns = new Map(data.nodes.map(node => [node.level, { start: px(node.x), end: px(node.x) + Math.max(3, node.w * fit.k) }]))
    const dimmed = hasActiveFilter(filter)
    const matching = new Set(
      data.nodes.filter(node => matchesFilter(filter, [node.id, node.label])).map(node => node.id),
    )
    const flowVisible = (flow: SankeyFlowLayout): boolean =>
      !dimmed || (matching.has(flow.source) && matching.has(flow.target))
    const ribbon = (flow: SankeyFlowLayout): string => {
      const x1 = px(flow.x1)
      const y1 = py(flow.y1)
      const x2 = px(flow.x2)
      const y2 = py(flow.y2)
      const w = Math.max(1, flow.width * fit.k)
      const mid = (x1 + x2) / 2
      return [
        `M ${x1} ${y1 - w / 2}`,
        `C ${mid} ${y1 - w / 2}, ${mid} ${y2 - w / 2}, ${x2} ${y2 - w / 2}`,
        `L ${x2} ${y2 + w / 2}`,
        `C ${mid} ${y2 + w / 2}, ${mid} ${y1 + w / 2}, ${x1} ${y1 + w / 2}`,
        'Z',
      ].join(' ')
    }
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {data.flows.map(flow => {
          const opacity = flowVisible(flow) ? flowOpacity : 0.05
          return (
            <path
              key={flowKey(flow)}
              data-key={flowKey(flow)}
              data-full={String(opacity)}
              d={ribbon(flow)}
              fill={colorAt(nodeIndex.get(flow.source) ?? 0, style)}
              opacity={opacity}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                emit('click', { source: flow.source, target: flow.target, value: flow.value })
                emit('selection', { source: flow.source, target: flow.target, value: flow.value })
              }}
              onMouseEnter={event => {
                setHighlight(event.currentTarget.ownerSVGElement, new Set([flowKey(flow), flow.source, flow.target]))
                emit('hover', { source: flow.source, target: flow.target, value: flow.value })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
            >
              <title>{`${flow.source} → ${flow.target} · ${formatNumber(flow.value)}`}</title>
            </path>
          )
        })}
        {data.nodes.map((node, index) => {
          const x = px(node.x)
          const y = py(node.y)
          const w = Math.max(3, node.w * fit.k)
          const h = Math.max(1, node.h * fit.k)
          const last = node.level >= data.levelCount - 1
          const opacity = dimmed && !matching.has(node.id) ? 0.2 : 1
          return (
            <g key={node.id} data-key={node.id} data-full={String(opacity)} opacity={opacity}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={2}
                fill={colorAt(index, style)}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  emit('click', { id: node.id, label: node.label, value: node.value, level: node.level })
                  emit('selection', { id: node.id, label: node.label, value: node.value, level: node.level })
                }}
                onMouseEnter={event => {
                  const related = new Set<string>([node.id])
                  for (const flow of data.flows) {
                    if (flow.source === node.id || flow.target === node.id) related.add(flowKey(flow))
                  }
                  setHighlight(event.currentTarget.ownerSVGElement, related)
                  emit('hover', { id: node.id, label: node.label, value: node.value, level: node.level })
                }}
                onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              >
                <title>{`${node.label} · ${formatNumber(node.value)}`}</title>
              </rect>
              {(() => {
                const previous = columns.get(node.level - 1)
                const next = columns.get(node.level + 1)
                const anchorX = last ? x - 6 : x + w + 6
                const boundary = last
                  ? previous ? (previous.end + x) / 2 + 3 : 2
                  : next ? (x + w + next.start) / 2 - 3 : width - 2
                const room = last ? anchorX - boundary : boundary - anchorX
                if (room < 10) return null
                const value = showValues ? formatFull(node.value) : ''
                const valueWidth = value === '' ? 0 : textWidth(value, 11) + 4
                const showValue = value !== '' && room - valueWidth >= 18
                const budget = room - (showValue ? valueWidth : 0)
                return (
                  <text
                    x={anchorX}
                    y={y + h / 2 + 4}
                    fill={THEME.text}
                    fontSize={11}
                    textAnchor={last ? 'end' : 'start'}
                    style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
                  >
                    <tspan>{truncateToWidth(node.label, budget, 11)}</tspan>
                    {showValue && <tspan fill={THEME.textDim} dx={4}>{value}</tspan>}
                  </text>
                )
              })()}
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
              const members = [key]
              for (const flow of data.flows) {
                if (flow.source === key || flow.target === key) members.push(flowKey(flow))
              }
              setHighlight(root, new Set(members))
            }}
            onLeave={root => setHighlight(root, null)}
            onClick={key => {
              const node = data.nodes.find(candidate => candidate.id === key)
              if (node === undefined) return
              emit('click', { id: node.id, label: node.label, value: node.value, level: node.level })
              emit('selection', { id: node.id, label: node.label, value: node.value, level: node.level })
            }}
          />
        )}
        {dimmed && <ClearChip width={width} y={8} onClear={clearFilter} />}
      </svg>
    )
  },
})
