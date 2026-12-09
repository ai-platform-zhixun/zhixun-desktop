import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, FONT_STACK } from '../../../registry/toolkit'

interface LinkData {
  label: string
}

function prepareLink(bound: BoundData, config: Record<string, unknown>): LinkData {
  const row = bound.rows[0] ?? {}
  const field = bound.mapping.label
  const fallback = typeof config['label'] === 'string' ? (config['label'] as string) : '联动状态'
  return { label: field === undefined ? fallback : stringify(row[field]) || fallback }
}

function CloseIcon(): ReactElement {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true" style={{ display: 'block' }}>
      <path d="M2 2 L8 8 M8 2 L2 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function ChartLinkView({ data, config, style, emit, filter, clearFilter }: ComponentRenderProps<LinkData>): ReactElement {
  const showSource = config['showSource'] !== false
  const showCount = config['showCount'] !== false
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 13
  const [dismissed, setDismissed] = useState<string[]>([])

  const entries = Object.entries(filter)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([field, value]) => ({ field, value: String(value), key: `${field}=${String(value)}` }))
  const filterKey = entries.map(entry => entry.key).join('|')

  // A new filter state re-enables every condition the panel had dismissed locally.
  useEffect(() => {
    setDismissed([])
  }, [filterKey])

  const visible = entries.filter(entry => !dismissed.includes(entry.key))
  const clearOne = (entry: { field: string; value: string; key: string }): void => {
    setDismissed(previous => [...previous, entry.key])
    emit('filter', { field: entry.field, value: '' })
  }
  const clearAll = (): void => {
    for (const entry of entries) emit('filter', { field: entry.field, value: '' })
    setDismissed(entries.map(entry => entry.key))
    emit('click', { fields: entries.map(entry => entry.field) })
    clearFilter()
  }

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 8, width: '100%', height: '100%',
        boxSizing: 'border-box', padding: 10, overflow: 'hidden', fontFamily: FONT_STACK,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none', minWidth: 0 }}>
        <span
          style={{
            flex: 1, minWidth: 0, color: THEME.title, fontSize, fontWeight: 600,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {data.label}
        </span>
        {showCount && (
          <span
            style={{
              flex: 'none', color: entries.length > 0 ? accent : THEME.textDim, fontSize: 10,
              padding: '1px 7px', borderRadius: 8, border: `1px solid ${entries.length > 0 ? accent : THEME.cardBorder}`,
              whiteSpace: 'nowrap',
            }}
          >
            关联组件 {entries.length}
          </span>
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {entries.length === 0 && (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 4px', textAlign: 'center' }}>暂无联动条件</div>
        )}
        {visible.map(entry => (
          <div
            key={entry.key}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6,
              background: `${accent}14`, border: `1px solid ${accent}55`,
            }}
          >
            {showSource && (
              <span
                style={{
                  flex: 'none', maxWidth: '38%', color: THEME.textDim, fontSize: 10,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {entry.field}
              </span>
            )}
            <span
              style={{
                flex: 1, minWidth: 0, color: THEME.title, fontSize: fontSize - 1,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {entry.value}
            </span>
            <button
              type="button"
              aria-label={`清除 ${entry.field}`}
              onClick={() => clearOne(entry)}
              style={{
                flex: 'none', width: 18, height: 18, borderRadius: '50%', padding: 0, cursor: 'pointer',
                border: `1px solid ${THEME.cardBorder}`, background: 'transparent',
                color: THEME.textDim, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <CloseIcon />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={entries.length === 0}
        onClick={clearAll}
        style={{
          flex: 'none', padding: '5px 12px', borderRadius: 8, fontFamily: 'inherit',
          border: `1px solid ${entries.length === 0 ? THEME.cardBorder : accent}`,
          background: 'transparent', color: entries.length === 0 ? THEME.textDim : accent,
          fontSize: fontSize - 1, cursor: entries.length === 0 ? 'default' : 'pointer',
        }}
      >
        一键清除联动
      </button>
    </div>
  )
}

export const chartLink = defineComponent<LinkData>({
  id: 'ui.chart-link',
  kind: 'ui',
  source: 'self',
  name: { zh: '图表联动面板', en: 'Chart link panel' },
  description: {
    zh: '联动状态面板：展示当前联动筛选条件的来源与值、关联组件计数，支持单条清除与一键清除全部联动。',
    en: 'Linkage status panel showing each active filter condition with its source and value, a linked-component count, per-item clear and clear-all.',
  },
  keywords: ['link', 'interaction', '联动', '筛选状态', '清除'],
  version: '1.0.0',
  variants: [{ zh: '带来源', en: 'With source' }, { zh: '仅条件值', en: 'Values only' }],
  fields: [
    { key: 'label', label: { zh: '面板标题', en: 'Panel label' }, role: 'label', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showSource: { type: 'boolean', title: { zh: '显示条件来源', en: 'Show condition source' }, default: true },
      showCount: { type: 'boolean', title: { zh: '显示关联组件计数', en: 'Show linked count' }, default: true },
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
    { type: 'filter', label: { zh: '清除筛选', en: 'Filter clear' }, payload: '{ field, value: "" }' },
    { type: 'click', label: { zh: '点击清除', en: 'Clear click' }, payload: '{ fields }' },
  ],
  sample: () => ({
    rows: [{ title: '联动状态' }],
    mapping: { label: 'title' },
  }),
  prepare: prepareLink,
  render: props => <ChartLinkView {...props} />,
})
