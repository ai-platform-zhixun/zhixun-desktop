import type { CustomSeriesOption, EChartsOption, GraphSeriesOption, LinesSeriesOption, TreeSeriesOption } from 'echarts'
import type { dshContextAgentGraph } from '../../dshcontext/agentGraph'
import type { dshContextTimeline } from '../../dshcontext/timelineChart'
import type { collaborationGraph } from '../../process/relation/collaborationGraph'
import type { dataLineage } from '../../process/relation/dataLineage'
import type { dependencyGraph } from '../../process/relation/dependencyGraph'
import type { eventTimeline } from '../../process/relation/eventTimeline'
import type { flowChart } from '../../process/relation/flowChart'
import type { gantt } from '../../process/relation/gantt'
import type { orgTree } from '../../process/relation/orgTree'
import type { relationNetwork } from '../../process/relation/relationNetwork'
import type { swimlane } from '../../process/relation/swimlane'
import type { timelineChart } from '../../process/timeline'
import type { ComponentRenderProps } from '../../../registry/types'
import { categoryAxis, chartLegend, chartOpacity, plotGrid, type ChartOptions, type ChartTheme } from './optionTypes'

interface DiagramNode { id: string; label: string; group: string; layer?: number; index?: number; count?: number; size?: number; colorIndex?: number }
interface DiagramLink { source: string; target: string; label?: string; weight?: number }

function diagram(props: ComponentRenderProps, theme: ChartTheme, nodes: DiagramNode[], links: DiagramLink[], settings: {
  directed?: boolean; vertical?: boolean; critical?: ReadonlySet<string>; rectangles?: boolean; hideLinkLabel?: boolean
} = {}): EChartsOption | undefined {
  if (!nodes.length) return
  const groups = [...new Set(nodes.map(node => node.group))]
  const legend = !props.thumbnail && props.config['showLegend'] !== false && !settings.directed && groups.length > 1
  // The graph view scales each axis to the occupied bounds. Use pixel positions so that
  // node boxes and arrowheads keep their aspect ratio, even on a single row or column.
  const positions = nodes.map((node, index) => {
    const angle = 2 * Math.PI * index / nodes.length - Math.PI / 2
    const row = (node.index ?? 0) - ((node.count ?? 1) - 1) / 2
    const [x, y] = node.layer === undefined ? [Math.cos(angle), Math.sin(angle)] : [node.layer, row]
    return settings.vertical ? { x: y, y: x } : { x, y }
  })
  const span = (key: 'x' | 'y') => {
    const values = positions.map(item => item[key])
    const range = Math.max(...values) - Math.min(...values)
    return range < 1e-6 ? 0 : range
  }
  const dx = span('x')
  const dy = span('y')
  const boxWidth = props.thumbnail ? 24 : Math.max(42, Math.min(168, Math.floor((props.width - 20) / (dx + 1) * 0.78)))
  const boxHeight = props.thumbnail ? 13 : Math.max(22, Math.min(36, Math.floor((props.height - 16) / (dy + 1) * 0.66)))
  const top = legend ? 38 : settings.rectangles ? boxHeight / 2 + 6 : 20
  const bottom = settings.rectangles ? top : 30
  const width = dx ? Math.max(2, props.width - (settings.rectangles ? boxWidth + 24 : 90)) : 2
  const height = dy ? Math.max(2, props.height - top - bottom) : 2
  const series: GraphSeriesOption = {
    type: 'graph', layout: 'none', top: (props.height - height + top - bottom) / 2, left: (props.width - width) / 2, width, height,
    roam: !props.thumbnail, categories: groups.map((name, index) => ({ name, itemStyle: { color: theme.color(index) } })),
    label: { show: !props.thumbnail && props.config['showLabels'] !== false, position: settings.rectangles ? 'inside' : 'bottom',
      width: settings.rectangles ? boxWidth - 8 : 95, overflow: 'truncate', color: settings.rectangles ? '#fff' : theme.ink, fontSize: 11 },
    edgeLabel: { show: !props.thumbnail && settings.directed === true && !settings.hideLinkLabel,
      formatter: params => params.value == null ? '' : String(params.value), color: theme.muted, fontSize: 10 },
    edgeSymbol: settings.directed ? ['none', 'arrow'] : ['none', 'none'], edgeSymbolSize: 6,
    lineStyle: { color: settings.directed ? theme.muted : theme.grid, width: 1.4, curveness: settings.directed ? 0.06 : 0.12 },
    emphasis: { focus: 'adjacency' }, blur: { itemStyle: { opacity: 0.35 }, lineStyle: { opacity: 0.2 } },
    data: nodes.map((node, index) => {
      const { x, y } = positions[index]!
      const group = groups.indexOf(node.group)
      return { id: node.id, name: node.label, category: group, value: node.size ?? 1,
        x: dx ? x * width / dx : 0, y: dy ? y * height / dy : 0,
        symbol: settings.rectangles ? node.group === 'decision' ? 'diamond' : props.config['nodeShape'] === 'rect' ? 'rect' : 'roundRect' : 'circle',
        symbolSize: settings.rectangles ? [boxWidth, boxHeight] : Math.max(8, Math.min(32, (node.size ?? 16) / 2)),
        itemStyle: { color: settings.critical?.has(node.id) ? theme.warning : theme.color(node.colorIndex ?? group), opacity: chartOpacity(props, node.id, node.group, node.label) },
        payload: { category: node.id, node: node.id, label: node.label, group: node.group },
      }
    }),
    links: links.map(link => ({ source: link.source, target: link.target, ...(link.weight !== undefined ? { value: link.weight } : {}),
      ...(link.label ? { label: { formatter: link.label } } : {}),
      payload: { source: link.source, target: link.target, category: link.source },
      lineStyle: { width: Math.min(5, Math.max(1, (link.weight ?? 4) / 3)), opacity: chartOpacity(props, link.source, link.target),
        ...(settings.critical?.has(link.source) && settings.critical.has(link.target) ? { color: theme.warning } : {}) },
    })),
  }
  return { legend: chartLegend(legend, theme, props.width), series: [series] }
}

