import type { BoundData } from '../../../../shared/transforms'
import { defineComponent } from '../../../registry/types'
import { CartesianPlot, cartesianEvents, cartesianStyle, numericValue, type CartesianData } from '../basic/cartesian'

function prepare({ rows, mapping }: BoundData, config: Record<string, unknown>): CartesianData {
  const values: number[] = []
  let min = Infinity
  let max = -Infinity
  for (const row of rows) {
    const value = numericValue(row[mapping.value ?? ''])
    if (value === undefined) continue
    values.push(value)
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  if (values.length === 0) return { categories: [], series: [], layout: 'histogram' }
  const count = min === max ? 1 : Math.max(2, Math.min(40, Math.round(numericValue(config['binCount']) ?? 8)))
  const span = max / 2 - min / 2
  const counts = Array<number>(count).fill(0)
  for (const value of values) {
    const index = span === 0 ? 0 : Math.min(count - 1, Math.max(0, Math.floor(((value / 2 - min / 2) / span) * count)))
    counts[index]++
  }
  const edge = (index: number) => min * (1 - index / count) + max * (index / count)
  const edgeLabel = (value: number) => Number(value.toPrecision(9)).toString()
  const categories = min === max ? [edgeLabel(min)] : counts.map((_, index) =>
    `[${edgeLabel(edge(index))}, ${edgeLabel(edge(index + 1))}${index === count - 1 ? ']' : ')'}`)
  return { categories, layout: 'histogram', series: [{
    name: '样本数', kind: 'bar', axis: 'left', points: counts.map(value => ({ value })),
  }] }
}

export const histogramChart = defineComponent<CartesianData>({
  id: 'chart.histogram', kind: 'chart', source: 'self', version: '1.0.0',
  name: { zh: '直方图', en: 'Histogram' },
  description: { zh: '把原始数值按等宽区间分组，每根柱显示该区间的样本数。右端点包含在最后一个区间。',
    en: 'Count raw observations in equal-width bins. The last bin includes its upper boundary.' },
  keywords: ['直方', '频数', '分箱', '分布', 'histogram', 'bins', 'frequency'],
  variants: [{ zh: '频数直方图', en: 'Frequency histogram' }],
  fields: [{ key: 'value', label: { zh: '原始数值', en: 'Observations' }, role: 'value', required: true }],
  propsSchema: { type: 'object', properties: {
    binCount: { type: 'number', title: { zh: '区间数', en: 'Number of bins' }, default: 8, min: 2, max: 40, step: 1 },
  } },
  styleSchema: cartesianStyle,
  events: [],
  sample: () => ({
    rows: [26, 29, 31, 34, 34, 38, 39, 39, 40, 41, 41, 42, 44, 44, 44, 46, 47, 47, 49, 50, 50, 51, 53, 54, 56, 58, 60, 64]
      .map(耗时 => ({ 耗时 })),
    mapping: { value: '耗时' },
  }),
  prepare,
  render: CartesianPlot,
})
