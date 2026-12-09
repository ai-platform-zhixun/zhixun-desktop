import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface SearchData {
  entries: string[]
}

/** Collects entry labels from the mapped label column, in row order. */
function prepareSearch(bound: BoundData, _config: Record<string, unknown>): SearchData {
  const field = bound.mapping.label ?? bound.fields[0]
  const entries: string[] = []
  if (field !== undefined) {
    for (const row of bound.rows) {
      const text = stringify(row[field]).trim()
      if (text !== '') entries.push(text)
    }
  }
  return { entries }
}

function SearchBoxView({ data, config, style, emit, filter }: ComponentRenderProps<SearchData>): ReactElement {
  const placeholder = typeof config['placeholder'] === 'string' ? (config['placeholder'] as string) : '搜索…'
  const showCount = config['showCount'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const radius = typeof style['borderRadius'] === 'number' ? style['borderRadius'] : 8
  const incoming = typeof filter['keyword'] === 'string' ? (filter['keyword'] as string) : ''
  const [keyword, setKeyword] = useState(incoming)
  const [selected, setSelected] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)

  // The interaction table may route a filter back to this block; keep the input in sync.
  useEffect(() => {
    setKeyword(incoming)
  }, [incoming])

  const apply = (next: string): void => {
    setKeyword(next)
    emit('filter', { field: 'keyword', value: next })
  }

  const needle = keyword.trim().toLowerCase()
  const matched = needle === ''
    ? data.entries
    : data.entries.filter(entry => entry.toLowerCase().includes(needle))

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <input
            ref={inputRef}
            value={keyword}
            placeholder={placeholder}
            onChange={event => apply(event.target.value)}
            style={{
              width: '100%', boxSizing: 'border-box', padding: '7px 30px 7px 12px',
              borderRadius: radius, border: `1px solid ${keyword === '' ? THEME.cardBorder : accent}`,
              background: THEME.bg, color: THEME.title, fontSize, outline: 'none', fontFamily: 'inherit',
            }}
          />
          {keyword !== '' && (
            <button
              type="button"
              aria-label="清除"
              onClick={() => {
                apply('')
                setSelected('')
                inputRef.current?.focus()
              }}
              style={{
                position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                width: 18, height: 18, borderRadius: '50%', border: 'none', padding: 0,
                background: THEME.grid, color: THEME.text, fontSize: 11, lineHeight: '18px',
                cursor: 'pointer', textAlign: 'center',
              }}
            >
              ×
            </button>
          )}
        </div>
        {showCount && (
          <span style={{ color: THEME.textDim, fontSize: 11, flex: 'none' }}>
            {matched.length}/{data.entries.length}
          </span>
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {data.entries.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>暂无数据</div>
        )}
        {data.entries.length > 0 && matched.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>无匹配条目</div>
        )}
        {matched.map((entry, index) => {
          const active = selected === entry
          return (
            <button
              key={`${entry}-${index}`}
              type="button"
              onClick={() => {
                setSelected(entry)
                emit('selection', { label: entry })
              }}
              style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px',
                borderRadius: radius - 2, border: `1px solid ${active ? accent : 'transparent'}`,
                background: active ? `${accent}22` : THEME.card, color: active ? THEME.title : THEME.text,
                fontSize: fontSize - 1, cursor: 'pointer', overflow: 'hidden',
                textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'inherit',
              }}
            >
              {entry}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const searchBox = defineComponent<SearchData>({
  id: 'ui.search',
  kind: 'ui',
  source: 'self',
  name: { zh: '搜索框', en: 'Search box' },
  description: {
    zh: '搜索组件：输入关键字即时过滤自身条目列表，支持清除按钮、匹配计数与外部筛选回显。',
    en: 'Search box that instantly filters its own entry list by keyword, with clear button, match count and filter echo.',
  },
  keywords: ['search', 'filter', '搜索', '过滤', '关键字'],
  version: '1.0.0',
  variants: [{ zh: '带计数', en: 'With count' }, { zh: '纯输入', en: 'Input only' }],
  fields: [
    { key: 'label', label: { zh: '条目字段', en: 'Entry field' }, role: 'label', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      placeholder: { type: 'string', title: { zh: '占位文本', en: 'Placeholder' }, default: '搜索…' },
      debounce: {
        type: 'number',
        title: { zh: '防抖延迟（即时生效）', en: 'Debounce delay (instant in effect)' },
        default: 0, min: 0, max: 2000, unit: 'ms',
      },
      showCount: { type: 'boolean', title: { zh: '显示匹配计数', en: 'Show match count' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 13, min: 10, max: 20 },
      borderRadius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 16 },
    },
  },
  events: [
    { type: 'filter', label: { zh: '关键字过滤', en: 'Keyword filter' }, payload: '{ field: "keyword", value }' },
    { type: 'selection', label: { zh: '选中条目', en: 'Entry selection' }, payload: '{ label }' },
  ],
  sample: () => ({
    rows: [
      { name: '数据治理规范' },
      { name: '指标平台设计' },
      { name: '实时数仓架构' },
      { name: '数据质量监控' },
      { name: '权限模型方案' },
      { name: '标签体系规划' },
      { name: '报表性能优化' },
      { name: '元数据管理' },
    ],
    mapping: { label: 'name' },
  }),
  prepare: prepareSearch,
  render: props => <SearchBoxView {...props} />,
})
