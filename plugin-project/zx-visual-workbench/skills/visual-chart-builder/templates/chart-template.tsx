import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber } from '../../../registry/toolkit'

interface TemplateData {
  categories: string[]
  values: number[]
}

function prepareTemplate(bound: BoundData, _config: Record<string, unknown>): TemplateData {
  const categories: string[] = []
  const values: number[] = []
  for (const row of bound.rows) {
    categories.push(String(row[bound.mapping.category ?? ''] ?? ''))
    values.push(Number(row[bound.mapping.value ?? '']) || 0)
  }
  return { categories, values }
}

export const templateChart = defineComponent<TemplateData>({
  id: 'chart.template',
  kind: 'chart',
  source: 'self',
  name: { zh: '模板图表', en: 'Template chart' },
  description: { zh: '组件模板：替换此描述。', en: 'Component template: replace this description.' },
  keywords: ['template'],
  version: '1.0.0',
  variants: [{ zh: '默认', en: 'Default' }],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showValues: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击', en: 'Click' }, payload: '{ category, value }' },
    { type: 'selection', label: { zh: '选中', en: 'Selection' }, payload: '{ category }' },
  ],
  sample: () => ({
    rows: [{ name: 'A', n: 10 }, { name: 'B', n: 20 }],
    mapping: { category: 'name', value: 'n' },
  }),
  prepare: prepareTemplate,
  render: ({ data, config, style, width, height, emit }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    return (
      <svg width={width} height={height} style={{ display: 'block' }}>
        {data.categories.map((category, index) => (
          <g key={category} onClick={() => emit('selection', { category })} style={{ cursor: 'pointer' }}>
            <text x={8} y={20 + index * 22} fill={THEME.text} fontSize={12}>{category}</text>
            <rect x={60} y={8 + index * 22} width={data.values[index] * 4} height={14} rx={3} fill={accent} />
            {config['showValues'] === true && (
              <text x={66 + data.values[index] * 4} y={20 + index * 22} fill={THEME.textDim} fontSize={11}>
                {formatNumber(data.values[index])}
              </text>
            )}
          </g>
        ))}
      </svg>
    )
  },
})
