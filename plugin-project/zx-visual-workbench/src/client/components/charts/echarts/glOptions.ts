import type { EChartsOption } from 'echarts'
import type { ComponentRenderProps } from '../../../registry/types'
import { geographicProvinceMap } from './specialOptions'
import { plotGrid, valueAxis, type ChartTheme } from './optionTypes'
import { weightedNetwork, type ChartRow } from './advancedCoreOptions'

type GLOptions = (props: ComponentRenderProps<ChartRow[]>, theme: ChartTheme) => Record<string, unknown>
const point = (row: ChartRow) => [Number(row.x), Number(row.y), Number(row.z ?? 0)]
const coordinatePair = (row: ChartRow) => [[Number(row.x), Number(row.y)], [Number(row.toX), Number(row.toY)]]
const seriesPoint = (row: ChartRow) => ({ name: String(row.category ?? ''), value: point(row) })

function viewControl(thumbnail: boolean | undefined, distance = 145) {
  return { distance, autoRotate: false, rotateSensitivity: thumbnail ? 0 : 1,
    zoomSensitivity: thumbnail ? 0 : 1, panSensitivity: thumbnail ? 0 : 1 }
}

function axis3D(theme: ChartTheme, categories?: string[]) {
  return {
    ...(categories ? { type: 'category', data: categories } : { type: 'value' }),
    axisLine: { lineStyle: { color: theme.muted } }, axisLabel: { textStyle: { color: theme.ink, fontSize: 10 } },
    splitLine: { lineStyle: { color: theme.grid } }, splitArea: { show: false },
  }
}

function grid3D(thumbnail: boolean | undefined) {
  return { boxWidth: 100, boxDepth: 90, boxHeight: 52, viewControl: viewControl(thumbnail),
    light: { main: { intensity: 1.2, alpha: 35, beta: 50 }, ambient: { intensity: 0.46 } } }
}

function spatialAxes(theme: ChartTheme, thumbnail: boolean | undefined) {
  return { grid3D: grid3D(thumbnail), xAxis3D: axis3D(theme), yAxis3D: axis3D(theme), zAxis3D: axis3D(theme) }
}

const textures = new Map<string, HTMLCanvasElement>()
function graticule(theme: ChartTheme): HTMLCanvasElement | undefined {
  const key = theme.surface + theme.muted
  if (textures.has(key)) return textures.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = theme.surface
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = theme.muted
  context.globalAlpha = 0.32
  context.beginPath()
  for (let i = 0; i < 24; i++) {
    const x = canvas.width * i / 24
    context.moveTo(x, 0)
    context.lineTo(x, canvas.height)
  }
  for (let i = 1; i < 12; i++) {
    const y = canvas.height * i / 12
    context.moveTo(0, y)
    context.lineTo(canvas.width, y)
  }
  context.stroke()
  if (textures.size >= 8) textures.clear()
  textures.set(key, canvas)
  return canvas
}

const globe: GLOptions = ({ data, config, thumbnail }, theme) => ({
  globe: { baseTexture: graticule(theme), shading: 'color',
    viewControl: { ...viewControl(thumbnail, 193), targetCoord: [Number(data[0].x), Number(data[0].y)] },
    environment: 'none', atmosphere: { show: false }, layers: [] },
  series: [{ type: 'scatter3D', coordinateSystem: 'globe', data: data.map(seriesPoint),
    symbolSize: config.mode === 'compact' ? 5 : 10, itemStyle: { color: theme.color(0), opacity: 1 },
    label: { show: !thumbnail, textStyle: { color: theme.ink, fontSize: 10 } } }],
})

const bar3D: GLOptions = ({ data, config, thumbnail }, theme) => {
  const columns = [...new Set(data.map(row => row.series))]
  const rows = [...new Set(data.map(row => row.category))]
  return { grid3D: grid3D(thumbnail), xAxis3D: axis3D(theme, columns.map(String)),
    yAxis3D: axis3D(theme, rows.map(String)), zAxis3D: axis3D(theme),
    series: [{ type: 'bar3D', shading: config.mode === 'flat' ? 'color' : 'lambert', bevelSize: 0.15,
      data: data.map(row => ({ name: String(row.category), value: [row.series, row.category, row.value],
        itemStyle: { color: theme.color(columns.indexOf(row.series)) } })) }] }
}

const scatter3D: GLOptions = ({ data, config, thumbnail }, theme) => ({
  ...spatialAxes(theme, thumbnail),
  series: [{ type: 'scatter3D', coordinateSystem: 'cartesian3D', data: data.map(seriesPoint),
    symbolSize: config.mode === 'compact' ? 5 : 9, itemStyle: { color: theme.color(0), opacity: 0.86 } }],
})

const surface: GLOptions = ({ data, config, thumbnail }, theme) => {
  const points = data.map(point).sort((a, b) => a[1] - b[1] || a[0] - b[0])
  const xCount = new Set(points.map(item => item[0])).size
  const yCount = new Set(points.map(item => item[1])).size
  const unique = new Set(points.map(item => JSON.stringify(item.slice(0, 2))))
  if (xCount < 2 || yCount < 2 || points.length !== xCount * yCount || points.length !== unique.size) return {}
  return { ...spatialAxes(theme, thumbnail), series: [{
    type: 'surface', data: points, shading: 'lambert', dataShape: [yCount, xCount],
    wireframe: { show: config.mode !== 'solid', lineStyle: { color: theme.grid, width: 1 } },
    itemStyle: { color: theme.color(0) },
  }] }
}

