import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, formatNumber, roundedRect } from '../../../registry/toolkit'
import {
  flowCurve,
  layeredLayout,
  optBool,
  optString,
  pickField,
  rowKind,
  truncateLabel,
} from './layout'

interface LineageNode {
  id: string
  label: string
  table: string
  field: string
  group: string
  layer: number
  index: number
  count: number
}

interface LineageData {
  nodes: LineageNode[]
  links: Array<{ source: string; target: string; label: string }>
  layerCount: number
  level: 'table' | 'field'
  fieldsByTable: Record<string, string[]>
}

function prepareLineage(bound: BoundData, config: Record<string, unknown>): LineageData {
  const level: 'table' | 'field' = optString(config['level'], 'table') === 'field' ? 'field' : 'table'
  const fieldsByTable: Record<string, string[]> = {}
  const groupByTable: Record<string, string> = {}
  const rows: Array<{ id: string; label: string; table: string; field: string; group: string }> = []
  const seen = new Set<string>()
  for (const row of bound.rows.filter(item => rowKind(item) === 'node')) {
    const rawId = pickField(row, [bound.mapping.node, 'id', 'source'])
    if (rawId === '') continue
    const table = rawId.split('.')[0]
    const field = rawId.slice(table.length + 1)
    const id = level === 'table' ? table : rawId
    if (field !== '') {
      fieldsByTable[table] ??= []
      if (!fieldsByTable[table]?.includes(field)) fieldsByTable[table]?.push(field)
    }
    const group = pickField(row, [bound.mapping.group, 'group'])
    groupByTable[table] ??= group
    if (seen.has(id)) continue
    seen.add(id)
    rows.push({
      id,
      label: level === 'table' ? table : pickField(row, [bound.mapping.label, 'label']) || rawId,
      table,
      field: level === 'table' ? '' : field,
      group: level === 'table' ? (groupByTable[table] ?? group) : group,
    })
  }
  const links: Array<{ source: string; target: string; label: string }> = []
  const linkSeen = new Set<string>()
  for (const row of bound.rows.filter(item => rowKind(item) === 'link')) {
    const rawSource = pickField(row, [bound.mapping.node, 'source', 'id'])
    const rawTarget = pickField(row, [bound.mapping.relation, 'target'])
    if (rawSource === '' || rawTarget === '') continue
    const source = level === 'table' ? rawSource.split('.')[0] : rawSource
    const target = level === 'table' ? rawTarget.split('.')[0] : rawTarget
    const key = `${source}→${target}`
    if (source === target || linkSeen.has(key) || !seen.has(source) || !seen.has(target)) continue
    linkSeen.add(key)
    links.push({ source, target, label: pickField(row, [bound.mapping.label, 'label']) })
  }
  const placement = layeredLayout(rows.map(item => item.id), links)
  const slotById = new Map(placement.nodes.map(slot => [slot.id, slot]))
  const maxLayer = rows.reduce((acc, item) => Math.max(acc, slotById.get(item.id)?.layer ?? 0), 0)
  const groupLayer = (group: string, layer: number): number =>
    group === 'source' ? 0 : group === 'target' ? maxLayer + 1 : Math.min(maxLayer, layer) + 1
  const nodes: LineageNode[] = rows.map(item => {
    const slot = slotById.get(item.id) ?? { layer: 0, index: 0, count: 1 }
    return { ...item, layer: groupLayer(item.group, slot.layer), index: slot.index, count: slot.count }
  })
  return {
    nodes,
    links,
    layerCount: Math.max(1, maxLayer + 2),
    level,
    fieldsByTable,
  }
}

function lineageColor(group: string, style: Record<string, unknown>): string {
  if (group === 'source') return optString(style['sourceColor'], '#00b6a5')
  if (group === 'transform') return optString(style['transformColor'], THEME.accent)
  return optString(style['targetColor'], THEME.ok)
}

