import { ADVANCED_ECHARTS_CHARTS } from '../../../../shared/advancedEchartsCharts'
import { mapped, stringify, type BoundData } from '../../../../shared/transforms'
import type { LocalText, SchemaNode } from '../../../../shared/schema'
import { defineComponent, type DataFieldRole } from '../../../registry/types'
import { EChartsFrame } from './EChartsFrame'
import { chordOptions, datasetOptions, graphicOptions, matrixOptions, rangeOptions, richOptions, zoomOptions,
  type ChartRow } from './advancedCoreOptions'
import { glChartOption, type GLChartId } from './glOptions'
import type { ChartOptions } from './optionTypes'

type AdvancedId = keyof typeof ADVANCED_ECHARTS_CHARTS
type Field = DataFieldRole & { numeric?: true }
const local = (zh: string, en: string): LocalText => ({ zh, en })

function field(key: string, zh: string, en: string, role: DataFieldRole['role'], numeric?: true, required = true): Field {
  return { key, label: local(zh, en), role, numeric, required }
}

const category = field('category', '对象', 'Item', 'category')
const group = field('category', '分组', 'Group', 'category')
const value = field('value', '数值', 'Value', 'value', true)
const name = field('category', '名称', 'Name', 'label', undefined, false)
const x = field('x', 'X 轴数值', 'X value', 'value', true)
const y = field('y', 'Y 轴数值', 'Y value', 'value', true)
const lng = field('x', '经度', 'Longitude', 'value', true)
const lat = field('y', '纬度', 'Latitude', 'value', true)

const fieldProfiles = {
  values: [category, value],
  matrix: [group, field('series', '列类别', 'Column group', 'series'), value],
  edges: [field('category', '来源', 'Source', 'node'), field('relation', '目标', 'Target', 'relation'), value],
  xyz: [x, y, field('z', 'Z 轴数值', 'Z value', 'value', true), name],
  coordinates: [x, y, name],
  globe: [lng, lat, name],
  routes: [x, y, field('toX', '终点 X', 'End X', 'value', true), field('toY', '终点 Y', 'End Y', 'value', true), name],
  geoRoutes: [lng, lat, field('toX', '终点经度', 'End longitude', 'value', true), field('toY', '终点纬度', 'End latitude', 'value', true), name],
  vectors: [x, y, field('vx', 'X 方向速度', 'X velocity', 'value', true), field('vy', 'Y 方向速度', 'Y velocity', 'value', true)],
  regions: [field('category', '省级地区', 'Province', 'category'), value],
  intervals: [category, field('start', '起点', 'Start', 'value', true), field('end', '终点', 'End', 'value', true)],
} satisfies Record<string, Field[]>

function prepareRows(bound: BoundData, fields: Field[]): ChartRow[] {
  const output: ChartRow[] = []
  for (const input of bound.rows) {
    const row: ChartRow = {}
    let valid = true
    for (const { key, required, numeric } of fields) {
      const cell = mapped(input, bound.mapping, key)
      const string = stringify(cell).trim()
      const value = numeric ? Number(string) : string
      if (!string || (typeof value === 'number' && !Number.isFinite(value))) {
        if (required) { valid = false; break }
      } else row[key] = value
    }
    if (valid) output.push(row)
  }
  return output
}

const teams = ['华东', '华南', '华北', '西部']
const cities = [
  { category: '北京', x: 116.4, y: 39.9 }, { category: '上海', x: 121.47, y: 31.23 },
  { category: '广州', x: 113.26, y: 23.13 }, { category: '成都', x: 104.07, y: 30.67 },
  { category: '西安', x: 108.94, y: 34.34 }, { category: '昆明', x: 102.71, y: 25.04 },
]
const sequence = (length: number, create: (index: number) => ChartRow) => Array.from({ length }, (_, index) => create(index))
const periodRows = () => sequence(30, i => ({ category: `6/${i + 1}`, value: 38 + Math.round(i * 1.4 + Math.sin(i * 0.63) * 12) }))
const routes = (geographic: boolean) => geographic ? cities.slice(1).map(city => ({
  category: `${cities[0].category} → ${city.category}`, x: cities[0].x, y: cities[0].y, toX: city.x, toY: city.y,
})) : sequence(360, i => {
  const angle = i * 0.31
  const radius = 8 + i % 17
  return { x: Math.sin(angle) * radius, y: Math.cos(angle) * radius, toX: Math.sin(angle + 0.85) * radius,
    toY: Math.cos(angle + 0.85) * radius }
})

