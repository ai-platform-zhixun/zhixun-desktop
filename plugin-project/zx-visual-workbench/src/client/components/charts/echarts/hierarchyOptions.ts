import type { CustomSeriesOption } from 'echarts'
import type { graphChart } from '../hierarchy/graph'
import type { sankeyChart } from '../hierarchy/sankey'
import type { sunburstChart } from '../hierarchy/sunburst'
import type { treeChart } from '../hierarchy/tree'
import type { treemapChart } from '../hierarchy/treemap'
import { formatNumber } from '../../../registry/toolkit'
import { chartLegend, chartOpacity, type ChartOptions } from './optionTypes'

interface HierarchyMark {
  id: string
  name: string
  category: string
  value: number
  rawValue?: number
  collapsed?: boolean
  itemStyle?: { color?: string; opacity?: number }
  children?: HierarchyMark[]
}

function hierarchy<T extends { id: string; parentId: string | null }>(rows: T[], mark: (row: T, index: number) => HierarchyMark): HierarchyMark[] {
  const nodes = new Map(rows.map((row, index) => [row.id, mark(row, index)]))
  const roots: HierarchyMark[] = []
  for (const row of rows) {
    const node = nodes.get(row.id)
    if (!node) continue
    const parent = row.parentId == null ? undefined : nodes.get(row.parentId)
    if (!parent) roots.push(node)
    else (parent.children ??= []).push(node)
  }
  return roots
}

export const treeOptions: ChartOptions<ReturnType<typeof treeChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.nodes.length) return
  const roots = hierarchy(data.nodes, (node, index) => ({ id: node.id, name: node.label, category: node.id, value: node.value,
    collapsed: node.collapsed, itemStyle: { color: theme.color(node.depth + index % 2), opacity: chartOpacity(props, node.id, node.label) } }))
  if (!roots.length) return
  const root = roots.length === 1 ? roots[0] : { id: 'tree-root', name: '层级', value: data.total, children: roots }
  const vertical = config['orientation'] === 'vertical'
  return { series: [{ type: 'tree', data: [root], orient: vertical ? 'TB' : 'LR',
    top: 14, bottom: vertical ? 28 : 14, left: 18, right: vertical ? 18 : 85,
    expandAndCollapse: !thumbnail, roam: !thumbnail, edgeShape: 'polyline',
    symbolSize: Number(config['nodeRadius'] ?? 5) * 2,
    lineStyle: { color: theme.grid, width: 1.4 }, emphasis: { focus: 'relative' },
    label: { show: !thumbnail, color: theme.ink, fontSize: 11, formatter: item => config['showValues'] !== false ? `${item.name} ${formatNumber(Number(item.value) || 0)}` : item.name },
    leaves: { label: { position: vertical ? 'bottom' : 'right' } },
  }] }
}

export const sunburstOptions: ChartOptions<ReturnType<typeof sunburstChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.slices.length) return
  const nodes = hierarchy(data.slices, (slice, index) => ({ id: slice.id, name: slice.label, category: slice.id,
    value: slice.total, rawValue: slice.value, itemStyle: { color: theme.color(index), opacity: chartOpacity(props, slice.id, slice.label) } }))
  const inner = Math.max(0, Math.min(0.8, Number(config['innerRadius'] ?? 0.42)))
  return { graphic: inner > 0 && !thumbnail ? [{ type: 'text', left: 'center', top: 'center', silent: true,
    style: { text: formatNumber(data.total), fill: theme.ink, fontSize: 17 } }] : [],
  series: [{ type: 'sunburst', radius: [`${inner * 86}%`, '86%'], sort: () => 0, data: nodes,
    label: { show: !thumbnail && config['showLabels'] !== false, color: '#fff', fontSize: 10, rotate: 'radial' },
    emphasis: { focus: 'ancestor' }, blur: { itemStyle: { opacity: 0.35 } }, itemStyle: { borderWidth: 1, borderColor: theme.surface },
  }] }
}

export const treemapOptions: ChartOptions<ReturnType<typeof treemapChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.cells.length) return
  const sections = new Map<string, HierarchyMark[]>()
  for (const cell of data.cells) {
    const entries = sections.get(cell.group) ?? []
    entries.push({ id: cell.key, name: cell.label, category: cell.key, value: cell.value,
      itemStyle: { color: theme.color(cell.colorIndex), opacity: chartOpacity(props, cell.key, cell.label, cell.group) } })
    sections.set(cell.group, entries)
  }
  const marks = [...sections].flatMap(([group, children], index): HierarchyMark[] => group ? [{
    id: `group:${group}`, name: group, category: group, value: children.reduce((sum, child) => sum + child.value, 0), children,
    itemStyle: { color: theme.color(index) },
  }] : children)
  return { series: [{ type: 'treemap', data: marks, sort: false, roam: !thumbnail, nodeClick: 'zoomToNode',
    top: 6, bottom: thumbnail ? 6 : 22, left: 6, right: 6,
    breadcrumb: { show: !thumbnail && config['showLegend'] !== false },
    upperLabel: { show: !thumbnail && sections.size > 1, color: theme.ink },
    label: { show: !thumbnail && config['showLabels'] !== false, color: '#fff', fontSize: 11,
      formatter: entry => config['showValues'] !== false ? `${entry.name}\n${formatNumber(Number(entry.value) || 0)}` : entry.name },
    itemStyle: { borderColor: theme.surface, borderWidth: 1, gapWidth: Number(config['padding'] ?? 2) },
    emphasis: { itemStyle: { borderColor: theme.accent, borderWidth: 2 } },
  }] }
}

