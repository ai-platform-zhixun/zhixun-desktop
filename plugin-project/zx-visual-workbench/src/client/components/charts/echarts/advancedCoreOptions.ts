import type { EChartsOption } from 'echarts'
import type { ComponentRenderProps } from '../../../registry/types'
import { categoryAxis, plotGrid, valueAxis, type ChartTheme } from './optionTypes'

export type ChartRow = Record<string, string | number>

type Options = ComponentRenderProps<ChartRow[]>
type NativeOption = (props: Options, theme: ChartTheme) => EChartsOption
const label = (row: ChartRow) => String(row.category)
const measure = (row: ChartRow) => Number(row.value)
const names = (rows: ChartRow[], key: string) => [...new Set(rows.map(row => String(row[key])))]

export const matrixOptions: NativeOption = ({ data, config, thumbnail }, theme) => {
  const columns = names(data, 'series')
  const rows = names(data, 'category')
  const cells = new Map<string, [string, string, number]>()
  for (const row of data) {
    const key = JSON.stringify([row.series, row.category])
    const existing = cells.get(key)
    if (existing) existing[2] += measure(row)
    else cells.set(key, [String(row.series), label(row), measure(row)])
  }
  const values = [...cells.values()]
  const min = values.reduce((result, item) => Math.min(result, item[2]), 0)
  const max = values.reduce((result, item) => Math.max(result, item[2]), min + 1)
  const header = { label: { color: theme.muted, fontSize: 10 }, itemStyle: { borderColor: theme.grid } }
  return {
    matrix: {
      left: 7, right: 10, top: 6, bottom: thumbnail ? 9 : 32,
      x: { data: columns, levelSize: 24, ...header }, y: { data: rows, levelSize: 52, ...header },
      body: { itemStyle: { borderColor: theme.grid } },
    },
    visualMap: { dimension: 2, min, max, orient: 'horizontal', left: 'center', bottom: 1,
      show: !thumbnail, calculable: !thumbnail, inRange: { color: [theme.surface, theme.color(0)] } },
    series: [{ type: 'heatmap', coordinateSystem: 'matrix',
      data: values.map(value => ({ name: value[1], value })),
      label: { show: config.showLabels !== false && rows.length <= 10 && columns.length <= 8, color: theme.ink },
      emphasis: { itemStyle: { borderWidth: 2, borderColor: theme.accent } } }],
  }
}

export function weightedNetwork(data: ChartRow[], theme: ChartTheme) {
  const weights = new Map<string, number>()
  const links = data.filter(row => row.category !== row.relation && measure(row) > 0).map(row => {
    const source = label(row)
    const target = String(row.relation)
    const value = measure(row)
    weights.set(source, (weights.get(source) ?? 0) + value)
    weights.set(target, (weights.get(target) ?? 0) + value)
    return { source, target, value }
  })
  const nodes = [...weights].map(([name, value], index) => ({
    name, value, itemStyle: { color: theme.color(index) },
  }))
  return { nodes, links }
}

export const chordOptions: NativeOption = ({ data, thumbnail }, theme) => {
  const { nodes, links } = weightedNetwork(data, theme)
  return { series: [{ type: 'chord', data: nodes, links, radius: thumbnail ? '76%' : '72%',
    label: { show: !thumbnail || nodes.length <= 6, color: theme.ink, fontSize: 10 },
    emphasis: { focus: 'adjacency' }, lineStyle: { opacity: 0.6 } }] }
}

export const rangeOptions: NativeOption = ({ data }, theme) => ({
  xAxis: { ...valueAxis(theme), scale: true },
  yAxis: categoryAxis(names(data, 'category'), theme),
  grid: plotGrid(false, true),
  series: [{
    type: 'custom',
    encode: { y: 0, x: [1, 2], tooltip: [1, 2] },
    dimensions: ['对象', '起点', '终点'],
    data: data.map(row => ({ name: label(row), value: [row.category, Math.min(Number(row.start), Number(row.end)),
      Math.max(Number(row.start), Number(row.end))] })),
    renderItem: (params, api) => {
      const start = api.coord([api.value(1), api.value(0)])
      const end = api.coord([api.value(2), api.value(0)])
      const size = api.size?.([0, 1])
      const height = Math.min(26, ((Array.isArray(size) ? size[1] : size) ?? 20) * 0.55)
      return { type: 'rect',
        shape: { x: start[0], y: start[1] - height / 2, width: Math.max(1, end[0] - start[0]), height, r: 3 },
        style: { fill: theme.color(params.dataIndex) }, emphasis: { style: { stroke: theme.accent, lineWidth: 2 } } }
    },
  }],
})

