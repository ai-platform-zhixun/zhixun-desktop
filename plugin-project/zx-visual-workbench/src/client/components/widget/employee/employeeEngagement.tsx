import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { progressBar } from '../../ui/info/progressBar'
import { barChart } from '../../charts/bar'
import { numberDisplay } from '../../ui/info/numberDisplay'

type ProgressView = ReturnType<typeof progressBar.prepare>
type HoursView = ReturnType<typeof barChart.prepare>

interface EmployeeEngagementData {
  mix: ProgressView
  hours: HoursView
  totalHours: number
  months: number
  types: number
}

function prepareEmployeeEngagement(bound: BoundData, _config: Record<string, unknown>): EmployeeEngagementData {
  const timeField = bound.mapping.time
  const seriesField = bound.mapping.series
  const valueField = bound.mapping.value
  const typeTotals = new Map<string, number>()
  const months = new Set<string>()
  let total = 0
  for (const row of bound.rows) {
    const type = seriesField === undefined ? '' : stringify(row[seriesField])
    const month = timeField === undefined ? '' : stringify(row[timeField])
    const hours = valueField === undefined ? 0 : Number(row[valueField]) || 0
    if (month !== '') months.add(month)
    total += hours
    typeTotals.set(type, (typeTotals.get(type) ?? 0) + hours)
  }
  const segments = [...typeTotals.entries()].map(([name, value]) => ({
    name,
    value,
    percent: total > 0 ? (value / total) * 100 : 0,
  }))
  const hourRows = bound.rows.map(row => ({
    m: timeField === undefined ? '' : stringify(row[timeField]),
    h: valueField === undefined ? 0 : Number(row[valueField]) || 0,
    s: seriesField === undefined ? '' : stringify(row[seriesField]),
  })).sort((a, b) => a.m.localeCompare(b.m))
  return {
    mix: { segments },
    hours: barChart.prepare(
      { rows: hourRows, mapping: { category: 'm', value: 'h', series: 's' }, fields: ['m', 'h', 's'] },
      {},
    ),
    totalHours: Math.round(total * 10) / 10,
    months: months.size,
    types: typeTotals.size,
  }
}

