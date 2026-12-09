import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, roundedRect } from '../../../registry/toolkit'
import {
  elbowPath,
  layeredLayout,
  optBool,
  optNumber,
  optString,
  pickField,
  pickNumber,
  rowKind,
  truncateLabel,
} from './layout'

interface DepNode {
  id: string
  label: string
  group: string
  weight: number
  colorIndex: number
  layer: number
  index: number
  count: number
}

interface DepData {
  nodes: DepNode[]
  links: Array<{ source: string; target: string }>
  layerCount: number
  criticalNodes: string[]
  criticalLinks: Set<string>
}

/**
 * Deterministic longest weighted path over the DAG: node weights sum along the
 * path, and equal candidates keep the first predecessor in input order.
 *
 * @param nodes ordered node weights
 * @param links directed edges between known ids
 * @returns ids on the longest path and the `source→target` keys it uses
 */
export function criticalPath(
  nodes: Array<{ id: string; weight: number }>,
  links: Array<{ source: string; target: string }>,
): { nodeIds: string[]; linkKeys: Set<string> } {
  const dist = new Map<string, number>()
  const bestPrev = new Map<string, string>()
  const order = new Map(nodes.map((node, index) => [node.id, index]))
  const incoming = new Map<string, string[]>()
  for (const node of nodes) {
    dist.set(node.id, node.weight)
    incoming.set(node.id, [])
  }
  for (const link of links) {
    if (!order.has(link.source) || !order.has(link.target)) continue
    incoming.get(link.target)?.push(link.source)
  }
  const sorted = [...nodes].sort((left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0))
  for (const node of sorted) {
    for (const prev of incoming.get(node.id) ?? []) {
      const candidate = (dist.get(prev) ?? 0) + node.weight
      const current = dist.get(node.id) ?? 0
      if (candidate > current) {
        dist.set(node.id, candidate)
        bestPrev.set(node.id, prev)
      }
    }
  }
  let tail = sorted.length === 0 ? '' : sorted[0].id
  for (const node of sorted) {
    if ((dist.get(node.id) ?? 0) > (dist.get(tail) ?? 0)) tail = node.id
  }
  const nodeIds: string[] = []
  const linkKeys = new Set<string>()
  let cursor: string | undefined = tail
  while (cursor !== undefined && !nodeIds.includes(cursor)) {
    nodeIds.push(cursor)
    const prev = bestPrev.get(cursor)
    if (prev !== undefined) linkKeys.add(`${prev}→${cursor}`)
    cursor = prev
  }
  nodeIds.reverse()
  return { nodeIds, linkKeys }
}

function prepareDependency(bound: BoundData, config: Record<string, unknown>): DepData {
  const groups: string[] = []
  const rows: Array<{ id: string; label: string; group: string; weight: number }> = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'node')) {
    const id = pickField(row, [bound.mapping.node, 'id', 'source'])
    if (id === '' || rows.some(item => item.id === id)) continue
    const group = pickField(row, [bound.mapping.group, 'group'])
    if (group !== '' && !groups.includes(group)) groups.push(group)
    rows.push({
      id,
      label: pickField(row, [bound.mapping.label, 'label']) || id,
      group,
      weight: pickNumber(row, [bound.mapping.value, 'value', 'weight'], 1),
    })
  }
  const links: Array<{ source: string; target: string }> = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'link')) {
    const source = pickField(row, [bound.mapping.node, 'source', 'id'])
    const target = pickField(row, [bound.mapping.relation, 'target'])
    if (source !== '' && target !== '' && source !== target) links.push({ source, target })
  }
  const placement = layeredLayout(rows.map(item => item.id), links)
  const slotById = new Map(placement.nodes.map(slot => [slot.id, slot]))
  const nodes: DepNode[] = rows.map(item => {
    const slot = slotById.get(item.id) ?? { layer: 0, index: 0, count: 1 }
    return {
      ...item,
      colorIndex: Math.max(0, groups.indexOf(item.group)),
      layer: slot.layer,
      index: slot.index,
      count: slot.count,
    }
  })
  const critical = criticalPath(rows.map(item => ({ id: item.id, weight: item.weight })), links)
  return {
    nodes,
    links,
    layerCount: Math.max(1, placement.layers.length),
    criticalNodes: critical.nodeIds,
    criticalLinks: critical.linkKeys,
  }
}

