import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { CODE_FONT_STACK, THEME, colorAt } from '../../registry/toolkit'

interface TimelineEntry {
  time: string
  title: string
  detail: string
  category: string
  status: 'done' | 'active' | 'planned'
}

interface TimelineData {
  entries: TimelineEntry[]
}

function prepareTimeline(bound: BoundData, config: Record<string, unknown>): TimelineData {
  const timeField = bound.mapping.time ?? bound.mapping.category
  const titleField = bound.mapping.label ?? bound.mapping.category
  const detailField = bound.mapping.detail
  const statusField = bound.mapping.group
  const entries = bound.rows.map((row): TimelineEntry => {
    const status = String(row[statusField ?? ''] ?? 'done')
    return {
      time: String(row[timeField ?? ''] ?? ''),
      title: String(row[titleField ?? ''] ?? ''),
      detail: detailField === undefined ? '' : String(row[detailField] ?? ''),
      category: String(row[bound.mapping.series ?? ''] ?? ''),
      status: status === 'active' ? 'active' : status === 'planned' ? 'planned' : 'done',
    }
  })
  const order = config['sort'] === 'desc' ? -1 : 1
  entries.sort((a, b) => a.time.localeCompare(b.time) * order)
  return { entries }
}

export const timelineChart = defineComponent<TimelineData>({
  id: 'process.timeline',
  kind: 'process',
  source: 'self',
  name: { zh: '经历时间轴', en: 'Experience timeline' },
  description: {
    zh: '纵向时间轴：按时间顺序展示经历/事件，支持状态标记、类别配色、点击展开详情与筛选联动。',
    en: 'Vertical timeline with status markers, category colors, expandable details and filter linking.',
  },
  keywords: ['timeline', '时间轴', '经历', '事件'],
  version: '1.0.0',
  variants: [{ zh: '正序', en: 'Ascending' }, { zh: '倒序', en: 'Descending' }],
  fields: [
    { key: 'time', label: { zh: '时间字段', en: 'Time field' }, role: 'time', required: true },
    { key: 'label', label: { zh: '标题字段', en: 'Title field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '详情字段', en: 'Detail field' }, role: 'detail', required: false },
    { key: 'group', label: { zh: '状态字段', en: 'Status field' }, role: 'group', required: false },
    { key: 'series', label: { zh: '类别字段', en: 'Category field' }, role: 'series', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      sort: {
        type: 'enum',
        title: { zh: '排序', en: 'Sort' },
        default: 'asc',
        options: [
          { value: 'asc', label: { zh: '正序', en: 'Ascending' } },
          { value: 'desc', label: { zh: '倒序', en: 'Descending' } },
        ],
      },
      showDetail: { type: 'boolean', title: { zh: '展开详情', en: 'Expand details' }, default: true },
      maxItems: { type: 'number', title: { zh: '最大条目', en: 'Max items' }, default: 20, min: 1, max: 100 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      lineColor: { type: 'color', title: { zh: '轴线颜色', en: 'Axis line' }, default: THEME.grid },
      compact: { type: 'boolean', title: { zh: '紧凑模式', en: 'Compact' }, default: false },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击条目', en: 'Entry click' }, payload: '{ time, title, category }' },
    { type: 'selection', label: { zh: '选中类别', en: 'Category selection' }, payload: '{ category }' },
    { type: 'expand', label: { zh: '展开条目', en: 'Expand' }, payload: '{ title }' },
    { type: 'collapse', label: { zh: '收起条目', en: 'Collapse' }, payload: '{ title }' },
  ],
  sample: () => ({
    rows: [
      { period: '2019-07', role: '校招入职 · 研发工程师', detail: '参与推荐系统核心模块开发', status: 'done', track: '研发' },
      { period: '2021-03', role: '晋升 · 高级研发工程师', detail: '负责分布式训练平台，团队 8 人', status: 'done', track: '研发' },
      { period: '2023-01', role: '转岗 · 数据平台负责人', detail: '主导数据治理专项，覆盖 40+ 业务域', status: 'done', track: '管理' },
      { period: '2025-06', role: '晋升 · 技术总监', detail: '规划年度技术战略与人才梯队', status: 'active', track: '管理' },
    ],
    mapping: { time: 'period', label: 'role', detail: 'detail', group: 'status', series: 'track' },
  }),
  prepare: prepareTimeline,
  render: ({ data, config, style, emit, filter }) => {
    const showDetail = config['showDetail'] !== false
    const maxItems = typeof config['maxItems'] === 'number' ? config['maxItems'] : 20
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const lineColor = typeof style['lineColor'] === 'string' ? (style['lineColor'] as string) : THEME.grid
    const compact = style['compact'] === true
    const activeCategory = typeof filter['category'] === 'string' ? (filter['category'] as string) : undefined
    const entries = data.entries
      .filter(entry => activeCategory === undefined || entry.category === activeCategory)
      .slice(0, maxItems)
    if (entries.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: compact ? '4px 8px' : '8px 12px' }}>
        {activeCategory !== undefined && (
          <button
            onClick={() => emit('filter', { field: 'category', value: '' })}
            style={{ alignSelf: 'flex-start', marginBottom: 8, border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 6, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
          >
            清除筛选：{activeCategory} ✕
          </button>
        )}
        {entries.map((entry, index) => {
          const dotColor = entry.status === 'active' ? accent : entry.status === 'planned' ? THEME.textDim : (entry.category !== '' ? colorAt(index) : THEME.ok)
          return (
            <div
              key={`${entry.time}-${entry.title}`}
              style={{ display: 'flex', gap: 10, cursor: 'pointer', padding: compact ? '4px 0' : '8px 0' }}
              onClick={() => {
                emit('click', { time: entry.time, title: entry.title, category: entry.category })
                emit('expand', { title: entry.title })
                if (entry.category !== '') emit('selection', { category: entry.category })
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 12, flex: 'none' }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: dotColor, marginTop: 4, boxShadow: entry.status === 'active' ? `0 0 0 3px ${accent}33` : 'none' }} />
                {index < entries.length - 1 && <span style={{ flex: 1, width: 2, background: lineColor, marginTop: 2 }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0, paddingBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ color: THEME.textDim, fontSize: 11, fontFamily: CODE_FONT_STACK }}>{entry.time}</span>
                  <span style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>{entry.title}</span>
                </div>
                {showDetail && entry.detail !== '' && (
                  <div style={{ color: THEME.text, fontSize: 12, marginTop: 2, lineHeight: 1.5 }}>{entry.detail}</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  },
})
