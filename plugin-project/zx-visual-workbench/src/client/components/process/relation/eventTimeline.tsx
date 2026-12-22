import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, scaleLinear, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { formatTimeLabel, optBool, optString, timeTicks } from './layout'

interface TimelinePoint {
  key: string
  time: string
  ts: number
  x01: number
  label: string
  group: string
  detail: string
  colorIndex: number
  above: boolean
}

interface EventTimelineData {
  events: TimelinePoint[]
  ticks: Array<{ x01: number; label: string }>
  bands: Array<{ from01: number; to01: number; colorIndex: number }>
  groups: string[]
  dateMode: boolean
}

function prepareEventTimeline(bound: BoundData, config: Record<string, unknown>): EventTimelineData {
  const timeField = bound.mapping.time ?? ''
  const labelField = bound.mapping.label ?? ''
  const groupField = bound.mapping.group
  const detailField = bound.mapping.detail
  const alternating = config['alternating'] !== false
  const parsedList = bound.rows.map(row => Date.parse(String(row[timeField] ?? '')))
  const dateMode = bound.rows.length > 0 && parsedList.every(ts => Number.isFinite(ts))
  const groups: string[] = []
  const entries = bound.rows.map((row, index) => {
    const time = String(row[timeField] ?? '')
    const parsed = parsedList[index]
    const group = groupField === undefined ? '' : String(row[groupField] ?? '')
    if (group !== '' && !groups.includes(group)) groups.push(group)
    return {
      key: `${time}-${index}`,
      time,
      ts: Number.isFinite(parsed) ? (parsed as number) : index,
      label: String(row[labelField] ?? ''),
      group,
      detail: detailField === undefined ? '' : String(row[detailField] ?? ''),
    }
  })
  entries.sort((a, b) => a.ts - b.ts || a.key.localeCompare(b.key))
  const stamps = entries.map(entry => entry.ts)
  const minTs = stamps.length === 0 ? 0 : Math.min(...stamps)
  const maxTs = stamps.length === 0 ? 1 : Math.max(...stamps)
  const toX01 = scaleLinear(minTs, maxTs, 1)
  const events: TimelinePoint[] = entries.map((entry, index) => ({
    ...entry,
    x01: 0.05 + 0.9 * toX01(entry.ts),
    colorIndex: Math.max(0, groups.indexOf(entry.group)),
    above: alternating ? index % 2 === 0 : true,
  }))
  const ticks = dateMode
    ? timeTicks(minTs, maxTs, 6).map(tick => ({
        x01: 0.05 + 0.9 * toX01(tick.ts),
        label: tick.label === '' ? formatTimeLabel(tick.ts, 30) : tick.label,
      }))
    : events.map(event => ({ x01: event.x01, label: event.time }))
  const bands = events.slice(0, -1).map((event, index) => ({
    from01: event.x01,
    to01: events[index + 1].x01,
    colorIndex: event.colorIndex,
  }))
  return { events, ticks, bands, groups, dateMode }
}

function groupColor(group: string, groups: string[], style: Record<string, unknown>): string {
  const index = groups.indexOf(group)
  return index < 0 ? THEME.textDim : colorAt(index, style)
}

