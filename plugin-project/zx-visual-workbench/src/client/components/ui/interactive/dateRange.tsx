import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface DateRangeData {
  /** Earliest date found in the bound time column, `''` when no date is present. */
  minDate: string
  /** Latest date found in the bound time column, `''` when no date is present. */
  maxDate: string
}

const DAY_MS = 86400000

/** Normalizes a row value to `YYYY-MM-DD`, preferring the literal date components. */
function toIsoDate(value: unknown): string {
  const text = stringify(value).trim()
  const literal = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text)
  if (literal !== null) {
    const month = Number(literal[2])
    const day = Number(literal[3])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${literal[1]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }
  }
  const stamp = Date.parse(text)
  return Number.isFinite(stamp) ? new Date(stamp).toISOString().slice(0, 10) : ''
}

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Scans the mapped time column and reports its date range for self-adaptive bounds. */
function prepareDateRange(bound: BoundData, _config: Record<string, unknown>): DateRangeData {
  const field = bound.mapping.time
  let minDate = ''
  let maxDate = ''
  if (field !== undefined) {
    for (const row of bound.rows) {
      const iso = toIsoDate(row[field])
      if (iso === '') continue
      if (minDate === '' || iso < minDate) minDate = iso
      if (maxDate === '' || iso > maxDate) maxDate = iso
    }
  }
  return { minDate, maxDate }
}

type PresetId = '7d' | '30d' | 'year'

function presetRange(preset: PresetId, anchor: string): { from: string; to: string } {
  const to = anchor
  if (preset === 'year') return { from: `${anchor.slice(0, 4)}-01-01`, to: `${anchor.slice(0, 4)}-12-31` }
  return { from: addDays(anchor, preset === '7d' ? -6 : -29), to }
}

function DateRangeView({ data, config, style, emit, filter }: ComponentRenderProps<DateRangeData>): ReactElement {
  const showPresets = config['showPresets'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const configMin = typeof config['min'] === 'string' ? (config['min'] as string) : ''
  const configMax = typeof config['max'] === 'string' ? (config['max'] as string) : ''
  const minBound = configMin !== '' ? configMin : data.minDate
  const maxBound = configMax !== '' ? configMax : data.maxDate

  const incomingFrom = typeof filter['timeFrom'] === 'string' ? (filter['timeFrom'] as string) : ''
  const incomingTo = typeof filter['timeTo'] === 'string' ? (filter['timeTo'] as string) : ''
  const [from, setFrom] = useState(incomingFrom !== '' ? incomingFrom : data.minDate)
  const [to, setTo] = useState(incomingTo !== '' ? incomingTo : data.maxDate)
  const [preset, setPreset] = useState<PresetId | null>(null)

  // Sync both inputs when the interaction table routes a time filter back to this block.
  useEffect(() => {
    if (incomingFrom !== '') setFrom(incomingFrom)
    if (incomingTo !== '') setTo(incomingTo)
  }, [incomingFrom, incomingTo])

  const clamp = (iso: string): string => {
    if (iso === '') return iso
    if (minBound !== '' && iso < minBound) return minBound
    if (maxBound !== '' && iso > maxBound) return maxBound
    return iso
  }

  const apply = (nextFrom: string, nextTo: string, changed: 'timeFrom' | 'timeTo' | 'both'): void => {
    let f = nextFrom
    let t = nextTo
    if (f !== '' && t !== '' && f > t) {
      if (changed === 'timeFrom') t = f
      else f = t
    }
    setFrom(f)
    setTo(t)
    if (changed === 'both') {
      emit('filter', { field: 'timeFrom', value: f })
      emit('filter', { field: 'timeTo', value: t })
    } else {
      emit('filter', { field: changed, value: changed === 'timeFrom' ? f : t })
    }
  }

  const applyPreset = (id: PresetId): void => {
    const anchor = data.maxDate !== '' ? data.maxDate : toIsoDate(new Date().toISOString())
    const range = presetRange(id, anchor)
    setPreset(id)
    apply(clamp(range.from), clamp(range.to), 'both')
  }

  const presets: Array<{ id: PresetId; label: string }> = [
    { id: '7d', label: '近7天' },
    { id: '30d', label: '近30天' },
    { id: 'year', label: '本年' },
  ]
  const inputStyle = {
    padding: '5px 8px', borderRadius: 8, border: `1px solid ${THEME.cardBorder}`,
    background: THEME.bg, color: THEME.title, fontSize: fontSize - 1, outline: 'none',
    fontFamily: 'inherit', colorScheme: 'dark' as const, boxSizing: 'border-box' as const,
    minWidth: 0, flex: '1 1 110px',
  }

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'auto', fontFamily: FONT_STACK,
      }}
    >
      {showPresets && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flex: 'none' }}>
          {presets.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              style={{
                padding: '3px 10px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
                border: `1px solid ${preset === item.id ? accent : THEME.cardBorder}`,
                background: preset === item.id ? `${accent}22` : 'transparent',
                color: preset === item.id ? accent : THEME.text, fontSize: fontSize - 1,
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none', flexWrap: 'wrap' }}>
        <input
          type="date"
          value={from}
          min={minBound}
          max={maxBound}
          onChange={event => {
            setPreset(null)
            apply(event.target.value, to, 'timeFrom')
          }}
          style={inputStyle}
        />
        <span style={{ color: THEME.textDim, fontSize: fontSize - 1 }}>至</span>
        <input
          type="date"
          value={to}
          min={minBound}
          max={maxBound}
          onChange={event => {
            setPreset(null)
            apply(from, event.target.value, 'timeTo')
          }}
          style={inputStyle}
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 'none', minWidth: 0 }}>
        <span style={{ color: THEME.textDim, fontSize: 11, minWidth: 0, wordBreak: 'break-word' }}>
          {data.minDate === '' && data.maxDate === ''
            ? '暂无数据日期范围'
            : `数据范围 ${data.minDate} 至 ${data.maxDate}`}
        </span>
        {(minBound !== '' || maxBound !== '') && (
          <span style={{ color: THEME.textDim, fontSize: 11, minWidth: 0, wordBreak: 'break-word' }}>
            可选 {minBound === '' ? '不限' : minBound} ~ {maxBound === '' ? '不限' : maxBound}
          </span>
        )}
      </div>
    </div>
  )
}

