import { useId, useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import { THEME } from '../../../registry/toolkit'
import { isRecord } from '../../../../shared/schema'
import { stringify } from '../../../../shared/transforms'

type Bounds = { min?: number; max?: number }

function NumberRange({ data, emit }: ComponentRenderProps<Bounds>) {
  const label = useId()
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const lower = min === '' ? undefined : Number(min)
  const upper = max === '' ? undefined : Number(max)
  const invalid = (lower !== undefined && !Number.isFinite(lower)) || (upper !== undefined && !Number.isFinite(upper))
    || (lower !== undefined && upper !== undefined && lower > upper)
  const showSliders = data.min !== undefined && data.max !== undefined && data.min < data.max
  const clear = () => {
    setMin('')
    setMax('')
    emit('filter', { value: null })
  }
  return <form aria-labelledby={label} style={{ display: 'flex', alignItems: 'end', flexWrap: 'wrap', gap: 6, padding: 8, color: THEME.text }}
    onSubmit={event => {
      event.preventDefault()
      if (!invalid) emit('filter', { value: lower === undefined && upper === undefined ? null : { min: lower, max: upper } })
    }}>
    <span id={label} style={{ width: '100%', fontWeight: 600 }}>数值范围</span>
    <label>最小值 <input type="number" step="any" value={min} placeholder={data.min?.toString()}
      onChange={event => setMin(event.currentTarget.value)} style={{ width: 84, maxWidth: '100%' }} /></label>
    <label>最大值 <input type="number" step="any" value={max} placeholder={data.max?.toString()}
      onChange={event => setMax(event.currentTarget.value)} style={{ width: 84, maxWidth: '100%' }} /></label>
    {showSliders && <div style={{ display: 'flex', flexWrap: 'wrap', flexBasis: '100%', gap: 6 }}>
      <input type="range" aria-label="拖动最小值" min={data.min} max={data.max} step="any"
        value={lower ?? data.min} onChange={event => setMin(String(Math.min(event.currentTarget.valueAsNumber, upper ?? data.max!)))} />
      <input type="range" aria-label="拖动最大值" min={data.min} max={data.max} step="any"
        value={upper ?? data.max} onChange={event => setMax(String(Math.max(event.currentTarget.valueAsNumber, lower ?? data.min!)))} />
    </div>}
    <button type="submit" disabled={invalid}>应用</button>
    <button type="button" onClick={clear}>清除</button>
    {invalid && <small role="alert">最小值应小于或等于最大值。</small>}
  </form>
}

export const numberRange = defineComponent<Bounds>({
  id: 'ui.number-range', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '数值范围筛选', en: 'Number range filter' },
  description: { zh: '设置数值的下限和上限，并把区间联动给指定组件。', en: 'Sets numeric bounds and routes the range to linked blocks.' },
  keywords: ['范围', '区间', '数值筛选', 'numeric range'], variants: [],
  fields: [{ key: 'value', role: 'value', required: true, label: { zh: '筛选字段', en: 'Filter field' } }],
  propsSchema: { type: 'object', properties: {} }, styleSchema: { type: 'object', properties: {} },
  events: [{ type: 'filter', label: { zh: '应用数值范围', en: 'Apply numeric range' }, payload: '{ value: { min, max } | null }' }],
  sample: () => ({ rows: [{ amount: 5 }, { amount: 80 }], mapping: { value: 'amount' } }),
  prepare: ({ rows, mapping }) => {
    let min = Infinity
    let max = -Infinity
    for (const row of rows) {
      const raw = row[mapping.value ?? '']
      const number = typeof raw === 'number' || typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
      if (Number.isFinite(number)) { min = Math.min(min, number); max = Math.max(max, number) }
    }
    return Number.isFinite(min) ? { min, max } : {}
  }, render: NumberRange,
})

function filterText(value: unknown): string {
  if (Array.isArray(value)) return value.map(stringify).join('、')
  if (isRecord(value)) return `${stringify(value.min) || '—'} ～ ${stringify(value.max) || '—'}`
  return stringify(value)
}

export const filterStatus = defineComponent<Record<string, never>>({
  id: 'ui.filter-status', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '筛选状态条', en: 'Active filters' },
  description: { zh: '展示当前有效的筛选，并可清除已关联的筛选条件。', en: 'Shows active filters and clears linked conditions.' },
  keywords: ['筛选状态', '筛选条件', 'filters'], variants: [], fields: [], dataOptional: true,
  propsSchema: { type: 'object', properties: {} }, styleSchema: { type: 'object', properties: {} },
  events: [],
  sample: () => ({ rows: [{}], mapping: {} }), prepare: () => ({}),
  render: ({ activeFilters = [] }) => (
    <div style={{ color: THEME.text, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 8 }}>
      <span>{activeFilters.length === 0 ? '当前未筛选' : '当前筛选'}</span>
      {activeFilters.map(condition => <button type="button" key={condition.key} aria-label={`清除 ${condition.field} · ${condition.scope}`}
        title={`来源：${condition.source} · 范围：${condition.scope}`} onClick={condition.clear}>
        {condition.field} · {filterText(condition.value)} ×
      </button>)}
    </div>
  ),
})
