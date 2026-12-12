import { referenceGuideProperties } from '../referenceGuides'
import type { BoundData } from '../../../../shared/transforms'
import { defineComponent, type ComponentDefinition } from '../../../registry/types'
import { CartesianPlot, cartesianEvents, cartesianStyle, numericValue, type CartesianData } from './cartesian'

type Series = CartesianData['series'][number]

export const comboPreviewMeasures = ['实际', '目标', '同期'] as const
export const comboPreviewKinds = ['bar', 'line', 'area', 'scatter'] as const
export type ComboPreviewSeries = Pick<Series, 'name' | 'kind' | 'axis'>
export const defaultComboPreviewSeries: ComboPreviewSeries[] = [
  { name: comboPreviewMeasures[0], kind: 'bar', axis: 'left' },
  { name: comboPreviewMeasures[1], kind: 'line', axis: 'left' },
  { name: comboPreviewMeasures[2], kind: 'scatter', axis: 'left' },
]

function prepare(bound: BoundData, config: Record<string, unknown>): CartesianData {
  const { rows, mapping } = bound
  const fields = new Set(rows.flatMap(row => Object.keys(row)))
  const categoryField = mapping.category
  if (categoryField === undefined) return { categories: [], series: [] }
  const columns = (field: string | undefined) => !field ? [] : fields.has(field) ? [field]
    : [...new Set(field.split(/[,，、;；]/u).map(name => name.trim()).filter(name => fields.has(name)))]
  const barColumns = columns(mapping.value)
  const lineColumns = columns(mapping.lineValue)
  const categoryRows = new Map<string, Record<string, unknown>[]>()
  for (const row of rows) {
    const name = String(row[categoryField] ?? '').trim()
    if (name === '') continue
    const group = categoryRows.get(name)
    if (group) group.push(row)
    else categoryRows.set(name, [row])
  }
  const records = [...categoryRows.values()]
  const categories = [...categoryRows.keys()]
  const makeSeries = (name: string, kind: Series['kind'], axis: Series['axis'], average: boolean): Series => {
    return {
      name, kind, axis,
      points: records.map(group => {
        const values = group.flatMap(row => {
          const value = numericValue(row[name])
          return value === undefined ? [] : [value]
        })
        if (values.length === 0) return null
        const divisor = average ? values.length : 1
        const value = values.reduce((sum, point) => sum + point / divisor, 0)
        return Number.isFinite(value) ? { value } : null
      }),
    }
  }
  if (config['composition'] === 'pareto') {
    const field = barColumns[0]
    if (field === undefined || barColumns.length !== 1 || rows.some(row => (numericValue(row[field]) ?? 0) < 0)) return emptyPareto()
    return pareto(categories, makeSeries(field, 'bar', 'left', false))
  }
  const preview = config['comboPreviewSeries']
  if (config['composition'] === 'custom' && Array.isArray(preview)) {
    const series = preview.flatMap((entry: unknown) => {
      if (typeof entry !== 'object' || entry === null || !('name' in entry) || !('kind' in entry) || !('axis' in entry)) return []
      const { name, kind, axis } = entry
      if (typeof name !== 'string' || !barColumns.includes(name) || (axis !== 'left' && axis !== 'right')) return []
      switch (kind) {
        case 'bar': case 'line': case 'area': case 'scatter': return [makeSeries(name, kind, axis, false)]
        default: return []
      }
    })
    return { categories, series }
  }
  const baseKind = config['composition'] === 'area-line' ? 'area' : 'bar'
  const overlayKind = config['composition'] === 'bar-scatter' ? 'scatter' : 'line'
  const bars = barColumns.map(name => makeSeries(name, baseKind, 'left', config['barAggregation'] === 'avg'))
  const stackBars = config['composition'] === 'stacked-line'
  if (stackBars) addBarBaselines(bars, categories.length)
  return {
    categories,
    stackBars,
    series: [
      ...bars,
      ...lineColumns.map(name => makeSeries(name, overlayKind, config['mode'] === 'shared' ? 'left' : 'right', config['lineAggregation'] !== 'sum')),
    ],
  }
}

function addBarBaselines(bars: CartesianData['series'], count: number): void {
  for (let index = 0; index < count; index++) {
    let positive = 0
    let negative = 0
    for (const bar of bars) {
      const point = bar.points[index]
      if (!point) continue
      const base = point.value < 0 ? negative : positive
      const end = base + point.value
      bar.points[index] = Number.isFinite(end) ? { base, value: end, raw: point.value } : null
      if (!Number.isFinite(end)) continue
      if (point.value < 0) negative = end
      else positive = end
    }
  }
}

function emptyPareto(): CartesianData {
  return { categories: [], series: [], message: '帕累托图需绑定一个非负数值字段，且合计大于 0。' }
}

function pareto(categories: string[], measures: CartesianData['series'][number]): CartesianData {
  const ranked = categories.flatMap((category, index) => {
    const point = measures.points[index]
    return point ? [{ category, point }] : []
  }).sort((left, right) => right.point.value - left.point.value)
  const largest = ranked[0]?.point.value ?? 0
  if (largest <= 0) return emptyPareto()
  const total = ranked.reduce((sum, item) => sum + item.point.value / largest, 0)
  let cumulative = 0
  return {
    categories: ranked.map(item => item.category),
    rightPercent: true,
    series: [
      { ...measures, points: ranked.map(item => item.point) },
      { name: '累计占比', kind: 'line', axis: 'right', points: ranked.map((item, index) => {
        cumulative += item.point.value / largest
        return { value: index === ranked.length - 1 ? 100 : cumulative / total * 100 }
      }) },
    ],
  }
}

