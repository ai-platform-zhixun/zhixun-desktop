import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, roundedRect, textWidth, truncateToWidth } from '../../../registry/toolkit'
import {
  buildTree,
  collapsedByDepth,
  layoutTree,
  optBool,
  optNumber,
  optString,
  pickField,
  pickNumber,
  type TreeForest,
} from './layout'

interface OrgTreeData {
  forest: TreeForest
  total: number
}

function prepareOrgTree(bound: BoundData, config: Record<string, unknown>): OrgTreeData {
  const rows = bound.rows.map(row => ({
    id: pickField(row, [bound.mapping.node, 'id', 'node']),
    parent: pickField(row, [bound.mapping.relation, 'parent', 'relation']),
    label: pickField(row, [bound.mapping.label, 'label', 'name']),
    value: pickNumber(row, [bound.mapping.value, 'value', 'count', 'headcount']),
  }))
  const forest = buildTree(rows)
  return { forest, total: forest.total }
}

function treeEdge(x1: number, y1: number, x2: number, y2: number, vertical: boolean): string {
  if (vertical) {
    const my = (y1 + y2) / 2
    return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`
  }
  const mx = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
}

export const orgTree = defineComponent<OrgTreeData>({
  id: 'process.org-tree',
  kind: 'process',
  source: 'self',
  name: { zh: '组织架构树', en: 'Organization tree' },
  description: {
    zh: '层级组织树：树布局与连接线、节点盒/人员样式、人数徽章，支持展开收起与点击选择。',
    en: 'Hierarchical organization tree with tidy layout, connectors, box/person nodes, headcount badges, expand/collapse and click selection.',
  },
  keywords: ['org', 'tree', '组织', '架构', '层级', 'org-tree'],
  version: '1.0.0',
  variants: [{ zh: '横向树', en: 'Horizontal tree' }, { zh: '纵向树', en: 'Vertical tree' }, { zh: '人员节点', en: 'Person nodes' }],
  fields: [
    { key: 'node', label: { zh: '节点 ID', en: 'Node id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '父节点 ID', en: 'Parent id' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '名称', en: 'Name' }, role: 'label', required: true },
    { key: 'value', label: { zh: '人数', en: 'Headcount' }, role: 'value', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      orientation: {
        type: 'enum',
        title: { zh: '方向', en: 'Orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向（根在左）', en: 'Horizontal (root left)' } },
          { value: 'vertical', label: { zh: '纵向（根在上）', en: 'Vertical (root top)' } },
        ],
      },
      showCount: { type: 'boolean', title: { zh: '显示人数徽章', en: 'Show headcount badge' }, default: true },
      nodeStyle: {
        type: 'enum',
        title: { zh: '节点样式', en: 'Node style' },
        default: 'box',
        options: [
          { value: 'box', label: { zh: '节点盒', en: 'Box' } },
          { value: 'person', label: { zh: '人员', en: 'Person' } },
        ],
      },
      collapseDepth: { type: 'number', title: { zh: '默认展开层级', en: 'Collapse depth' }, default: 2, min: 0, max: 8, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '层级配色', en: 'Level palette' }, default: undefined },
      compact: { type: 'boolean', title: { zh: '紧凑模式', en: 'Compact' }, default: false },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ node, label, value }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ node }' },
    { type: 'expand', label: { zh: '展开子树', en: 'Expand subtree' }, payload: '{ node }' },
    { type: 'collapse', label: { zh: '收起子树', en: 'Collapse subtree' }, payload: '{ node }' },
  ],
  sample: () => ({
    rows: [
      { id: 'hq', parent: '', name: '集团数字化中心', headcount: 128 },
      { id: 'data', parent: 'hq', name: '数据平台部', headcount: 42 },
      { id: 'bi', parent: 'hq', name: '数据应用部', headcount: 36 },
      { id: 'rd', parent: 'hq', name: '业务研发部', headcount: 50 },
      { id: 'gov', parent: 'data', name: '数据治理组', headcount: 12 },
      { id: 'infra', parent: 'data', name: '数据架构组', headcount: 15 },
      { id: 'quality', parent: 'data', name: '数据质量组', headcount: 15 },
      { id: 'report', parent: 'bi', name: '报表与分析组', headcount: 18 },
      { id: 'portrait', parent: 'bi', name: '画像应用组', headcount: 18 },
      { id: 'crm', parent: 'rd', name: 'CRM 研发组', headcount: 25 },
      { id: 'erp', parent: 'rd', name: 'ERP 研发组', headcount: 25 },
    ],
    mapping: { node: 'id', relation: 'parent', label: 'name', value: 'headcount' },
  }),
  prepare: prepareOrgTree,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [collapsed, setCollapsed] = useState<Set<string>>(() => collapsedByDepth(data.forest, optNumber(config['collapseDepth'], 2)))
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const vertical = optString(config['orientation'], 'horizontal') === 'vertical'
    const showCount = config['showCount'] !== false
    const personStyle = optString(config['nodeStyle'], 'box') === 'person'
    const accent = optString(style['accent'], THEME.accent)
    const compact = optBool(style['compact'], false)
    const activeNode = typeof filter['node'] === 'string' && filter['node'] !== '' ? (filter['node'] as string) : undefined
    const forest = data.forest
    if (forest.roots.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const placement = layoutTree(forest, collapsed)
    const margin = Math.min(compact ? 12 : 22, Math.max(3, Math.floor(Math.min(width, height) * 0.1)))
    // Depth runs along one axis and leaf slots along the other; orientation picks which.
    const depthSpan = Math.max(1, (vertical ? height : width) - margin * 2)
    const slotSpan = Math.max(1, (vertical ? width : height) - margin * 2)
    const depthStep = depthSpan / placement.depthCount
    const slotStep = slotSpan / placement.leafCount
    const cellW = vertical ? slotStep : depthStep
    const cellH = vertical ? depthStep : slotStep
    const boxW = Math.max(8, Math.min(cellW * 0.84, 190))
    const boxH = Math.max(8, Math.min(cellH * 0.6, 46))
    const highlight = new Set<string>()
    if (activeNode !== undefined) {
      let cursor = forest.byId.get(activeNode)
      while (cursor !== undefined) {
        highlight.add(cursor.id)
        cursor = cursor.parentId === null ? undefined : forest.byId.get(cursor.parentId)
      }
    }
    const posOf = (slotPos: number, depthPos: number): [number, number] =>
      vertical
        ? [margin + (slotPos + 0.5) * slotStep, margin + (depthPos + 0.5) * depthStep]
        : [margin + (depthPos + 0.5) * depthStep, margin + (slotPos + 0.5) * slotStep]
    const byId = new Map(placement.nodes.map(node => [node.id, node]))
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width={width} height={height} style={{ display: 'block' }}>
          <g fontFamily={FONT_STACK}>
            {placement.nodes.map(node => {
              const parent = node.parentId === null ? undefined : byId.get(node.parentId)
              if (parent === undefined) return null
              const [x1, y1] = posOf(parent.slotPos, parent.depthPos)
              const [x2, y2] = posOf(node.slotPos, node.depthPos)
              const dimmed = activeNode !== undefined && !highlight.has(node.id) && !highlight.has(parent.id)
              return (
                <path
                  key={`edge-${node.id}`}
                  d={treeEdge(x1, y1, x2, y2, vertical)}
                  fill="none"
                  stroke={dimmed ? THEME.grid : THEME.cardBorder}
                  strokeWidth={dimmed ? 1 : 1.6}
                  opacity={dimmed ? 0.5 : 1}
                />
              )
            })}
            {placement.nodes.map(node => {
              const [cx, cy] = posOf(node.slotPos, node.depthPos)
              const color = colorAt(node.depth, style)
              const selected = selectedId === node.id
              const dimmed = activeNode !== undefined && !highlight.has(node.id)
              const focusRing = activeNode !== undefined && node.id === activeNode
              const fontSize = compact ? 11 : 12
              const count = formatNumber(node.total)
              const countWidth = Math.max(18, textWidth(count, 9) + 8)
              const showBadge = showCount && boxW >= countWidth + 45
              const labelWidth = boxW - (personStyle ? 12 : 18 + (showBadge ? countWidth + 6 : 0))
              const label = labelWidth >= fontSize ? truncateToWidth(node.label, labelWidth, fontSize) : ''
              return (
                <g
                  key={node.id}
                  opacity={dimmed ? 0.35 : 1}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : node.id)
                    emit('click', { node: node.id, label: node.label, value: node.value, total: node.total })
                    emit('selection', { node: node.id })
                  }}
                >
                  <title>{showCount ? [node.label, count + ' 人'].join(' · ') : node.label}</title>
                  {personStyle ? (
                    <>
                      <circle cx={cx} cy={cy - (showCount ? 4 : 0)} r={Math.min(16, boxH / 2 + 4)} fill={selected || focusRing ? accent : color} opacity={0.9} stroke={THEME.bg} strokeWidth={2} />
                      <text x={cx} y={cy - (showCount ? 4 : 0) + 5} fill={THEME.title} fontSize={13} fontWeight={700} textAnchor="middle">
                        {node.label.slice(0, 1)}
                      </text>
                      <text x={cx} y={cy + Math.min(16, boxH / 2 + 4) + 12} fill={THEME.title} fontSize={11} textAnchor="middle">{label}</text>
                      {showCount && (
                        <text x={cx} y={cy + Math.min(16, boxH / 2 + 4) + 25} fill={THEME.textDim} fontSize={9} textAnchor="middle">
                          {formatNumber(node.total)} 人
                        </text>
                      )}
                    </>
                  ) : (
                    <>
                      <path
                        d={roundedRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, compact ? 4 : 8)}
                        fill={selected || focusRing ? accent : THEME.card}
                        stroke={focusRing ? THEME.title : selected ? accent : color}
                        strokeWidth={focusRing || selected ? 2 : 1.2}
                      />
                      <rect x={cx - boxW / 2} y={cy - boxH / 2} width={3} height={boxH} rx={1.5} fill={color} />
                      <text x={cx - boxW / 2 + 10} y={cy + 4} fill={THEME.title} fontSize={fontSize} fontWeight={600}>
                        {label}
                      </text>
                      {showBadge && (
                        <g>
                          <rect x={cx + boxW / 2 - countWidth - 8} y={cy - 9} width={countWidth} height={18} rx={9} fill={color} opacity={0.18} />
                          <text x={cx + boxW / 2 - countWidth / 2 - 8} y={cy + 4} fill={THEME.text} fontSize={9} textAnchor="middle">
                            {count}
                          </text>
                        </g>
                      )}
                    </>
                  )}
                  {node.childIds.length > 0 && (
                    <g
                      style={{ cursor: 'pointer' }}
                      onClick={event => {
                        event.stopPropagation()
                        const next = new Set(collapsed)
                        if (next.has(node.id)) {
                          next.delete(node.id)
                          emit('expand', { node: node.id })
                        } else {
                          next.add(node.id)
                          emit('collapse', { node: node.id })
                        }
                        setCollapsed(next)
                      }}
                    >
                      <circle
                        cx={vertical ? cx : cx + boxW / 2 + 10}
                        cy={vertical ? cy + boxH / 2 + 10 : cy}
                        r={7}
                        fill={THEME.card}
                        stroke={THEME.cardBorder}
                      />
                      <text
                        x={vertical ? cx : cx + boxW / 2 + 10}
                        y={(vertical ? cy + boxH / 2 + 10 : cy) + 3.5}
                        fill={THEME.text}
                        fontSize={11}
                        textAnchor="middle"
                      >
                        {collapsed.has(node.id) ? '+' : '−'}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
          </g>
        </svg>
        {activeNode !== undefined && (
          <button
            onClick={() => {
              clearFilter()
              emit('selection', { node: '' })
            }}
            style={{ position: 'absolute', top: 4, right: 8, border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 6, fontSize: 10, padding: '2px 8px', cursor: 'pointer' }}
          >
            清除选中：{forest.byId.get(activeNode)?.label ?? activeNode} ✕
          </button>
        )}
      </div>
    )
  },
})
