import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface MultiSelectData {
  options: string[]
}

const OPTION_SPLIT = /[,、，;；|/]/

/** Collects option values from the mapped series column; multi-value cells yield several options. */
function prepareMultiSelect(bound: BoundData, _config: Record<string, unknown>): MultiSelectData {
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

function MultiSelectView({ data, config, style, emit, filter }: ComponentRenderProps<MultiSelectData>): ReactElement {
  const maxTags = typeof config['maxTags'] === 'number' ? Math.max(0, Math.trunc(config['maxTags'])) : 3
  const showSelectAll = config['showSelectAll'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const incoming = typeof filter['category'] === 'string' ? (filter['category'] as string) : ''
  const [checked, setChecked] = useState<string[]>(() => {
    const wanted = new Set(incoming.split(',').map(piece => piece.trim()).filter(Boolean))
    return data.options.filter(option => wanted.has(option))
  })

  // Sync checked options when the interaction table routes a filter back to this block.
  useEffect(() => {
    const wanted = new Set(incoming.split(',').map(piece => piece.trim()).filter(Boolean))
    setChecked(data.options.filter(option => wanted.has(option)))
  }, [incoming, data.options])

  const commit = (next: string[]): void => {
    const ordered = data.options.filter(option => next.includes(option))
    setChecked(ordered)
    emit('filter', { field: 'category', value: ordered.join(',') })
    emit('selection', { values: ordered })
  }

  const toggle = (option: string): void => {
    commit(checked.includes(option) ? checked.filter(item => item !== option) : [...checked, option])
  }

  const visibleTags = checked.slice(0, maxTags)
  const hiddenCount = Math.max(0, checked.length - visibleTags.length)

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 'none', minHeight: 24 }}>
        {checked.length === 0 && (
          <span style={{ color: THEME.textDim, fontSize: fontSize - 1 }}>未选择任何选项</span>
        )}
        {visibleTags.map(option => (
          <span
            key={option}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 10,
              border: `1px solid ${accent}`, background: `${accent}22`, color: accent,
              fontSize: fontSize - 1, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            {option}
            <button
              type="button"
              aria-label={`移除 ${option}`}
              onClick={() => toggle(option)}
              style={{ border: 'none', background: 'transparent', color: accent, cursor: 'pointer', padding: 0, fontSize: 11, lineHeight: 1 }}
            >
              ×
            </button>
          </span>
        ))}
        {hiddenCount > 0 && <span style={{ color: THEME.textDim, fontSize: fontSize - 1 }}>+{hiddenCount}</span>}
      </div>
      <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
        {showSelectAll && (
          <button
            type="button"
            onClick={() => commit(data.options)}
            disabled={checked.length === data.options.length && data.options.length > 0}
            style={{
              padding: '3px 10px', borderRadius: 6, border: `1px solid ${THEME.cardBorder}`,
              background: 'transparent', color: THEME.text, fontSize: fontSize - 1, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            全选
          </button>
        )}
        <button
          type="button"
          onClick={() => commit([])}
          disabled={checked.length === 0}
          style={{
            padding: '3px 10px', borderRadius: 6, border: `1px solid ${THEME.cardBorder}`,
            background: 'transparent', color: checked.length === 0 ? THEME.textDim : THEME.text,
            fontSize: fontSize - 1, cursor: 'pointer', fontFamily: 'inherit',
          }}
        >
          清空
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {data.options.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>暂无选项</div>
        )}
        {data.options.map(option => {
          const active = checked.includes(option)
          return (
            <button
              key={option}
              type="button"
              onClick={() => toggle(option)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', border: 'none',
                borderRadius: 6, background: active ? `${accent}18` : 'transparent',
                color: active ? THEME.title : THEME.text, fontSize: fontSize - 1,
                cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
              }}
            >
              <span
                style={{
                  width: 14, height: 14, borderRadius: 4, flex: 'none', boxSizing: 'border-box',
                  border: `1px solid ${active ? accent : THEME.cardBorder}`,
                  background: active ? accent : 'transparent', color: THEME.title,
                  fontSize: 10, lineHeight: '12px', textAlign: 'center',
                }}
              >
                {active ? '✓' : ''}
              </span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{option}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const multiSelect = defineComponent<MultiSelectData>({
  id: 'ui.multi-select',
  kind: 'ui',
  source: 'self',
  name: { zh: '多选筛选', en: 'Multi select' },
  description: {
    zh: '多选筛选组件：勾选多个选项，已选标签回显并可逐个移除，支持全选与清空，输出逗号连接的筛选值。',
    en: 'Multi-select filter with checkbox options, removable selected tags, select-all and clear, emitting comma-joined filter values.',
  },
  keywords: ['multi', 'checkbox', 'tag', '多选', '筛选', '标签'],
  version: '1.0.0',
  variants: [{ zh: '带全选', en: 'With select all' }, { zh: '标签回显', en: 'Tag echo' }],
  fields: [
    { key: 'series', label: { zh: '选项字段', en: 'Option field' }, role: 'series', required: true, multiple: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      maxTags: { type: 'number', title: { zh: '最多回显标签数', en: 'Max echo tags' }, default: 3, min: 0, max: 20 },
      showSelectAll: { type: 'boolean', title: { zh: '显示全选', en: 'Show select all' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 13, min: 10, max: 20 },
    },
  },
  events: [
    { type: 'filter', label: { zh: '多选筛选', en: 'Multi filter' }, payload: '{ field: "category", value: "逗号连接" }' },
    { type: 'selection', label: { zh: '选中集合', en: 'Selection set' }, payload: '{ values }' },
  ],
  sample: () => ({
    rows: [
      { tags: '架构设计、数据治理' },
      { tags: '团队管理' },
      { tags: '数据治理、指标体系' },
      { tags: '实时计算' },
      { tags: '指标体系、可视化' },
    ],
    mapping: { series: 'tags' },
  }),
  prepare: prepareMultiSelect,
  render: props => <MultiSelectView {...props} />,
})
