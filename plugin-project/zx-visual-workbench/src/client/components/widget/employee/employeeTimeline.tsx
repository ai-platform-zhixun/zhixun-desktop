import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { timelineChart } from '../../process/timeline'
import { tag } from '../../ui/info/tag'

type TimelineView = ReturnType<typeof timelineChart.prepare>
type TagView = ReturnType<typeof tag.prepare>

interface EmployeeTimelineData {
  timeline: TimelineView
  tags: TagView
  total: number
}

function prepareEmployeeTimeline(bound: BoundData, config: Record<string, unknown>): EmployeeTimelineData {
  const timeline = timelineChart.prepare(bound, config)
  const seriesField = bound.mapping.series
  const types: string[] = []
  for (const row of bound.rows) {
    const entry = seriesField === undefined ? '' : stringify(row[seriesField])
    if (entry !== '' && !types.includes(entry)) types.push(entry)
  }
  return {
    timeline,
    tags: { tags: types.map(type => ({ value: type, group: type })) },
    total: timeline.entries.length,
  }
}

export const employeeTimeline = defineComponent<EmployeeTimelineData>({
  id: 'widget.employee-timeline',
  kind: 'widget',
  source: 'self',
  name: { zh: '经历时间轴控件', en: 'Employee timeline widget' },
  description: {
    zh: '员工经历时间轴：类型筛选条（任职/项目/培训）过滤纵向时间轴，状态标记与详情展开，筛选为控件内部联动状态。',
    en: 'Employee experience timeline: a type filter bar (position / project / training) narrows the vertical timeline with status markers and expandable details; filtering is internal widget state.',
  },
  keywords: ['employee', 'timeline', '经历', '时间轴', '任职', '培训'],
  version: '1.0.0',
  variants: [{ zh: '正序', en: 'Ascending' }, { zh: '倒序', en: 'Descending' }],
  fields: [
    { key: 'time', label: { zh: '时间字段', en: 'Time field' }, role: 'time', required: true },
    { key: 'label', label: { zh: '事件标题字段', en: 'Event title field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '详情字段', en: 'Detail field' }, role: 'detail', required: false },
    { key: 'group', label: { zh: '状态字段（done/active/planned）', en: 'Status field (done/active/planned)' }, role: 'group', required: false },
    { key: 'series', label: { zh: '类型字段（任职/项目/培训）', en: 'Type field (position/project/training)' }, role: 'series', required: true },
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
      maxItems: { type: 'number', title: { zh: '最大条目', en: 'Max items' }, default: 20, min: 1, max: 100, step: 1 },
      showTypeBar: { type: 'boolean', title: { zh: '显示类型筛选条', en: 'Show type filter bar' }, default: true },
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
    { type: 'click', label: { zh: '点击经历条目', en: 'Entry click' }, payload: '{ time, title, category }' },
    { type: 'selection', label: { zh: '选中类型/条目', en: 'Type / entry selection' }, payload: '{ category }' },
    { type: 'filter', label: { zh: '类型筛选', en: 'Type filter' }, payload: '{ field: "category", value: type }' },
  ],
  sample: () => ({
    rows: [
      { period: '2017-07', role: '校招入职 · 研发工程师', detail: '参与推荐系统核心模块开发', status: 'done', track: '任职' },
      { period: '2019-03', role: '晋升 · 高级研发工程师', detail: '负责分布式训练平台，带教 4 名新人', status: 'done', track: '任职' },
      { period: '2020-05', role: '实时数仓 v1 建设', detail: '主导实时数仓从 0 到 1，日处理数据 8TB', status: 'done', track: '项目' },
      { period: '2021-09', role: '数据治理专项', detail: '担任专项负责人，覆盖 40+ 业务域数据标准', status: 'done', track: '项目' },
      { period: '2022-04', role: '领导力发展计划', detail: '完成为期 6 个月的管理者训练营', status: 'done', track: '培训' },
      { period: '2023-01', role: '转岗 · 数据平台负责人', detail: '负责平台架构与团队管理，团队 12 人', status: 'done', track: '任职' },
      { period: '2024-06', role: '指标中台建设项目', detail: '统一指标口径，服务 20+ 分析场景', status: 'done', track: '项目' },
      { period: '2025-03', role: '晋升 · 技术总监', detail: '规划年度技术战略与人才梯队', status: 'active', track: '任职' },
      { period: '2025-09', role: 'AI 工程化培训', detail: '大模型应用与 AI 平台工程课程', status: 'planned', track: '培训' },
    ],
    mapping: { time: 'period', label: 'role', detail: 'detail', group: 'status', series: 'track' },
  }),
  prepare: prepareEmployeeTimeline,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [activeType, setActiveType] = useState<string | null>(null)
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const showTypeBar = config['showTypeBar'] !== false && data.tags.tags.length > 0
    const childEmit = (type: Parameters<typeof emit>[0], payload: Parameters<typeof emit>[1]): void => {
      if (type === 'filter') {
        const value = typeof payload['value'] === 'string' ? payload['value'] : ''
        setActiveType(previous => (value === '' ? null : previous === value ? null : value))
      }
      emit(type, payload)
    }
    const childClear = (): void => {
      setActiveType(null)
      clearFilter()
    }
    const outerFilter = typeof filter['category'] === 'string' && filter['category'] !== '' ? (filter['category'] as string) : undefined
    const effective = activeType ?? outerFilter
    const timelineFilter = effective === undefined ? {} : { category: effective }
    if (data.total === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 12px', background: THEME.bg, gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 14, fontWeight: 600 }}>经历时间轴</span>
          <span style={{ color: THEME.textDim, fontSize: 11 }}>共 {data.total} 条</span>
          {effective !== undefined && (
            <button
              onClick={() => childClear()}
              style={{ marginLeft: 'auto', border: `1px solid ${accent}66`, background: `${accent}1f`, color: accent, borderRadius: 10, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
            >
              筛选：{effective} ×
            </button>
          )}
        </div>
        {showTypeBar && (
          <div style={{ width: '100%', minHeight: 32, flex: 'none' }}>
            {tag.render({
              data: data.tags,
              config: { variant: 'soft', closable: false, maxTags: 12 },
              style: { fontSize: 12 },
              width,
              height: 32,
              emit: childEmit,
              filter: timelineFilter,
              clearFilter: childClear,
            })}
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
          {timelineChart.render({
            data: data.timeline,
            config: { sort: config['sort'] ?? 'asc', showDetail: config['showDetail'] !== false, maxItems: config['maxItems'] ?? 20 },
            style: { accent, lineColor: style['lineColor'], compact: style['compact'] === true },
            width,
            height,
            emit: childEmit,
            filter: timelineFilter,
            clearFilter: childClear,
          })}
        </div>
      </div>
    )
  },
})
