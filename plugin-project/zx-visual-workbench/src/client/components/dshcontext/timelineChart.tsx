/**
 * dsh-context timeline chart, ported from the zx-context implementation
 * (dsh-context/src/client/components/timelineChart.tsx): compact timeline with
 * group interval bands, event dots and milestone diamonds on a time track, and
 * a bottom time scale with dashed ticks.
 */

import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, niceTicks, scaleLinear, textWidth, truncateToWidth } from '../../registry/toolkit'
import { ClearChip, hasActiveFilter, matchesFilter } from '../charts/hierarchy/common'

interface TimelineItem {
  key: string
  time: number
  timeLabel: string
  label: string
  detail: string
  group: string
  milestone: boolean
}

interface TimelineBand {
  group: string
  from: number
  to: number
  count: number
}

interface TimelineData {
  items: TimelineItem[]
  bands: TimelineBand[]
  groups: string[]
  min: number
  max: number
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatStamp(stamp: number, spanMs: number): string {
  const date = new Date(stamp)
  const monthDay = `${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
  if (spanMs > 90 * 86400000) return `${date.getUTCFullYear()}-${monthDay}`
  if (spanMs < 2 * 86400000) return `${monthDay} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`
  return monthDay
}

function prepareTimeline(bound: BoundData, config: Record<string, unknown>): TimelineData {
  const timeField = bound.mapping.time
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const groupField = bound.mapping.group
  const milestoneGroup = typeof config['milestoneGroup'] === 'string' && config['milestoneGroup'] !== ''
    ? (config['milestoneGroup'] as string)
    : '里程碑'
  const items: TimelineItem[] = []
  bound.rows.forEach((entry, index) => {
    const timeLabel = timeField === undefined ? '' : String(entry[timeField] ?? '')
    const time = Date.parse(timeLabel)
    if (!Number.isFinite(time)) return
    const group = groupField === undefined ? '' : String(entry[groupField] ?? '')
    items.push({
      key: `item-${index}`,
      time,
      timeLabel,
      label: labelField === undefined ? '' : String(entry[labelField] ?? ''),
      detail: detailField === undefined ? '' : String(entry[detailField] ?? ''),
      group,
      milestone: group === milestoneGroup,
    })
  })
  items.sort((left, right) => left.time - right.time || Number(left.key.slice(5)) - Number(right.key.slice(5)))
  if (items.length === 0) return { items: [], bands: [], groups: [], min: 0, max: 1 }
  const spanMs = Math.max(1, items[items.length - 1].time - items[0].time)
  for (const item of items) item.timeLabel = formatStamp(item.time, spanMs)
  const bands: TimelineBand[] = []
  const groups: string[] = []
  for (const item of items) {
    if (!groups.includes(item.group)) groups.push(item.group)
    const last = bands[bands.length - 1]
    if (last !== undefined && last.group === item.group) {
      last.to = item.time
      last.count += 1
    } else {
      bands.push({ group: item.group, from: item.time, to: item.time, count: 1 })
    }
  }
  return { items, bands, groups, min: items[0].time, max: items[0].time + spanMs }
}

export const dshContextTimeline = defineComponent<TimelineData>({
  id: 'dsh-context.timeline',
  kind: 'process',
  source: 'dsh-context',
  name: { zh: '时间线图', en: 'Timeline chart' },
  description: {
    zh: '紧凑时间线：顶部区间带按分组铺陈连续时段，中部时间轨上的事件圆点与里程碑菱形标记，底部时间刻度虚线，悬停高亮并给出明细。移植自 dsh-context/zx-context。',
    en: 'Compact timeline: group interval bands on top, event dots and milestone diamonds on the time track, dashed time ticks at the bottom, hover highlight with details. Ported from dsh-context/zx-context.',
  },
  keywords: ['dsh-context', 'timeline', 'milestone', 'events', 'process', '时间线', '里程碑', '区间'],
  version: '1.0.0',
  variants: [
    { zh: '区间带 + 事件点 + 里程碑', en: 'Bands + events + milestones' },
    { zh: '纯事件时间线', en: 'Event timeline only' },
  ],
  fields: [
    { key: 'time', label: { zh: '时间字段', en: 'Time field' }, role: 'time', required: true },
    { key: 'label', label: { zh: '事件名称', en: 'Event label' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '事件说明', en: 'Event detail' }, role: 'detail', required: false },
    { key: 'group', label: { zh: '分组字段', en: 'Group field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showLabels: { type: 'boolean', title: { zh: '显示事件标签', en: 'Show event labels' }, default: true },
      interactive: { type: 'boolean', title: { zh: '悬停高亮', en: 'Hover highlight' }, default: true },
      milestoneGroup: {
        type: 'string',
        title: { zh: '里程碑分组', en: 'Milestone group' },
        description: { zh: '该分组的事件绘制为菱形里程碑标记', en: 'Events of this group draw as milestone diamonds' },
        default: '里程碑',
      },
      maxItems: { type: 'number', title: { zh: '最大事件数', en: 'Max events' }, default: 40, min: 2, max: 200 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击事件点', en: 'Event click' }, payload: '{ time, label, group, detail }' },
    { type: 'selection', label: { zh: '选中事件', en: 'Event selection' }, payload: '{ time, label, group, detail }' },
  ],
  sample: () => ({
    rows: [
      { time: '2026-01-06', label: '需求评审通过', detail: '完成 3 个业务域需求评审', group: '需求阶段' },
      { time: '2026-01-14', label: '技术方案定稿', detail: '架构组评审通过', group: '需求阶段' },
      { time: '2026-01-19', label: '版本立项', detail: 'V3.2 立项启动', group: '里程碑' },
      { time: '2026-01-26', label: '迭代一开发', detail: '账户域接口联调', group: '开发阶段' },
      { time: '2026-02-09', label: '迭代二开发', detail: '订单域服务拆分', group: '开发阶段' },
      { time: '2026-02-17', label: '代码冻结', detail: '主干冻结进入测试', group: '开发阶段' },
      { time: '2026-02-23', label: '系统测试', detail: '回归用例 486 条', group: '测试阶段' },
      { time: '2026-03-03', label: '性能压测', detail: '峰值 QPS 达标', group: '测试阶段' },
      { time: '2026-03-09', label: '验收测试', detail: '业务方 UAT 签字', group: '测试阶段' },
      { time: '2026-03-16', label: '灰度上线', detail: '10% 流量灰度', group: '发布阶段' },
      { time: '2026-03-23', label: '全量发布', detail: 'V3.2 全量上线', group: '里程碑' },
      { time: '2026-03-30', label: '复盘归档', detail: '交付文档归档', group: '发布阶段' },
    ],
    mapping: { time: 'time', label: 'label', detail: 'detail', group: 'group' },
  }),
  prepare: prepareTimeline,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    const [selectedKey, setSelectedKey] = useState<string | null>(null)
    const interactive = config['interactive'] !== false
    const showLabels = config['showLabels'] !== false
    const maxItems = typeof config['maxItems'] === 'number' ? Math.max(2, Math.trunc(config['maxItems'])) : 40
    const dimmed = hasActiveFilter(filter)

    if (data.items.length === 0) {
      return (
        <div style={{ width, height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12, fontFamily: FONT_STACK }}>
          暂无数据
        </div>
      )
    }

    const items = data.items.slice(0, maxItems)
    const min = items[0].time
    const max = items[items.length - 1].time
    const padX = 12
    const plotW = Math.max(20, width - padX * 2)
    const xScale = scaleLinear(min, max, plotW)
    const xOf = (time: number): number => padX + xScale(time)
    const clampTime = (time: number): number => xOf(Math.min(max, Math.max(min, time)))
    const groupIndex = new Map(data.groups.map((group, index) => [group, index]))
    const colorOf = (group: string): string => colorAt(groupIndex.get(group) ?? 0, style)
    const compact = height < 140
    const bandY = compact ? 4 : 8
    const bandH = compact ? 10 : 16
    const axisY = height - (compact ? 12 : 18)
    const trackY = Math.round(Math.max(bandY + bandH + 22, Math.min(height * 0.52, axisY - 30)))
    // Event labels sit below the track only while they clear the time axis.
    const labelBelow = axisY - trackY >= 38
    const labelYOf = (item: TimelineItem, index: number): number => {
      if (item.milestone) return Math.max(11, trackY - 12)
      if (labelBelow) return Math.min(trackY + (index % 2 === 0 ? 18 : 32), height - 3)
      return Math.max(11, trackY - (index % 2 === 0 ? 10 : 22))
    }
    const ticks = niceTicks(min, max, 4).filter(tick => tick >= min && tick <= max)

    return (
      <svg width={width} height={height} role="img" style={{ display: 'block', overflow: 'hidden', fontFamily: FONT_STACK }}>
        {dimmed && <ClearChip width={width} y={2} onClear={clearFilter} />}
        {ticks.map(tick => {
          const tickLabel = formatStamp(tick, Math.max(1, max - min))
          const half = textWidth(tickLabel, 9.5) / 2
          return (
            <g key={tick}>
              <line x1={xOf(tick)} y1={bandY} x2={xOf(tick)} y2={axisY} stroke={THEME.grid} strokeWidth={1} strokeDasharray="2 3" />
              <line x1={xOf(tick)} y1={axisY} x2={xOf(tick)} y2={axisY + 4} stroke={THEME.grid} strokeWidth={1} />
              <text
                x={Math.max(half + 2, Math.min(xOf(tick), width - half - 2))}
                y={Math.min(axisY + 15, height - 3)}
                fill={THEME.textDim}
                fontSize={9.5}
                textAnchor="middle"
              >
                {tickLabel}
              </text>
            </g>
          )
        })}
        <line x1={padX} y1={axisY} x2={width - padX} y2={axisY} stroke={THEME.grid} strokeWidth={1} />
        {config['showBands'] !== false && data.bands.map((band, index) => {
          // Only bands overlapping the visible time range render; truncated
          // ranges (maxItems) never let a band escape the canvas.
          if (band.to < min || band.from > max) return null
          const from = clampTime(band.from)
          const to = clampTime(Math.max(band.to, band.from))
          const bandW = Math.min(Math.max(8, to - from), Math.max(0, width - 2 - from))
          if (bandW <= 0) return null
          const color = colorOf(band.group)
          return (
            <g key={`band-${index}`}>
              <rect x={from} y={bandY} width={bandW} height={bandH} rx={3} fill={color} opacity={0.22} stroke={color} strokeOpacity={0.55} strokeWidth={1} />
              {bandW > textWidth(band.group, 10) + 8 && (
                <text x={from + 6} y={bandY + bandH - 4.5} fill={THEME.text} fontSize={10}>
                  {truncateToWidth(band.group, bandW - 10, 10)}
                </text>
              )}
            </g>
          )
        })}
        <line x1={padX} y1={trackY} x2={width - padX} y2={trackY} stroke={THEME.grid} strokeWidth={1} />
        {items.map((item, index) => {
          const x = xOf(item.time)
          const color = colorOf(item.group)
          const on = hoverKey === item.key || selectedKey === item.key
          const off = dimmed && !matchesFilter(filter, [item.label, item.group])
          const opacity = off ? 0.2 : 1
          const labelY = labelYOf(item, index)
          const text = truncateToWidth(item.label, Math.min(110, width - 2 * padX), 10)
          const half = Math.min(55, textWidth(text, 10) / 2)
          const labelX = Math.max(padX + half, Math.min(x, width - padX - half))
          return (
            <g key={item.key} opacity={opacity}>
              <title>{`${item.timeLabel} · ${item.label}${item.group !== '' ? ` · ${item.group}` : ''}${item.detail !== '' ? `\n${item.detail}` : ''}`}</title>
              {item.milestone ? (
                <rect
                  x={x - 5.5}
                  y={trackY - 5.5}
                  width={11}
                  height={11}
                  rx={1.5}
                  transform={`rotate(45 ${x} ${trackY})`}
                  fill={on ? THEME.title : color}
                  stroke={THEME.bg}
                  strokeWidth={1.5}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => { if (interactive) setHoverKey(item.key) }}
                  onMouseLeave={() => { if (interactive) setHoverKey(null) }}
                  onClick={() => {
                    setSelectedKey(selectedKey === item.key ? null : item.key)
                    emit('click', { time: item.timeLabel, label: item.label, group: item.group, detail: item.detail })
                    emit('selection', { time: item.timeLabel, label: item.label, group: item.group, detail: item.detail })
                  }}
                />
              ) : (
                <circle
                  cx={x}
                  cy={trackY}
                  r={on ? 5.5 : 4}
                  fill={on ? THEME.title : color}
                  stroke={THEME.bg}
                  strokeWidth={1.5}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => { if (interactive) setHoverKey(item.key) }}
                  onMouseLeave={() => { if (interactive) setHoverKey(null) }}
                  onClick={() => {
                    setSelectedKey(selectedKey === item.key ? null : item.key)
                    emit('click', { time: item.timeLabel, label: item.label, group: item.group, detail: item.detail })
                    emit('selection', { time: item.timeLabel, label: item.label, group: item.group, detail: item.detail })
                  }}
                />
              )}
              {showLabels && (
                <text
                  x={labelX}
                  y={labelY}
                  fill={on ? THEME.title : THEME.text}
                  fontSize={10}
                  fontWeight={item.milestone ? 700 : 400}
                  textAnchor="middle"
                  style={{ pointerEvents: 'none' }}
                >
                  {text}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    )
  },
})
