import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface InfoPair {
  key: string
  value: string
}

interface InfoCardData {
  title: string
  detail: string
  pairs: InfoPair[]
}

/** Parses `k1:v1|k2:v2` into pairs; accepts `|`/`｜` separators and `:`/`：` delimiters. */
function parsePairs(raw: string): InfoPair[] {
  return raw
    .split(/[|｜]/)
    .map(entry => entry.trim())
    .filter(entry => entry !== '')
    .map(entry => {
      const at = entry.search(/[:：]/)
      return at < 0
        ? { key: entry, value: '' }
        : { key: entry.slice(0, at).trim(), value: entry.slice(at + 1).trim() }
    })
}

function prepareInfoCard(bound: BoundData, config: Record<string, unknown>): InfoCardData {
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const seriesField = bound.mapping.series
  const first = bound.rows[0] ?? {}
  const title = labelField === undefined
    ? String(config['title'] ?? '')
    : stringify(first[labelField]) || String(config['title'] ?? '')
  const detail = detailField === undefined
    ? String(config['detail'] ?? '')
    : bound.rows.map(row => stringify(row[detailField])).filter(text => text !== '').join('；')
  const pairs: InfoPair[] = []
  const seen = new Set<string>()
  for (const row of bound.rows) {
    if (seriesField === undefined) continue
    for (const pair of parsePairs(stringify(row[seriesField]))) {
      if (seen.has(pair.key)) continue
      seen.add(pair.key)
      pairs.push(pair)
    }
  }
  return { title, detail, pairs }
}

export const infoCard = defineComponent<InfoCardData>({
  id: 'ui.info-card',
  kind: 'ui',
  source: 'self',
  name: { zh: '信息卡', en: 'Info card' },
  description: {
    zh: '信息卡：标题、描述与多行键值对，支持多列排布与折叠展开，适合展示人员档案、组织概况等结构化信息。',
    en: 'Info card with title, description and multi-line key-value pairs, multi-column layout and collapsible body.',
  },
  keywords: ['info', 'card', 'key-value', '信息卡', '键值对', '档案', '折叠'],
  version: '1.0.0',
  variants: [
    { zh: '多列键值对', en: 'Multi-column pairs' },
    { zh: '可折叠', en: 'Collapsible' },
    { zh: '带描述', en: 'With description' },
  ],
  fields: [
    { key: 'label', label: { zh: '标题字段', en: 'Title field' }, role: 'label', required: false },
    { key: 'detail', label: { zh: '描述字段', en: 'Detail field' }, role: 'detail', required: false },
    { key: 'series', label: { zh: '键值对字段', en: 'Key-value field' }, role: 'series', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      title: { type: 'string', title: { zh: '默认标题', en: 'Default title' }, default: '基本信息' },
      detail: { type: 'string', title: { zh: '默认描述', en: 'Default detail' }, default: '' },
      showTitle: { type: 'boolean', title: { zh: '显示标题', en: 'Show title' }, default: true },
      collapsible: { type: 'boolean', title: { zh: '可折叠', en: 'Collapsible' }, default: true },
      defaultCollapsed: { type: 'boolean', title: { zh: '默认折叠', en: 'Default collapsed' }, default: false },
      columns: { type: 'number', title: { zh: '键值列数', en: 'Pair columns' }, default: 2, min: 1, max: 4, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      radius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 16 },
      spacing: {
        type: 'enum',
        title: { zh: '密度', en: 'Density' },
        default: 'comfortable',
        options: [
          { value: 'comfortable', label: { zh: '标准', en: 'Comfortable' } },
          { value: 'compact', label: { zh: '紧凑', en: 'Compact' } },
        ],
      },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击键值对', en: 'Pair click' }, payload: '{ key, value }' },
    { type: 'expand', label: { zh: '展开', en: 'Expand' }, payload: '{ title }' },
    { type: 'collapse', label: { zh: '折叠', en: 'Collapse' }, payload: '{ title }' },
  ],
  sample: () => ({
    rows: [
      {
        name: '张伟',
        summary: '研发一部负责人，2018 年入职，主导数据平台建设。',
        profile: '工号:E10243|部门:研发一部|职级:P8|汇报:CTO 办公室|入职:2018-04-16|用工形式:正式',
      },
    ],
    mapping: { label: 'name', detail: 'summary', series: 'profile' },
  }),
  prepare: prepareInfoCard,
  render: ({ data, config, style, emit }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    const compact = style['spacing'] === 'compact'
    const showTitle = config['showTitle'] !== false
    const collapsible = config['collapsible'] !== false
    const defaultCollapsed = config['defaultCollapsed'] === true
    // Without a clickable summary the body must stay open, otherwise its data is unreachable.
    const canToggle = showTitle && collapsible
    const columns = Math.max(1, Math.min(4, typeof config['columns'] === 'number' ? Math.round(config['columns']) : 2))
    const empty = data.pairs.length === 0 && data.detail === ''
    return (
      <details
        className="zx-info-card"
        open={canToggle ? !defaultCollapsed : true}
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto',
          background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: radius,
          padding: compact ? '8px 10px' : '12px 14px',
        }}
        onToggle={event => {
          emit(event.currentTarget.open ? 'expand' : 'collapse', { title: data.title })
        }}
      >
        <style>{`
          .zx-info-card summary { list-style: none; outline: none; }
          .zx-info-card summary::-webkit-details-marker { display: none; }
          .zx-info-card[open] > summary .zx-info-chev { transform: rotate(90deg); }
        `}</style>
        {showTitle && (
          <summary
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              cursor: collapsible ? 'pointer' : 'default',
              pointerEvents: collapsible ? 'auto' : 'none',
            }}
          >
            {collapsible && (
              <svg className="zx-info-chev" width={12} height={12} viewBox="0 0 12 12" style={{ transition: 'transform 0.15s ease', flex: 'none' }}>
                <path d="M4 2.5 L8.5 6 L4 9.5" fill="none" stroke={accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            <span style={{ color: THEME.title, fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {data.title}
            </span>
          </summary>
        )}
        {data.detail !== '' && (
          <div style={{ color: THEME.textDim, fontSize: 12, lineHeight: 1.6, marginTop: showTitle ? 6 : 0 }}>{data.detail}</div>
        )}
        {empty ? (
          <div style={{ color: THEME.textDim, fontSize: 12, padding: '10px 2px' }}>暂无数据</div>
        ) : (
          <div
            style={{
              display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gap: compact ? '6px 12px' : '10px 16px', marginTop: 10,
            }}
          >
            {data.pairs.map(pair => (
              <div
                key={pair.key}
                style={{ minWidth: 0, cursor: 'pointer' }}
                onClick={() => emit('click', { key: pair.key, value: pair.value })}
              >
                <div style={{ color: THEME.textDim, fontSize: 11, marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pair.key}
                </div>
                <div style={{ color: THEME.text, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pair.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </details>
    )
  },
})
