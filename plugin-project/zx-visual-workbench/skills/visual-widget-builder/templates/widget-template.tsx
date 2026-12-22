import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { metricCard } from '../../ui/metricCard'

interface WidgetTemplateData {
  title: string
  metrics: { label: string; value: number }[]
}

function prepareWidget(bound: BoundData, _config: Record<string, unknown>): WidgetTemplateData {
  return {
    title: String(bound.rows[0]?.[bound.mapping.label ?? ''] ?? ''),
    metrics: bound.rows.map(row => ({
      label: String(row[bound.mapping.category ?? ''] ?? ''),
      value: Number(row[bound.mapping.value ?? '']) || 0,
    })),
  }
}

export const templateWidget = defineComponent<WidgetTemplateData>({
  id: 'widget.template',
  kind: 'widget',
  source: 'self',
  name: { zh: '模板业务控件', en: 'Template widget' },
  description: { zh: '业务控件模板：组合 metric-card，替换此描述。', en: 'Widget template composing metric-card.' },
  keywords: ['template'],
  version: '1.0.0',
  variants: [{ zh: '默认', en: 'Default' }],
  fields: [
    { key: 'label', label: { zh: '标题字段', en: 'Title field' }, role: 'label', required: true },
    { key: 'category', label: { zh: '指标名字段', en: 'Metric field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '指标值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      columns: { type: 'number', title: { zh: '每行指标数', en: 'Metrics per row' }, default: 3, min: 1, max: 6 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
    },
  },
  events: [
    { type: 'selection', label: { zh: '选中指标', en: 'Metric selection' }, payload: '{ label, value }' },
    { type: 'filter', label: { zh: '指标筛选', en: 'Metric filter' }, payload: '{ field, value }' },
  ],
  sample: () => ({
    rows: [
      { name: '团队绩效', metric: '目标达成', n: 92 },
      { name: '团队绩效', metric: '项目交付', n: 86 },
    ],
    mapping: { label: 'name', category: 'metric', value: 'n' },
  }),
  prepare: prepareWidget,
  render: ({ data, config, style, width, emit, filter, clearFilter }) => {
    const columns = typeof config['columns'] === 'number' ? config['columns'] : 3
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, width: '100%', boxSizing: 'border-box' }}>
        <div style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>{data.title}</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 8 }}>
          {data.metrics.map(metric => (
            <div key={metric.label} style={{ border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.bg }}>
              {metricCard.render({
                data: { value: metric.value, label: metric.label, unit: '%' },
                config: { clickable: true },
                style: { accent: String(style['accent'] ?? THEME.accent), valueSize: 20 },
                width, height: 68, emit, filter, clearFilter,
              })}
            </div>
          ))}
        </div>
      </div>
    )
  },
})