export function comboChartSample(composition?: unknown): ReturnType<ComponentDefinition<CartesianData>['sample']> {
  if (composition === 'area-line' || composition === 'bar-scatter' || composition === 'custom') {
    const [actual, target, prior] = comboPreviewMeasures
    return {
      rows: [
        ['一月', 126, 135, 108], ['二月', 143, 138, 126], ['三月', 137, 142, 117],
        ['四月', 162, 149, 128], ['五月', 156, 155, 141], ['六月', 189, 163, 148],
      ].map(([month, realized, goal, previous]) => ({ 月份: month, [actual]: realized, [target]: goal, [prior]: previous })),
      mapping: { category: '月份', value: composition === 'custom' ? comboPreviewMeasures.join(',') : actual, lineValue: target },
    }
  }
  if (composition === 'pareto') return {
    rows: [
      { 缺陷: '外观', 数量: 13 }, { 缺陷: '包装', 数量: 9 }, { 缺陷: '尺寸', 数量: 32 },
      { 缺陷: '装配', 数量: 22 }, { 缺陷: '其他', 数量: 4 },
    ],
    mapping: { category: '缺陷', value: '数量' },
  }
  if (composition === 'stacked-line') return {
    rows: [
      { 月份: '一月', 直营: 65, 渠道: 46, 达成率: 72 }, { 月份: '二月', 直营: 58, 渠道: 57, 达成率: 78 },
      { 月份: '三月', 直营: 88, 渠道: 71, 达成率: 90 }, { 月份: '四月', 直营: 76, 渠道: 75, 达成率: 86 },
      { 月份: '五月', 直营: 97, 渠道: 83, 达成率: 96 }, { 月份: '六月', 直营: 108, 渠道: 90, 达成率: 101 },
    ],
    mapping: { category: '月份', value: '直营,渠道', lineValue: '达成率' },
  }
  return {
    rows: [
      { 月份: '一月', 收入: 126, 毛利率: 18 }, { 月份: '二月', 收入: 143, 毛利率: 21 },
      { 月份: '三月', 收入: 162, 毛利率: 19 }, { 月份: '四月', 收入: 151, 毛利率: 24 },
      { 月份: '五月', 收入: 176, 毛利率: 26 }, { 月份: '六月', 收入: 189, 毛利率: 25 },
    ],
    mapping: { category: '月份', value: '收入', lineValue: '毛利率' },
  }
}

export const comboChart = defineComponent<CartesianData>({
  id: 'chart.combo', kind: 'chart', source: 'self', version: '1.1.0',
  name: { zh: '组合图', en: 'Combination chart' },
  description: { zh: '在同一张图里组合柱形、折线、面积或散点。帕累托图按数值降序排列并自动计算累计占比。',
    en: 'Combine bars, lines, areas, or points on one chart. Pareto ranks values and calculates their cumulative share.' },
  keywords: ['组合图', '柱线', '柱状图&折线图', '双轴', '堆叠柱', '面积线', '柱散点', '帕累托', '排列图', 'combo', 'bar and line', 'dual axis', 'pareto'],
  variants: [{ zh: '柱线组合图', en: 'Bar and line' }, { zh: '堆叠柱＋折线', en: 'Stacked bars and line' },
    { zh: '面积＋折线', en: 'Area and line' }, { zh: '柱形＋散点', en: 'Bars and points' }, { zh: '帕累托图', en: 'Pareto chart' }],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category' }, role: 'category', required: true },
    { key: 'value', label: { zh: '主系列数值字段', en: 'Primary measures' }, role: 'value', required: true, multiple: true },
    { key: 'lineValue', label: { zh: '叠加系列数值字段（帕累托图自动计算）', en: 'Overlay measures (computed for Pareto)' }, role: 'value', required: false, multiple: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      ...referenceGuideProperties,
      composition: { type: 'enum', title: { zh: '组合类型', en: 'Combination type' }, default: 'bar-line', options: [
        { value: 'bar-line', label: { zh: '柱线组合图', en: 'Bar and line' } },
        { value: 'stacked-line', label: { zh: '堆叠柱＋折线', en: 'Stacked bars and line' } },
        { value: 'area-line', label: { zh: '面积＋折线', en: 'Area and line' } },
        { value: 'bar-scatter', label: { zh: '柱形＋散点', en: 'Bars and points' } },
        { value: 'pareto', label: { zh: '帕累托图', en: 'Pareto chart' } },
        { value: 'custom', label: { zh: '自定义组合', en: 'Custom combination' } },
      ] },
      mode: { type: 'enum', title: { zh: '纵轴', en: 'Value axes' }, default: 'dual', options: [
        { value: 'dual', label: { zh: '双纵轴', en: 'Two value axes' } },
        { value: 'shared', label: { zh: '共用纵轴', en: 'Shared value axis' } },
      ] },
      leftUnit: { type: 'string', title: { zh: '左轴单位', en: 'Left axis unit' }, default: '' },
      rightUnit: { type: 'string', title: { zh: '右轴单位', en: 'Right axis unit' }, default: '' },
      barAggregation: { type: 'enum', title: { zh: '同类柱形计算', en: 'Group bar measures by' }, default: 'sum', options: [
        { value: 'sum', label: { zh: '求和', en: 'Sum' } }, { value: 'avg', label: { zh: '平均', en: 'Mean' } },
      ] },
      lineAggregation: { type: 'enum', title: { zh: '同类折线计算', en: 'Group line measures by' }, default: 'avg', options: [
        { value: 'sum', label: { zh: '求和', en: 'Sum' } }, { value: 'avg', label: { zh: '平均', en: 'Mean' } },
      ] },
    },
  },
  styleSchema: cartesianStyle,
  events: cartesianEvents,
  sample: comboChartSample,
  prepare,
  render: CartesianPlot,
})