export const flowOptions: ChartOptions<ReturnType<typeof flowChart.prepare>> = (props, theme) => diagram(props, theme, props.data.nodes, props.data.links,
  { directed: true, rectangles: true, vertical: props.config['direction'] === 'TD', hideLinkLabel: props.config['showDecisionLabel'] === false })
export const dependencyOptions: ChartOptions<ReturnType<typeof dependencyGraph.prepare>> = (props, theme) => diagram(props, theme, props.data.nodes, props.data.links,
  { directed: true, rectangles: true, vertical: props.config['direction'] === 'vertical', critical: props.config['showCriticalPath'] !== false ? new Set(props.data.criticalNodes) : undefined })
export const lineageOptions: ChartOptions<ReturnType<typeof dataLineage.prepare>> = (props, theme) => diagram(props, theme, props.data.nodes, props.data.links,
  { directed: true, rectangles: true, vertical: props.config['direction'] === 'vertical', hideLinkLabel: props.config['showTransform'] === false })
export const relationOptions: ChartOptions<ReturnType<typeof relationNetwork.prepare>> = (props, theme) => diagram(props, theme, props.data.nodes, props.data.links)
export const agentGraphOptions: ChartOptions<ReturnType<typeof dshContextAgentGraph.prepare>> = (props, theme) => diagram(props, theme, props.data.nodes, props.data.links)

export const collaborationOptions: ChartOptions<ReturnType<typeof collaborationGraph.prepare>> = (props, theme) => {
  const layers = [props.data.nodes.filter(node => node.kind === 'project'), props.data.nodes.filter(node => node.kind !== 'project')]
  return diagram(props, theme, layers.flatMap((nodes, layer) => nodes.map((node, index) => ({
    ...node, group: layer === 0 ? '项目' : '协作人', layer, index, count: nodes.length, size: layer === 0 ? 32 : 18,
  }))), props.data.links)
}

