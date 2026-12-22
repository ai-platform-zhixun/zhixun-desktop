/**
 * dsh-context agent relation graph, ported from the zx-context implementation
 * (dsh-context/src/client/components/agentGraph.tsx): node boxes with label,
 * load bar and metric, bezier collaboration links with joints, group coloring,
 * and a deterministic seeded layout (columns per group).
 */

import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, seededRandom, textWidth, truncateToWidth } from '../../registry/toolkit'
import { ClearChip, hasActiveFilter, matchesFilter } from '../charts/hierarchy/common'

interface AgentNodeData {
  id: string
  label: string
  group: string
  size: number
}

interface AgentLinkData {
  source: string
  target: string
  weight: number
}

interface AgentGraphData {
  nodes: AgentNodeData[]
  links: AgentLinkData[]
  groups: string[]
}

interface AgentPlacement {
  x: number
  y: number
  w: number
  h: number
}

function prepareAgentGraph(bound: BoundData, _config: Record<string, unknown>): AgentGraphData {
  const idField = bound.mapping.node
  const labelField = bound.mapping.label
  const groupField = bound.mapping.group
  const sizeField = bound.mapping.size
  const sourceField = bound.mapping.source ?? bound.mapping.relation
  const targetField = bound.mapping.target ?? bound.mapping.node
  const weightField = bound.mapping.weight ?? bound.mapping.value ?? bound.mapping.size
  const nodes: AgentNodeData[] = []
  const links: AgentLinkData[] = []
  const seen = new Set<string>()
  for (const entry of bound.rows) {
    if (String(entry['type'] ?? 'node') === 'link') {
      const source = sourceField === undefined ? '' : String(entry[sourceField] ?? '')
      const target = targetField === undefined ? '' : String(entry[targetField] ?? '')
      if (source === '' || target === '') continue
      links.push({
        source,
        target,
        weight: weightField === undefined ? 1 : Number(entry[weightField]) || 1,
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
  const groups: string[] = []
  for (const node of nodes) if (!groups.includes(node.group)) groups.push(node.group)
  return { nodes, links, groups }
}

/**
 * Deterministic group-column layout: one column per group, nodes stacked with
 * seeded jitter so repeated renders of the same data place boxes identically.
 */
function layoutAgents(nodes: AgentNodeData[], groups: string[], width: number, height: number): Map<string, AgentPlacement> {
  const rand = seededRandom(20260308)
  const pad = 10
  const gapY = 16
  const boxH = Math.max(12, Math.min(44, height - 2 * pad))
  const cols = Math.max(1, groups.length)
  const boxW = Math.max(28, Math.min(150, (width - pad * 2) / cols - 24))
  const byGroup = new Map<string, AgentNodeData[]>()
  for (const node of nodes) {
    const bucket = byGroup.get(node.group)
    if (bucket !== undefined) bucket.push(node)
    else byGroup.set(node.group, [node])
  }
  const out = new Map<string, AgentPlacement>()
  groups.forEach((group, gi) => {
    const members = byGroup.get(group) ?? []
    const cx = pad + (gi + 0.5) * ((width - pad * 2) / cols)
    const n = members.length
    const totalH = n * boxH + (n - 1) * gapY
    const startY = totalH <= height - 2 * pad ? (height - totalH) / 2 : pad
    const step = n > 1 ? Math.min(boxH + gapY, Math.max(boxH + 4, (height - 2 * pad - boxH) / (n - 1))) : 0
    members.forEach((node, ni) => {
      const x = cx - boxW / 2 + (rand() - 0.5) * 10
      const y = startY + ni * step + (rand() - 0.5) * 8
      out.set(node.id, {
        x: Math.round(Math.max(pad, Math.min(width - pad - boxW, x))),
        y: Math.round(Math.max(pad, Math.min(height - pad - boxH, y))),
        w: boxW,
        h: boxH,
      })
    })
  })
  return out
}

/** Horizontal bezier between two boxes, mirroring the zx-context link curve. */
function linkPath(from: AgentPlacement, to: AgentPlacement, width: number, height: number): string {
  const x1 = from.x + from.w
  const y1 = Math.max(0, Math.min(height, from.y + from.h / 2))
  const x2 = to.x
  const y2 = Math.max(0, Math.min(height, to.y + to.h / 2))
  const k = Math.min(96, Math.max(24, Math.abs(x2 - x1) * 0.5))
  // Clamped control points keep the whole curve inside the canvas.
  const c1x = Math.max(0, Math.min(width, x1 + k))
  const c2x = Math.max(0, Math.min(width, x2 - k))
  return `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`
}

export const dshContextAgentGraph = defineComponent<AgentGraphData>({
  id: 'dsh-context.agent-graph',
  kind: 'process',
  source: 'dsh-context',
  name: { zh: 'Agent 关系图', en: 'Agent relation graph' },
  description: {
    zh: 'Agent 协作关系网络：分组配色的节点盒（名称、负载条、规模数值）与贝塞尔连接线，seededRandom 确定性分组列布局，悬停高亮邻域，点击选中。移植自 dsh-context/zx-context。',
    en: 'Agent collaboration network: group-colored node boxes (name, load bar, size) with bezier links, deterministic seeded group-column layout, neighborhood hover highlight and click selection. Ported from dsh-context/zx-context.',
  },
  keywords: ['dsh-context', 'agent', 'graph', 'network', 'collaboration', 'relation', 'Agent', '协作', '关系图'],
  version: '1.0.0',
  variants: [
    { zh: '分组列布局协作网络', en: 'Group-column collaboration network' },
    { zh: '协作网络（隐藏图例）', en: 'Network without legend' },
  ],
  fields: [
    { key: 'node', label: { zh: '节点标识', en: 'Node id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '连线来源', en: 'Link source' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '节点名称', en: 'Node label' }, role: 'label', required: false },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
    { key: 'size', label: { zh: '节点大小', en: 'Node size' }, role: 'size', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showLabels: { type: 'boolean', title: { zh: '显示节点明细', en: 'Show node details' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示分组图例', en: 'Show group legend' }, default: true },
      interactive: { type: 'boolean', title: { zh: '悬停高亮', en: 'Hover highlight' }, default: true },
      maxNodes: { type: 'number', title: { zh: '最大节点数', en: 'Max nodes' }, default: 24, min: 2, max: 100 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点或连线', en: 'Node or link click' }, payload: '{ id, label, group, size } 或 { source, target, weight }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ id, label, group, size }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', node: 'lead', label: '总控 Agent', group: '编排', size: 42 },
      { type: 'node', node: 'planner', label: '规划 Agent', group: '编排', size: 26 },
      { type: 'node', node: 'research', label: '检索 Agent', group: '工具', size: 34 },
      { type: 'node', node: 'coder', label: '编码 Agent', group: '工具', size: 38 },
      { type: 'node', node: 'browser', label: '浏览器 Agent', group: '工具', size: 18 },
      { type: 'node', node: 'reviewer', label: '审查 Agent', group: '质量', size: 22 },
      { type: 'node', node: 'qa', label: '测试 Agent', group: '质量', size: 28 },
      { type: 'node', node: 'release', label: '交付 Agent', group: '质量', size: 16 },
      { type: 'link', relation: 'lead', node: 'planner', size: 5 },
      { type: 'link', relation: 'lead', node: 'reviewer', size: 3 },
      { type: 'link', relation: 'planner', node: 'research', size: 4 },
      { type: 'link', relation: 'planner', node: 'coder', size: 5 },
      { type: 'link', relation: 'research', node: 'browser', size: 2 },
      { type: 'link', relation: 'coder', node: 'qa', size: 4 },
      { type: 'link', relation: 'qa', node: 'reviewer', size: 3 },
      { type: 'link', relation: 'reviewer', node: 'release', size: 2 },
    ],
    mapping: { node: 'node', relation: 'relation', label: 'label', group: 'group', size: 'size' },
  }),
  prepare: prepareAgentGraph,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverId, setHoverId] = useState<string | null>(null)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const interactive = config['interactive'] !== false
    const showLabels = config['showLabels'] !== false
    const showLegend = config['showLegend'] !== false
    const maxNodes = typeof config['maxNodes'] === 'number' ? Math.max(2, Math.trunc(config['maxNodes'])) : 24
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const dimmed = hasActiveFilter(filter)

    if (data.nodes.length === 0) {
      return (
        <div style={{ width, height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12, fontFamily: FONT_STACK }}>
          暂无数据
        </div>
      )
    }

    const nodes = data.nodes.slice(0, maxNodes)
    const ids = new Set(nodes.map(node => node.id))
    const links = data.links.filter(link => ids.has(link.source) && ids.has(link.target))
    const byId = new Map(nodes.map(node => [node.id, node]))
    const groupIndex = new Map(data.groups.map((group, index) => [group, index]))
    const colorOf = (group: string): string => colorAt(groupIndex.get(group) ?? 0, style)
    const maxSize = Math.max(1, ...nodes.map(node => node.size))
    const legendH = showLegend ? 18 : 0
    const placements = layoutAgents(nodes, data.groups, width, height - legendH)
    const litId = hoverId ?? selectedId
    const neighborhood = new Set<string>()
    if (litId !== null && ids.has(litId)) {
      neighborhood.add(litId)
      for (const link of links) {
        if (link.source === litId) neighborhood.add(link.target)
        if (link.target === litId) neighborhood.add(link.source)
      }
    }
    const nodeOpacity = (id: string): number => {
      if (dimmed && !matchesFilter(filter, [id, byId.get(id)?.label ?? '', byId.get(id)?.group ?? ''])) return 0.18
      if (litId === null) return 1
      return neighborhood.has(id) ? 1 : 0.25
    }
    const linkOn = (link: AgentLinkData): boolean =>
      litId !== null && neighborhood.has(link.source) && neighborhood.has(link.target) && (link.source === litId || link.target === litId)

    return (
      <div style={{ width, height, overflow: 'hidden', boxSizing: 'border-box', position: 'relative', fontFamily: FONT_STACK }}>
        {dimmed && (
          <button
            onClick={clearFilter}
            style={{ position: 'absolute', top: 2, right: 2, zIndex: 2, border: `1px solid ${THEME.cardBorder}`, background: THEME.card, color: THEME.text, borderRadius: 10, fontSize: 10, padding: '2px 8px', cursor: 'pointer' }}
          >
            清除筛选 ✕
          </button>
        )}
        <svg width={width} height={height - legendH} role="img" style={{ display: 'block' }}>
          {links.map(link => {
            const from = placements.get(link.source)
            const to = placements.get(link.target)
            if (from === undefined || to === undefined) return null
            const color = colorOf(byId.get(link.target)?.group ?? '')
            const on = linkOn(link)
            return (
              <g key={`${link.source}>${link.target}`} opacity={on ? 1 : linkOpacity(litId)}>
                <path
                  d={linkPath(from, to, width, height - legendH)}
                  fill="none"
                  stroke={color}
                  strokeWidth={Math.max(1, Math.min(6, 1 + link.weight))}
                  opacity={on ? 0.9 : 0.45}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    emit('click', { source: link.source, target: link.target, weight: link.weight })
                    emit('selection', { source: link.source, target: link.target, weight: link.weight })
                  }}
                />
                <circle cx={from.x + from.w} cy={from.y + from.h / 2} r={2} fill={color} />
                <circle cx={to.x} cy={to.y + to.h / 2} r={3} fill={color} />
              </g>
            )
          })}
          {nodes.map(node => {
            const place = placements.get(node.id)
            if (place === undefined) return null
            const color = colorOf(node.group)
            const on = litId === node.id || (litId !== null && neighborhood.has(node.id))
            const share = maxSize > 0 ? Math.max(0.06, node.size / maxSize) : 0
            return (
              <g
                key={node.id}
                opacity={nodeOpacity(node.id)}
                onMouseEnter={() => { if (interactive) setHoverId(node.id) }}
                onMouseLeave={() => { if (interactive) setHoverId(null) }}
                onClick={() => {
                  setSelectedId(selectedId === node.id ? null : node.id)
                  emit('click', { id: node.id, label: node.label, group: node.group, size: node.size })
                  emit('selection', { id: node.id, label: node.label, group: node.group, size: node.size })
                }}
                style={{ cursor: 'pointer' }}
              >
                <title>{`${node.group} · ${node.label} · ${formatNumber(node.size)}`}</title>
                <rect
                  x={place.x}
                  y={place.y}
                  width={place.w}
                  height={place.h}
                  rx={5}
                  fill={THEME.card}
                  stroke={on ? accent : color}
                  strokeWidth={on ? 1.8 : 1.2}
                />
                <rect x={place.x} y={place.y + 6} width={3} height={place.h - 12} rx={1.5} fill={color} />
                <text x={place.x + 10} y={place.y + Math.min(16, place.h * 0.42)} fill={THEME.title} fontSize={11} fontWeight={600}>
                  {truncateToWidth(node.label, place.w - 18, 11)}
                </text>
                <rect x={place.x + 10} y={place.y + place.h * 0.52} width={place.w - 20} height={4} rx={2} fill={THEME.grid} />
                <rect x={place.x + 10} y={place.y + place.h * 0.52} width={(place.w - 20) * share} height={4} rx={2} fill={color} />
                {showLabels && place.h >= 30 && (
                  <text x={place.x + 10} y={place.y + place.h * 0.88} fill={THEME.textDim} fontSize={9.5}>
                    {formatNumber(node.size)}
                  </text>
                )}
                {showLabels && place.h >= 30 && node.group !== '' && (
                  <text x={place.x + place.w - 10} y={place.y + place.h * 0.88} fill={THEME.textDim} fontSize={9.5} textAnchor="end">
                    {truncateToWidth(node.group, Math.max(10, place.w - 46 - textWidth(formatNumber(node.size), 9.5)), 9.5)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        {showLegend && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 10px', paddingLeft: 4, paddingTop: 2 }}>
            {data.groups.map((group, index) => (
              <span key={group} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: THEME.text, fontSize: 10 }}>
                <i style={{ width: 8, height: 8, borderRadius: 2, background: colorAt(index, style), flex: 'none' }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 90 }}>{group}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    )
  },
})

function linkOpacity(litId: string | null): number {
  return litId === null ? 1 : 0.25
}
