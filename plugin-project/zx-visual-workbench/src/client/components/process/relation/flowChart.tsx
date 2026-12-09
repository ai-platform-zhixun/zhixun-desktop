import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, roundedRect, textWidth, truncateToWidth } from '../../../registry/toolkit'
import {
  elbowPath,
  layeredLayout,
  optString,
  pickField,
  rowKind,
  truncateLabel,
} from './layout'

interface FlowNode {
  id: string
  label: string
  group: string
  colorIndex: number
  layer: number
  index: number
  count: number
}

interface FlowLink {
  source: string
  target: string
  label: string
}

interface FlowData {
  nodes: FlowNode[]
  links: FlowLink[]
  groups: string[]
  layerCount: number
}

function prepareFlow(bound: BoundData, config: Record<string, unknown>): FlowData {
  const groups: string[] = []
  const rows: Array<{ id: string; label: string; group: string }> = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'node')) {
    const id = pickField(row, [bound.mapping.node, 'id', 'source'])
    if (id === '' || rows.some(item => item.id === id)) continue
    const group = pickField(row, [bound.mapping.group, 'group'])
    if (group !== '' && !groups.includes(group)) groups.push(group)
    rows.push({ id, label: pickField(row, [bound.mapping.label, 'label']) || id, group })
  }
  const links: FlowLink[] = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'link')) {
    const source = pickField(row, [bound.mapping.node, 'source', 'id'])
    const target = pickField(row, [bound.mapping.relation, 'target'])
    if (source === '' || target === '' || source === target) continue
    links.push({ source, target, label: pickField(row, [bound.mapping.label, 'label']) })
  }
  const placement = layeredLayout(rows.map(item => item.id), links)
  const slotById = new Map(placement.nodes.map(slot => [slot.id, slot]))
  const nodes: FlowNode[] = rows.map(item => {
    const slot = slotById.get(item.id) ?? { layer: 0, index: 0, count: 1 }
    return {
      ...item,
      colorIndex: Math.max(0, groups.indexOf(item.group)),
      layer: slot.layer,
      index: slot.index,
      count: slot.count,
    }
  })
  return { nodes, links, groups, layerCount: Math.max(1, placement.layers.length) }
}

