import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, roundedRect, textWidth, truncateToWidth } from '../../../registry/toolkit'
import {
  elbowPath,
  formatTimeLabel,
  optBool,
  optNumber,
  optString,
  pickField,
  pickNumber,
  rowKind,
  timeTicks,
  type TimeTick,
} from './layout'

const DAY_MS = 86400000

interface GanttTask {
  id: string
  label: string
  start: number
  end: number
  startLabel: string
  endLabel: string
  group: string
  colorIndex: number
  progress: number
}

interface GanttData {
  tasks: GanttTask[]
  deps: Array<{ source: string; target: string }>
  minTs: number
  maxTs: number
  ticks: TimeTick[]
}

function prepareGantt(bound: BoundData, config: Record<string, unknown>): GanttData {
  const groups: string[] = []
  const tasks: GanttTask[] = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'node')) {
    const startLabel = pickField(row, [bound.mapping.time, 'time', 'start'])
    const start = Date.parse(startLabel)
    if (!Number.isFinite(start)) continue
    const endLabel = pickField(row, [bound.mapping.detail, 'detail', 'end'])
    const parsedEnd = Date.parse(endLabel)
    const end = Number.isFinite(parsedEnd) && (parsedEnd as number) > (start as number) ? (parsedEnd as number) : (start as number) + DAY_MS
    const group = pickField(row, [bound.mapping.group, 'group', 'status'])
    if (group !== '' && !groups.includes(group)) groups.push(group)
    tasks.push({
      id: pickField(row, [bound.mapping.node, 'id']) || pickField(row, [bound.mapping.label, 'label', 'task']),
      label: pickField(row, [bound.mapping.label, 'label', 'task']),
      start: start as number,
      end,
      startLabel,
      endLabel,
      group,
      colorIndex: Math.max(0, groups.indexOf(group)),
      progress: Math.max(0, Math.min(1, pickNumber(row, [bound.mapping.value, 'value', 'progress'], 0))),
    })
  }
  const deps: Array<{ source: string; target: string }> = []
  for (const row of bound.rows.filter(item => rowKind(item) === 'link')) {
    const source = pickField(row, [bound.mapping.node, 'source', 'id'])
    const target = pickField(row, [bound.mapping.relation, 'target'])
    if (source !== '' && target !== '' && source !== target) deps.push({ source, target })
  }
  const minTs = tasks.reduce((acc, task) => Math.min(acc, task.start), Number.POSITIVE_INFINITY)
  const maxTs = tasks.reduce((acc, task) => Math.max(acc, task.end), Number.NEGATIVE_INFINITY)
  const safeMin = Number.isFinite(minTs) ? minTs : 0
  const safeMax = Number.isFinite(maxTs) ? Math.max(maxTs, safeMin + DAY_MS) : safeMin + DAY_MS
  return { tasks, deps, minTs: safeMin, maxTs: safeMax, ticks: timeTicks(safeMin, safeMax, 6) }
}

function statusColor(group: string, style: Record<string, unknown>, colorIndex: number): string {
  const tag = group.trim().toLowerCase()
  if (tag === 'done' || tag === '完成' || tag === '已完成') return THEME.ok
  if (tag === 'active' || tag === '进行中' || tag === 'doing') return colorAt(0, style)
  if (tag === 'delay' || tag === '延期' || tag === 'risk') return THEME.danger
  return colorAt(colorIndex, style)
}