function exampleRows(id: AdvancedId): ChartRow[] {
  switch (id) {
    case 'chart.matrix':
    case 'chart.bar-3d': return sequence(20, i => ({ category: teams[i % 4], series: `第 ${Math.floor(i / 4) + 1} 周`, value: 16 + (i * 23 % 73) }))
    case 'chart.chord': return sequence(10, i => ({ category: teams[i % 4], relation: teams[(i + 1 + Math.floor(i / 4)) % 4], value: 8 + i * 5 % 31 }))
    case 'chart.graph-gl': return sequence(144, i => ({ category: `节点 ${i % 48 + 1}`, relation: `节点 ${(i + 1 + 5 * Math.floor(i / 48)) % 48 + 1}`, value: i % 8 + 1 }))
    case 'chart.globe': return [...cities, { category: '东京', x: 139.69, y: 35.69 },
      { category: '新加坡', x: 103.82, y: 1.35 }, { category: '悉尼', x: 151.21, y: -33.87 },
      { category: '巴黎', x: 2.35, y: 48.86 }, { category: '开罗', x: 31.24, y: 30.04 }]
    case 'chart.map-3d': return ['山东', '广东', '四川', '河南', '江苏', '上海', '浙江', '北京', '云南', '内蒙古'].map((category, i) => ({
      category, value: 14 + (i * 17) % 70,
    }))
    case 'chart.surface': return sequence(225, i => {
      const x = i % 15 - 7
      const y = Math.floor(i / 15) - 7
      return { x, y, z: 10 * Math.exp(-(x * x + y * y) / 30) + Math.cos(x / 2) * Math.sin(y / 2) * 2 }
    })
    case 'chart.line-3d': return sequence(92, i => ({ x: Math.sin(i / 7) * 16, y: Math.cos(i / 7) * 16, z: i / 4 }))
    case 'chart.scatter-3d': return sequence(90, i => ({ x: i % 15, y: i * 13 % 37, z: i * 29 % 41 }))
    case 'chart.scatter-gl': return sequence(2700, i => {
      const angle = i * 2.399963
      const radius = Math.sqrt((i % 910) / 910) * (2 + Math.sin(i * 31) ** 2 * 6)
      return { x: Math.cos(angle) * radius + (i % 3) * 6, y: Math.sin(angle) * radius + (i % 3) ** 2 }
    })
    case 'chart.lines-3d': return routes(true)
    case 'chart.lines-gl': return routes(false)
    case 'chart.flow-gl': return sequence(441, i => {
      const x = i % 21 - 10
      const y = Math.floor(i / 21) - 10
      return { x, y, vx: y / 7 + 0.3, vy: -x / 7 }
    })
    case 'chart.custom-range': return teams.map((category, i) => ({ category, start: 3 + i * 4, end: 14 + i * 7 }))
    case 'chart.data-zoom':
    case 'chart.graphic': return periodRows()
    default: return teams.map((category, i) => ({ category, value: [54, 79, 43, 67][i] }))
  }
}

const nativeOptions = {
  'chart.matrix': matrixOptions, 'chart.chord': chordOptions, 'chart.custom-range': rangeOptions,
  'chart.dataset': datasetOptions, 'chart.data-zoom': zoomOptions, 'chart.graphic': graphicOptions, 'chart.rich-text': richOptions,
} satisfies Partial<Record<AdvancedId, ChartOptions<ChartRow[]>>>

