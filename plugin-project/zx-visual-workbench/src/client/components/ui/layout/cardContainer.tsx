import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

interface CardEntry {
  key: string
  text: string
}

interface CardData {
  title: string
  footer: string
  entries: CardEntry[]
}

function asText(value: unknown): string {
  return value === undefined || value === null ? '' : String(value)
}

function prepareCard(bound: BoundData, _config: Record<string, unknown>): CardData {
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const seriesField = bound.mapping.series
  const first = bound.rows[0] ?? {}
  const entries: CardEntry[] = []
  for (let index = 0; index < bound.rows.length; index += 1) {
    const cell = seriesField === undefined ? '' : asText(bound.rows[index][seriesField])
    for (const part of cell.split(/[、，;；\n]/)) {
      const text = part.trim()
      if (text !== '') entries.push({ key: `${index}-${entries.length}`, text })
    }
  }
  return {
    title: labelField === undefined ? '' : asText(first[labelField]),
    footer: detailField === undefined ? '' : asText(first[detailField]),
    entries,
  }
}

export const cardContainer = defineComponent<CardData>({
  id: 'ui.card-container',
  kind: 'ui',
  source: 'self',
  name: { zh: '标准卡片容器', en: 'Card container' },
  description: {
    zh: '标准卡片容器：图标标题栏与右侧操作插槽区、条目内容区、底部说明，条目可点击并支持筛选高亮。',
    en: 'Standard card container with icon header, right-side action slot, entry rows and footer note; entries are clickable and react to filters.',
  },
  keywords: ['card', 'container', '卡片', '容器', '布局'],
  version: '1.0.0',
  variants: [{ zh: '标准卡片', en: 'Standard' }, { zh: '高架卡片', en: 'Elevated' }],
  fields: [
    { key: 'label', label: { zh: '标题字段', en: 'Title field' }, role: 'label', required: true },
    { key: 'series', label: { zh: '条目字段', en: 'Entry field' }, role: 'series', required: true, multiple: true },
    { key: 'detail', label: { zh: '说明字段', en: 'Footer field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showHeader: { type: 'boolean', title: { zh: '显示标题栏', en: 'Show header' }, default: true },
      showFooter: { type: 'boolean', title: { zh: '显示底部说明', en: 'Show footer' }, default: true },
      elevated: { type: 'boolean', title: { zh: '高架阴影', en: 'Elevated shadow' }, default: false },
      padding: { type: 'number', title: { zh: '内容内边距', en: 'Content padding' }, default: 14, min: 0, max: 40, step: 1, unit: 'px' },
      actions: { type: 'string-list', title: { zh: '右侧操作按钮', en: 'Header actions' }, default: ['刷新', '更多'] },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      radius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 8, min: 0, max: 20, unit: 'px' },
      titleSize: { type: 'number', title: { zh: '标题字号', en: 'Title size' }, default: 14, min: 11, max: 24, unit: 'px' },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击条目或操作', en: 'Entry or action click' }, payload: '{ label, item?, action? }' },
    { type: 'filter', label: { zh: '条目筛选', en: 'Entry filter' }, payload: '{ field: "series", value: item }' },
  ],
  sample: () => ({
    rows: [
      { project: '智能客服二期', items: '接口联调完成、压测报告通过、灰度发布就绪', note: '更新于 2026-12-05 · 负责人：交付一组' },
      { project: '智能客服二期', items: '知识库迁移 12 万条问答' },
      { project: '智能客服二期', items: '客服工作台埋点验收' },
    ],
    mapping: { label: 'project', series: 'items', detail: 'note' },
  }),
  prepare: prepareCard,
  render: ({ data, config, style, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    const titleSize = typeof style['titleSize'] === 'number' ? style['titleSize'] : 14
    const padding = typeof config['padding'] === 'number' ? config['padding'] : 14
    const showHeader = config['showHeader'] !== false
    const showFooter = config['showFooter'] !== false
    const elevated = config['elevated'] === true
    const actions = Array.isArray(config['actions'])
      ? (config['actions'] as unknown[]).map(item => asText(item)).filter(item => item !== '')
      : []
    const activeItem = asText(filter['series'])
    return (
      <div
        style={{
          display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box',
          background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: radius,
          boxShadow: elevated ? '0 10px 28px rgba(0, 0, 0, 0.45)' : 'none', overflow: 'hidden',
        }}
      >
        {showHeader && (
          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 8, flex: 'none',
              padding: '10px 14px', borderBottom: `1px solid ${THEME.cardBorder}`,
            }}
          >
            <svg width={16} height={16} viewBox="0 0 16 16" style={{ flex: 'none' }}>
              <rect x={1} y={1} width={14} height={14} rx={4} fill={`${accent}22`} stroke={accent} strokeWidth={1} />
              <rect x={4} y={5} width={8} height={1.6} rx={0.8} fill={accent} />
              <rect x={4} y={8.6} width={5.4} height={1.6} rx={0.8} fill={accent} opacity={0.65} />
            </svg>
            <span
              style={{
                color: THEME.title, fontSize: titleSize, fontWeight: 600, flex: 1, minWidth: 0,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {data.title !== '' ? data.title : '未命名卡片'}
            </span>
            <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
              {actions.map(action => (
                <button
                  key={action}
                  onClick={() => emit('click', { label: data.title, action })}
                  style={{
                    border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim,
                    borderRadius: 6, fontSize: 11, padding: '2px 9px', cursor: 'pointer', fontFamily: 'inherit',
                    maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                >
                  {action}
                </button>
              ))}
            </div>
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding }}>
          {activeItem !== '' && (
            <button
              onClick={() => clearFilter()}
              style={{
                border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim,
                borderRadius: 6, fontSize: 11, padding: '2px 10px', cursor: 'pointer', marginBottom: 8,
                fontFamily: 'inherit', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              清除筛选：{activeItem} ✕
            </button>
          )}
          {data.entries.length === 0 ? (
            <div style={{ color: THEME.textDim, fontSize: 12, padding: '18px 0', textAlign: 'center' }}>暂无数据</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {data.entries.map(entry => {
                const matched = activeItem !== '' && entry.text === activeItem
                const dimmed = activeItem !== '' && !matched
                return (
                  <div
                    key={entry.key}
                    onClick={() => {
                      emit('click', { label: data.title, item: entry.text })
                      emit('filter', { field: 'series', value: entry.text })
                    }}
                    style={{
                      display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 8px', borderRadius: 6,
                      cursor: 'pointer', opacity: dimmed ? 0.45 : 1,
                      background: matched ? `${accent}18` : 'transparent',
                      border: matched ? `1px solid ${accent}` : '1px solid transparent',
                    }}
                  >
                    <span style={{ color: accent, fontSize: 12, lineHeight: 1.7, flex: 'none' }}>›</span>
                    <span style={{ color: THEME.text, fontSize: 12.5, lineHeight: 1.7, minWidth: 0, wordBreak: 'break-word' }}>
                      {entry.text}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
        {showFooter && data.footer !== '' && (
          <div
            style={{
              flex: 'none', borderTop: `1px solid ${THEME.cardBorder}`, padding: '7px 14px',
              color: THEME.textDim, fontSize: 11, lineHeight: 1.6,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            {data.footer}
          </div>
        )}
      </div>
    )
  },
})
