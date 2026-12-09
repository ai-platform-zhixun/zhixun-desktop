/**
 * Hierarchy tree chart (`chart.tree`): horizontal or vertical tidy tree with
 * node dots, orthogonal connectors, collapse depth, and expand/collapse events.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
import type { HierarchyInput, TreeNodeLayout } from './layout'
import { buildHierarchy, fitScale, layoutTree, LAYOUT_VIEW } from './layout'
import type { LegendItem } from './common'
import {
  ClearChip, EmptyState, SvgLegend, fitLegend, formatFull, hasActiveFilter,
  matchesFilter, percentText, setHighlight,
} from './common'

interface TreeData {
  nodes: TreeNodeLayout[]
  leafCount: number
  depthCount: number
  total: number
}

function prepareTree(bound: BoundData, config: Record<string, unknown>): TreeData {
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
  const collapseDepth = typeof config['collapseDepth'] === 'number'
    ? Math.max(1, Math.trunc(config['collapseDepth']))
    : 3
  const tree = layoutTree(forest, collapseDepth)
  return { nodes: tree.nodes, leafCount: tree.leafCount, depthCount: tree.depthCount, total: forest.total }
}

export const treeChart = defineComponent<TreeData>({
  id: 'chart.tree',
  kind: 'chart',
  source: 'self',
  name: { zh: '树图', en: 'Tree chart' },
  description: {
    zh: '横向或纵向树图，节点圆点加折线连接，支持折叠深度、数值显示、点击选中与展开折叠事件。',
    en: 'Horizontal or vertical tree with node dots and orthogonal connectors, collapse depth, value labels, click selection and expand/collapse events.',
  },
  keywords: ['tree', 'hierarchy', 'org', '树图', '层级', '组织树'],
  version: '1.0.0',
  variants: [
    { zh: '横向树', en: 'Horizontal tree' },
    { zh: '纵向树', en: 'Vertical tree' },
  ],
  fields: [
    { key: 'node', label: { zh: '节点标识', en: 'Node id' }, role: 'node', required: true },
    { key: 'relation', label: { zh: '父节点标识', en: 'Parent id' }, role: 'relation', required: true },
    { key: 'label', label: { zh: '节点名称', en: 'Node label' }, role: 'label', required: false },
    { key: 'value', label: { zh: '数值', en: 'Value' }, role: 'value', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      orientation: {
        type: 'enum',
        title: { zh: '方向', en: 'Orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
        ],
      },
      showValues: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: false },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      collapseDepth: { type: 'number', title: { zh: '折叠深度', en: 'Collapse depth' }, default: 3, min: 1, max: 12 },
      nodeRadius: { type: 'number', title: { zh: '节点半径', en: 'Node radius' }, default: 5, min: 2, max: 20 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '层级配色', en: 'Level palette' }, default: [] },
      linkColor: { type: 'color', title: { zh: '连线颜色', en: 'Link color' }, default: THEME.grid },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击节点', en: 'Node click' }, payload: '{ id, label, value }' },
    { type: 'selection', label: { zh: '选中节点', en: 'Node selection' }, payload: '{ id, label }' },
    { type: 'expand', label: { zh: '展开子树', en: 'Expand subtree' }, payload: '{ id, label }' },
    { type: 'collapse', label: { zh: '折叠子树', en: 'Collapse subtree' }, payload: '{ id, label }' },
    { type: 'hover', label: { zh: '悬停节点', en: 'Node hover' }, payload: '{ id, label, value }' },
  ],
  sample: () => ({
    rows: [
      { id: 'root', parent: '', label: '智询科技', value: 420 },
      { id: 'rd', parent: 'root', label: '研发中心', value: 180 },
      { id: 'rd-platform', parent: 'rd', label: '平台组', value: 76 },
      { id: 'rd-client', parent: 'rd', label: '客户端组', value: 64 },
      { id: 'data', parent: 'root', label: '数据智能', value: 130 },
      { id: 'data-algo', parent: 'data', label: '算法组', value: 68 },
      { id: 'data-engine', parent: 'data', label: '数据工程', value: 62 },
      { id: 'biz', parent: 'root', label: '业务交付', value: 110 },
      { id: 'biz-solution', parent: 'biz', label: '行业方案', value: 58 },
      { id: 'biz-success', parent: 'biz', label: '客户成功', value: 52 },
    ],
    mapping: { node: 'id', relation: 'parent', label: 'label', value: 'value' },
  }),
  prepare: prepareTree,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    if (data.nodes.length === 0) return <EmptyState width={width} height={height} />
    const horizontal = config['orientation'] !== 'vertical'
    const showValues = config['showValues'] === true
    const showLegend = config['showLegend'] !== false
    const radius = typeof config['nodeRadius'] === 'number'
      ? Math.max(2, Math.min(20, config['nodeRadius']))
      : 5
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const linkColor = typeof style['linkColor'] === 'string' ? (style['linkColor'] as string) : THEME.grid
    const depthTotals = new Map<number, { count: number; value: number }>()
    for (const node of data.nodes) {
      const entry = depthTotals.get(node.depth) ?? { count: 0, value: 0 }
      entry.count += 1
      entry.value += node.value
      depthTotals.set(node.depth, entry)
    }
    const legendItems: LegendItem[] = [...depthTotals.entries()].map(([depth, entry]) => ({
      key: `depth:${depth}`,
      label: `层级 ${depth + 1}`,
      value: `${formatFull(entry.value)} · ${percentText(data.total > 0 ? (entry.value / data.total) * 100 : 0)}`,
      color: colorAt(depth, style),
    }))
    const legendFit = fitLegend(legendItems, width - 8, height)
    const legendH = showLegend ? legendFit.strip : 0
    const fit = fitScale(width, Math.max(10, height - legendH))
    const px = (x: number): number => x * fit.k + fit.ox
    const py = (y: number): number => y * fit.k + fit.oy
    const padX = 36
    const padY = 26
    const depthCount = Math.max(1, data.depthCount)
    const leafCount = Math.max(1, data.leafCount)
    const mainSpan = horizontal
      ? (LAYOUT_VIEW.width - padX * 2 - 140) / Math.max(1, depthCount - 1)
      : (LAYOUT_VIEW.width - padX * 2) / leafCount
    const crossSpan = horizontal
      ? (LAYOUT_VIEW.height - padY * 2) / leafCount
      : (LAYOUT_VIEW.height - padY * 2 - 70) / Math.max(1, depthCount - 1)
    const posOf = (node: TreeNodeLayout): [number, number] => horizontal
      ? [px(padX + node.x * mainSpan), py(padY + (node.y + 0.5) * crossSpan)]
      : [px(padX + (node.y + 0.5) * mainSpan), py(padY + node.x * crossSpan)]
    const byId = new Map(data.nodes.map(node => [node.id, node]))
    const dimmed = hasActiveFilter(filter)
    const active = dimmed
      ? new Set(data.nodes.filter(node => matchesFilter(filter, [node.id, node.label])).map(node => node.id))
      : null
    const opacityOf = (node: TreeNodeLayout): string =>
      String(active === null || active.has(node.id) ? 1 : 0.2)
    const connector = (node: TreeNodeLayout): string => {
      const parent = node.parentId === null ? undefined : byId.get(node.parentId)
      if (parent === undefined) return ''
      const [x1, y1] = posOf(parent)
      const [x2, y2] = posOf(node)
      return horizontal
        ? `M ${x1} ${y1} L ${(x1 + x2) / 2} ${y1} L ${(x1 + x2) / 2} ${y2} L ${x2} ${y2}`
        : `M ${x1} ${y1} L ${x1} ${(y1 + y2) / 2} L ${x2} ${(y1 + y2) / 2} L ${x2} ${y2}`
    }
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        {data.nodes.map(node => {
          const path = connector(node)
          return path === '' ? null : (
            <path key={`link-${node.id}`} d={path} fill="none" stroke={linkColor} strokeWidth={1} />
          )
        })}
        {data.nodes.map(node => {
          const [x, y] = posOf(node)
          const opacity = opacityOf(node)
          const r = Math.max(1, Math.min(radius, x - 1, width - x - 1, y - 1, height - y - 1))
          const ringR = Math.max(1, Math.min(radius + 3, x - 1, width - x - 1, y - 1, height - y - 1))
          const valueText = formatNumber(node.value)
          const labelX = Math.min(x + radius + 6, width - 8)
          return (
            <g key={node.id} data-key={node.id} data-group={`depth:${node.depth}`} data-full={opacity} opacity={Number(opacity)}>
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={colorAt(node.depth, style)}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  emit('click', { id: node.id, label: node.label, value: node.value })
                  emit('selection', { id: node.id, label: node.label })
                  if (node.collapsed) emit('expand', { id: node.id, label: node.label })
                  else if (node.childIds.length > 0) emit('collapse', { id: node.id, label: node.label })
                }}
                onMouseEnter={event => {
                  event.currentTarget.setAttribute('r', String(r + 2))
                  setHighlight(event.currentTarget.ownerSVGElement, new Set([node.id, `depth:${node.depth}`]))
                  emit('hover', { id: node.id, label: node.label, value: node.value })
                }}
                onMouseLeave={event => {
                  event.currentTarget.setAttribute('r', String(r))
                  setHighlight(event.currentTarget.ownerSVGElement, null)
                }}
              >
                <title>{`${node.label} · ${valueText}`}</title>
              </circle>
              {node.childIds.length > 0 && (
                <circle
                  cx={x}
                  cy={y}
                  r={ringR}
                  fill="none"
                  stroke={accent}
                  strokeWidth={1}
                  opacity={0.5}
                  strokeDasharray={node.collapsed ? '2 2' : undefined}
                />
              )}
              {horizontal ? (
                <>
                  <text x={labelX} y={Math.min(y + 4, height - (showValues ? 12 : 2))} fill={THEME.text} fontSize={11}>
                    {truncateToWidth(node.label, Math.max(4, width - labelX - 2), 11)}
                  </text>
                  {showValues && x + radius + 6 + textWidth(valueText, 10) <= width - 2 && (
                    <text x={x + radius + 6} y={Math.min(y + 17, height - 2)} fill={THEME.textDim} fontSize={10} style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {valueText}
                    </text>
                  )}
                </>
              ) : (
                <>
                  <text x={x} y={Math.min(y + radius + 15, height - (showValues ? 12 : 2))} fill={THEME.text} fontSize={11} textAnchor="middle">
                    {truncateToWidth(node.label, Math.max(4, 2 * Math.min(x, width - x) - 4), 11)}
                  </text>
                  {showValues && textWidth(valueText, 10) <= 2 * Math.min(x, width - x) - 4 && (
                    <text x={x} y={Math.min(y + radius + 28, height - 2)} fill={THEME.textDim} fontSize={10} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {valueText}
                    </text>
                  )}
                </>
              )}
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
              const depth = Number(key.slice('depth:'.length))
              const members = [key, ...data.nodes.filter(node => node.depth === depth).map(node => node.id)]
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