export const datasetOptions: NativeOption = ({ data, config }, theme) => ({
  dataset: [
    { dimensions: ['category', 'value'], source: data.map(row => [label(row), measure(row)]) },
    { transform: { type: 'sort', config: { dimension: 'value', order: config.mode === 'asc' ? 'asc' : 'desc' } } },
  ],
  xAxis: categoryAxis([], theme), yAxis: valueAxis(theme), grid: plotGrid(false),
  series: [{ type: 'bar', datasetIndex: 1, encode: { x: 'category', y: 'value', itemName: 'category' },
    barMaxWidth: 38, itemStyle: { borderRadius: [3, 3, 0, 0] }, emphasis: { focus: 'series' } }],
})

function trendBase(data: ChartRow[], theme: ChartTheme): EChartsOption {
  return { xAxis: categoryAxis(data.map(label), theme), yAxis: valueAxis(theme),
    grid: plotGrid(false), series: [{ type: 'line', smooth: true, showSymbol: false, symbolSize: 7,
      data: data.map(row => ({ name: label(row), value: measure(row) })),
      emphasis: { focus: 'series' }, areaStyle: { opacity: 0.12 } }] }
}

export const zoomOptions: NativeOption = ({ data, config, thumbnail }, theme) => ({
  ...trendBase(data, theme),
  grid: { ...plotGrid(false), bottom: config.mode === 'inside' ? 28 : 52 },
  dataZoom: [
    { type: 'inside', disabled: thumbnail, start: 25, end: 100 },
    ...(config.mode === 'inside' ? [] : [{ type: 'slider' as const, start: 25, end: 100, height: 17, bottom: 9,
      brushSelect: false, showDetail: !thumbnail, borderColor: theme.grid, textStyle: { color: theme.muted } }]),
  ],
})

export const graphicOptions: NativeOption = ({ data, config, width }, theme) => {
  const target = Number(config.target ?? 75)
  const latest = measure(data[data.length - 1])
  return {
    ...trendBase(data, theme), grid: { ...plotGrid(false), top: 44 },
    graphic: { elements: [
      { type: 'group', right: 18, top: 7, silent: true, children: [
        { type: 'rect', shape: { width: width < 210 ? 112 : 142, height: 28, r: 4 }, style: { fill: theme.tip, stroke: theme.grid } },
        { type: 'text', x: 7, y: 8, style: { text: `最新 ${latest}   目标 ${target}`, fill: theme.ink, fontSize: 11 } },
      ] },
    ] },
    series: [{ type: 'line', data: data.map(row => ({ name: label(row), value: measure(row) })), showSymbol: false,
      markLine: { symbol: 'none', label: { show: false }, data: [{ yAxis: target }], lineStyle: { color: theme.warning } } }],
  }
}

export const richOptions: NativeOption = ({ data, config }, theme) => {
  const rows = [...data].sort((a, b) => measure(b) - measure(a))
  return {
    xAxis: valueAxis(theme, false),
    yAxis: { ...categoryAxis(rows.map(label), theme), inverse: true, axisLabel: {
      width: 84, overflow: 'truncate', formatter: (name: string, index: number) =>
        config.mode === 'plain' ? name : `{rank|${index + 1}}  {name|${name.replace(/[{}|]/gu, '')}}`,
      rich: { rank: { color: theme.accent, fontWeight: 700 }, name: { color: theme.ink, fontSize: 10 } },
    } },
    grid: { ...plotGrid(false, true), right: 36 },
    series: [{ type: 'bar', data: rows.map(row => ({ name: label(row), value: measure(row) })), barMaxWidth: 20,
      itemStyle: { borderRadius: [0, 3, 3, 0] },
      label: { show: true, color: theme.ink, position: 'right', fontSize: 10 } }],
  }
}