export const employeeEngagement = defineComponent<EmployeeEngagementData>({
  id: 'widget.employee-engagement',
  kind: 'widget',
  source: 'self',
  name: { zh: '工作投入控件', en: 'Employee engagement widget' },
  description: {
    zh: '员工工作投入：项目/事务/学习投入占比堆叠条、月度工时分布柱状图与累计工时大数字，点击占比分段筛选工时系列。',
    en: 'Employee engagement: stacked project / routine / learning share bar, monthly hours bar chart and total hours display; clicking a share segment filters the hour series.',
  },
  keywords: ['employee', 'engagement', '工时', '投入', '占比', '学习'],
  version: '1.0.0',
  variants: [{ zh: '堆叠工时', en: 'Stacked hours' }, { zh: '分组工时', en: 'Grouped hours' }],
  fields: [
    { key: 'series', label: { zh: '投入类型字段', en: 'Engagement type field' }, role: 'series', required: true },
    { key: 'value', label: { zh: '占比/工时字段', en: 'Share / hours field' }, role: 'value', required: true },
    { key: 'time', label: { zh: '月份字段', en: 'Month field' }, role: 'time', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showMix: { type: 'boolean', title: { zh: '显示投入占比', en: 'Show engagement mix' }, default: true },
      showTotal: { type: 'boolean', title: { zh: '显示累计工时', en: 'Show total hours' }, default: true },
      barMode: {
        type: 'enum',
        title: { zh: '工时图形式', en: 'Hours bar mode' },
        default: 'stacked',
        options: [
          { value: 'stacked', label: { zh: '堆叠', en: 'Stacked' } },
          { value: 'grouped', label: { zh: '分组', en: 'Grouped' } },
        ],
      },
      showValues: { type: 'boolean', title: { zh: '显示工时数值', en: 'Show hour values' }, default: false },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '类型配色', en: 'Type palette' }, default: [] },
    },
  },
  events: [
    { type: 'filter', label: { zh: '投入类型筛选', en: 'Engagement type filter' }, payload: '{ field: "series", value: type }' },
    { type: 'selection', label: { zh: '选中类型/月份', en: 'Type / month selection' }, payload: '{ segment, category, value }' },
  ],
  sample: () => ({
    rows: [
      { month: '2025-01', type: '项目', hours: 128 },
      { month: '2025-02', type: '项目', hours: 116 },
      { month: '2025-03', type: '项目', hours: 142 },
      { month: '2025-04', type: '项目', hours: 138 },
      { month: '2025-05', type: '项目', hours: 146 },
      { month: '2025-06', type: '项目', hours: 134 },
      { month: '2025-01', type: '事务', hours: 42 },
      { month: '2025-02', type: '事务', hours: 48 },
      { month: '2025-03', type: '事务', hours: 38 },
      { month: '2025-04', type: '事务', hours: 44 },
      { month: '2025-05', type: '事务', hours: 36 },
      { month: '2025-06', type: '事务', hours: 40 },
      { month: '2025-01', type: '学习', hours: 14 },
      { month: '2025-02', type: '学习', hours: 18 },
      { month: '2025-03', type: '学习', hours: 12 },
      { month: '2025-04', type: '学习', hours: 16 },
      { month: '2025-05', type: '学习', hours: 20 },
      { month: '2025-06', type: '学习', hours: 22 },
    ],
    mapping: { series: 'type', value: 'hours', time: 'month' },
  }),
  prepare: prepareEmployeeEngagement,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [activeType, setActiveType] = useState<string | null>(null)
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const palette = Array.isArray(style['palette']) ? (style['palette'] as string[]) : []
    const showMix = config['showMix'] !== false
    const showTotal = config['showTotal'] !== false
    const progressEmit = (type: Parameters<typeof emit>[0], payload: Parameters<typeof emit>[1]): void => {
      if (type === 'selection') {
        const segment = typeof payload['segment'] === 'string' ? payload['segment'] : ''
        if (segment !== '') {
          const next = activeType === segment ? null : segment
          setActiveType(next)
          emit('filter', { field: 'series', value: next ?? '' })
        }
      }
      emit(type, payload)
    }
    const childClear = (): void => {
      setActiveType(null)
      clearFilter()
    }
    const outerFilter = typeof filter['series'] === 'string' && filter['series'] !== ''
      ? (filter['series'] as string)
      : typeof filter['category'] === 'string' && filter['category'] !== ''
        ? (filter['category'] as string)
        : undefined
    const effective = activeType ?? outerFilter
    const barFilter = effective === undefined ? {} : { category: effective }
    if (data.hours.series.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const chartH = Math.max(150, Math.round(height * 0.52))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 12px', background: THEME.bg, gap: 10, overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 14, fontWeight: 600 }}>工作投入</span>
          <span style={{ color: THEME.textDim, fontSize: 11 }}>近 {data.months} 个月 · {data.types} 类投入</span>
          {effective !== undefined && (
            <button
              onClick={() => childClear()}
              style={{ marginLeft: 'auto', border: `1px solid ${accent}66`, background: `${accent}1f`, color: accent, borderRadius: 10, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
            >
              筛选：{effective} ×
            </button>
          )}
        </div>
        {(showMix || showTotal) && (
          <div style={{ display: 'flex', gap: 10, flex: 'none' }}>
            {showMix && (
              <div style={{ flex: 1, minWidth: 0, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card }}>
                <div style={{ padding: '8px 12px 0', color: THEME.textDim, fontSize: 11 }}>投入占比（点击分段筛选工时）</div>
                {progressBar.render({
                  data: data.mix,
                  config: { mode: 'stacked', showPercent: true, thickness: 12, striped: false, status: 'ok' },
                  style: { accent, palette, track: THEME.grid },
                  width,
                  height: 92,
                  emit: progressEmit,
                  filter: barFilter,
                  clearFilter: childClear,
                })}
              </div>
            )}
            {showTotal && (
              <div style={{ width: 176, flex: 'none', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card }}>
                {numberDisplay.render({
                  data: { value: data.totalHours, caption: '累计工时' },
                  config: { format: 'plain', separator: true, suffix: '小时', showCaption: true, animate: true },
                  style: { accent, accent2: '#00b6a5', valueSize: 30, align: 'center' },
                  width: 176,
                  height: 92,
                  emit,
                  filter,
                  clearFilter,
                })}
              </div>
            )}
          </div>
        )}
        <div style={{ flex: 'none', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
          <div style={{ padding: '8px 12px 0', color: THEME.textDim, fontSize: 11 }}>月度工时（小时）</div>
          {barChart.render({
            data: data.hours,
            config: {
              orientation: 'vertical',
              mode: config['barMode'] === 'grouped' ? 'grouped' : 'stacked',
              showValues: config['showValues'] === true,
              showGrid: true,
              barRadius: 3,
              maxBars: 30,
            },
            style: { accent, palette, valueFormat: 'plain' },
            width,
            height: chartH,
            emit,
            filter: barFilter,
            clearFilter: childClear,
          })}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', flex: 'none' }}>
          {data.mix.segments.map((segment, index) => {
            const color = palette.length > 0 ? palette[index % palette.length] : [THEME.accent, '#00b6a5', '#00c653', '#ff9d00', '#8a4cf0'][index % 5]
            const lit = effective === undefined || effective === segment.name
            return (
              <span key={segment.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: THEME.text, fontSize: 11, opacity: lit ? 1 : 0.45 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: color, flex: 'none' }} />
                {segment.name}
                <span style={{ color: THEME.textDim }}>{segment.percent.toFixed(0)}%</span>
              </span>
            )
          })}
        </div>
      </div>
    )
  },
})
