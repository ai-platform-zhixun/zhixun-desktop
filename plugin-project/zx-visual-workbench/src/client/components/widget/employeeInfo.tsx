import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { THEME, colorAt } from '../../registry/toolkit'
import { metricCard } from '../ui/metricCard'

interface EmployeeInfoData {
  name: string
  title: string
  department: string
  tags: string[]
  metrics: { label: string; value: number; unit: string }[]
  summary: string
}

function prepareEmployeeInfo(bound: BoundData, _config: Record<string, unknown>): EmployeeInfoData {
  const row = bound.rows[0] ?? {}
  const read = (role: string, fallback = ''): string => {
    const field = bound.mapping[role]
    return field === undefined ? fallback : String(row[field] ?? fallback)
  }
  const metrics: { label: string; value: number; unit: string }[] = []
  for (const [role, label, unit] of [['value', '关键成果', '项'], ['size', '团队规模', '人'], ['weight', '投入指数', '%']] as const) {
    const field = bound.mapping[role]
    if (field === undefined) continue
    metrics.push({ label, value: Number(row[field]) || 0, unit })
  }
  return {
    name: read('label', '未命名'),
    title: read('category'),
    department: read('group'),
    tags: read('series') === '' ? [] : read('series').split(/[、,，]/).filter(Boolean),
    metrics,
    summary: read('detail'),
  }
}

export const employeeInfo = defineComponent<EmployeeInfoData>({
  id: 'widget.employee-info',
  kind: 'widget',
  source: 'self',
  name: { zh: '员工信息控件', en: 'Employee info widget' },
  description: {
    zh: '员工画像头部控件：基础信息、标签与关键指标（组合指标卡），支持标签筛选联动与详情点击。',
    en: 'Employee profile header widget combining identity, tags and metric cards, with tag filter linking.',
  },
  keywords: ['employee', 'profile', '员工', '画像', '信息'],
  version: '1.0.0',
  variants: [{ zh: '紧凑', en: 'Compact' }, { zh: '完整', en: 'Full' }],
  fields: [
    { key: 'label', label: { zh: '姓名字段', en: 'Name field' }, role: 'label', required: true },
    { key: 'category', label: { zh: '职位字段', en: 'Title field' }, role: 'category', required: false },
    { key: 'group', label: { zh: '部门字段', en: 'Department field' }, role: 'group', required: false },
    { key: 'series', label: { zh: '标签字段', en: 'Tags field' }, role: 'series', required: false },
    { key: 'detail', label: { zh: '简介字段', en: 'Summary field' }, role: 'detail', required: false },
    { key: 'value', label: { zh: '成果数值', en: 'Achievement value' }, role: 'value', required: false },
    { key: 'size', label: { zh: '团队规模', en: 'Team size' }, role: 'size', required: false },
    { key: 'weight', label: { zh: '投入指数', en: 'Engagement' }, role: 'weight', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showMetrics: { type: 'boolean', title: { zh: '显示指标区', en: 'Show metrics' }, default: true },
      showSummary: { type: 'boolean', title: { zh: '显示简介', en: 'Show summary' }, default: true },
      avatarInitials: { type: 'boolean', title: { zh: '首字头像', en: 'Initials avatar' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      avatarSize: { type: 'number', title: { zh: '头像尺寸', en: 'Avatar size' }, default: 52, min: 32, max: 96 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击控件', en: 'Widget click' }, payload: '{ name }' },
    { type: 'filter', label: { zh: '标签筛选', en: 'Tag filter' }, payload: '{ field: "category", value: tag }' },
    { type: 'selection', label: { zh: '选中标签', en: 'Tag selection' }, payload: '{ tag }' },
  ],
  sample: () => ({
    rows: [{
      name: '林晓', title: '技术总监', dept: '数据平台部',
      tags: '架构设计、团队管理、数据治理', summary: '12 年研发经验，主导数据治理专项与平台化建设。',
      achievements: 23, team: 46, engagement: 92,
    }],
    mapping: {
      label: 'name', category: 'title', group: 'dept', series: 'tags', detail: 'summary',
      value: 'achievements', size: 'team', weight: 'engagement',
    },
  }),
  prepare: prepareEmployeeInfo,
  render: ({ data, config, style, width, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const avatarSize = typeof style['avatarSize'] === 'number' ? style['avatarSize'] : 52
    const showMetrics = config['showMetrics'] !== false
    const showSummary = config['showSummary'] !== false
    const activeTag = typeof filter['category'] === 'string' && filter['category'] !== '' ? (filter['category'] as string) : undefined
    return (
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', height: '100%', boxSizing: 'border-box', padding: '12px 16px', overflowY: 'auto' }}
        onClick={() => emit('click', { name: data.name })}
      >
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <div
            style={{
              width: avatarSize, height: avatarSize, borderRadius: '50%', flex: 'none',
              background: `linear-gradient(135deg, ${accent}, ${colorAt(3)})`, color: THEME.title,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: avatarSize * 0.38, fontWeight: 600,
            }}
          >
            {config['avatarInitials'] !== false ? data.name.slice(0, 1) : ''}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ color: THEME.title, fontSize: 18, fontWeight: 600 }}>{data.name}</span>
              <span style={{ color: THEME.text, fontSize: 13 }}>{data.title}</span>
              <span style={{ color: THEME.textDim, fontSize: 12 }}>{data.department}</span>
            </div>
            {data.tags.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                {data.tags.map(tag => (
                  <button
                    key={tag}
                    onClick={event => {
                      event.stopPropagation()
                      if (activeTag === tag) clearFilter()
                      else emit('filter', { field: 'category', value: tag })
                      emit('selection', { tag })
                    }}
                    style={{
                      border: `1px solid ${activeTag === tag ? accent : THEME.cardBorder}`,
                      background: activeTag === tag ? `${accent}22` : 'transparent',
                      color: activeTag === tag ? accent : THEME.text, borderRadius: 10, fontSize: 11,
                      padding: '2px 10px', cursor: 'pointer',
                    }}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {showSummary && data.summary !== '' && (
          <div style={{ color: THEME.text, fontSize: 12, lineHeight: 1.6 }}>{data.summary}</div>
        )}
        {showMetrics && data.metrics.length > 0 && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {data.metrics.map(metric => (
              <div key={metric.label} style={{ flex: '1 1 120px', minWidth: 110, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.bg }}>
                {metricCard.render({
                  data: { value: metric.value, label: metric.label, unit: metric.unit },
                  config: { clickable: true },
                  style: { accent, valueSize: 22, align: 'left' },
                  width, height: 72,
                  emit, filter, clearFilter,
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  },
})
