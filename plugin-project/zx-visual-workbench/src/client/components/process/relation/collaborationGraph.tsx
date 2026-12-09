/**
 * Project-person collaboration graph (`process.collaboration-graph`): project
 * and person node boxes (label and collaboration count inside, colored frame
 * and left bar) over thin weighted links drawn beneath the boxes. Bipartite
 * mode packs one column per role, force mode runs the seeded layout; both stay
 * deterministic and non-overlapping. Hover highlights the neighborhood and
 * links to the role legend.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
import {
  flowCurve,
  nodeBoxLayout,
  optString,
  pickField,
  pickNumber,
  rowKind,
  type NodeBox,
  type NodeBoxItem,
} from './layout'

const FORCE_SEED = 20260401
const FORCE_ITERATIONS = 200

interface CollabNode {
  id: string
  label: string
  kind: 'project' | 'person'
  value: number
  totalWeight: number
}

interface CollabLink {
  source: string
  target: string
  weight: number
}

interface CollabData {
  nodes: CollabNode[]
  links: CollabLink[]
  projectCount: number
  personCount: number
}

function prepareCollab(bound: BoundData, _config: Record<string, unknown>): CollabData {
  const nodes: CollabNode[] = []
  const seen = new Set<string>()
  for (const row of bound.rows.filter(item => rowKind(item) === 'node')) {
    const id = pickField(row, [bound.mapping.node, 'id', 'source'])
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    const group = pickField(row, [bound.mapping.group, 'group'])
    nodes.push({
      id,
      label: pickField(row, [bound.mapping.label, 'label']) || id,
      kind: group === 'project' ? 'project' : 'person',
      value: pickNumber(row, [bound.mapping.size, 'size', 'value'], 1),
      totalWeight: 0,
    })
  }
  const links: CollabLink[] = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'link')) {
    const source = pickField(row, [bound.mapping.node, 'source', 'id'])
    const target = pickField(row, [bound.mapping.relation, 'target'])
    if (source === '' || target === '' || source === target) continue
    links.push({ source, target, weight: pickNumber(row, [bound.mapping.value, 'weight'], 1) })
  }
  const byId = new Map(nodes.map(node => [node.id, node]))
  for (const link of links) {
    const from = byId.get(link.source)
    const to = byId.get(link.target)
    if (from !== undefined) from.totalWeight += link.weight
    if (to !== undefined) to.totalWeight += link.weight
  }
  return {
    nodes,
    links,
    projectCount: nodes.filter(node => node.kind === 'project').length,
    personCount: nodes.filter(node => node.kind === 'person').length,
  }
}

export const collaborationGraph = defineComponent<CollabData>({
  id: 'process.collaboration-graph',
  kind: 'process',
  source: 'self',
  name: { zh: '项目协作关系图', en: 'Collaboration graph' },
  description: {
    zh: '项目-人员节点盒二部图：名称与协作次数在盒内，边框与左边条按角色配色，粗细按协作次数，支持二部/力导向布局、邻域高亮与图例联动。',
    en: 'Project-person node boxes in a bipartite graph: name and collaboration count inside each box, role-colored frame and left bar, weighted links, bipartite or force layout, neighborhood highlight and legend linking.',
  },
  keywords: ['collaboration', 'bipartite', '协作', '项目', '人员', '节点盒'],
  version: '1.0.0',
  variants: [{ zh: '二部图', en: 'Bipartite' }, { zh: '力导向', en: 'Force' }],
  fields: [
    { key: 'node', label: { zh: '节点/来源 ID', en: 'Node/source id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '目标 ID', en: 'Target id' }, role: 'relation', required: true },
    { key: 'value', label: { zh: '协作次数', en: 'Collaboration count' }, role: 'value', required: false },
    { key: 'label', label: { zh: '名称', en: 'Label' }, role: 'label', required: true },
    { key: 'group', label: { zh: '角色分组', en: 'Role group' }, role: 'group', required: true },
    { key: 'size', label: { zh: '节点权重', en: 'Node weight' }, role: 'size', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '布局模式', en: 'Layout mode' },
        default: 'bipartite',
        options: [
          { value: 'bipartite', label: { zh: '二部图', en: 'Bipartite' } },
          { value: 'force', label: { zh: '力导向', en: 'Force' } },
        ],
      },
      showProjectBox: { type: 'boolean', title: { zh: '项目方块外框', en: 'Project box frame' }, default: true },
      highlightNeighbors: { type: 'boolean', title: { zh: '悬停高亮邻域', en: 'Highlight neighbors' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示角色图例', en: 'Show role legend' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      personColor: { type: 'color', title: { zh: '人员颜色', en: 'Person color' }, default: '#00b6a5' },
      projectColor: { type: 'color', title: { zh: '项目颜色', en: 'Project color' }, default: '#ff9d00' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, kind, value }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'hover', label: { zh: '悬停节点', en: 'Node hover' }, payload: '{ node, label, kind }' },
    { type: 'filter', label: { zh: '按角色筛选', en: 'Filter by role' }, payload: '{ field: "group", value }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 'p1', label: '主数据治理平台', group: 'project', size: 5 },
      { type: 'node', id: 'p2', label: '客户画像系统', group: 'project', size: 4 },
      { type: 'node', id: 'p3', label: '实时风控引擎', group: 'project', size: 3 },
      { type: 'node', id: 'u1', label: '张伟', group: 'person', size: 2 },
      { type: 'node', id: 'u2', label: '李娜', group: 'person', size: 2 },
      { type: 'node', id: 'u3', label: '王强', group: 'person', size: 2 },
      { type: 'node', id: 'u4', label: '赵敏', group: 'person', size: 1 },
      { type: 'node', id: 'u5', label: '陈杰', group: 'person', size: 1 },
      { type: 'node', id: 'u6', label: '周婷', group: 'person', size: 1 },
      { type: 'link', source: 'p1', target: 'u1', weight: 12 },
      { type: 'link', source: 'p1', target: 'u2', weight: 9 },
      { type: 'link', source: 'p1', target: 'u3', weight: 7 },
      { type: 'link', source: 'p1', target: 'u5', weight: 4 },
      { type: 'link', source: 'p2', target: 'u1', weight: 6 },
      { type: 'link', source: 'p2', target: 'u4', weight: 10 },
      { type: 'link', source: 'p2', target: 'u6', weight: 8 },
      { type: 'link', source: 'p3', target: 'u2', weight: 5 },
      { type: 'link', source: 'p3', target: 'u3', weight: 6 },
      { type: 'link', source: 'p3', target: 'u5', weight: 3 },
    ],
    mapping: { node: 'id', relation: 'target', value: 'weight', label: 'label', group: 'group', size: 'size' },
  }),
  prepare: prepareCollab,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverId, setHoverId] = useState<string | null>(null)
    const [hoverKind, setHoverKind] = useState<'project' | 'person' | null>(null)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const showProjectBox = config['showProjectBox'] !== false
    const highlightNeighbors = config['highlightNeighbors'] !== false
    const showLegend = config['showLegend'] !== false
    const accent = optString(style['accent'], THEME.accent)
    const projectColor = optString(style['projectColor'], THEME.warn)
    const personColor = optString(style['personColor'], '#00b6a5')
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? String(filter['group']) : undefined
    const filterNode = typeof filter['node'] === 'string' && filter['node'] !== '' ? String(filter['node']) : null
    if (data.nodes.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center', fontFamily: FONT_STACK }}>暂无数据</div>
    }

    const legendH = showLegend ? 18 : 0
    const ordered = [
      ...data.nodes.filter(node => node.kind === 'project'),
      ...data.nodes.filter(node => node.kind === 'person'),
    ]
    const items: NodeBoxItem[] = ordered.map(node => ({
      id: node.id,
      label: node.label,
      group: node.kind,
      size: node.value,
      sub: `协作 ${formatNumber(node.totalWeight)} 次`,
    }))
    const boxes = nodeBoxLayout(items, data.links, {
      width,
      height: Math.max(1, height - legendH),
      mode: optString(config['mode'], 'bipartite') === 'force' ? 'force' : 'columns',
      seed: FORCE_SEED,
      iterations: FORCE_ITERATIONS,
      linkStrength: 1,
      gap: 7,
    })
    const neighbors = new Map<string, string[]>()
    for (const link of data.links) {
      for (const [a, b] of [[link.source, link.target], [link.target, link.source]] as Array<[string, string]>) {
        const list = neighbors.get(a)
        if (list === undefined) neighbors.set(a, [b])
        else if (!list.includes(b)) list.push(b)
      }
    }
    const byId = new Map(data.nodes.map(node => [node.id, node]))
    const focusId = hoverId ?? selectedId ?? filterNode
    const near = highlightNeighbors && focusId !== null ? new Set<string>([focusId, ...(neighbors.get(focusId) ?? [])]) : null
    const litKind = hoverKind ?? (activeGroup === 'project' || activeGroup === 'person' ? activeGroup : null)
    const nodeDim = (node: CollabNode): number => {
      if (near !== null) return near.has(node.id) ? 1 : 0.35
      if (litKind !== null) return node.kind === litKind ? 1 : 0.35
      return 1
    }
    const linkDim = (link: CollabLink): number => {
      if (near !== null) return near.has(link.source) && near.has(link.target) ? 1 : 0.35
      if (litKind !== null) {
        return byId.get(link.source)?.kind === litKind && byId.get(link.target)?.kind === litKind ? 1 : 0.35
      }
      return 1
    }
    const linkOn = (link: CollabLink): boolean =>
      near !== null
        ? link.source === focusId || link.target === focusId
        : litKind !== null && byId.get(link.source)?.kind === litKind && byId.get(link.target)?.kind === litKind
    const maxWeight = Math.max(1, ...data.links.map(link => link.weight))
    const hovered = focusId === null ? undefined : byId.get(focusId)
    const posOf = (id: string): NodeBox | undefined => boxes.get(id)

    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden', fontFamily: FONT_STACK }}>
        <svg width={width} height={height - legendH} style={{ display: 'block' }} role="img">
          <g data-layer="edges" pointerEvents="none">
            {data.links.map((link, index) => {
              const from = posOf(link.source)
              const to = posOf(link.target)
              if (from === undefined || to === undefined) return null
              return (
                <g key={`link-${index}`} data-edge={`${link.source}>${link.target}`} opacity={linkDim(link)}>
                  <path
                    d={flowCurve(from.x + from.w / 2, from.y + from.h / 2, to.x + to.w / 2, to.y + to.h / 2)}
                    fill="none"
                    stroke={linkOn(link) ? accent : THEME.cardBorder}
                    strokeWidth={Math.max(0.8, Math.min(3, 0.8 + (link.weight / maxWeight) * 2.2))}
                    strokeLinecap="round"
                    opacity={linkOn(link) ? 0.9 : 0.5}
                  />
                </g>
              )
            })}
          </g>
          <g data-layer="nodes">
            {ordered.map(node => {
              const box = posOf(node.id)
              if (box === undefined) return null
              const isProject = node.kind === 'project'
              const color = isProject ? projectColor : personColor
              const selected = selectedId === node.id
              return (
                <g
                  key={node.id}
                  data-node={node.id}
                  data-neighbors={(neighbors.get(node.id) ?? []).join(' ')}
                  opacity={nodeDim(node)}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : node.id)
                    emit('click', { node: node.id, label: node.label, kind: node.kind, value: node.value, collaborations: node.totalWeight })
                    emit('selection', { node: node.id })
                  }}
                  onMouseEnter={() => {
                    setHoverId(node.id)
                    emit('hover', { node: node.id, label: node.label, kind: node.kind })
                  }}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <title>{`${isProject ? '项目' : '人员'} · ${node.label} · 协作 ${formatNumber(node.totalWeight)} 次`}</title>
                  <rect
                    data-node-box={node.id}
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={5}
                    fill={selected ? accent : THEME.card}
                    stroke={selected ? THEME.title : isProject && !showProjectBox ? THEME.cardBorder : color}
                    strokeWidth={selected ? 2.2 : 1.2}
                  />
                  <rect x={box.x + 1.5} y={box.y + 5} width={3} height={Math.max(2, box.h - 10)} rx={1.5} fill={color} />
                  <text x={box.x + 9} y={box.y + 2 + box.font * 0.8} fill={THEME.title} fontSize={box.font} fontWeight={600} pointerEvents="none">
                    {truncateToWidth(node.label, Math.max(4, box.w - 15), box.font)}
                  </text>
                  {(() => {
                    const subFont = Math.max(5, box.font - 1)
                    const full = `协作 ${formatNumber(node.totalWeight)} 次`
                    // Numbers never truncate: fall back to the bare count when the line does not fit.
                    const shown = textWidth(full, subFont) <= box.w - 15 ? full : formatNumber(node.totalWeight)
                    return (
                      <text
                        x={box.x + 9}
                        y={box.y + box.h - 4}
                        fill={THEME.textDim}
                        fontSize={subFont}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                        pointerEvents="none"
                      >
                        {shown}
                      </text>
                    )
                  })()}
                </g>
              )
            })}
          </g>
        </svg>
        {legendH > 0 && (
          <div
            style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 7px', height: legendH, paddingLeft: 7, alignItems: 'center', fontSize: 10, color: THEME.textDim, overflow: 'hidden' }}
            onMouseLeave={() => setHoverKind(null)}
          >
            <span style={{ flex: 'none', fontVariantNumeric: 'tabular-nums' }}>
              {`项目 ${formatNumber(data.projectCount)} · 人员 ${formatNumber(data.personCount)}`}
            </span>
            {(['project', 'person'] as const).map(kind => {
              const on = hoverKind === kind || (hoverKind === null && hovered?.kind === kind) || activeGroup === kind
              return (
                <span
                  key={kind}
                  data-legend-group={kind}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: on ? THEME.title : THEME.textDim, flex: 'none' }}
                  onMouseEnter={() => {
                    setHoverKind(kind)
                    emit('hover', { node: null, label: null, kind })
                  }}
                  onMouseLeave={() => {
                    setHoverKind(null)
                    emit('hover', { node: null, label: null, kind: null })
                  }}
                  onClick={() => emit('filter', { field: 'group', value: kind })}
                >
                  <i style={{ width: 8, height: 8, borderRadius: kind === 'project' ? 2 : '50%', background: kind === 'project' ? projectColor : personColor, flex: 'none' }} />
                  {kind === 'project' ? '项目' : '人员'}
                </span>
              )
            })}
          </div>
        )}
        {hovered !== undefined && width >= 160 && height >= 100 && (
          <div
            style={{ position: 'absolute', right: 7, top: 7, background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: 7, padding: '5px 7px', fontSize: 11, color: THEME.text, maxWidth: Math.max(80, width - 24), fontVariantNumeric: 'tabular-nums' }}
          >
            <div style={{ color: THEME.title, fontWeight: 600 }}>{hovered.label}</div>
            <div style={{ color: THEME.textDim, marginTop: 2 }}>
              {`${hovered.kind === 'project' ? '项目' : '人员'} · 协作 ${formatNumber(hovered.totalWeight)} 次`}
            </div>
          </div>
        )}
        {(activeGroup !== undefined || filterNode !== null) && (
          <button
            onClick={() => {
              clearFilter()
              emit('filter', { field: 'group', value: '' })
            }}
            style={{ position: 'absolute', right: 7, bottom: 7, border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 6, fontSize: 10, padding: '2px 7px', cursor: 'pointer' }}
          >
            {`清除筛选：${activeGroup === 'project' ? '项目' : activeGroup === 'person' ? '人员' : filterNode ?? ''} ✕`}
          </button>
        )}
      </div>
    )
  },
})
