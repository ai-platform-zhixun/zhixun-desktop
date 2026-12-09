import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface RadioToggleData {
  options: string[]
}

const OPTION_SPLIT = /[,、，;；|/]/

/** Collects option values from the mapped series column; multi-value cells yield several options. */
function prepareRadioToggle(bound: BoundData, _config: Record<string, unknown>): RadioToggleData {
  const field = bound.mapping.series
  const options: string[] = []
  const seen = new Set<string>()
  if (field !== undefined) {
    for (const row of bound.rows) {
      for (const piece of stringify(row[field]).split(OPTION_SPLIT)) {
        const value = piece.trim()
        if (value !== '' && !seen.has(value)) {
          seen.add(value)
          options.push(value)
        }
      }
    }
  }
  return { options }
}

function RadioToggleView({ data, config, style, emit, filter }: ComponentRenderProps<RadioToggleData>): ReactElement {
  const vertical = config['orientation'] === 'vertical'
  const fullWidth = config['fullWidth'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const activeText = typeof style['activeTextColor'] === 'string' ? (style['activeTextColor'] as string) : '#ffffff'
  const incoming = typeof filter['category'] === 'string' ? (filter['category'] as string) : ''
  const [selected, setSelected] = useState(incoming !== '' ? incoming : data.options[0] ?? '')

  // Sync the active segment when the interaction table routes a filter back to this block.
  useEffect(() => {
    if (incoming !== '') setSelected(incoming)
  }, [incoming])

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      <div
        style={{
          display: 'flex', flexDirection: vertical ? 'column' : 'row', gap: 3,
          padding: 3, borderRadius: 10, background: THEME.bg, border: `1px solid ${THEME.cardBorder}`,
          flex: 'none', overflow: 'hidden',
        }}
      >
        {data.options.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '10px 8px', textAlign: 'center' }}>暂无选项</div>
        )}
        {data.options.map(option => {
          const active = option === selected
          return (
            <button
              key={option}
              type="button"
              onClick={() => {
                setSelected(option)
                emit('selection', { value: option })
              }}
              style={{
                flex: fullWidth ? '1 1 0' : 'none', minWidth: 0, padding: '6px 12px', borderRadius: 8,
                border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                background: active ? accent : 'transparent', color: active ? activeText : THEME.text,
                fontSize: fontSize - 1, fontWeight: active ? 600 : 400,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const radioToggle = defineComponent<RadioToggleData>({
  id: 'ui.radio-toggle',
  kind: 'ui',
  source: 'self',
  name: { zh: '单选切换', en: 'Radio toggle' },
  description: {
    zh: '分段单选切换控件：在少量选项间切换显示形式，支持横向/纵向排布与等分铺满，输出选中事件。',
    en: 'Segmented single-select control switching between a few options, with horizontal/vertical layout and full-width mode.',
  },
  keywords: ['segment', 'toggle', 'radio', '分段', '切换', '单选'],
  version: '1.0.0',
  variants: [{ zh: '横向分段', en: 'Horizontal' }, { zh: '纵向分段', en: 'Vertical' }],
  fields: [
    { key: 'series', label: { zh: '选项字段', en: 'Option field' }, role: 'series', required: true, multiple: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      orientation: {
        type: 'enum',
        title: { zh: '排布方向', en: 'Orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
        ],
      },
      fullWidth: { type: 'boolean', title: { zh: '等分铺满', en: 'Full width' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '选中色', en: 'Active color' }, default: THEME.accent },
      activeTextColor: { type: 'color', title: { zh: '选中文字色', en: 'Active text color' }, default: '#ffffff' },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 13, min: 10, max: 20 },
    },
  },
  events: [
    { type: 'selection', label: { zh: '切换选项', en: 'Option toggle' }, payload: '{ value }' },
  ],
  sample: () => ({
    rows: [
      { view: '日报' },
      { view: '周报' },
      { view: '月报' },
    ],
    mapping: { series: 'view' },
  }),
  prepare: prepareRadioToggle,
  render: props => <RadioToggleView {...props} />,
})