export const orgOptions: ChartOptions<ReturnType<typeof orgTree.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.forest.roots.length) return
  type Node = typeof data.forest.roots[number]
  const mark = (node: Node): NonNullable<TreeSeriesOption['data']>[number] => ({
    id: node.id, name: node.label, value: node.total, children: node.children.map(mark),
    itemStyle: { color: theme.color(node.depth), opacity: chartOpacity(props, node.id, node.label) },
  })
  const roots = data.forest.roots.map(mark)
  const root = roots.length === 1 ? roots[0] : { name: '组织', value: data.total, children: roots }
  return { series: [{ type: 'tree', data: [root], orient: config['orientation'] === 'horizontal' ? 'LR' : 'TB',
    top: 19, left: 42, right: 62, bottom: 25, symbol: config['nodeStyle'] === 'compact' ? 'circle' : 'roundRect',
    symbolSize: thumbnail ? 11 : 17, roam: !thumbnail, expandAndCollapse: !thumbnail,
    initialTreeDepth: Number(config['collapseDepth'] ?? 3), lineStyle: { color: theme.grid },
    label: { show: !thumbnail, position: 'bottom', color: theme.ink, fontSize: 10,
      formatter: item => config['showCount'] !== false && item.value ? `${item.name} ${item.value}` : item.name },
    emphasis: { focus: 'relative' },
  }] }
}

interface EventPoint { key: string; label: string; time: string | number; group: string; detail: string }

function timelineOptions(props: ComponentRenderProps, theme: ChartTheme, events: EventPoint[], date: boolean, vertical: boolean): EChartsOption | undefined {
  if (!events.length) return
  const categories = [...new Set(events.map(event => String(event.time)))]
  const groups = [...new Set(events.map(event => event.group))]
  const axis = date ? { type: 'time' as const, axisLabel: { color: theme.muted }, splitLine: { show: false } } : categoryAxis(categories, theme)
  const baseline = { type: 'value' as const, show: false, min: -0.5, max: Math.max(0.5, groups.length - 0.5) }
  const legend = groups.length > 1 && !props.thumbnail
  return { grid: plotGrid(legend, vertical), legend: chartLegend(legend, theme, props.width), xAxis: vertical ? baseline : axis, yAxis: vertical ? axis : baseline,
    series: groups.map((name, index) => ({ type: 'scatter', name, symbolSize: 10, emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: 0.35 } },
      label: { show: !props.thumbnail, formatter: '{b}', position: vertical ? 'right' : 'top', color: theme.ink, fontSize: 10 },
      itemStyle: { color: theme.color(index) }, data: events.filter(event => event.group === name).map(event => ({ name: event.label, category: event.key,
        value: vertical ? [index, event.time] : [event.time, index], rawValue: event.time,
        payload: { category: event.label, key: event.key, time: event.time, group: event.group, detail: event.detail },
        itemStyle: { opacity: chartOpacity(props, event.key, event.group, event.label, String(event.time)) },
      })),
    })),
  }
}

export const eventOptions: ChartOptions<ReturnType<typeof eventTimeline.prepare>> = (props, theme) => timelineOptions(props, theme,
  props.data.events.map(event => ({ ...event, time: props.data.dateMode ? event.ts : event.time })), props.data.dateMode, props.config['orientation'] === 'vertical')
export const experienceOptions: ChartOptions<ReturnType<typeof timelineChart.prepare>> = (props, theme) => timelineOptions(props, theme,
  props.data.entries.map((entry, index) => ({ key: String(index), label: entry.title, time: entry.time, group: entry.category, detail: entry.detail })), false, true)
export const contextTimelineOptions: ChartOptions<ReturnType<typeof dshContextTimeline.prepare>> = (props, theme) => timelineOptions(props, theme, props.data.items, true, false)