function mode(...modes: [string, string, string][]): SchemaNode {
  return { type: 'enum', title: local('展示形式', 'Display mode'), default: modes[0][0],
    options: modes.map(([value, zh, en]) => ({ value, label: local(zh, en) })) }
}
const chartProperties: Partial<Record<AdvancedId, Record<string, SchemaNode>>> = {
  'chart.matrix': { showLabels: { type: 'boolean', title: local('显示数值', 'Show values'), default: true,
    labels: { true: local('显示', 'Show'), false: local('隐藏', 'Hide') } } },
  'chart.dataset': { mode: mode(['desc', '数值降序', 'Descending'], ['asc', '数值升序', 'Ascending']) },
  'chart.data-zoom': { mode: mode(['slider', '滑条和图内缩放', 'Slider and inside'], ['inside', '图内缩放', 'Inside zoom']) },
  'chart.graphic': { target: { type: 'number', title: local('目标值', 'Target value'), default: 75 } },
  'chart.rich-text': { mode: mode(['rich', '富文本排行', 'Rich rank'], ['plain', '普通标签', 'Plain labels']) },
  'chart.bar-3d': { mode: mode(['lit', '立体光照', 'Lit'], ['flat', '纯色', 'Flat colors']) },
  'chart.surface': { mode: mode(['mesh', '网格曲面', 'Mesh surface'], ['solid', '平滑曲面', 'Smooth surface']) },
  'chart.map-3d': { mode: mode(['relief', '地形高度', 'Extruded map'], ['flat', '平面区域', 'Flat regions']) },
  'chart.scatter-3d': { mode: mode(['normal', '醒目点位', 'Large points'], ['compact', '紧凑点位', 'Small points']) },
  'chart.scatter-gl': { mode: mode(['normal', '常规点位', 'Standard points'], ['compact', '紧凑点位', 'Small points']) },
  'chart.globe': { mode: mode(['normal', '醒目点位', 'Large points'], ['compact', '紧凑点位', 'Small points']) },
  'chart.flow-gl': { mode: mode(['normal', '常规粒子', 'Standard density'], ['compact', '低密度粒子', 'Lower density']) },
}

export const advancedEChartsDefinitions = (Object.keys(ADVANCED_ECHARTS_CHARTS) as AdvancedId[]).map(id => {
  const info = ADVANCED_ECHARTS_CHARTS[id]
  const webgl = 'webgl' in info && info.webgl === true
  const fields = fieldProfiles[id === 'chart.globe' ? 'globe' : info.fields]
  const native = nativeOptions[id as keyof typeof nativeOptions]
  const options: ChartOptions<ChartRow[]> = (props, theme) => {
    if (!props.data.length) return
    const needle = Object.values(props.filter).find(value => typeof value === 'string' || typeof value === 'number')
    const scoped = needle === undefined ? props : { ...props, data: props.data.filter(row =>
      row.category == null || [row.category, row.series, row.relation].some(value => String(value) === String(needle))) }
    if (!scoped.data.length) return
    return native ? native(scoped, theme) : glChartOption(id as GLChartId, scoped, theme)
  }
  return defineComponent<ChartRow[]>({
    id, kind: 'chart', source: 'self', name: info.title, description: info.description,
    keywords: [id, info.title.zh, info.title.en, ...(webgl ? ['webgl', 'echarts-gl'] : ['echarts'])], version: '1.0.0',
    variants: [], fields: fields.map(({ numeric: _numeric, ...field }) => field),
    propsSchema: { type: 'object', title: local('图表设置', 'Chart settings'), properties: chartProperties[id] ?? {} },
    styleSchema: { type: 'object', title: local('图表样式', 'Chart style'), properties: {
      palette: { type: 'colors', title: local('配色', 'Palette'), default: [] },
    } },
    events: [
      { type: 'hover', label: local('悬停数据点', 'Hover data point'), payload: '{ category, series, value }' },
      { type: 'click', label: local('点击数据点', 'Click data point'), payload: '{ category, series, value }' },
      { type: 'selection', label: local('选中分类', 'Select category'), payload: '{ category, series, value }' },
    ],
    sample: () => ({ rows: exampleRows(id), mapping: Object.fromEntries(fields.map(({ key }) => [key, key])) }),
    prepare: bound => prepareRows(bound, fields),
    render: props => <EChartsFrame props={props} label={info.title.zh} options={options} webgl={webgl} />,
  })
})
