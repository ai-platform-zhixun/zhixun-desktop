import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface TemplateData {
  rows: { label: string; value: string }[]
}

function prepareTemplate(bound: BoundData, _config: Record<string, unknown>): TemplateData {
  return {
    rows: bound.rows.map(row => ({
      label: String(row[bound.mapping.label ?? ''] ?? ''),
      value: String(row[bound.mapping.value ?? ''] ?? ''),
    })),
  }
}

export const templateUi = defineComponent<TemplateData>({
  id: 'ui.template',
  kind: 'ui',
  source: 'self',
  name: { zh: '模板组件', en: 'Template component' },
  description: { zh: '组件模板：替换此描述。', en: 'Component template: replace this description.' },
  keywords: ['template'],
  version: '1.0.0',
  variants: [{ zh: '默认', en: 'Default' }],
  fields: [
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showValue: { type: 'boolean', title: { zh: '显示值', en: 'Show value' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击', en: 'Click' }, payload: '{ label }' },
  ],
  sample: () => ({
    rows: [{ name: '示例', n: '1' }],
    mapping: { label: 'name', value: 'n' },
  }),
  prepare: prepareTemplate,
  render: ({ data, config, style, emit }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 10 }}>
      {data.rows.map(row => (
        <div
          key={row.label}
          onClick={() => emit('click', { label: row.label })}
          style={{ display: 'flex', justifyContent: 'space-between', color: THEME.text, fontSize: 12, cursor: 'pointer' }}
        >
          <span>{row.label}</span>
          {config['showValue'] !== false && <span style={{ color: String(style['accent'] ?? THEME.accent) }}>{row.value}</span>}
        </div>
      ))}
    </div>
  ),
})
