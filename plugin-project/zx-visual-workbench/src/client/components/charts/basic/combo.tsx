import type { BoundData } from '../../../../shared/transforms'
import { defineComponent } from '../../../registry/types'
import { CartesianPlot, cartesianEvents, cartesianStyle, numericValue, type CartesianData } from './cartesian'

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
  const makeSeries = (name: string, kind: 'bar' | 'line', axis: 'left' | 'right'): CartesianData['series'][number] => {
    const average = kind === 'bar' ? config['barAggregation'] === 'avg' : config['lineAggregation'] !== 'sum'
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
  return {
    categories: [...categoryRows.keys()],
    series: [
      ...barColumns.map(name => makeSeries(name, 'bar', 'left')),
      ...lineColumns.map(name => makeSeries(name, 'line', config['mode'] === 'shared' ? 'left' : 'right')),
    ],
  }
}

export const comboChart = defineComponent<CartesianData>({
  id: 'chart.combo', kind: 'chart', source: 'self', version: '1.0.0',
  name: { zh: '柱线组合图', en: 'Bar and line chart' },
  description: { zh: '在同一分类轴上比较柱形和折线。支持分组柱、单轴和双轴。同类记录默认对柱形求和、对折线取平均。',
    en: 'Compare bars and lines on one category axis with grouped bars and shared or separate scales. Repeated categories default to bar sums and line means.' },
  keywords: ['组合图', '柱线', '柱状图&折线图', '双轴', 'combo', 'bar and line', 'dual axis'],
  variants: [{ zh: '双轴柱线图', en: 'Dual-axis combo' }, { zh: '单轴柱线图', en: 'Shared-axis combo' }],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category' }, role: 'category', required: true },
    { key: 'value', label: { zh: '柱形数值字段', en: 'Bar measures' }, role: 'value', required: true, multiple: true },
    { key: 'lineValue', label: { zh: '折线数值字段', en: 'Line measures' }, role: 'value', required: true, multiple: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: { type: 'enum', title: { zh: '纵轴', en: 'Value axes' }, default: 'dual', options: [
        { value: 'dual', label: { zh: '柱线双轴', en: 'Two value axes' } },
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
  sample: () => ({
    rows: [
      { 月份: '一月', 收入: 126, 毛利率: 18 }, { 月份: '二月', 收入: 143, 毛利率: 21 },
      { 月份: '三月', 收入: 162, 毛利率: 19 }, { 月份: '四月', 收入: 151, 毛利率: 24 },
      { 月份: '五月', 收入: 176, 毛利率: 26 }, { 月份: '六月', 收入: 189, 毛利率: 25 },
    ],
    mapping: { category: '月份', value: '收入', lineValue: '毛利率' },
  }),
  prepare,
  render: CartesianPlot,
})
