/**
 * Relation graph chart (`chart.graph`): deterministic force-directed or
 * group-layered node/link network with hover-linked highlighting and click
 * selection. Node rows and link rows share one row set, split by a `type`
 * column (`'node'` or `'link'`).
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
import type { GraphLinkInput, GraphNodeInput, GraphNodeLayout } from './graphLayout'
import { layoutGraph } from './graphLayout'
import { fitScale } from './layout'
import type { LegendItem } from './common'
import {
  ClearChip, EmptyState, SvgLegend, fitLegend, formatFull, hasActiveFilter,
  matchesFilter, percentText, setHighlight,
} from './common'

interface GraphData {
  nodes: GraphNodeLayout[]
  links: GraphLinkInput[]
}

function prepareGraph(bound: BoundData, config: Record<string, unknown>): GraphData {
  const idField = bound.mapping['node']
  const labelField = bound.mapping['label']
  const groupField = bound.mapping['group']
  const sizeField = bound.mapping['size']
  const sourceField = bound.mapping['source'] ?? bound.mapping['relation']
  const targetField = bound.mapping['target']
  const weightField = bound.mapping['weight'] ?? bound.mapping['value']
  const nodes: GraphNodeInput[] = []
  const seen = new Set<string>()
  const links: GraphLinkInput[] = []
  for (const entry of bound.rows) {
    if (String(entry['type'] ?? 'node') === 'link') {
      const source = sourceField === undefined ? '' : String(entry[sourceField] ?? '')
      const target = targetField === undefined ? '' : String(entry[targetField] ?? '')
      if (source === '' || target === '') continue
      links.push({
        source,
        target,
        weight: weightField === undefined ? 1 : Number(entry[weightField]) || 0,
      })
    } else {
      const id = idField === undefined ? '' : String(entry[idField] ?? '')
      if (id === '' || seen.has(id)) continue
      seen.add(id)
      const label = labelField === undefined ? '' : String(entry[labelField] ?? '')
      nodes.push({
        id,
        label: label === '' ? id : label,
        group: groupField === undefined ? '' : String(entry[groupField] ?? ''),
        size: sizeField === undefined ? 1 : Number(entry[sizeField]) || 0,
      })
    }
  }
  const mode = config['mode'] === 'hierarchy' ? 'hierarchy' : 'force'
  const linkDistance = typeof config['linkDistance'] === 'number'
    ? Math.max(20, Math.min(400, config['linkDistance']))
    : 120
  const charge = typeof config['charge'] === 'number'
    ? Math.max(0, Math.min(2000, config['charge']))
    : 320
  const laid = layoutGraph(nodes, links, { mode, linkDistance, charge })
  return { nodes: laid.nodes, links: laid.links }
}

function linkKey(link: GraphLinkInput): string {
  return `link:${link.source}>${link.target}`
}

export const graphChart = defineComponent<GraphData>({
  id: 'chart.graph',
  kind: 'chart',
  source: 'self',
  name: { zh: '关系网络图', en: 'Relation graph' },
  description: {
    zh: '力导向与分层两种布局的关系网络图，节点大小与连线粗细按数值映射，悬停高亮关联链路，点击选中。',
    en: 'Relation network with force-directed and group-layered layouts, sized nodes and weighted links, related-link highlighting on hover, and click selection.',
  },
  keywords: ['graph', 'network', 'force', '关系', '网络图', '力导向'],
  version: '1.0.0',
  variants: [
    { zh: '力导向布局', en: 'Force layout' },
    { zh: '分层布局', en: 'Hierarchy layout' },
  ],
  fields: [
    { key: 'node', label: { zh: '节点标识', en: 'Node id' }, role: 'node', required: true },
    { key: 'label', label: { zh: '节点名称', en: 'Node label' }, role: 'label', required: false },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
    { key: 'size', label: { zh: '节点大小', en: 'Node size' }, role: 'size', required: false },
    { key: 'source', label: { zh: '连线来源', en: 'Link source' }, role: 'relation', required: true },
    { key: 'target', label: { zh: '连线目标', en: 'Link target' }, role: 'relation', required: true },
    { key: 'weight', label: { zh: '连线权重', en: 'Link weight' }, role: 'weight', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '布局模式', en: 'Layout mode' },
        default: 'force',
        options: [
          { value: 'force', label: { zh: '力导向', en: 'Force' } },
          { value: 'hierarchy', label: { zh: '分层', en: 'Hierarchy' } },
        ],
      },
      linkDistance: { type: 'number', title: { zh: '连线距离', en: 'Link distance' }, default: 120, min: 20, max: 400 },
      charge: { type: 'number', title: { zh: '排斥强度', en: 'Charge' }, default: 320, min: 0, max: 2000 },
      showLabels: { type: 'boolean', title: { zh: '显示标签', en: 'Show labels' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      linkColor: { type: 'color', title: { zh: '连线颜色', en: 'Link color' }, default: '#42506a' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ id, label, group }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ id, label, group }' },
    { type: 'hover', label: { zh: '悬停节点或连线', en: 'Node or link hover' }, payload: '{ id, label } 或 { source, target, weight }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 'gateway', label: 'API 网关', group: '接入层', size: 30 },
      { type: 'node', id: 'auth', label: '认证服务', group: '平台服务', size: 20 },
      { type: 'node', id: 'config', label: '配置中心', group: '平台服务', size: 16 },
      { type: 'node', id: 'order', label: '订单服务', group: '业务服务', size: 24 },
      { type: 'node', id: 'billing', label: '计费服务', group: '业务服务', size: 18 },
      { type: 'node', id: 'profile', label: '用户画像', group: '业务服务', size: 14 },
      { type: 'node', id: 'mysql', label: '主数据库', group: '数据层', size: 26 },
      { type: 'node', id: 'redis', label: '缓存集群', group: '数据层', size: 16 },
      { type: 'node', id: 'warehouse', label: '数据仓库', group: '数据层', size: 20 },
      { type: 'link', source: 'gateway', target: 'auth', weight: 4 },
      { type: 'link', source: 'gateway', target: 'order', weight: 5 },
      { type: 'link', source: 'gateway', target: 'billing', weight: 3 },
      { type: 'link', source: 'auth', target: 'config', weight: 2 },
      { type: 'link', source: 'order', target: 'mysql', weight: 5 },
      { type: 'link', source: 'order', target: 'redis', weight: 3 },
      { type: 'link', source: 'billing', target: 'mysql', weight: 3 },
      { type: 'link', source: 'billing', target: 'warehouse', weight: 2 },
      { type: 'link', source: 'profile', target: 'warehouse', weight: 2 },
      { type: 'link', source: 'profile', target: 'redis', weight: 1 },
    ],
    mapping: {
      node: 'id', label: 'label', group: 'group', size: 'size',
      source: 'source', target: 'target', weight: 'weight',
    },
  }),
  prepare: prepareGraph,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    if (data.nodes.length === 0) return <EmptyState width={width} height={height} />
    const showLabels = config['showLabels'] !== false
    const showLegend = config['showLegend'] !== false
    const linkColor = typeof style['linkColor'] === 'string' ? (style['linkColor'] as string) : '#42506a'
    const groupIndex = new Map<string, number>()
    const groupCounts = new Map<string, number>()
    for (const node of data.nodes) {
      if (!groupIndex.has(node.group)) groupIndex.set(node.group, groupIndex.size)
      groupCounts.set(node.group, (groupCounts.get(node.group) ?? 0) + 1)
    }
    const legendItems: LegendItem[] = [...groupIndex.entries()].map(([group, index]) => {
      const count = groupCounts.get(group) ?? 0
      return {
        key: `group:${group}`,
        label: group === '' ? '未分组' : group,
        value: `${formatFull(count)} · ${percentText(data.nodes.length > 0 ? (count / data.nodes.length) * 100 : 0)}`,
        color: colorAt(index, style),
      }
    })
    const legendFit = fitLegend(legendItems, width - 8, height, false)
    const legendH = showLegend ? legendFit.strip : 0
    const fit = fitScale(width, Math.max(10, height - legendH))
    const px = (x: number): number => x * fit.k + fit.ox
    const py = (y: number): number => y * fit.k + fit.oy
    const dimmed = hasActiveFilter(filter)
    const matching = new Set(
      data.nodes.filter(node => matchesFilter(filter, [node.id, node.label, node.group])).map(node => node.id),
    )
    const nodeOpacity = (node: GraphNodeLayout): string =>
      String(dimmed && !matching.has(node.id) ? 0.2 : 1)
    const linkMatches = (link: GraphLinkInput): boolean =>
      !dimmed || (matching.has(link.source) && matching.has(link.target))
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {data.links.map(link => {
          const source = data.nodes.find(node => node.id === link.source)
          const target = data.nodes.find(node => node.id === link.target)
          if (source === undefined || target === undefined) return null
          const opacity = linkMatches(link) ? 0.5 : 0.12
          return (
            <line
              key={linkKey(link)}
              data-key={linkKey(link)}
              data-full={String(opacity)}
              x1={px(source.x)}
              y1={py(source.y)}
              x2={px(target.x)}
              y2={py(target.y)}
              stroke={linkColor}
              strokeWidth={Math.max(1, Math.min(6, 1 + link.weight))}
              opacity={opacity}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                emit('click', { source: link.source, target: link.target, weight: link.weight })
                emit('selection', { source: link.source, target: link.target, weight: link.weight })
              }}
              onMouseEnter={event => {
                const sourceNode = data.nodes.find(node => node.id === link.source)
                const targetNode = data.nodes.find(node => node.id === link.target)
                setHighlight(event.currentTarget.ownerSVGElement, new Set([
                  linkKey(link), link.source, link.target,
                  `group:${sourceNode?.group ?? ''}`, `group:${targetNode?.group ?? ''}`,
                ]))
                emit('hover', { source: link.source, target: link.target, weight: link.weight })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
            />
          )
        })}
        {data.nodes.map(node => {
          const x = px(node.x)
          const y = py(node.y)
          const baseRadius = Math.max(5, Math.min(22, 6 + Math.sqrt(Math.max(0, node.size)) * 2))
          const radius = Math.max(1, Math.min(baseRadius, x - 1, width - x - 1, y - 1, height - y - 1))
          const opacity = nodeOpacity(node)
          return (
            <g key={node.id} data-key={node.id} data-group={`group:${node.group}`} data-full={opacity} opacity={Number(opacity)}>
              <circle
                cx={x}
                cy={y}
                r={radius}
                fill={colorAt(groupIndex.get(node.group) ?? 0, style)}
                opacity={0.92}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  emit('click', { id: node.id, label: node.label, group: node.group })
                  emit('selection', { id: node.id, label: node.label, group: node.group })
                }}
                onMouseEnter={event => {
                  const related = new Set<string>([node.id, `group:${node.group}`])
                  for (const link of data.links) {
                    if (link.source === node.id || link.target === node.id) related.add(linkKey(link))
                  }
                  setHighlight(event.currentTarget.ownerSVGElement, related)
                  emit('hover', { id: node.id, label: node.label, group: node.group })
                }}
                onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              >
                <title>{`${node.group} · ${node.label} · ${formatNumber(node.size)}`}</title>
              </circle>
              {showLabels && (() => {
                const text = truncateToWidth(node.label, Math.min(84, width - 8), 10)
                const half = textWidth(text, 10) / 2
                const below = y + radius + 13
                const limit = showLegend ? legendFit.y - 4 : height - 2
                return (
                  <text
                    x={Math.max(half + 2, Math.min(x, width - half - 2))}
                    y={below > limit ? Math.max(10, y - radius - 5) : below}
                    fill={THEME.text}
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
              const ids = new Set(data.nodes.filter(node => node.group === group).map(node => node.id))
              const members = [key, ...ids]
              for (const link of data.links) {
                if (ids.has(link.source) || ids.has(link.target)) members.push(linkKey(link))
              }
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