export const ganttOptions: ChartOptions<ReturnType<typeof gantt.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.tasks.length) return
  const indexes = new Map(data.tasks.map((task, index) => [task.id, index]))
  const series: (CustomSeriesOption | LinesSeriesOption)[] = [{ type: 'custom', encode: { x: [1, 2], y: 0 },
    data: data.tasks.map((task, index) => ({ name: task.label, category: task.id, value: [index, task.start, task.end], rawValue: task.progress,
      payload: { task: task.id, label: task.label, start: task.startLabel, end: task.endLabel, progress: task.progress, group: task.group } })),
    renderItem: ({ dataIndex }, api) => {
      const task = data.tasks[dataIndex]
      const start = api.coord([api.value(1), api.value(0)])
      const end = api.coord([api.value(2), api.value(0)])
      const cell = api.size?.([0, 1])
      const height = Math.min(Number(config['barHeight'] ?? 16), Array.isArray(cell) ? Math.abs(cell[1]) * 0.72 : 16)
      const width = Math.max(2, end[0] - start[0])
      const x = start[0], y = start[1] - height / 2
      const opacity = chartOpacity(props, task.label, task.id, task.group)
      const fill = theme.color(task.colorIndex)
      return { type: 'group', children: [
        { type: 'rect', shape: { x, y, width, height, r: 2 }, style: { fill, opacity: opacity * 0.38 } },
        { type: 'rect', shape: { x, y, width: width * task.progress, height, r: 2 }, style: { fill, opacity } },
      ] }
    },
  }]
  if (!thumbnail && config['showDependencies'] !== false) series.push({ type: 'lines', coordinateSystem: 'cartesian2d',
    symbol: ['none', 'arrow'], symbolSize: 5, lineStyle: { color: theme.muted, opacity: 0.62 }, data: data.deps.flatMap(edge => {
      const source = indexes.get(edge.source), target = indexes.get(edge.target)
      return source !== undefined && target !== undefined ? [{ coords: [[data.tasks[source].end, source], [data.tasks[target].start, target]],
        name: `${data.tasks[source].label} → ${data.tasks[target].label}`, payload: { source: edge.source, target: edge.target } }] : []
    }),
  } as LinesSeriesOption)
  const now = Date.now()
  if (!thumbnail && config['showToday'] !== false && now >= data.minTs && now <= data.maxTs) series.push({ type: 'lines', coordinateSystem: 'cartesian2d',
    silent: true, lineStyle: { color: theme.warning, type: 'dashed' }, data: [{ coords: [[now, 0], [now, data.tasks.length - 1]] }],
  })
  return { grid: { ...plotGrid(false, true), left: thumbnail ? 65 : 125 },
    xAxis: { type: 'time', min: data.minTs, max: data.maxTs, axisLabel: { color: theme.muted }, splitLine: { lineStyle: { color: theme.grid } } },
    yAxis: { ...categoryAxis(data.tasks.map(task => task.label), theme), inverse: true }, series }
}

export const swimlaneOptions: ChartOptions<ReturnType<typeof swimlane.prepare>> = (props, theme) => {
  const { data, thumbnail } = props
  if (!data.tasks.length) return
  const cells = new Map<string, string[]>()
  const keyOf = (task: typeof data.tasks[number]) => `${task.laneIndex}:${task.stageIndex}`
  for (const task of data.tasks) {
    const key = keyOf(task)
    const ids = cells.get(key) ?? []
    ids.push(task.key)
    cells.set(key, ids)
  }
  const series: CustomSeriesOption = { type: 'custom', encode: { x: 0, y: 1 },
    data: data.tasks.map(task => ({ name: task.label, category: task.key, value: [task.stageIndex, task.laneIndex], rawValue: task.value,
      payload: { lane: task.lane, stage: task.stage, label: task.label, group: task.group } })),
    renderItem: ({ dataIndex }, api) => {
      const task = data.tasks[dataIndex]
      const center = api.coord([task.stageIndex, task.laneIndex])
      const unit = api.size?.([1, 1])
      if (!Array.isArray(unit)) return
      const peers = cells.get(keyOf(task)) ?? [task.key]
      const width = Math.max(2, Math.abs(unit[0]) - 5), height = Math.max(2, (Math.abs(unit[1]) - 5) / peers.length)
      const x = center[0] - width / 2, y = center[1] - Math.abs(unit[1]) / 2 + peers.indexOf(task.key) * height + 2
      const opacity = chartOpacity(props, task.key, task.label, task.group, task.lane)
      return { type: 'group', children: [
        { type: 'rect', shape: { x, y, width, height: Math.max(2, height - 2), r: 3 }, style: { fill: theme.color(task.colorIndex), opacity } },
        ...(!thumbnail && height >= 12 ? [{ type: 'text' as const, silent: true,
          style: { text: task.label, x: x + 5, y: y + height / 2, fill: '#fff', opacity, width: Math.max(1, width - 10),
            overflow: 'truncate' as const, verticalAlign: 'middle' as const, fontSize: 10 } }] : []),
      ] }
    },
  }
  return { grid: plotGrid(false, true), xAxis: categoryAxis(data.stages, theme),
    yAxis: { ...categoryAxis(data.lanes, theme), inverse: true, splitLine: { show: props.config['showGrid'] !== false, lineStyle: { color: theme.grid } } }, series: [series] }
}
