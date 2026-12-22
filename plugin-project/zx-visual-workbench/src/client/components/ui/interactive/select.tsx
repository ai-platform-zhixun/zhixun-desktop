import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface SelectData {
  options: string[]
}

const OPTION_SPLIT = /[,、，;；|/]/

/** Collects option values from the mapped series column; multi-value cells yield several options. */
function prepareSelect(bound: BoundData, _config: Record<string, unknown>): SelectData {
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

function SelectView({ data, config, style, width, height, emit, filter, clearFilter }: ComponentRenderProps<SelectData>): ReactElement {
  const placeholder = typeof config['placeholder'] === 'string' ? (config['placeholder'] as string) : '请选择'
  const searchable = config['searchable'] === true
  const clearable = config['clearable'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const incoming = typeof filter['category'] === 'string' ? (filter['category'] as string) : ''
  const [selected, setSelected] = useState(incoming)
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const rootRef = useRef<HTMLDivElement | null>(null)

  // Sync the trigger label when the interaction table routes a filter to this block.
  useEffect(() => {
    setSelected(incoming)
  }, [incoming])

  // Collapse the dropdown on any outside press while it is open.
  useEffect(() => {
    if (!open) return undefined
    const onDown = (event: MouseEvent): void => {
      const node = rootRef.current
      if (node !== null && event.target instanceof Node && !node.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const choose = (value: string): void => {
    setSelected(value)
    setOpen(false)
    setTerm('')
    emit('filter', { field: 'category', value })
    emit('selection', { value })
  }

  const needle = term.trim().toLowerCase()
  const visible = needle === '' ? data.options : data.options.filter(option => option.toLowerCase().includes(needle))
  // The dropdown stays inside the block even at the smallest supported sizes.
  const dropdownMaxHeight = Math.max(40, Math.min(typeof style['dropdownMaxHeight'] === 'number' ? style['dropdownMaxHeight'] : 220, height - 56))
  const rootWidth = Math.max(60, width - 20)

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'visible', fontFamily: FONT_STACK,
      }}
    >
      <button
        type="button"
        onClick={() => {
          setOpen(previous => !previous)
          setTerm('')
        }}
        style={{
          display: 'flex', alignItems: 'center', gap: 8, width: '100%', boxSizing: 'border-box',
          padding: '7px 10px', borderRadius: 8, cursor: 'pointer', flex: 'none',
          border: `1px solid ${open || selected !== '' ? accent : THEME.cardBorder}`,
          background: THEME.bg, color: selected === '' ? THEME.textDim : THEME.title,
          fontSize, fontFamily: 'inherit', textAlign: 'left',
        }}
      >
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected === '' ? placeholder : selected}
        </span>
        {clearable && selected !== '' && (
          <span
            role="button"
            aria-label="清除"
            onClick={event => {
              event.stopPropagation()
              setSelected('')
              setOpen(false)
              emit('filter', { field: 'category', value: '' })
              clearFilter()
            }}
            style={{ color: THEME.textDim, fontSize: 12, cursor: 'pointer', flex: 'none' }}
          >
            ×
          </span>
        )}
        <span style={{ color: THEME.textDim, fontSize: 10, flex: 'none', transform: open ? 'rotate(180deg)' : 'none' }}>▼</span>
      </button>
      {data.options.length === 0 && (
        <div style={{ color: THEME.textDim, fontSize: 12, textAlign: 'center', flex: 'none' }}>暂无选项</div>
      )}
      {open && (
        <div
          style={{
            position: 'absolute', top: 'calc(100% + 2px)', left: 10, width: rootWidth, zIndex: 40,
            maxHeight: dropdownMaxHeight, overflowY: 'auto', display: 'flex', flexDirection: 'column',
            borderRadius: 8, border: `1px solid ${THEME.cardBorder}`, background: THEME.card,
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)', boxSizing: 'border-box',
          }}
        >
          {searchable && (
            <input
              value={term}
              placeholder="搜索选项"
              onChange={event => setTerm(event.target.value)}
              style={{
                margin: 6, padding: '5px 8px', borderRadius: 6, border: `1px solid ${THEME.cardBorder}`,
                background: THEME.bg, color: THEME.title, fontSize: fontSize - 1, outline: 'none', fontFamily: 'inherit',
              }}
            />
          )}
          {data.options.length > 0 && visible.length === 0 && (
            <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 10px', textAlign: 'center' }}>无匹配选项</div>
          )}
          {visible.map(option => {
            const active = option === selected
            return (
              <button
                key={option}
                type="button"
                onClick={() => choose(option)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', border: 'none',
                  background: active ? `${accent}22` : 'transparent', color: active ? accent : THEME.text,
                  fontSize: fontSize - 1, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{option}</span>
                {active && <span style={{ flex: 'none' }}>✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export const select = defineComponent<SelectData>({
  id: 'ui.select',
  kind: 'ui',
  source: 'self',
  name: { zh: '下拉选择', en: 'Select' },
  description: {
    zh: '下拉选择组件：选项来自多值字段，支持选中态、可搜索、可清除，点击外部自动收起，输出分类筛选与选中事件。',
    en: 'Dropdown select with options from a multi-value field, selected state, optional search, clearable trigger and outside-click collapse.',
  },
  keywords: ['select', 'dropdown', '下拉', '选择', '单选'],
  version: '1.0.0',
  variants: [{ zh: '可搜索', en: 'Searchable' }, { zh: '可清除', en: 'Clearable' }],
  fields: [
    { key: 'series', label: { zh: '选项字段', en: 'Option field' }, role: 'series', required: true, multiple: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      placeholder: { type: 'string', title: { zh: '占位文本', en: 'Placeholder' }, default: '请选择' },
      searchable: { type: 'boolean', title: { zh: '可搜索', en: 'Searchable' }, default: false },
      clearable: { type: 'boolean', title: { zh: '可清除', en: 'Clearable' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 13, min: 10, max: 20 },
      dropdownMaxHeight: { type: 'number', title: { zh: '下拉最大高度', en: 'Dropdown max height' }, default: 220, min: 80, max: 480, unit: 'px' },
    },
  },
  events: [
    { type: 'filter', label: { zh: '分类筛选', en: 'Category filter' }, payload: '{ field: "category", value }' },
    { type: 'selection', label: { zh: '选中选项', en: 'Option selection' }, payload: '{ value }' },
  ],
  sample: () => ({
    rows: [
      { dept: '研发一部' },
      { dept: '研发二部' },
      { dept: '数据平台' },
      { dept: '质量保障' },
      { dept: '产品设计、用户研究' },
    ],
    mapping: { series: 'dept' },
  }),
  prepare: prepareSelect,
  render: props => <SelectView {...props} />,
})
