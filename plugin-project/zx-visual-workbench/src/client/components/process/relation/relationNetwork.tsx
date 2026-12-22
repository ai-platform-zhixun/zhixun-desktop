/**
 * Person relation network (`process.relation-network`): rounded node boxes
 * with the label inside (group-colored border and left bar, load bar under the
 * name), thin weighted links drawn beneath the boxes, deterministic box
 * placement that never overlaps or leaves the canvas, neighborhood hover
 * highlight, click selection, and a group-dot legend linked to node hover.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, truncateToWidth } from '../../../registry/toolkit'
import {
  nodeBoxLayout,
  optNumber,
  optString,
  pickField,
  pickNumber,
  rowKind,
  type NodeBox,
  type NodeBoxItem,
} from './layout'

const NETWORK_SEED = 20260401
const FORCE_ITERATIONS = 200

interface NetworkNode {
  id: string
  label: string
  group: string
  size: number
  colorIndex: number
}

interface NetworkLink {
  source: string
  target: string
  weight: number
}

interface NetworkData {
  nodes: NetworkNode[]
  links: NetworkLink[]
  groups: string[]
}

function prepareNetwork(bound: BoundData, _config: Record<string, unknown>): NetworkData {
  const nodeRows = bound.rows.filter(row => rowKind(row) === 'node')
  const linkRows = bound.rows.filter(row => rowKind(row) === 'link')
  const groups: string[] = []
  const nodes: NetworkNode[] = []
  const seen = new Set<string>()
  for (const row of nodeRows) {
    const id = pickField(row, [bound.mapping.node, 'id', 'source'])
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    const group = pickField(row, [bound.mapping.group, 'group'])
    if (group !== '' && !groups.includes(group)) groups.push(group)
    nodes.push({
      id,
      label: pickField(row, [bound.mapping.label, 'label']) || id,
      group,
      size: pickNumber(row, [bound.mapping.size, 'size'], 1),
      colorIndex: Math.max(0, groups.indexOf(group)),
    })
  }
  const links: NetworkLink[] = []
  for (const row of linkRows) {
    const source = pickField(row, [bound.mapping.node, 'source', 'id'])
    const target = pickField(row, [bound.mapping.relation, 'target'])
    if (source === '' || target === '' || source === target) continue
    for (const id of [source, target]) {
      if (seen.has(id)) continue
      seen.add(id)
      nodes.push({ id, label: id, group: '', size: 1, colorIndex: 0 })
    }
    links.push({ source, target, weight: pickNumber(row, [bound.mapping.value, 'weight'], 1) })
  }
  return { nodes, links, groups }
}

export const relationNetwork = defineComponent<NetworkData>({
  id: 'process.relation-network',
  kind: 'process',
  source: 'self',
  name: { zh: '人员关系网络', en: 'Relation network' },
  description: {
    zh: '人员节点盒（名称与负载条在盒内、边框为分组色）与细权重连线的确定性关系网络，节点盒不重叠不出画布，悬停高亮邻域，点击选择，分组图例联动。',
    en: 'Person node boxes (name and load bar inside, group-colored frame) over thin weighted links on a deterministic non-overlapping layout, neighborhood hover highlight, click selection, and a linked group legend.',
  },
  keywords: ['network', 'graph', '关系', '网络', 'force', '人员', '节点盒'],
  version: '1.0.0',
  variants: [{ zh: '力导向布局', en: 'Force layout' }, { zh: '放射布局', en: 'Radial layout' }],
  fields: [
    { key: 'node', label: { zh: '节点/来源 ID', en: 'Node/source id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '目标 ID', en: 'Target id' }, role: 'relation', required: true },
    { key: 'value', label: { zh: '关系权重', en: 'Link weight' }, role: 'value', required: false },
    { key: 'label', label: { zh: '名称', en: 'Label' }, role: 'label', required: false },
    { key: 'group', label: { zh: '分组', en: 'Group' }, role: 'group', required: false },
    { key: 'size', label: { zh: '节点大小', en: 'Node size' }, role: 'size', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      layout: {
        type: 'enum',
        title: { zh: '布局', en: 'Layout' },
        default: 'force',
        options: [
          { value: 'force', label: { zh: '力导向', en: 'Force' } },
          { value: 'radial', label: { zh: '放射', en: 'Radial' } },
        ],
      },
      showLabels: { type: 'boolean', title: { zh: '显示节点名称', en: 'Show labels' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示分组图例', en: 'Show group legend' }, default: true },
      linkStrength: { type: 'number', title: { zh: '关联强度', en: 'Link strength' }, default: 1, min: 0.2, max: 2, step: 0.1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: undefined },
      linkColor: { type: 'color', title: { zh: '连线颜色', en: 'Link color' }, default: THEME.cardBorder },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, group, size }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'hover', label: { zh: '悬停节点', en: 'Node hover' }, payload: '{ node, label, group }' },
    { type: 'filter', label: { zh: '按分组筛选', en: 'Filter by group' }, payload: '{ field: "group", value }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 'u1', label: '张伟', group: '数据平台', size: 8 },
      { type: 'node', id: 'u2', label: '李娜', group: '数据平台', size: 6 },
      { type: 'node', id: 'u3', label: '王强', group: '数据治理', size: 7 },
      { type: 'node', id: 'u4', label: '赵敏', group: '数据治理', size: 5 },
      { type: 'node', id: 'u5', label: '陈杰', group: '业务研发', size: 6 },
      { type: 'node', id: 'u6', label: '刘洋', group: '业务研发', size: 4 },
      { type: 'node', id: 'u7', label: '周婷', group: '产品', size: 5 },
      { type: 'node', id: 'u8', label: '吴磊', group: '产品', size: 3 },
      { type: 'link', source: 'u1', target: 'u2', weight: 6 },
      { type: 'link', source: 'u1', target: 'u3', weight: 5 },
      { type: 'link', source: 'u2', target: 'u5', weight: 4 },
      { type: 'link', source: 'u3', target: 'u4', weight: 6 },
      { type: 'link', source: 'u3', target: 'u7', weight: 3 },
      { type: 'link', source: 'u5', target: 'u6', weight: 5 },
      { type: 'link', source: 'u6', target: 'u8', weight: 2 },
      { type: 'link', source: 'u4', target: 'u7', weight: 4 },
      { type: 'link', source: 'u1', target: 'u5', weight: 3 },
      { type: 'link', source: 'u2', target: 'u8', weight: 2 },
    ],
    mapping: { node: 'id', relation: 'target', value: 'weight', label: 'label', group: 'group', size: 'size' },
  }),
  prepare: prepareNetwork,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverId, setHoverId] = useState<string | null>(null)
    const [hoverGroup, setHoverGroup] = useState<string | null>(null)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const showLabels = config['showLabels'] !== false
    const showLegend = config['showLegend'] !== false
    const mode = optString(config['layout'], 'force') === 'radial' ? 'radial' : 'force'
    const accent = optString(style['accent'], THEME.accent)
    const linkColor = optString(style['linkColor'], THEME.cardBorder)
    const linkStrength = optNumber(config['linkStrength'], 1)
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? String(filter['group']) : undefined
    const filterNode = typeof filter['node'] === 'string' && filter['node'] !== '' ? String(filter['node']) : null
    if (data.nodes.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center', fontFamily: FONT_STACK }}>暂无数据</div>
    }

    const legendH = showLegend && data.groups.length > 0 ? 18 : 0
    const items: NodeBoxItem[] = data.nodes.map(node => ({
      id: node.id,
      label: showLabels ? node.label : node.label.slice(0, 1),
      group: node.group,
      size: node.size,
    }))
    const boxes = nodeBoxLayout(items, data.links, {
      width,
      height: Math.max(1, height - legendH),
      mode,
      seed: NETWORK_SEED,
      iterations: FORCE_ITERATIONS,
      linkStrength,
      bar: showLabels,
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
    const groupOf = new Map(data.nodes.map(node => [node.id, node.group]))
    const byId = new Map(data.nodes.map(node => [node.id, node]))
    const focusId = hoverId ?? selectedId ?? filterNode
    const near = focusId === null ? null : new Set<string>([focusId, ...(neighbors.get(focusId) ?? [])])
    const litGroup = hoverGroup ?? activeGroup
    const nodeDim = (node: NetworkNode): number => {
      if (near !== null) return near.has(node.id) ? 1 : 0.35
      if (litGroup !== undefined && litGroup !== null && litGroup !== '') return node.group === litGroup ? 1 : 0.35
      return 1
    }
    const linkDim = (link: NetworkLink): number => {
      if (near !== null) return near.has(link.source) && near.has(link.target) ? 1 : 0.35
      if (litGroup !== undefined && litGroup !== null && litGroup !== '') {
        return groupOf.get(link.source) === litGroup && groupOf.get(link.target) === litGroup ? 1 : 0.35
      }
      return 1
    }
    const linkOn = (link: NetworkLink): boolean =>
      near !== null
        ? (link.source === focusId || link.target === focusId)
        : litGroup !== undefined && litGroup !== null && litGroup !== ''
          && groupOf.get(link.source) === litGroup && groupOf.get(link.target) === litGroup
    const maxWeight = Math.max(1, ...data.links.map(link => link.weight))
    const maxSize = Math.max(1, ...data.nodes.map(node => node.size))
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
                  <line
                    x1={from.x + from.w / 2}
                    y1={from.y + from.h / 2}
                    x2={to.x + to.w / 2}
                    y2={to.y + to.h / 2}
                    stroke={linkOn(link) ? accent : linkColor}
                    strokeWidth={Math.max(0.8, Math.min(3, 0.8 + (link.weight / maxWeight) * 2.2 * linkStrength))}
                    strokeLinecap="round"
                    opacity={linkOn(link) ? 0.9 : 0.55}
                  />
                </g>
              )
            })}
          </g>
          <g data-layer="nodes">
            {data.nodes.map(node => {
              const box = posOf(node.id)
              if (box === undefined) return null
              const color = node.group === '' ? THEME.textDim : colorAt(node.colorIndex, style)
              const selected = selectedId === node.id
              const barW = Math.max(1, box.w - 15)
              return (
                <g
                  key={node.id}
                  data-node={node.id}
                  data-neighbors={(neighbors.get(node.id) ?? []).join(' ')}
                  opacity={nodeDim(node)}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : node.id)
                    emit('click', { node: node.id, label: node.label, group: node.group, size: node.size })
                    emit('selection', { node: node.id })
                  }}
                  onMouseEnter={() => {
                    setHoverId(node.id)
                    emit('hover', { node: node.id, label: node.label, group: node.group })
                  }}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <title>{`${node.group === '' ? '未分组' : node.group} · ${node.label} · ${formatNumber(node.size)}`}</title>
                  <rect
                    data-node-box={node.id}
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={4}
                    fill={THEME.card}
                    stroke={selected ? THEME.title : near !== null && near.has(node.id) ? accent : color}
                    strokeWidth={selected || (near !== null && near.has(node.id)) ? 1.8 : 1.2}
                  />
                  <rect x={box.x + 1.5} y={box.y + 4} width={3} height={Math.max(2, box.h - 8)} rx={1.5} fill={color} />
                  <text
                    x={box.x + 9}
                    y={box.y + 2 + box.font * 0.8}
                    fill={THEME.title}
                    fontSize={box.font}
                    fontWeight={600}
                    pointerEvents="none"
                  >
                    {truncateToWidth(showLabels ? node.label : node.label.slice(0, 1), Math.max(4, box.w - 15), box.font)}
                  </text>
                  {showLabels && box.h >= box.font + 9 && (
                    <g pointerEvents="none">
                      <rect x={box.x + 9} y={box.y + box.font + 3} width={barW} height={4} rx={2} fill={THEME.grid} />
                      <rect
                        x={box.x + 9}
                        y={box.y + box.font + 3}
                        width={Math.max(1, barW * Math.min(1, Math.max(0, node.size) / maxSize))}
                        height={4}
                        rx={2}
                        fill={color}
                      />
                    </g>
                  )}
                </g>
              )
            })}
          </g>
        </svg>
        {legendH > 0 && (
          <div
            style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 7px', height: legendH, paddingLeft: 7, alignItems: 'center', fontSize: 10, color: THEME.textDim, overflow: 'hidden' }}
            onMouseLeave={() => setHoverGroup(null)}
          >
            {data.groups.map((group, index) => {
              const on = hoverGroup === group || (hoverGroup === null && hovered?.group === group) || activeGroup === group
              return (
                <span
                  key={group}
                  data-legend-group={group}
                  title={group}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: on ? THEME.title : THEME.textDim, flex: 'none' }}
                  onMouseEnter={() => {
                    setHoverGroup(group)
                    emit('hover', { node: null, label: group, group })
                  }}
                  onMouseLeave={() => {
                    setHoverGroup(null)
                    emit('hover', { node: null, label: null, group: null })
                  }}
                  onClick={() => emit('filter', { field: 'group', value: group })}
                >
                  <i style={{ width: 8, height: 8, borderRadius: 2, background: colorAt(index, style), flex: 'none' }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 90 }}>{group}</span>
                </span>
              )
            })}
          </div>
        )}
        {hovered !== undefined && width >= 160 && height >= 100 && (
          <div
            style={{ position: 'absolute', right: 7, top: 7, background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: 7, padding: '5px 7px', fontSize: 11, color: THEME.text, maxWidth: Math.max(80, width - 24) }}
          >
            <div style={{ color: THEME.title, fontWeight: 600 }}>{hovered.label}</div>
            <div style={{ color: THEME.textDim, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
              {hovered.group === '' ? '未分组' : hovered.group} · 影响力 {formatNumber(hovered.size)}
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
            {`清除筛选：${activeGroup ?? filterNode ?? ''} ✕`}
          </button>
        )}
      </div>
    )
  },
})