export const dateRange = defineComponent<DateRangeData>({
  id: 'ui.date-range',
  kind: 'ui',
  source: 'self',
  name: { zh: '日期范围', en: 'Date range' },
  description: {
    zh: '日期范围选择组件：起止日期输入与近7天/近30天/本年预设，输入边界自适应数据日期范围，输出起止筛选。',
    en: 'Date range picker with from/to inputs and 7-day/30-day/year presets, bounds adapting to the data date range.',
  },
  keywords: ['date', 'range', '日期', '范围', '时间筛选'],
  version: '1.0.0',
  variants: [{ zh: '带预设', en: 'With presets' }, { zh: '仅起止', en: 'From / to only' }],
  fields: [
    { key: 'time', label: { zh: '日期字段', en: 'Date field' }, role: 'time', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showPresets: { type: 'boolean', title: { zh: '显示快捷预设', en: 'Show presets' }, default: true },
      min: { type: 'string', title: { zh: '最早日期', en: 'Min date' }, default: '', placeholder: { zh: 'YYYY-MM-DD，留空自适应', en: 'YYYY-MM-DD, empty adapts' } },
      max: { type: 'string', title: { zh: '最晚日期', en: 'Max date' }, default: '', placeholder: { zh: 'YYYY-MM-DD，留空自适应', en: 'YYYY-MM-DD, empty adapts' } },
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
    { type: 'filter', label: { zh: '起始日期筛选', en: 'Time-from filter' }, payload: '{ field: "timeFrom", value }' },
    { type: 'filter', label: { zh: '结束日期筛选', en: 'Time-to filter' }, payload: '{ field: "timeTo", value }' },
  ],
  sample: () => ({
    rows: [
      { day: '2025-01-06', orders: 320 },
      { day: '2025-02-17', orders: 412 },
      { day: '2025-03-24', orders: 388 },
      { day: '2025-04-15', orders: 460 },
      { day: '2025-05-20', orders: 508 },
      { day: '2025-06-28', orders: 536 },
    ],
    mapping: { time: 'day' },
  }),
  prepare: prepareDateRange,
  render: props => <DateRangeView {...props} />,
})