export const dependencyGraph = defineComponent<DepData>({
  id: 'process.dependency-graph',
  kind: 'process',
  source: 'self',
  name: { zh: '任务依赖关系图', en: 'Dependency graph' },
  description: {
    zh: 'DAG 任务依赖图：拓扑分层布局、有向箭头、确定性最长路径关键路径高亮，点击选择。',
    en: 'Task dependency DAG with topological layered layout, directed arrows, deterministic longest-path critical highlighting and click selection.',
  },
  keywords: ['dependency', 'dag', '依赖', '关键路径', 'topology'],
  version: '1.0.0',
  variants: [{ zh: '横向依赖', en: 'LR dependencies' }, { zh: '纵向依赖', en: 'TD dependencies' }, { zh: '关键路径', en: 'Critical path' }],
  fields: [
    { key: 'node', label: { zh: '节点/来源 ID', en: 'Node/source id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '依赖目标 ID', en: 'Dependency target' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '任务名称', en: 'Task label' }, role: 'label', required: true },
    { key: 'group', label: { zh: '节点类型', en: 'Node type' }, role: 'group', required: false },
    { key: 'value', label: { zh: '权重/工期', en: 'Weight' }, role: 'value', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      direction: {
        type: 'enum',
        title: { zh: '方向', en: 'Direction' },
        default: 'LR',
        options: [
          { value: 'LR', label: { zh: '从左到右', en: 'Left to right' } },
          { value: 'TD', label: { zh: '从上到下', en: 'Top down' } },
        ],
      },
      showCriticalPath: { type: 'boolean', title: { zh: '高亮关键路径', en: 'Highlight critical path' }, default: true },
      nodeSize: { type: 'number', title: { zh: '节点尺寸', en: 'Node size' }, default: 1, min: 0.6, max: 1.6, step: 0.1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '类型配色', en: 'Type palette' }, default: undefined },
      criticalColor: { type: 'color', title: { zh: '关键路径颜色', en: 'Critical path color' }, default: THEME.warn },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, group, weight }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'hover', label: { zh: '悬停节点', en: 'Node hover' }, payload: '{ node, label }' },
    { type: 'filter', label: { zh: '按类型筛选', en: 'Filter by type' }, payload: '{ field: "group", value }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 'a1', label: '需求冻结', group: 'milestone', weight: 1 },
      { type: 'node', id: 'a2', label: '接口契约评审', group: 'task', weight: 2 },
      { type: 'node', id: 'a3', label: '数据迁移脚本', group: 'task', weight: 5 },
      { type: 'node', id: 'a4', label: '服务开发', group: 'task', weight: 8 },
      { type: 'node', id: 'a5', label: '回归测试', group: 'task', weight: 4 },
      { type: 'node', id: 'a6', label: '灰度发布', group: 'milestone', weight: 3 },
      { type: 'node', id: 'a7', label: '全量上线', group: 'milestone', weight: 1 },
      { type: 'link', source: 'a1', target: 'a2' },
      { type: 'link', source: 'a1', target: 'a3' },
      { type: 'link', source: 'a2', target: 'a4' },
      { type: 'link', source: 'a3', target: 'a4' },
      { type: 'link', source: 'a4', target: 'a5' },
      { type: 'link', source: 'a5', target: 'a6' },
      { type: 'link', source: 'a3', target: 'a6' },
      { type: 'link', source: 'a6', target: 'a7' },
    ],
    mapping: { node: 'id', relation: 'target', label: 'label', group: 'group', value: 'weight' },
  }),
  prepare: prepareDependency,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [hoverId, setHoverId] = useState<string | null>(null)
    const direction = optString(config['direction'], 'LR') === 'TD' ? 'TD' : 'LR'
    const showCriticalPath = optBool(config['showCriticalPath'], true)
    const nodeSize = optNumber(config['nodeSize'], 1)
    const accent = optString(style['accent'], THEME.accent)
    const criticalColor = optString(style['criticalColor'], THEME.warn)
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : undefined
    if (data.nodes.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const criticalSet = new Set(showCriticalPath ? data.criticalNodes : [])
    const margin = 22
    const layerSpan = direction === 'LR' ? Math.max(60, width - margin * 2) : Math.max(60, height - margin * 2)
    const step = layerSpan / data.layerCount
    const boxW = Math.max(64, Math.min(step * 0.74, 180) * nodeSize)
    const boxH = 40 * nodeSize
    const posOf = (node: DepNode): [number, number] =>
      direction === 'LR'
        ? [margin + (node.layer + 0.5) * step, margin + ((node.index + 0.5) / node.count) * Math.max(48, height - margin * 2)]
        : [margin + ((node.index + 0.5) / node.count) * Math.max(48, width - margin * 2), margin + (node.layer + 0.5) * step]
    const byId = new Map(data.nodes.map(node => [node.id, node]))
    const focusId = hoverId ?? selectedId
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width={width} height={height} style={{ display: 'block' }}>
          <defs>
            <marker id="dep-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={THEME.textDim} />
            </marker>
            <marker id="dep-arrow-critical" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={criticalColor} />
            </marker>
            <marker id="dep-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={accent} />
            </marker>
          </defs>
          <g fontFamily={FONT_STACK}>
            {data.links.map((link, index) => {
              const from = byId.get(link.source)
              const to = byId.get(link.target)
              if (from === undefined || to === undefined) return null
              const [x1, y1] = posOf(from)
              const [x2, y2] = posOf(to)
              const critical = showCriticalPath && data.criticalLinks.has(`${link.source}→${link.target}`)
              const active = focusId !== null && (link.source === focusId || link.target === focusId)
              const start: [number, number] = direction === 'LR' ? [x1 + boxW / 2, y1] : [x1, y1 + boxH / 2]
              const end: [number, number] = direction === 'LR' ? [x2 - boxW / 2 - 4, y2] : [x2, y2 - boxH / 2 - 4]
              return (
                <path
                  key={`link-${index}`}
                  d={elbowPath(start[0], start[1], end[0], end[1], direction)}
                  fill="none"
                  stroke={active ? accent : critical ? criticalColor : THEME.textDim}
                  strokeWidth={critical ? 2.4 : 1.3}
                  strokeDasharray={critical ? undefined : '4 3'}
                  markerEnd={active ? 'url(#dep-arrow-active)' : critical ? 'url(#dep-arrow-critical)' : 'url(#dep-arrow)'}
                  opacity={active || critical ? 1 : 0.7}
                />
              )
            })}
            {data.nodes.map(node => {
              const [cx, cy] = posOf(node)
              const color = node.group === '' ? THEME.accent : colorAt(node.colorIndex, style)
              const critical = criticalSet.has(node.id)
              const selected = selectedId === node.id
              const hovered = hoverId === node.id
              const dimmed = activeGroup !== undefined && node.group !== activeGroup
              const label = truncateLabel(node.label, Math.max(3, Math.floor(boxW / 12)))
              return (
                <g
                  key={node.id}
                  opacity={dimmed ? 0.35 : 1}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : node.id)
                    emit('click', { node: node.id, label: node.label, group: node.group, weight: node.weight, critical })
                    emit('selection', { node: node.id })
                  }}
                  onMouseEnter={() => {
                    setHoverId(node.id)
                    emit('hover', { node: node.id, label: node.label })
                  }}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <path
                    d={roundedRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8)}
                    fill={selected ? accent : THEME.card}
                    stroke={selected || hovered ? THEME.title : critical ? criticalColor : color}
                    strokeWidth={critical ? 2.2 : selected || hovered ? 2 : 1.2}
                  />
                  <text x={cx} y={cy - 2} fill={THEME.title} fontSize={12} fontWeight={600} textAnchor="middle">{label}</text>
                  <text x={cx} y={cy + 13} fill={THEME.textDim} fontSize={9} textAnchor="middle">权重 {formatNumber(node.weight)}</text>
                </g>
              )
            })}
          </g>
        </svg>
        {showCriticalPath && data.criticalNodes.length > 0 && (
          <div style={{ position: 'absolute', top: 4, left: 8, fontSize: 10, color: criticalColor }}>
            关键路径 · 总权重 {formatNumber(data.criticalNodes.reduce((acc, id) => acc + (byId.get(id)?.weight ?? 0), 0))}
          </div>
        )}
        {activeGroup !== undefined && (
          <button
            onClick={() => {
              clearFilter()
              emit('filter', { field: 'group', value: '' })
            }}
            style={{ position: 'absolute', top: 4, right: 8, border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 6, fontSize: 10, padding: '2px 8px', cursor: 'pointer' }}
          >
            清除筛选：{activeGroup} ✕
          </button>
        )}
      </div>
    )
  },
})