export const graphOptions: ChartOptions<ReturnType<typeof graphChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.nodes.length) return
  const groupNames = [...new Set(data.nodes.map(node => node.group))]
  const legend = !thumbnail && config['showLegend'] !== false && groupNames.length > 1
  return { legend: chartLegend(legend, theme, props.width), series: [{ type: 'graph', layout: 'none', roam: !thumbnail,
    left: 15, right: 15, top: legend ? 40 : 18, bottom: 18,
    categories: groupNames.map((name, index) => ({ name, itemStyle: { color: theme.color(index) } })),
    data: data.nodes.map(node => ({ id: node.id, name: node.label, category: groupNames.indexOf(node.group),
      value: node.size, x: node.x, y: node.y, symbolSize: Math.min(27, Math.max(7, Math.sqrt(node.size) * 3)),
      payload: { category: node.id, node: node.id, group: node.group, label: node.label },
      itemStyle: { opacity: chartOpacity(props, node.id, node.label, node.group) },
    })),
    links: data.links.map(link => ({ source: link.source, target: link.target, value: link.weight,
      payload: { source: link.source, target: link.target, category: link.source },
      lineStyle: { width: Math.max(1, Math.min(5, link.weight / 2)), opacity: chartOpacity(props, link.source, link.target) },
    })),
    label: { show: !thumbnail && config['showLabels'] !== false, position: 'bottom', color: theme.ink, fontSize: 10 },
    lineStyle: { color: theme.grid }, emphasis: { focus: 'adjacency' }, blur: { itemStyle: { opacity: 0.35 } },
  }] }
}

export const sankeyOptions: ChartOptions<ReturnType<typeof sankeyChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.flows.length) return
  const levels = new Map(data.nodes.map(node => [node.id, node.level]))
  if (data.flows.some(flow => (levels.get(flow.target) ?? 0) <= (levels.get(flow.source) ?? 0))) {
    // A cyclic flow uses the existing layout inside an ECharts custom series. The native Sankey needs a DAG.
    const viewWidth = Math.max(1, ...data.nodes.map(node => node.x + node.w)) + 25
    const viewHeight = Math.max(1, ...data.nodes.map(node => node.y + node.h)) + 25
    const nodes = data.nodes.map(node => ({ name: node.label, category: node.id, value: node.value,
      payload: { source: node.id }, color: theme.color(node.level), opacity: chartOpacity(props, node.id, node.label), node }))
    const flows = data.flows.map(flow => ({ name: `${flow.source} → ${flow.target}`, category: flow.source, value: flow.value,
      payload: { source: flow.source, target: flow.target }, color: theme.color(levels.get(flow.source) ?? 0),
      opacity: chartOpacity(props, flow.source, flow.target) * 0.55, flow }))
    const marks = [...flows, ...nodes]
    const series: CustomSeriesOption = { type: 'custom', coordinateSystem: 'none', data: marks,
      renderItem: ({ dataIndex }, api) => {
        const mark = marks[dataIndex]
        const x = api.getWidth() / viewWidth
        const y = api.getHeight() / viewHeight
        const style = { fill: mark.color, opacity: mark.opacity }
        if ('node' in mark) return { type: 'rect', shape: { x: mark.node.x * x, y: mark.node.y * y, width: mark.node.w * x, height: mark.node.h * y }, style }
        const { x1, y1, x2, y2, width } = mark.flow
        return { type: 'bezierCurve', shape: { x1: x1 * x, y1: y1 * y, x2: x2 * x, y2: y2 * y,
          cpx1: (x1 * 0.4 + x2 * 0.6) * x, cpy1: y1 * y, cpx2: (x1 * 0.6 + x2 * 0.4) * x, cpy2: y2 * y },
          style: { stroke: mark.color, lineWidth: Math.max(1, width * y), opacity: mark.opacity, fill: 'none' } }
      },
    }
    return { series: [series] }
  }
  return { series: [{ type: 'sankey', top: 14, bottom: 13, left: 12, right: 82,
    nodeWidth: Number(config['nodeWidth'] ?? 16), nodeGap: 8, draggable: !thumbnail,
    label: { show: !thumbnail, color: theme.ink, fontSize: 10, formatter: item => config['showValues'] ? `${item.name} ${formatNumber(Number(item.value) || 0)}` : item.name },
    emphasis: { focus: 'adjacency' }, blur: { itemStyle: { opacity: 0.35 }, lineStyle: { opacity: 0.18 } },
    lineStyle: { color: 'gradient', opacity: 0.46, curveness: 0.52 },
    data: data.nodes.map(node => ({ name: node.id, category: node.id, value: node.value,
      itemStyle: { color: theme.color(node.level), opacity: chartOpacity(props, node.id, node.label) } })),
    links: data.flows.map(flow => ({ source: flow.source, target: flow.target, value: flow.value,
      payload: { category: flow.source, source: flow.source, target: flow.target },
      lineStyle: { opacity: chartOpacity(props, flow.source, flow.target) * 0.46 } })),
  }] }
}