export const eventTimeline = defineComponent<EventTimelineData>({
  id: 'process.event-timeline',
  kind: 'process',
  source: 'self',
  name: { zh: '事件时间轴', en: 'Event timeline' },
  description: {
    zh: '横向时间轴：时间刻度、事件标记上下交错、区间带底色，按类型配色，支持点击选择与筛选联动。',
    en: 'Horizontal event timeline with time scale, alternating markers, shaded interval bands, group colors, click selection and filter linking.',
  },
  keywords: ['timeline', '时间轴', '事件', 'milestone', 'event'],
  version: '1.0.0',
  variants: [{ zh: '横向交错', en: 'Horizontal alternating' }, { zh: '纵向', en: 'Vertical' }],
  fields: [
    { key: 'time', label: { zh: '时间字段', en: 'Time field' }, role: 'time', required: true },
    { key: 'label', label: { zh: '事件标题', en: 'Event label' }, role: 'label', required: true },
    { key: 'group', label: { zh: '类型字段', en: 'Group field' }, role: 'group', required: false },
    { key: 'detail', label: { zh: '详情字段', en: 'Detail field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      orientation: {
        type: 'enum',
        title: { zh: '方向', en: 'Orientation' },
        default: 'horizontal',
        options: [
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
        ],
      },
      showScale: { type: 'boolean', title: { zh: '显示时间刻度', en: 'Show time scale' }, default: true },
      alternating: { type: 'boolean', title: { zh: '标记上下交错', en: 'Alternating markers' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '类型配色', en: 'Group palette' }, default: undefined },
      compact: { type: 'boolean', title: { zh: '紧凑模式', en: 'Compact' }, default: false },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击事件', en: 'Event click' }, payload: '{ time, label, group }' },
    { type: 'selection', label: { zh: '选中类型', en: 'Group selection' }, payload: '{ group }' },
    { type: 'filter', label: { zh: '按类型筛选', en: 'Filter by group' }, payload: '{ field: "group", value }' },
    { type: 'hover', label: { zh: '悬停事件', en: 'Event hover' }, payload: '{ label, group }' },
  ],
  sample: () => ({
    rows: [
      { time: '2026-01-15', label: '数据治理专项启动', detail: '成立数据治理委员会，明确 5 大业务域责任人', group: '数据治理' },
      { time: '2026-03-02', label: '主数据管理平台上线', detail: '客户/供应商主数据统一入口，覆盖 12 个系统', group: '平台建设' },
      { time: '2026-05-20', label: '数据资产目录 1.0 发布', detail: '编目 3200 张表、1.8 万字段，支持血缘检索', group: '平台建设' },
      { time: '2026-07-08', label: '数据质量规则库上线', detail: '沉淀 420 条质量规则，日均阻断异常 37 次', group: '数据质量' },
      { time: '2026-09-12', label: '个人信息合规审计通过', detail: '通过等保三级与个保法专项审计，零高危发现', group: '合规审计' },
      { time: '2026-11-30', label: '数据服务市场公测', detail: '上架 86 个数据服务，日调用量 12 万次', group: '平台建设' },
    ],
    mapping: { time: 'time', label: 'label', group: 'group', detail: 'detail' },
  }),
  prepare: prepareEventTimeline,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [selectedKey, setSelectedKey] = useState<string | null>(null)
    const vertical = optString(config['orientation'], 'horizontal') === 'vertical'
    const showScale = config['showScale'] !== false
    const accent = optString(style['accent'], THEME.accent)
    const compact = optBool(style['compact'], false)
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== ''
      ? (filter['group'] as string)
      : undefined
    const events = data.events
    if (events.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const padX = compact ? 10 : 16
    const padY = compact ? 14 : 22
    const spanX = Math.max(1, width - padX * 2)
    const spanY = Math.max(1, height - padY * 2)
    const axisY = height * 0.5
    const axisX = width * 0.5
    const legendGroups = data.groups.length === 0 ? [''] : data.groups
    const xOf = (event: TimelinePoint): number => padX + event.x01 * spanX
    const slots = new Map<string, [number, number]>()
    if (!vertical) {
      for (const above of [true, false]) {
        const lane = events.filter(event => event.above === above)
        lane.forEach((event, index) => {
          const previous = lane[index - 1]
          const next = lane[index + 1]
          const left = previous ? (xOf(event) + xOf(previous)) / 2 : 0
          const right = next ? (xOf(event) + xOf(next)) / 2 : width
          slots.set(event.key, [left + 3, right - 3])
        })
      }
    }
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width={width} height={height} style={{ display: 'block' }}>
          <g fontFamily={FONT_STACK}>
            {data.bands.map((band, index) =>
              vertical ? (
                <rect
                  key={`band-${index}`}
                  x={padX}
                  y={padY + band.from01 * spanY}
                  width={spanX}
                  height={Math.max(1, (band.to01 - band.from01) * spanY)}
                  fill={groupColor(data.events[index].group, data.groups, style)}
                  opacity={activeGroup !== undefined ? 0.1 : 0.06}
                />
              ) : (
                <rect
                  key={`band-${index}`}
                  x={padX + band.from01 * spanX}
                  y={axisY - 12}
                  width={Math.max(1, (band.to01 - band.from01) * spanX)}
                  height={24}
                  fill={groupColor(data.events[index].group, data.groups, style)}
                  opacity={activeGroup !== undefined ? 0.16 : 0.1}
                />
              ),
            )}
            {showScale && data.ticks.map((tick, index) =>
              vertical ? (
                <g key={`tick-${index}`}>
                  <line x1={padX} y1={padY + tick.x01 * spanY} x2={width - padX} y2={padY + tick.x01 * spanY} stroke={THEME.grid} strokeDasharray="2 4" />
                  <text x={padX + 2} y={padY + tick.x01 * spanY - 4} fill={THEME.textDim} fontSize={9}>{tick.label}</text>
                </g>
              ) : (
                <g key={`tick-${index}`}>
                  <line x1={padX + tick.x01 * spanX} y1={axisY + 10} x2={padX + tick.x01 * spanX} y2={height - 18} stroke={THEME.grid} strokeDasharray="2 4" />
                  <text x={padX + tick.x01 * spanX} y={height - 6} fill={THEME.textDim} fontSize={9} textAnchor="middle">{tick.label}</text>
                </g>
              ),
            )}
            <line
              x1={vertical ? axisX : padX}
              y1={vertical ? padY : axisY}
              x2={vertical ? axisX : width - padX}
              y2={vertical ? height - padY : axisY}
              stroke={THEME.grid}
              strokeWidth={2}
            />
            {events.map(event => {
              const color = groupColor(event.group, data.groups, style)
              const dimmed = activeGroup !== undefined && event.group !== activeGroup
              const selected = selectedKey === event.key
              const px = vertical ? axisX : xOf(event)
              const py = vertical ? padY + event.x01 * spanY : axisY
              const side = event.above ? -1 : 1
              const stem = compact ? 20 : 28
              const labelSize = compact ? 11 : 12
              const [left, right] = slots.get(event.key) ?? [0, width]
              const budget = right - left
              const fit = (text: string, font: number): string => budget >= font ? truncateToWidth(text, budget, font) : ''
              const eventTime = fit(event.time, 9)
              const eventLabel = fit(event.label, labelSize)
              const eventDetail = height >= 164 ? fit(event.detail, 9) : ''
              const center = (text: string, font: number): number => {
                const half = textWidth(text, font) / 2
                return Math.max(left + half, Math.min(px, right - half))
              }
              return (
                <g
                  key={event.key}
                  opacity={dimmed ? 0.28 : 1}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedKey(selected ? null : event.key)
                    emit('click', { time: event.time, label: event.label, group: event.group, detail: event.detail })
                    if (event.group !== '') emit('selection', { group: event.group })
                  }}
                  onMouseEnter={() => emit('hover', { label: event.label, group: event.group })}
                >
                  <title>{[event.time, event.label, event.detail].filter(Boolean).join(' · ')}</title>
                  <line
                    x1={vertical ? px : px}
                    y1={vertical ? py : py}
                    x2={vertical ? px + side * stem : px}
                    y2={vertical ? py : py + side * stem}
                    stroke={selected ? accent : color}
                    strokeWidth={selected ? 2 : 1.5}
                  />
                  {vertical ? (
                    <>
                      <text x={px + side * (stem + 6)} y={py - 8} fill={THEME.textDim} fontSize={9} textAnchor={side < 0 ? 'end' : 'start'}>{event.time}</text>
                      <text x={px + side * (stem + 6)} y={py + 8} fill={THEME.title} fontSize={labelSize} fontWeight={600} textAnchor={side < 0 ? 'end' : 'start'}>
                        {truncateToWidth(event.label, Math.max(16, side < 0 ? px + side * (stem + 6) - 2 : width - (px + side * (stem + 6)) - 2), labelSize)}
                      </text>
                    </>
                  ) : (
                    <>
                      <text x={center(eventTime, 9)} y={py + side * (stem + 6) + (side < 0 ? -18 : 8)} fill={THEME.textDim} fontSize={9} textAnchor="middle">{eventTime}</text>
                      <text x={center(eventLabel, labelSize)} y={py + side * (stem + 6) + (side < 0 ? -4 : 22)} fill={THEME.title} fontSize={labelSize} fontWeight={600} textAnchor="middle">
                        {eventLabel}
                      </text>
                      {eventDetail !== '' && (
                        <text x={center(eventDetail, 9)} y={py + side * (stem + 6) + (side < 0 ? 8 : 34)} fill={THEME.text} fontSize={9} textAnchor="middle">
                          {eventDetail}
                        </text>
                      )}
                    </>
                  )}
                  <circle cx={px} cy={py} r={selected ? 8 : 5.5} fill={selected ? accent : color} stroke={THEME.bg} strokeWidth={2} />
                </g>
              )
            })}
          </g>
        </svg>
        <div style={{ position: 'absolute', top: 2, left: padX, right: padX, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 10, color: THEME.textDim, pointerEvents: 'none' }}>
          <span>共 {formatNumber(events.length)} 个事件</span>
          {legendGroups.map(group => (
            <span
              key={group === '' ? 'default' : group}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', pointerEvents: 'auto', color: activeGroup === group ? THEME.title : THEME.textDim }}
              onClick={() => emit('filter', { field: 'group', value: group })}
            >
              <span style={{ width: 8, height: 8, borderRadius: 2, background: groupColor(group, data.groups, style) }} />
              {group === '' ? '未分组' : group}
            </span>
          ))}
        </div>
        {activeGroup !== undefined && (
          <button
            onClick={() => {
              clearFilter()
              emit('filter', { field: 'group', value: '' })
            }}
            style={{ position: 'absolute', top: 2, right: padX, border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 6, fontSize: 10, padding: '2px 8px', cursor: 'pointer' }}
          >
            清除筛选：{activeGroup} ✕
          </button>
        )}
      </div>
    )
  },
})
