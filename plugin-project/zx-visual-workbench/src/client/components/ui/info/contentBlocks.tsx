import { defineComponent } from '../../../registry/types'
import { THEME } from '../../../registry/toolkit'
import { aggregateValues, stringify } from '../../../../shared/transforms'
import type { SchemaNode } from '../../../../shared/schema'

const bodyStyle = {
  width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto', padding: '10px 12px',
  color: THEME.text, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
} as const
const fontStyle: SchemaNode = { type: 'object', properties: {
  fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, min: 10, max: 64, default: 16 },
  color: { type: 'color', title: { zh: '颜色', en: 'Color' }, default: THEME.title },
} }

export const textBlock = defineComponent<{ metric?: number }>({
  id: 'ui.text-block', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '文字信息块', en: 'Text block' },
  description: { zh: '可编辑说明、AI 总结或动态指标。用 {{value}} 引用已绑定指标，并记录依据。', en: 'Editable notes, AI summaries, and live metrics using {{value}} with a source caption.' },
  keywords: ['文字', '标题', '总结', '口径', 'text', 'summary', 'caption'],
  dataOptional: true,
  variants: [{ zh: '文字说明', en: 'Notes' }, { zh: '动态指标', en: 'Live metric' }],
  fields: [{ key: 'value', role: 'value', required: false, label: { zh: '引用指标', en: 'Referenced metric' } }],
  propsSchema: { type: 'object', properties: {
    text: { type: 'string', title: { zh: '文字内容', en: 'Text' }, multiline: true, maxLength: 10000, default: '输入标题、说明或分析结论。' },
    evidence: { type: 'string', title: { zh: '依据与来源', en: 'Evidence and source' }, multiline: true, maxLength: 2000, default: '' },
    aggregation: { type: 'enum', title: { zh: '指标统计', en: 'Metric aggregation' }, default: 'sum', options: [
      { value: 'sum', label: { zh: '求和', en: 'Sum' } }, { value: 'countDistinct', label: { zh: '去重计数', en: 'Distinct count' } },
      { value: 'count', label: { zh: '行数', en: 'Row count' } }, { value: 'avg', label: { zh: '平均', en: 'Average' } },
    ] },
    stale: { type: 'boolean', title: { zh: '总结待刷新', en: 'Summary needs refresh' }, default: false },
  } },
  styleSchema: fontStyle, events: [],
  sample: () => ({ rows: [{ amount: 128 }], mapping: { value: 'amount' } }),
  prepare: ({ rows, mapping }, config) => {
    if (!mapping.value) return {}
    const op = config.aggregation
    return { metric: rows.length === 0 ? undefined : aggregateValues(rows.map(row => row[mapping.value!]),
      op === 'countDistinct' || op === 'count' || op === 'avg' ? op : 'sum') }
  },
  render: ({ config, style, data }) => <section style={{ ...bodyStyle, fontSize: Number(style.fontSize ?? 16), color: String(style.color ?? THEME.title) }}>
    {stringify(config.text).replaceAll('{{value}}', data.metric === undefined ? '—' : String(data.metric))}
    {config.stale === true && <div role="status" style={{ color: THEME.warn, fontSize: 12 }}>总结待刷新</div>}
    {Boolean(config.evidence) && <div style={{ marginTop: 6, color: THEME.textDim, fontSize: 12 }}>{stringify(config.evidence)}</div>}
  </section>,
})

export const imageBlock = defineComponent<Record<string, never>>({
  id: 'ui.image-block', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '图片块', en: 'Image block' },
  description: { zh: '放置本地说明图和证据截图，支持图注与来源。', en: 'Places a local illustration or evidence image with a caption and source.' },
  keywords: ['图片', '证据', 'image', 'figure'], variants: [], fields: [], dataOptional: true,
  propsSchema: { type: 'object', properties: {
    src: { type: 'string', title: { zh: '本地图片', en: 'Local image' }, default: '' },
    caption: { type: 'string', title: { zh: '图注', en: 'Caption' }, default: '', maxLength: 1000 },
    source: { type: 'string', title: { zh: '来源', en: 'Source' }, default: '', maxLength: 1000 },
  } },
  styleSchema: { type: 'object', properties: {} }, events: [],
  sample: () => ({ rows: [{}], mapping: {} }), prepare: () => ({}),
  render: ({ config }) => {
    const src = stringify(config.src)
    const caption = stringify(config.caption)
    const safe = /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+={0,2}$/iu.test(src)
    return <figure style={{ ...bodyStyle, margin: 0, display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto', gap: 4 }}>
      {safe ? <img src={src} alt={caption || '资料图片'} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : <span style={{ color: THEME.textDim, alignSelf: 'center', justifySelf: 'center' }}>在属性面板选择本地图片</span>}
      {(caption || Boolean(config.source)) && <figcaption>{caption}{config.source ? <small style={{ display: 'block' }}>{stringify(config.source)}</small> : null}</figcaption>}
    </figure>
  },
})

export const annotationBlock = defineComponent<Record<string, never>>({
  id: 'ui.annotation', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '画布标注', en: 'Canvas annotation' },
  description: { zh: '为图表添加重点提示或方向箭头。', en: 'Adds a callout or direction arrow alongside a chart.' },
  keywords: ['标注', '重点', '箭头', 'annotation', 'callout'], variants: [], fields: [], dataOptional: true,
  propsSchema: { type: 'object', properties: {
    text: { type: 'string', title: { zh: '标注内容', en: 'Callout' }, multiline: true, default: '重点说明' },
    direction: { type: 'enum', title: { zh: '标记', en: 'Marker' }, default: '→', options: [
      { value: '→', label: { zh: '右箭头', en: 'Right arrow' } }, { value: '←', label: { zh: '左箭头', en: 'Left arrow' } },
      { value: '↓', label: { zh: '下箭头', en: 'Down arrow' } }, { value: '↑', label: { zh: '上箭头', en: 'Up arrow' } },
    ] },
  } },
  styleSchema: fontStyle, events: [],
  sample: () => ({ rows: [{}], mapping: {} }), prepare: () => ({}),
  render: ({ config, style }) => <aside style={{ ...bodyStyle, color: String(style.color ?? THEME.title), fontSize: Number(style.fontSize ?? 16) }}>
    <strong aria-hidden="true" style={{ color: THEME.accent, marginInlineEnd: 6 }}>{stringify(config.direction) || '→'}</strong>{stringify(config.text)}
  </aside>,
})
