import { defineComponent } from '../../../registry/types'
import { THEME, tint } from '../../../registry/toolkit'
import { stringify } from '../../../../shared/transforms'

const emptySchema = { type: 'object', properties: {} } as const

export const sectionHeading = defineComponent({
  id: 'ui.section-heading', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '分区标题', en: 'Section heading' },
  description: { zh: '为画布里的一个区域设置可编辑的标题和副标题。', en: 'Adds an editable heading and subtitle to a canvas section.' },
  keywords: ['分区', '标题', '页面素材', 'section', 'heading'], variants: [], fields: [], dataOptional: true,
  propsSchema: { type: 'object', properties: {
    heading: { type: 'string', title: { zh: '标题', en: 'Heading' }, default: '经营概览', maxLength: 100 },
    subtitle: { type: 'string', title: { zh: '副标题', en: 'Subtitle' }, default: '月度趋势与目标达成', maxLength: 240 },
  } },
  styleSchema: emptySchema, events: [],
  sample: () => ({ rows: [], mapping: {} }),
  prepare: (_bound, config) => ({ heading: stringify(config['heading']), subtitle: stringify(config['subtitle']) }),
  render: ({ data, width, height }) => <div style={{ height, width, boxSizing: 'border-box', display: 'flex',
    alignItems: 'center', padding: '6px 12px', overflow: 'auto', color: THEME.title }}>
    <div style={{ borderInlineStart: `3px solid ${THEME.focus}`, paddingInlineStart: 10, minWidth: 0, overflowWrap: 'anywhere' }}>
      <div role="heading" aria-level={2} style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.35 }}>{data.heading}</div>
      {data.subtitle && <div style={{ marginTop: 3, color: THEME.textDim, fontSize: 12 }}>
        {data.subtitle}
      </div>}
    </div>
  </div>,
})

const statuses = [
  { key: 'normal', label: '正常', en: 'Normal', color: THEME.ok },
  { key: 'warning', label: '预警', en: 'Warning', color: THEME.warn },
  { key: 'abnormal', label: '异常', en: 'Abnormal', color: THEME.danger },
] as const

const materialStatusValue = (value: unknown) => stringify(value).normalize('NFKC').trim()

export const statusMarker = defineComponent({
  id: 'ui.status-marker', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '状态标记', en: 'Status markers' },
  description: { zh: '按绑定字段统计状态，每种状态同时显示名称和记录数。', en: 'Counts records by the bound status field and shows the label and count for each state.' },
  keywords: ['状态', '标记', '预警', '页面素材', 'status', 'badge'], variants: [],
  fields: [{ key: 'category', role: 'category', required: true, label: { zh: '状态字段', en: 'Status field' } }],
  propsSchema: { type: 'object', properties: {
    normal: { type: 'string', title: { zh: '正常对应值', en: 'Normal value' }, default: '正常', maxLength: 80 },
    warning: { type: 'string', title: { zh: '预警对应值', en: 'Warning value' }, default: '预警', maxLength: 80 },
    abnormal: { type: 'string', title: { zh: '异常对应值', en: 'Abnormal value' }, default: '异常', maxLength: 80 },
  } },
  styleSchema: emptySchema, events: [],
  sample: () => ({ rows: ['正常', '正常', '正常', '预警', '异常'].map(状态 => ({ 状态 })), mapping: { category: '状态' } }),
  prepare: ({ rows, mapping }, config) => {
    const aliases = new Map<string, typeof statuses[number]>()
    for (const status of statuses) {
      const value = materialStatusValue(config[status.key] ?? status.label)
      if (value && !aliases.has(value)) aliases.set(value, status)
    }
    const counts = new Map<string, { label: string; count: number; color: string }>()
    for (const row of mapping.category ? rows : []) {
      const value = materialStatusValue(row[mapping.category!]) || '未填写'
      const tone = aliases.get(value)
      const key = tone?.key ?? `other:${value}`
      const previous = counts.get(key)
      counts.set(key, { label: value, count: (previous?.count ?? 0) + 1, color: tone?.color ?? THEME.textDim })
    }
    return [...counts.entries()].map(([key, value]) => ({ key, ...value }))
  },
  render: ({ data, width, height }) => <div style={{ width, height, boxSizing: 'border-box', display: 'flex',
    alignContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 6, padding: '6px 12px', overflow: 'auto' }}>
    {data.length ? data.map(({ key, label, count, color }) => <span key={key} style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, padding: '3px 7px', borderRadius: 5,
      background: tint(color, 12), border: `1px solid ${tint(color, 35)}`, color: THEME.title, fontSize: 12,
    }}>
      <span aria-hidden="true" style={{ width: 6, height: 6, flex: 'none', borderRadius: '50%', background: color }} />
      <span title={label} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{count}</strong>
    </span>) : <span style={{ color: THEME.textDim, fontSize: 12 }}>选择状态字段</span>}
  </div>,
})