const map3D: GLOptions = ({ data, config, thumbnail }, theme) => {
  const max = data.reduce((result, row) => Math.max(result, Number(row.value)), 1)
  return { visualMap: { show: !thumbnail, min: 0, max, calculable: false, bottom: 4, left: 4,
    textStyle: { color: theme.ink }, inRange: { color: [theme.surface, theme.color(0)] } },
    series: [{ type: 'map3D', map: geographicProvinceMap(), boxHeight: config.mode === 'flat' ? 0.4 : 10,
      shading: 'lambert', viewControl: viewControl(thumbnail, 122), itemStyle: { color: theme.surface, borderColor: theme.grid, borderWidth: 1 },
      label: { show: false }, emphasis: { label: { show: !thumbnail, textStyle: { color: theme.ink } } },
      data: data.map(row => ({ name: String(row.category).replace(/(?:省|市)$/u, ''), value: Number(row.value) })) }] }
}

const lines3D: GLOptions = ({ data, thumbnail }, theme) => ({
  geo3D: { map: geographicProvinceMap(), regionHeight: 1, shading: 'color',
    itemStyle: { color: theme.surface, borderColor: theme.muted, borderWidth: 0.7 }, viewControl: viewControl(thumbnail, 120) },
  series: [{ type: 'lines3D', coordinateSystem: 'geo3D', effect: { show: false },
    lineStyle: { color: theme.color(1), width: 2.2, opacity: 0.9 },
    data: data.map(row => ({ name: String(row.category), coords: coordinatePair(row) })) }],
})

const line3D: GLOptions = ({ data, thumbnail }, theme) => ({
  ...spatialAxes(theme, thumbnail),
  series: [{ type: 'line3D', coordinateSystem: 'cartesian3D', data: data.map(seriesPoint),
    lineStyle: { color: theme.color(0), width: 4, opacity: 0.9 } }],
})

function flatAxes(theme: ChartTheme) {
  return { grid: plotGrid(false), xAxis: { ...valueAxis(theme), scale: true }, yAxis: { ...valueAxis(theme), scale: true } }
}

const scatterGL: GLOptions = ({ data, config }, theme) => ({
  ...flatAxes(theme),
  series: [{ type: 'scatterGL', coordinateSystem: 'cartesian2d', data: data.map(seriesPoint),
    symbolSize: config.mode === 'compact' ? 3 : 5, itemStyle: { color: theme.color(0), opacity: 0.67 } }],
})

const linesGL: GLOptions = ({ data }, theme) => {
  const options = flatAxes(theme)
  const coords = data.map(coordinatePair)
  const bounds = (dimension: number) => {
    const values = coords.flatMap(pair => pair.map(point => point[dimension]))
    const min = values.reduce((result, value) => Math.min(result, value), Infinity)
    const max = values.reduce((result, value) => Math.max(result, value), -Infinity)
    const gap = Math.max(0.1, (max - min) * 0.06)
    return { min: min - gap, max: max + gap }
  }
  return { ...options, xAxis: { ...options.xAxis, ...bounds(0) }, yAxis: { ...options.yAxis, ...bounds(1) },
    series: [{ type: 'linesGL', coordinateSystem: 'cartesian2d', blendMode: 'source-over',
      lineStyle: { color: theme.color(0), width: 1, opacity: 0.46 }, data: coords.map(pair => ({ coords: pair })) }] }
}

const flowGL: GLOptions = ({ data, config, thumbnail }, theme) => ({
  ...flatAxes(theme),
  series: [{ type: 'flowGL', coordinateSystem: 'cartesian2d',
    data: data.map(row => [row.x, row.y, row.vx, row.vy]),
    particleDensity: thumbnail ? 32 : config.mode === 'compact' ? 56 : 96, particleSpeed: 0.85,
    particleSize: 2, particleTrail: 2, itemStyle: { color: theme.color(0), opacity: 0.86 } }],
})

const graphGL: GLOptions = ({ data, thumbnail }, theme) => {
  const { nodes, links } = weightedNetwork(data, theme)
  return { series: [{ type: 'graphGL', layout: 'forceAtlas2', roam: !thumbnail,
    data: nodes.map((node, i) => ({ ...node, x: Math.cos(i * 2.39996) * Math.sqrt(i + 1) * 8,
      y: Math.sin(i * 2.39996) * Math.sqrt(i + 1) * 8, symbolSize: Math.min(16, 4 + Math.sqrt(node.value)) })),
    links, lineStyle: { color: theme.muted, opacity: 0.32, width: 1 },
    forceAtlas2: { GPU: false, steps: 4, maxSteps: 140, gravity: 1, scaling: 1.5 },
  }] }
}

const glOptions = {
  'chart.globe': globe, 'chart.bar-3d': bar3D, 'chart.scatter-3d': scatter3D,
  'chart.surface': surface, 'chart.map-3d': map3D, 'chart.lines-3d': lines3D, 'chart.line-3d': line3D,
  'chart.scatter-gl': scatterGL, 'chart.lines-gl': linesGL, 'chart.flow-gl': flowGL, 'chart.graph-gl': graphGL,
} satisfies Record<string, GLOptions>
export type GLChartId = keyof typeof glOptions

// The optional ECharts GL package does not publish TypeScript option declarations.
export function glChartOption(id: GLChartId, props: ComponentRenderProps<ChartRow[]>, theme: ChartTheme): EChartsOption | undefined {
  const option = glOptions[id](props, theme)
  return Object.keys(option).length ? option as EChartsOption : undefined
}
