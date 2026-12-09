import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

const MIN_MS = 60_000
const HOUR_MS = 60 * MIN_MS
const DAY_MS = 24 * HOUR_MS

interface UpdatedData {
  hasTime: boolean
  /** Displayed text for `format: relative`. */
  relative: string
  /** Displayed text for `format: absolute`. */
  absolute: string
}

function parseStamp(value: unknown): number {
  const text = stringify(value).trim()
  if (text === '') return NaN
  const numeric = Number(text)
  if (Number.isFinite(numeric) && /^\d+/u.test(text)) return numeric < 1e12 ? numeric * 1000 : numeric
  return Date.parse(text)
}

/** `2026-12-08T10:25:00+08:00` → `2026-12-08 10:25`, keeping the literal local wall time. */
function absoluteText(raw: string, stamp: number): string {
  const iso = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/u.exec(raw.trim())
  if (iso !== null) return `${iso[1]} ${iso[2]}`
  if (Number.isFinite(stamp)) return `${new Date(stamp).toISOString().slice(0, 16).replace('T', ' ')}`
  return raw
}

function dateText(raw: string, stamp: number): string {
  const iso = /^(\d{4}-\d{2}-\d{2})/u.exec(raw.trim())
  if (iso !== null) return iso[1]
  if (Number.isFinite(stamp)) return new Date(stamp).toISOString().slice(0, 10)
  return raw
}

/**
 * Relative label from a millisecond delta against the data-provided reference
 * time. No wall clock is read here, so the output is deterministic.
 */
function relativeText(raw: string, stamp: number, refStamp: number): string {
  const diff = refStamp - stamp
  if (diff < MIN_MS) return '刚刚'
  if (diff < HOUR_MS) return `${Math.floor(diff / MIN_MS)} 分钟前`
  if (diff < DAY_MS) return `${Math.floor(diff / HOUR_MS)} 小时前`
  return dateText(raw, stamp)
}

function prepareUpdated(bound: BoundData, _config: Record<string, unknown>): UpdatedData {
  const row = bound.rows[0] ?? {}
  const timeField = bound.mapping.time
  const refField = bound.mapping.now
  const raw = timeField === undefined ? '' : stringify(row[timeField])
  const stamp = parseStamp(row[timeField ?? ''])
  const refStamp = refField === undefined ? NaN : parseStamp(row[refField])
  if (raw === '' || !Number.isFinite(stamp)) {
    return { hasTime: false, relative: '', absolute: '' }
  }
  return {
    hasTime: true,
    absolute: absoluteText(raw, stamp),
    // Without a mapped reference time, relative falls back to the absolute text.
    relative: Number.isFinite(refStamp) ? relativeText(raw, stamp, refStamp) : absoluteText(raw, stamp),
  }
}

function ClockIcon({ color }: { color: string }): ReactElement {
  return (
    <svg width={15} height={15} viewBox="0 0 16 16" style={{ display: 'block', flex: 'none' }}>
      <circle cx="8" cy="8" r="6.2" fill="none" stroke={color} strokeWidth="1.4" />
      <path d="M8 4.5 V8.3 L10.6 9.8" fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export const updatedAt = defineComponent<UpdatedData>({
  id: 'ui.updated-at',
  kind: 'ui',
  source: 'self',
  name: { zh: '更新时间标识', en: 'Updated-at badge' },
  description: {
    zh: '更新时间组件：时钟图标 + 相对时间（刚刚/x 分钟前/日期）或绝对时间 + 刷新按钮；相对时间在 prepare 中以数据参照时间确定性计算。',
    en: 'Updated-at badge with clock icon, relative (just now / minutes ago / date) or absolute time, and a refresh button; relative time is computed deterministically in prepare from a data reference time.',
  },
  keywords: ['updated', 'refresh', 'time', '更新时间', '刷新', '时间'],
  version: '1.0.0',
  variants: [{ zh: '相对时间', en: 'Relative time' }, { zh: '绝对时间', en: 'Absolute time' }, { zh: '带刷新按钮', en: 'With refresh' }],
  fields: [
    { key: 'time', label: { zh: '更新时间字段', en: 'Update time field' }, role: 'time', required: true },
    { key: 'now', label: { zh: '参照时间字段（确定性相对时间）', en: 'Reference time field (deterministic relative time)' }, role: 'time', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showRefresh: { type: 'boolean', title: { zh: '显示刷新按钮', en: 'Show refresh button' }, default: true },
      format: {
        type: 'enum',
        title: { zh: '时间格式', en: 'Time format' },
        default: 'relative',
        options: [
          { value: 'relative', label: { zh: '相对时间', en: 'Relative' } },
          { value: 'absolute', label: { zh: '绝对时间', en: 'Absolute' } },
        ],
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色（刷新按钮）', en: 'Accent (refresh button)' }, default: THEME.accent },
      textColor: { type: 'color', title: { zh: '时间颜色', en: 'Time color' }, default: THEME.text },
    },
  },
  events: [
    { type: 'update', label: { zh: '点击刷新', en: 'Refresh click' }, payload: '{ refresh: true }' },
  ],
  sample: () => ({
    rows: [{ updatedAt: '2026-12-08T10:25:00+08:00', refNow: '2026-12-08T10:28:00+08:00' }],
    mapping: { time: 'updatedAt', now: 'refNow' },
  }),
  prepare: prepareUpdated,
  render: ({ data, config, style, emit }) => {
    const accentRaw = style['accent']
    const textRaw = style['textColor']
    const accent = typeof accentRaw === 'string' ? accentRaw : THEME.accent
    const textColor = typeof textRaw === 'string' ? textRaw : THEME.text
    const showRefresh = config['showRefresh'] !== false
    const text = config['format'] === 'absolute' ? data.absolute : data.relative
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', padding: '6px 10px',
          display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, overflow: 'hidden',
        }}
      >
        <ClockIcon color={THEME.textDim} />
        <span
          style={{
            flex: 1, minWidth: 0, color: data.hasTime ? textColor : THEME.textDim, fontSize: 12,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {data.hasTime ? text : '暂无更新时间'}
        </span>
        {showRefresh && (
          <button
            type="button"
            aria-label="刷新"
            title="刷新"
            onClick={() => emit('update', { refresh: true })}
            style={{
              flex: 'none', width: 24, height: 24, borderRadius: 12, cursor: 'pointer',
              border: `1px solid ${accent}`, background: 'transparent', color: accent,
              display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
            }}
          >
            <svg width={13} height={13} viewBox="0 0 16 16">
              <path
                d="M13 8 A5 5 0 1 1 11.2 4.2" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round"
              />
              <path d="M12.8 1.6 L12.8 4.6 L9.8 4.6" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
    )
  },
})