export const dataLineage = defineComponent<LineageData>({
  id: 'process.data-lineage',
  kind: 'process',
  source: 'self',
  name: { zh: '数据血缘关系图', en: 'Data lineage' },
  description: {
    zh: '表/字段级数据血缘：分层布局 + 贝塞尔流线 + 转换说明，节点按来源/转换/目标配色，支持下钻。',
    en: 'Table/field level data lineage with layered layout, bezier flow lines, transform labels, source/transform/target colors and drilldown.',
  },
  keywords: ['lineage', '血缘', '数据治理', 'data', 'etl', 'drilldown'],
  version: '1.0.0',
  variants: [{ zh: '表级血缘', en: 'Table lineage' }, { zh: '字段级血缘', en: 'Field lineage' }],
  fields: [
    { key: 'node', label: { zh: '节点/来源 ID', en: 'Node/source id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '目标 ID', en: 'Target id' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '名称/转换说明', en: 'Label/transform' }, role: 'label', required: false },
    { key: 'group', label: { zh: '节点类型', en: 'Node type' }, role: 'group', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      level: {
        type: 'enum',
        title: { zh: '血缘粒度', en: 'Lineage level' },
        default: 'table',
        options: [
          { value: 'table', label: { zh: '表级', en: 'Table' } },
          { value: 'field', label: { zh: '字段级', en: 'Field' } },
        ],
      },
      showTransform: { type: 'boolean', title: { zh: '显示转换说明', en: 'Show transform labels' }, default: true },
      direction: {
        type: 'enum',
        title: { zh: '方向', en: 'Direction' },
        default: 'LR',
        options: [
          { value: 'LR', label: { zh: '从左到右', en: 'Left to right' } },
          { value: 'TD', label: { zh: '从上到下', en: 'Top down' } },
        ],
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      sourceColor: { type: 'color', title: { zh: '来源颜色', en: 'Source color' }, default: '#00b6a5' },
      transformColor: { type: 'color', title: { zh: '转换颜色', en: 'Transform color' }, default: THEME.accent },
      targetColor: { type: 'color', title: { zh: '目标颜色', en: 'Target color' }, default: THEME.ok },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, group, level }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'drilldown', label: { zh: '下钻到字段', en: 'Drilldown to field' }, payload: '{ node, level }' },
    { type: 'hover', label: { zh: '悬停节点', en: 'Node hover' }, payload: '{ node, label, group }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 'ods_order.order_id', label: 'ods_order.order_id', group: 'source' },
      { type: 'node', id: 'ods_order.user_id', label: 'ods_order.user_id', group: 'source' },
      { type: 'node', id: 'ods_order.amount', label: 'ods_order.amount', group: 'source' },
      { type: 'node', id: 'ods_user.user_id', label: 'ods_user.user_id', group: 'source' },
      { type: 'node', id: 'ods_user.mobile', label: 'ods_user.mobile', group: 'source' },
      { type: 'node', id: 'etl_user_std.user_id', label: 'etl_user_std.user_id', group: 'transform' },
      { type: 'node', id: 'etl_user_std.mobile_masked', label: 'etl_user_std.mobile_masked', group: 'transform' },
      { type: 'node', id: 'etl_order_sum.order_amount', label: 'etl_order_sum.order_amount', group: 'transform' },
      { type: 'node', id: 'dws_customer.customer_id', label: 'dws_customer.customer_id', group: 'target' },
      { type: 'node', id: 'dws_customer.total_amount', label: 'dws_customer.total_amount', group: 'target' },
      { type: 'node', id: 'ads_portrait.mobile_masked', label: 'ads_portrait.mobile_masked', group: 'target' },
      { type: 'link', source: 'ods_user.user_id', target: 'etl_user_std.user_id', label: '去重标准化' },
      { type: 'link', source: 'ods_user.mobile', target: 'etl_user_std.mobile_masked', label: '手机号脱敏' },
      { type: 'link', source: 'ods_order.user_id', target: 'etl_user_std.user_id', label: '客户关联' },
      { type: 'link', source: 'ods_order.amount', target: 'etl_order_sum.order_amount', label: '按客户求和' },
      { type: 'link', source: 'ods_order.order_id', target: 'etl_order_sum.order_amount', label: '订单计数' },
      { type: 'link', source: 'etl_user_std.user_id', target: 'dws_customer.customer_id', label: '主键映射' },
      { type: 'link', source: 'etl_order_sum.order_amount', target: 'dws_customer.total_amount', label: '指标合并' },
      { type: 'link', source: 'etl_user_std.mobile_masked', target: 'ads_portrait.mobile_masked', label: '标签输出' },
      { type: 'link', source: 'dws_customer.customer_id', target: 'ads_portrait.mobile_masked', label: '画像关联' },
    ],
    mapping: { node: 'id', relation: 'target', label: 'label', group: 'group' },
  }),
  prepare: prepareLineage,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [hoverId, setHoverId] = useState<string | null>(null)
    const showTransform = config['showTransform'] !== false
    const vertical = optString(config['direction'], 'LR') === 'TD'
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : undefined
    if (data.nodes.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const margin = 26
    const layerSpan = vertical ? Math.max(60, height - margin * 2) : Math.max(60, width - margin * 2)
    const step = layerSpan / data.layerCount
    const boxW = Math.max(88, Math.min(step * 0.82, 190))
    const boxH = data.level === 'field' ? 42 : 36
    const posOf = (node: LineageNode): [number, number] =>
      vertical
        ? [margin + ((node.index + 0.5) / node.count) * Math.max(48, width - margin * 2), margin + (node.layer + 0.5) * step]
        : [margin + (node.layer + 0.5) * step, margin + ((node.index + 0.5) / node.count) * Math.max(48, height - margin * 2)]
    const byId = new Map(data.nodes.map(node => [node.id, node]))
    const focusId = hoverId ?? selectedId
    const selectedNode = selectedId === null ? undefined : byId.get(selectedId)
    const drillFields = selectedNode === undefined ? [] : data.fieldsByTable[selectedNode.table] ?? []
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width={width} height={height} style={{ display: 'block' }}>
          <defs>
            <marker id="lineage-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={THEME.textDim} />
            </marker>
            <marker id="lineage-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={THEME.title} />
            </marker>
          </defs>
          <g fontFamily={FONT_STACK}>
            {data.links.map((link, index) => {
              const from = byId.get(link.source)
              const to = byId.get(link.target)
              if (from === undefined || to === undefined) return null
              const [x1, y1] = posOf(from)
              const [x2, y2] = posOf(to)
              const start: [number, number] = vertical ? [x1, y1 + boxH / 2] : [x1 + boxW / 2, y1]
              const end: [number, number] = vertical ? [x2, y2 - boxH / 2 - 4] : [x2 - boxW / 2 - 4, y2]
              const my = (start[1] + end[1]) / 2
              const mx = (start[0] + end[0]) / 2
              const path = vertical
                ? `M ${start[0]} ${start[1]} C ${start[0]} ${my}, ${end[0]} ${my}, ${end[0]} ${end[1]}`
                : flowCurve(start[0], start[1], end[0], end[1])
              const active = focusId !== null && (link.source === focusId || link.target === focusId)
              return (
                <g key={`link-${index}`} opacity={active ? 1 : 0.7}>
                  <path
                    d={path}
                    fill="none"
                    stroke={active ? THEME.title : THEME.textDim}
                    strokeWidth={active ? 2 : 1.3}
                    markerEnd={active ? 'url(#lineage-arrow-active)' : 'url(#lineage-arrow)'}
                  />
                  {showTransform && link.label !== '' && (
                    <g>
                      <rect x={mx - 30} y={my - 9} width={60} height={16} rx={8} fill={THEME.bg} stroke={active ? THEME.title : THEME.cardBorder} />
                      <text x={mx} y={my + 3} fill={active ? THEME.title : THEME.textDim} fontSize={9} textAnchor="middle">
                        {truncateLabel(link.label, 8)}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
            {data.nodes.map(node => {
              const [cx, cy] = posOf(node)
              const color = lineageColor(node.group, style)
              const selected = selectedId === node.id
              const hovered = hoverId === node.id
              const dimmed = activeGroup !== undefined && node.group !== activeGroup
              return (
                <g
                  key={node.id}
                  opacity={dimmed ? 0.32 : 1}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : node.id)
                    emit('click', { node: node.id, label: node.label, group: node.group, level: data.level })
                    emit('selection', { node: node.id })
                    emit('drilldown', { node: node.id, table: node.table, level: data.level })
                  }}
                  onMouseEnter={() => {
                    setHoverId(node.id)
                    emit('hover', { node: node.id, label: node.label, group: node.group })
                  }}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <path
                    d={roundedRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8)}
                    fill={selected ? color : THEME.card}
                    stroke={selected || hovered ? THEME.title : color}
                    strokeWidth={selected || hovered ? 2 : 1.3}
                  />
                  <rect x={cx - boxW / 2} y={cy - boxH / 2} width={4} height={boxH} rx={2} fill={color} />
                  <text x={cx - boxW / 2 + 10} y={node.field === '' ? cy + 4 : cy - 2} fill={THEME.title} fontSize={11} fontWeight={600}>
                    {truncateLabel(node.field === '' ? node.table : node.field, Math.max(4, Math.floor(boxW / 11)))}
                  </text>
                  {node.field !== '' && (
                    <text x={cx - boxW / 2 + 10} y={cy + 13} fill={THEME.textDim} fontSize={9}>
                      {truncateLabel(node.table, Math.max(4, Math.floor(boxW / 9)))}
                    </text>
                  )}
                  <text x={cx + boxW / 2 - 8} y={cy - boxH / 2 + 11} fill={color} fontSize={8} textAnchor="end">
                    {node.group === 'source' ? '来源' : node.group === 'transform' ? '转换' : '目标'}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>
        {selectedNode !== undefined && drillFields.length > 0 && (
          <div style={{ position: 'absolute', right: 8, bottom: 8, background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, padding: '6px 10px', maxWidth: 220 }}>
            <div style={{ fontSize: 10, color: THEME.textDim, marginBottom: 4 }}>
              {selectedNode.table} · 字段 {formatNumber(drillFields.length)}
            </div>
            {drillFields.slice(0, 8).map(field => (
              <div
                key={field}
                style={{ fontSize: 10, color: THEME.text, cursor: 'pointer', padding: '1px 0' }}
                onClick={() => emit('drilldown', { node: `${selectedNode.table}.${field}`, table: selectedNode.table, level: 'field' })}
              >
                └ {field}
              </div>
            ))}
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
            清除筛选：{activeGroup === 'source' ? '来源' : activeGroup === 'transform' ? '转换' : '目标'} ✕
          </button>
        )}
      </div>
    )
  },
})
