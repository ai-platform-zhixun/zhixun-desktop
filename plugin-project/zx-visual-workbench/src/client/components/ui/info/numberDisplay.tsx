import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, formatNumber } from '../../../registry/toolkit'

interface NumberData {
  value: number
  caption: string
}

/** Inserts thousand separators into the integer part of a plain number string. */
function separateThousands(text: string): string {
  const negative = text.startsWith('-')
  const body = negative ? text.slice(1) : text
  const [intPart = '0', fracPart] = body.split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const joined = fracPart === undefined ? grouped : `${grouped}.${fracPart}`
  return negative ? `-${joined}` : joined
}

/** Formats a value per config: plain, compact (万/亿), or percent. */
function displayValue(value: number, config: Record<string, unknown>): string {
  const format = config['format'] === 'compact' ? 'compact' : config['format'] === 'percent' ? 'percent' : 'plain'
  const separator = config['separator'] !== false
  if (format === 'compact') return formatNumber(value)
  if (format === 'percent') {
    const ratio = Math.abs(value) <= 1 ? value * 100 : value
    return `${ratio.toFixed(1)}`
  }
  // Plain keeps full digits; the separator option only groups the integer part.
  const plain = String(value)
  return separator ? separateThousands(plain) : plain
}

function prepareNumberDisplay(bound: BoundData, config: Record<string, unknown>): NumberData {
  const valueField = bound.mapping.value
  const labelField = bound.mapping.label
  const first = bound.rows[0] ?? {}
  const rawValue = valueField === undefined ? 0 : Number(first[valueField])
  const caption = labelField === undefined
    ? String(config['caption'] ?? '')
    : stringify(first[labelField]) || String(config['caption'] ?? '')
  return {
    value: Number.isFinite(rawValue) ? rawValue : 0,
    caption,
  }
}

export const numberDisplay = defineComponent<NumberData>({
  id: 'ui.number-display',
  kind: 'ui',
  source: 'self',
  name: { zh: '数值展示', en: 'Number display' },
  description: {
    zh: '大数字展示：千分位/紧凑/百分比格式、前后缀、渐变强调与说明行，适合突出人力核心指标。',
    en: 'Large number display with thousand separators, compact/percent formats, prefix/suffix, gradient emphasis and caption.',
  },
  keywords: ['number', 'display', 'counter', '数值', '大数字', '千分位'],
  version: '1.0.0',
  variants: [
    { zh: '千分位', en: 'Thousands separator' },
    { zh: '紧凑单位', en: 'Compact' },
    { zh: '百分比', en: 'Percent' },
    { zh: '渐变强调', en: 'Gradient emphasis' },
  ],
  fields: [
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'label', label: { zh: '说明字段', en: 'Caption field' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      format: {
        type: 'enum',
        title: { zh: '数值格式', en: 'Value format' },
        default: 'plain',
        options: [
          { value: 'plain', label: { zh: '原始值', en: 'Plain' } },
          { value: 'compact', label: { zh: '紧凑（万/亿）', en: 'Compact' } },
          { value: 'percent', label: { zh: '百分比', en: 'Percent' } },
        ],
      },
      separator: { type: 'boolean', title: { zh: '千分位分隔', en: 'Thousands separator' }, default: true },
      prefix: { type: 'string', title: { zh: '前缀', en: 'Prefix' }, default: '' },
      suffix: { type: 'string', title: { zh: '后缀', en: 'Suffix' }, default: '' },
      showCaption: { type: 'boolean', title: { zh: '显示说明行', en: 'Show caption' }, default: true },
      caption: { type: 'string', title: { zh: '默认说明', en: 'Default caption' }, default: '' },
      animate: { type: 'boolean', title: { zh: '滚动/渐变强调', en: 'Animate / gradient' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      accent2: { type: 'color', title: { zh: '渐变辅助色', en: 'Gradient partner' }, default: '#00b6a5' },
      valueSize: { type: 'number', title: { zh: '数值字号', en: 'Value size' }, default: 34, min: 16, max: 72 },
      align: {
        type: 'enum',
        title: { zh: '对齐', en: 'Alignment' },
        default: 'center',
        options: [
          { value: 'left', label: { zh: '左对齐', en: 'Left' } },
          { value: 'center', label: { zh: '居中', en: 'Center' } },
        ],
      },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击数值', en: 'Value click' }, payload: '{ value, caption }' },
    { type: 'selection', label: { zh: '选中数值', en: 'Value selection' }, payload: '{ value }' },
  ],
  sample: () => ({
    rows: [{ headcount: 4832, note: '截至本月底在职人数' }],
    mapping: { value: 'headcount', label: 'note' },
  }),
  prepare: prepareNumberDisplay,
  render: ({ data, config, style, emit }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const accent2 = typeof style['accent2'] === 'string' ? (style['accent2'] as string) : '#00b6a5'
    const valueSize = typeof style['valueSize'] === 'number' ? style['valueSize'] : 34
    const align = style['align'] === 'left' ? 'flex-start' : 'center'
    const animate = config['animate'] !== false
    const showCaption = config['showCaption'] !== false
    const format = config['format'] === 'compact' ? 'compact' : config['format'] === 'percent' ? 'percent' : 'plain'
    const prefix = String(config['prefix'] ?? '')
    let suffix = String(config['suffix'] ?? '')
    if (format === 'percent' && !suffix.includes('%')) suffix = `%${suffix}`
    const text = displayValue(data.value, config)
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
          alignItems: align, justifyContent: 'center', gap: 4, padding: '10px 14px', cursor: 'pointer', overflow: 'hidden',
        }}
        onClick={() => {
          emit('click', { value: data.value, caption: data.caption })
          emit('selection', { value: data.value })
        }}
      >
        <style>{`
          @keyframes zx-num-slide {
            0% { opacity: 0; transform: translateY(0.5em); }
            100% { opacity: 1; transform: translateY(0); }
          }
          .zx-num-anim { animation: zx-num-slide 0.5s ease both; }
        `}</style>
        <div
          className={animate ? 'zx-num-anim' : undefined}
          style={{ display: 'flex', alignItems: 'baseline', gap: 4, maxWidth: '100%', minWidth: 0 }}
        >
          {prefix !== '' && <span style={{ color: THEME.textDim, fontSize: Math.round(valueSize * 0.42) }}>{prefix}</span>}
          <b
            style={{
              fontSize: valueSize, lineHeight: 1.1, fontFamily: 'inherit', overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              ...(animate
                ? {
                    background: `linear-gradient(120deg, ${accent}, ${accent2})`,
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    color: 'transparent',
                  }
                : { color: THEME.title }),
            }}
          >
            {text}
          </b>
          {suffix !== '' && <span style={{ color: THEME.textDim, fontSize: Math.round(valueSize * 0.42) }}>{suffix}</span>}
        </div>
        {showCaption && data.caption !== '' && (
          <span style={{ color: THEME.text, fontSize: 12, textAlign: align === 'center' ? 'center' : 'left', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {data.caption}
          </span>
        )}
      </div>
    )
  },
})