export const flowChart = defineComponent<FlowData>({
  id: 'process.flow-chart',
  kind: 'process',
  source: 'self',
  name: { zh: '业务流程图', en: 'Flow chart' },
  description: {
    zh: '有向业务流程图：BFS 分层布局、折线箭头、分支标签，支持横向/纵向与矩形/菱形/圆角节点。',
    en: 'Directed flow chart with BFS layered layout, polyline arrows, branch labels, LR/TD direction and rect/diamond/rounded nodes.',
  },
  keywords: ['flow', 'process', '流程', '审批', 'flowchart'],
  version: '1.0.0',
  variants: [{ zh: '横向流程', en: 'LR flow' }, { zh: '纵向流程', en: 'TD flow' }, { zh: '决策菱形', en: 'Decision diamond' }],
  fields: [
    { key: 'node', label: { zh: '节点/来源 ID', en: 'Node/source id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '目标 ID', en: 'Target id' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '名称/分支标签', en: 'Label/branch label' }, role: 'label', required: true },
    { key: 'group', label: { zh: '节点类型', en: 'Node type' }, role: 'group', required: false },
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
      nodeShape: {
        type: 'enum',
        title: { zh: '节点形状', en: 'Node shape' },
        default: 'rounded',
        options: [
          { value: 'rect', label: { zh: '矩形', en: 'Rect' } },
          { value: 'diamond', label: { zh: '菱形', en: 'Diamond' } },
          { value: 'rounded', label: { zh: '圆角矩形', en: 'Rounded' } },
        ],
      },
      showDecisionLabel: { type: 'boolean', title: { zh: '显示分支标签', en: 'Show decision labels' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '类型配色', en: 'Type palette' }, default: undefined },
      linkColor: { type: 'color', title: { zh: '箭头颜色', en: 'Arrow color' }, default: THEME.textDim },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, group }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'hover', label: { zh: '悬停节点', en: 'Node hover' }, payload: '{ node, label }' },
    { type: 'filter', label: { zh: '按类型筛选', en: 'Filter by type' }, payload: '{ field: "group", value }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 'n1', label: '需求提交', group: 'start' },
      { type: 'node', id: 'n2', label: '数据资产评审', group: 'process' },
      { type: 'node', id: 'n3', label: '是否涉及个人信息', group: 'decision' },
      { type: 'node', id: 'n4', label: '合规影响评估', group: 'process' },
      { type: 'node', id: 'n5', label: '开发与测试', group: 'process' },
      { type: 'node', id: 'n6', label: '质量门禁检查', group: 'decision' },
      { type: 'node', id: 'n7', label: '整改返工', group: 'process' },
      { type: 'node', id: 'n8', label: '生产发布', group: 'end' },
      { type: 'link', source: 'n1', target: 'n2', label: '' },
      { type: 'link', source: 'n2', target: 'n3', label: '' },
      { type: 'link', source: 'n3', target: 'n4', label: '是' },
      { type: 'link', source: 'n3', target: 'n5', label: '否' },
      { type: 'link', source: 'n4', target: 'n5', label: '' },
      { type: 'link', source: 'n5', target: 'n6', label: '' },
      { type: 'link', source: 'n6', target: 'n8', label: '通过' },
      { type: 'link', source: 'n6', target: 'n7', label: '不通过' },
      { type: 'link', source: 'n7', target: 'n5', label: '重新提交' },
    ],
    mapping: { node: 'id', relation: 'target', label: 'label', group: 'group' },
  }),
  prepare: prepareFlow,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [hoverId, setHoverId] = useState<string | null>(null)
    const direction = optString(config['direction'], 'LR') === 'TD' ? 'TD' : 'LR'
    const shape = optString(config['nodeShape'], 'rounded')
    const showDecisionLabel = config['showDecisionLabel'] !== false
    const accent = optString(style['accent'], THEME.accent)
    const linkColor = optString(style['linkColor'], THEME.textDim)
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : undefined
    if (data.nodes.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const margin = Math.min(22, Math.floor(Math.min(width, height) * 0.1))
    const layerSpan = Math.max(1, (direction === 'LR' ? width : height) - margin * 2)
    const step = layerSpan / data.layerCount
    const peers = Math.max(1, ...data.nodes.map(node => node.count))
    const boxW = Math.min(direction === 'LR' ? step * 0.78 : ((width - margin * 2) / peers) * 0.83, 180)
    const boxH = Math.min(direction === 'LR' ? ((height - margin * 2) / peers) * 0.8 : step * 0.72, 38)
    const posOf = (node: FlowNode): [number, number] =>
      direction === 'LR'
        ? [margin + (node.layer + 0.5) * step, margin + ((node.index + 0.5) / node.count) * Math.max(48, height - margin * 2)]
        : [margin + ((node.index + 0.5) / node.count) * Math.max(48, width - margin * 2), margin + (node.layer + 0.5) * step]
    const byId = new Map(data.nodes.map(node => [node.id, node]))
    const positions = data.nodes.map(posOf)
    const focusId = hoverId ?? selectedId
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width={width} height={height} style={{ display: 'block' }}>
          <defs>
            <marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={linkColor} />
            </marker>
            <marker id="flow-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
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
              const active = focusId !== null && (link.source === focusId || link.target === focusId)
              const start: [number, number] = direction === 'LR' ? [x1 + boxW / 2, y1] : [x1, y1 + boxH / 2]
              const end: [number, number] = direction === 'LR' ? [x2 - boxW / 2 - 4, y2] : [x2, y2 - boxH / 2 - 4]
              const mid: [number, number] = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2]
              const decision = truncateLabel(link.label, 6)
              const labelW = textWidth(decision, 10) + 10
              const labelFits = positions.every(([x, y]) => Math.abs(x - mid[0]) >= (boxW + labelW) / 2 + 2
                || Math.abs(y - mid[1]) >= boxH / 2 + 10)
              return (
                <g key={`link-${index}`} opacity={active ? 1 : 0.75}>
                  <path
                    d={elbowPath(start[0], start[1], end[0], end[1], direction)}
                    fill="none"
                    stroke={active ? accent : linkColor}
                    strokeWidth={active ? 2 : 1.4}
                    markerEnd={active ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
                  />
                  {showDecisionLabel && link.label !== '' && <title>{link.label}</title>}
                  {showDecisionLabel && decision !== '' && labelFits && (
                    <g>
                      <rect x={mid[0] - labelW / 2} y={mid[1] - 9} width={labelW} height={16} rx={8} fill={THEME.bg} stroke={active ? accent : THEME.cardBorder} />
                      <text x={mid[0]} y={mid[1] + 3} fill={active ? THEME.title : THEME.text} fontSize={10} textAnchor="middle">
                        {decision}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
            {data.nodes.map(node => {
              const [cx, cy] = posOf(node)
              const color = node.group === '' ? THEME.accent : colorAt(node.colorIndex, style)
              const selected = selectedId === node.id
              const hovered = hoverId === node.id
              const dimmed = activeGroup !== undefined && node.group !== activeGroup
              const label = boxW >= 20 && boxH >= 14 ? truncateToWidth(node.label, boxW - 8, 12) : ''
              return (
                <g
                  key={node.id}
                  opacity={dimmed ? 0.35 : 1}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : node.id)
                    emit('click', { node: node.id, label: node.label, group: node.group })
                    emit('selection', { node: node.id })
                  }}
                  onMouseEnter={() => {
                    setHoverId(node.id)
                    emit('hover', { node: node.id, label: node.label })
                  }}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <title>{node.label}</title>
                  {shape === 'diamond' ? (
                    <polygon
                      points={`${cx},${cy - boxH / 2 - 4} ${cx + boxW / 2},${cy} ${cx},${cy + boxH / 2 + 4} ${cx - boxW / 2},${cy}`}
                      fill={selected ? accent : THEME.card}
                      stroke={selected || hovered ? THEME.title : color}
                      strokeWidth={selected || hovered ? 2 : 1.4}
                    />
                  ) : (
                    <path
                      d={roundedRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, shape === 'rect' ? 3 : 12)}
                      fill={selected ? accent : THEME.card}
                      stroke={selected || hovered ? THEME.title : color}
                      strokeWidth={selected || hovered ? 2 : 1.4}
                    />
                  )}
                  <text x={cx} y={cy + 4} fill={THEME.title} fontSize={12} fontWeight={600} textAnchor="middle">{label}</text>
                </g>
              )
            })}
          </g>
        </svg>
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
