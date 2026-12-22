import type { BoundData } from '../../../../shared/transforms'
import { defineComponent } from '../../../registry/types'
import { CartesianPlot, cartesianEvents, cartesianStyle, numericValue, type CartesianData, type CartesianPoint } from './cartesian'

function prepare({ rows, mapping }: BoundData): CartesianData {
  const categories: string[] = []
  const points: CartesianPoint[] = []
  let balance = 0
  for (const row of rows) {
    const label = String(row[mapping.category ?? ''] ?? '').trim()
    if (!label) continue
    const step = String(row[mapping.group ?? ''] ?? '').trim().toLowerCase()
    const amount = numericValue(row[mapping.value ?? ''])
    const total = step === 'total' || step === 'subtotal' || step === '合计' || step === '小计' || step === '期末'
    const start = step === 'start' || step === '期初'
    if (!total && amount === undefined) continue
    const base = start || total ? 0 : balance
    const next = total ? balance : base + (amount ?? 0)
    if (!Number.isFinite(next)) continue
    balance = next
    categories.push(label)
    points.push({ base, value: next, raw: total ? next : amount ?? 0,
      tone: start || total ? 'total' : (amount ?? 0) < 0 ? 'negative' : 'positive' })
  }
  return { categories, series: [{ name: '增减额或合计', kind: 'bar', axis: 'left', points }], layout: 'waterfall' }
}

export const waterfallChart = defineComponent<CartesianData>({
  id: 'chart.waterfall', kind: 'chart', source: 'self', version: '1.0.0',
  name: { zh: '瀑布图', en: 'Waterfall chart' },
  description: { zh: '按数据行顺序累计增加和减少，期初、小计和期末从零起绘。步骤类型可填 start、subtotal 或 total。',
    en: 'Accumulate positive and negative changes in row order. Use start, subtotal or total for bars that begin at zero.' },
  keywords: ['阶梯瀑布图', '增减', '利润桥', '差异', 'waterfall', 'variance bridge', 'contribution'],
  variants: [{ zh: '阶梯瀑布图', en: 'Stepped waterfall' }],
  fields: [
    { key: 'category', label: { zh: '步骤名称', en: 'Step label' }, role: 'category', required: true },
    { key: 'value', label: { zh: '增减数值', en: 'Change amount' }, role: 'value', required: true },
    { key: 'group', label: { zh: '步骤类型', en: 'Step type' }, role: 'group', required: false },
  ],
  propsSchema: { type: 'object', properties: {
    leftUnit: { type: 'string', title: { zh: '数值单位', en: 'Value unit' }, default: '' },
  } },
  styleSchema: cartesianStyle,
  events: cartesianEvents,
  sample: () => ({
    rows: [
      { 环节: '期初', 变动: 120, 类型: 'start' }, { 环节: '新增收入', 变动: 48 },
      { 环节: '渠道成本', 变动: -22 }, { 环节: '其他收入', 变动: 16 },
      { 环节: '运营费用', 变动: -13 }, { 环节: '期末', 类型: 'total' },
    ],
    mapping: { category: '环节', value: '变动', group: '类型' },
  }),
  prepare,
  render: CartesianPlot,
})
