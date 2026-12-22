import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { compareValues, stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface SortEntry {
  id: number
  label: string
  values: Record<string, unknown>
}

interface SortData {
  entries: SortEntry[]
  sortFields: string[]
  defaultField: string
  defaultOrder: 'asc' | 'desc'
}

const SPLIT = /[,、，;；|/]/

/**
 * Sortable field names come from the `fields` config when given, otherwise from
 * the multi-values listed in the mapped detail column across rows.
 */
function resolveSortFields(bound: BoundData, config: Record<string, unknown>): string[] {
  const configured = Array.isArray(config['fields'])
    ? (config['fields'] as unknown[]).filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : []
  const fromConfig = configured.map(item => item.trim()).filter((item, index, all) => all.indexOf(item) === index)
  if (fromConfig.length > 0) return fromConfig
  const fields: string[] = []
  const seen = new Set<string>()
  const detailField = bound.mapping.detail
  if (detailField !== undefined) {
    for (const row of bound.rows) {
      for (const piece of stringify(row[detailField]).split(SPLIT)) {
        const name = piece.trim()
        if (name !== '' && !seen.has(name) && bound.fields.includes(name)) {
          seen.add(name)
          fields.push(name)
        }
      }
    }
  }
  return fields
}

/** Builds sortable entries; the label column falls back to the first non-sortable column. */
function prepareSortControl(bound: BoundData, config: Record<string, unknown>): SortData {
  const sortFields = resolveSortFields(bound, config)
  const labelField = bound.mapping.label ?? bound.fields.find(field => !sortFields.includes(field) && field !== bound.mapping.detail)
  const entries: SortEntry[] = bound.rows.map((row, index) => ({
    id: index,
    label: labelField === undefined ? `条目 ${index + 1}` : stringify(row[labelField]),
    values: row,
  }))
  const defaultField = sortFields[0] ?? ''
  const defaultOrder = config['defaultOrder'] === 'desc' ? 'desc' : 'asc'
  const sign = defaultOrder === 'desc' ? -1 : 1
  if (defaultField !== '') {
    entries.sort((left, right) => compareValues(left.values[defaultField], right.values[defaultField]) * sign)
  }
  return { entries, sortFields, defaultField, defaultOrder }
}

function SortControlView({ data, config, style, emit, filter }: ComponentRenderProps<SortData>): ReactElement {
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const incomingField = typeof filter['sortField'] === 'string' ? (filter['sortField'] as string) : ''
  const incomingOrder = filter['order'] === 'desc' || filter['order'] === 'asc' ? (filter['order'] as 'asc' | 'desc') : ''
  const [field, setField] = useState(data.defaultField)
  const [order, setOrder] = useState<'asc' | 'desc'>(data.defaultOrder)

  // Sync sort state when the interaction table routes an update-shaped filter here.
  useEffect(() => {
    if (incomingField !== '' && data.sortFields.includes(incomingField)) setField(incomingField)
    if (incomingOrder !== '') setOrder(incomingOrder)
  }, [incomingField, incomingOrder, data.sortFields])

  const update = (nextField: string, nextOrder: 'asc' | 'desc'): void => {
    setField(nextField)
    setOrder(nextOrder)
    emit('update', { field: nextField, order: nextOrder })
  }

  const sign = order === 'desc' ? -1 : 1
  const ordered = field === ''
    ? data.entries
    : [...data.entries].sort((left, right) => compareValues(left.values[field], right.values[field]) * sign)

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 'none' }}>
        {data.sortFields.length === 0 && (
          <span style={{ color: THEME.textDim, fontSize: fontSize - 1 }}>无可排序字段</span>
        )}
        {data.sortFields.map(option => {
          const active = option === field
          return (
            <button
              key={option}
              type="button"
              onClick={() => update(option, order)}
              style={{
                padding: '3px 10px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
                border: `1px solid ${active ? accent : THEME.cardBorder}`,
                background: active ? `${accent}22` : 'transparent',
                color: active ? accent : THEME.text, fontSize: fontSize - 1,
                maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {option}
            </button>
          )
        })}
        {data.sortFields.length > 0 && (
          <button
            type="button"
            onClick={() => update(field, order === 'asc' ? 'desc' : 'asc')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 10,
              border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.text,
              fontSize: fontSize - 1, cursor: 'pointer', fontFamily: 'inherit', flex: 'none',
            }}
          >
            <span style={{ color: accent }}>{order === 'asc' ? '↑' : '↓'}</span>
            {order === 'asc' ? '升序' : '降序'}
          </button>
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {ordered.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>暂无数据</div>
        )}
        {ordered.map((entry, index) => (
          <div
            key={entry.id}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6,
              background: THEME.card, border: `1px solid ${THEME.cardBorder}`,
            }}
          >
            <span style={{ color: THEME.textDim, fontSize: 10, width: 18, flex: 'none', textAlign: 'right' }}>{index + 1}</span>
            <span
              style={{
                flex: 1, minWidth: 0, color: THEME.title, fontSize: fontSize - 1,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {entry.label}
            </span>
            {field !== '' && (
              <span
                style={{
                  flex: 'none', color: accent, fontSize: fontSize - 1,
                  maxWidth: '40%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {stringify(entry.values[field])}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export const sortControl = defineComponent<SortData>({
  id: 'ui.sort-control',
  kind: 'ui',
  source: 'self',
  name: { zh: '排序控制', en: 'Sort control' },
  description: {
    zh: '排序组件：可排序字段来自映射 detail 的多值（或 fields 配置），选择字段并切换升降序，实时重排自身条目。',
    en: 'Sort control whose sortable fields come from the detail mapping multi-values (or fields config); picks a field and toggles asc/desc, reordering its own entries.',
  },
  keywords: ['sort', 'order', '排序', '升序', '降序'],
  version: '1.0.0',
  variants: [{ zh: '升序', en: 'Ascending' }, { zh: '降序', en: 'Descending' }],
  fields: [
    { key: 'detail', label: { zh: '可排序字段', en: 'Sortable fields' }, role: 'detail', required: true, multiple: true },
    { key: 'label', label: { zh: '条目名称', en: 'Entry label' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      fields: {
        type: 'string-list',
        title: { zh: '可排序字段（留空取 detail 映射）', en: 'Sortable fields (empty uses detail mapping)' },
        default: [],
      },
      defaultOrder: {
        type: 'enum',
        title: { zh: '默认排序方向', en: 'Default order' },
        default: 'asc',
        options: [
          { value: 'asc', label: { zh: '升序', en: 'Ascending' } },
          { value: 'desc', label: { zh: '降序', en: 'Descending' } },
        ],
      },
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
    { type: 'update', label: { zh: '排序变更', en: 'Sort change' }, payload: '{ field, order }' },
  ],
  sample: () => ({
    rows: [
      { name: '张伟', score: 92, salary: 28, sortable: 'score,salary' },
      { name: '李娜', score: 87, salary: 24, sortable: 'score,salary' },
      { name: '王强', score: 95, salary: 31, sortable: 'score,salary' },
      { name: '赵敏', score: 81, salary: 22, sortable: 'score,salary' },
      { name: '陈晨', score: 89, salary: 26, sortable: 'score,salary' },
    ],
    mapping: { detail: 'sortable', label: 'name' },
  }),
  prepare: prepareSortControl,
  render: props => <SortControlView {...props} />,
})