export const gantt = defineComponent<GanttData>({
  id: 'process.gantt',
  kind: 'process',
  source: 'self',
  name: { zh: '甘特图', en: 'Gantt chart' },
  description: {
    zh: '任务甘特图：时间轴刻度、任务条与进度填充、依赖箭头、今天线，状态配色，点击选择。',
    en: 'Gantt chart with time scale, task bars with progress fill, dependency arrows, today line, status colors and click selection.',
  },
  keywords: ['gantt', '甘特', '计划', 'schedule', 'dependency'],
  version: '1.0.0',
  variants: [{ zh: '带依赖线', en: 'With dependencies' }, { zh: '带今天线', en: 'With today line' }],
  fields: [
    { key: 'label', label: { zh: '任务名称', en: 'Task label' }, role: 'label', required: true },
    { key: 'time', label: { zh: '开始日期', en: 'Start date' }, role: 'time', required: true },
    { key: 'detail', label: { zh: '结束日期', en: 'End date' }, role: 'detail', required: true },
    { key: 'group', label: { zh: '状态字段', en: 'Status field' }, role: 'group', required: false },
    { key: 'value', label: { zh: '进度 (0-1)', en: 'Progress (0-1)' }, role: 'value', required: false },
    { key: 'node', label: { zh: '任务 ID', en: 'Task id' }, role: 'node', required: false },
    { key: 'relation', label: { zh: '依赖目标 ID', en: 'Dependency target' }, role: 'relation', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showToday: { type: 'boolean', title: { zh: '显示今天线', en: 'Show today line' }, default: true },
      showDependencies: { type: 'boolean', title: { zh: '显示依赖线', en: 'Show dependencies' }, default: true },
      barHeight: { type: 'number', title: { zh: '任务条高度', en: 'Bar height' }, default: 22, min: 10, max: 44, step: 2 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '状态配色', en: 'Status palette' }, default: undefined },
      todayColor: { type: 'color', title: { zh: '今天线颜色', en: 'Today line color' }, default: THEME.warn },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击任务条', en: 'Bar click' }, payload: '{ task, label, start, end, progress }' },
    { type: 'selection', label: { zh: '选中任务', en: 'Task selection' }, payload: '{ task }' },
    { type: 'hover', label: { zh: '悬停任务条', en: 'Bar hover' }, payload: '{ task, label }' },
    { type: 'filter', label: { zh: '按状态筛选', en: 'Filter by status' }, payload: '{ field: "group", value }' },
  ],
  sample: () => ({
    rows: [
      { type: 'node', id: 't1', label: '需求调研与蓝图', start: '2026-11-16', end: '2026-12-04', status: 'done', progress: 1 },
      { type: 'node', id: 't2', label: '主数据模型设计', start: '2026-12-01', end: '2026-12-18', status: 'active', progress: 0.6 },
      { type: 'node', id: 't3', label: '数据清洗与映射', start: '2026-12-14', end: '2027-01-08', status: 'active', progress: 0.25 },
      { type: 'node', id: 't4', label: '质量规则配置', start: '2026-12-28', end: '2027-01-15', status: 'planned', progress: 0 },
      { type: 'node', id: 't5', label: '血缘采集接入', start: '2027-01-05', end: '2027-01-22', status: 'planned', progress: 0 },
      { type: 'node', id: 't6', label: '验收与上线', start: '2027-01-20', end: '2027-02-05', status: 'planned', progress: 0 },
      { type: 'link', source: 't1', target: 't2' },
      { type: 'link', source: 't2', target: 't3' },
      { type: 'link', source: 't3', target: 't4' },
      { type: 'link', source: 't3', target: 't5' },
      { type: 'link', source: 't4', target: 't6' },
      { type: 'link', source: 't5', target: 't6' },
    ],
    mapping: { label: 'label', time: 'start', detail: 'end', group: 'status', value: 'progress', node: 'id', relation: 'target' },
  }),
  prepare: prepareGantt,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [hoverId, setHoverId] = useState<string | null>(null)
    const showToday = config['showToday'] !== false
    const showDependencies = config['showDependencies'] !== false
    const barHeight = optNumber(config['barHeight'], 22)
    const todayColor = optString(style['todayColor'], THEME.warn)
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : undefined
    if (data.tasks.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const labelWidth = Math.min(Math.max(84, Math.min(150, width * 0.22)), Math.max(30, width * 0.45))
    const headerHeight = 24
    const rowHeight = barHeight + 12
    const span = Math.max(1, data.maxTs - data.minTs)
    const trackWidth = Math.max(40, width - labelWidth - 12)
    const xOf = (ts: number): number => labelWidth + ((ts - data.minTs) / span) * trackWidth
    const yOf = (index: number): number => headerHeight + index * rowHeight + rowHeight / 2
    const maxRows = Math.max(1, Math.floor((height - headerHeight - 8) / rowHeight))
    const tasks = data.tasks.slice(0, maxRows)
    const visibleIds = new Set(tasks.map(task => task.id))
    const byId = new Map(data.tasks.map(task => [task.id, task]))
    const todayTs = Date.now()
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width={width} height={height} style={{ display: 'block' }}>
          <defs>
            <marker id="gantt-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill={THEME.textDim} />
            </marker>
          </defs>
          <g fontFamily={FONT_STACK}>
            {data.ticks.map((tick, index) => {
              const tickX = xOf(tick.ts) + 3
              const tickW = textWidth(tick.label, 9)
              return (
                <g key={`tick-${index}`}>
                  <line x1={xOf(tick.ts)} y1={headerHeight} x2={xOf(tick.ts)} y2={height} stroke={THEME.grid} strokeDasharray="3 4" />
                  <text
                    x={tickX + tickW <= width - 2 ? tickX : xOf(tick.ts) - 3}
                    y={headerHeight - 8}
                    fill={THEME.textDim}
                    fontSize={9}
                    textAnchor={tickX + tickW <= width - 2 ? 'start' : 'end'}
                  >
                    {tick.label}
                  </text>
                </g>
              )
            })}
            <text x={8} y={headerHeight - 8} fill={THEME.text} fontSize={10} fontWeight={600}>任务</text>
            {showDependencies && data.deps.map((dep, index) => {
              const from = byId.get(dep.source)
              const to = byId.get(dep.target)
              if (from === undefined || to === undefined) return null
              if (!visibleIds.has(from.id) || !visibleIds.has(to.id)) return null
              const startIndex = data.tasks.indexOf(from)
              const endIndex = data.tasks.indexOf(to)
              return (
                <path
                  key={`dep-${index}`}
                  d={elbowPath(xOf(from.end) + 2, yOf(startIndex), xOf(to.start) - 4, yOf(endIndex), 'LR')}
                  fill="none"
                  stroke={THEME.textDim}
                  strokeWidth={1.2}
                  strokeDasharray="4 3"
                  markerEnd="url(#gantt-arrow)"
                  opacity={0.8}
                />
              )
            })}
            {tasks.map((task, index) => {
              const y = yOf(index) - barHeight / 2
              const x = xOf(task.start)
              const barWidth = Math.max(6, xOf(task.end) - x)
              const color = statusColor(task.group, style, task.colorIndex)
              const selected = selectedId === task.id
              const hovered = hoverId === task.id
              const dimmed = activeGroup !== undefined && task.group !== activeGroup
              const pctText = `${formatNumber(Math.round(task.progress * 100))}%`
              const pctStart = x + barWidth + 6
              const pctFits = pctStart + textWidth(pctText, 9) <= width - 2
              return (
                <g
                  key={task.id}
                  opacity={dimmed ? 0.32 : 1}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setSelectedId(selected ? null : task.id)
                    emit('click', { task: task.id, label: task.label, start: task.startLabel, end: task.endLabel, progress: task.progress, group: task.group })
                    emit('selection', { task: task.id })
                  }}
                  onMouseEnter={() => {
                    setHoverId(task.id)
                    emit('hover', { task: task.id, label: task.label })
                  }}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <text x={labelWidth - 8} y={yOf(index) + 4} fill={selected ? THEME.title : THEME.text} fontSize={11} textAnchor="end">
                    {truncateToWidth(task.label, labelWidth - 14, 11)}
                  </text>
                  <path d={roundedRect(x, y, barWidth, barHeight, 5)} fill={THEME.card} stroke={selected || hovered ? THEME.title : color} strokeWidth={selected || hovered ? 2 : 1.2} />
                  <path d={roundedRect(x, y, Math.max(2, barWidth * task.progress), barHeight, 5)} fill={color} opacity={selected ? 0.95 : 0.65} />
                  <text
                    x={pctFits ? pctStart : x + barWidth - 6}
                    y={y + barHeight / 2 + 4}
                    fill={THEME.textDim}
                    fontSize={9}
                    textAnchor={pctFits ? 'start' : 'end'}
                  >
                    {pctText}
                  </text>
                </g>
              )
            })}
            {showToday && todayTs >= data.minTs && todayTs <= data.maxTs && (
              <g>
                <line x1={xOf(todayTs)} y1={headerHeight} x2={xOf(todayTs)} y2={height} stroke={todayColor} strokeWidth={1.5} strokeDasharray="5 3" />
                <text
                  x={xOf(todayTs) + 4 + textWidth(`今天 ${formatTimeLabel(todayTs, 1)}`, 9) <= width - 2 ? xOf(todayTs) + 4 : xOf(todayTs) - 4}
                  y={height - 5}
                  fill={todayColor}
                  fontSize={9}
                  textAnchor={xOf(todayTs) + 4 + textWidth(`今天 ${formatTimeLabel(todayTs, 1)}`, 9) <= width - 2 ? 'start' : 'end'}
                >
                  {`今天 ${formatTimeLabel(todayTs, 1)}`}
                </text>
              </g>
            )}
          </g>
        </svg>
        {activeGroup !== undefined && (
          <button
            onClick={() => {
              clearFilter()
              emit('filter', { field: 'group', value: '' })
            }}
            style={{ position: 'absolute', top: 2, right: 8, border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 6, fontSize: 10, padding: '2px 8px', cursor: 'pointer' }}
          >
            清除筛选：{activeGroup} ✕
          </button>
        )}
      </div>
    )
  },
})
