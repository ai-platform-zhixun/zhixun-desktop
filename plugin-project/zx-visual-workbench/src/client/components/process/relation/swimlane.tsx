import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber, roundedRect, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { optBool, optString, pickField, pickNumber, truncateLabel } from './layout'

interface SwimTask {
  key: string
  lane: string
  laneIndex: number
  stage: string
  stageIndex: number
  label: string
  value: number
  group: string
  colorIndex: number
}

interface SwimlaneData {
  lanes: string[]
  stages: string[]
  tasks: SwimTask[]
  maxValue: number
}

function prepareSwimlane(bound: BoundData, config: Record<string, unknown>): SwimlaneData {
  const lanes: string[] = []
  const stages: string[] = []
  const groups: string[] = []
  const drafts = bound.rows.map((row, index) => {
    const lane = pickField(row, [bound.mapping.lane, 'lane'])
    const stage = pickField(row, [bound.mapping.time, 'stage', 'time'])
    const group = pickField(row, [bound.mapping.group, 'group', 'status'])
    if (lane !== '' && !lanes.includes(lane)) lanes.push(lane)
    if (stage !== '' && !stages.includes(stage)) stages.push(stage)
    if (group !== '' && !groups.includes(group)) groups.push(group)
    return {
      key: `${lane}-${stage}-${index}`,
      lane,
      stage,
      label: pickField(row, [bound.mapping.label, 'label', 'task']),
      value: pickNumber(row, [bound.mapping.value, 'value', 'days'], 1),
      group,
    }
  })
  const tasks: SwimTask[] = drafts.map(draft => ({
    ...draft,
    laneIndex: Math.max(0, lanes.indexOf(draft.lane)),
    stageIndex: Math.max(0, stages.indexOf(draft.stage)),
    colorIndex: Math.max(0, groups.indexOf(draft.group)),
  }))
  return {
    lanes,
    stages,
    tasks,
    maxValue: tasks.reduce((acc, task) => Math.max(acc, task.value), 1),
  }
}

function statusColor(group: string, style: Record<string, unknown>, colorIndex: number): string {
  const tag = group.trim().toLowerCase()
  if (tag === 'done' || tag === '完成' || tag === '已完成' || tag === 'ok') return THEME.ok
  if (tag === 'active' || tag === '进行中' || tag === 'doing') return optString(style['accent'], THEME.accent)
  if (tag === 'risk' || tag === 'blocked' || tag === '风险' || tag === '阻塞') return THEME.danger
  return colorAt(colorIndex, style)
}

export const swimlane = defineComponent<SwimlaneData>({
  id: 'process.swimlane',
  kind: 'process',
  source: 'self',
  name: { zh: '泳道图', en: 'Swimlane' },
  description: {
    zh: '多泳道 × 时间阶段的任务泳道图：泳道行、阶段列、任务块按时长定位，状态配色，点击选择。',
    en: 'Swimlane chart of lanes × stages: task blocks positioned by stage and duration, status colors, click selection.',
  },
  keywords: ['swimlane', '泳道', '阶段', '任务', 'process'],
  version: '1.0.0',
  variants: [{ zh: '网格泳道', en: 'Grid swimlane' }, { zh: '紧凑泳道', en: 'Compact swimlane' }],
  fields: [
    { key: 'lane', label: { zh: '泳道字段', en: 'Lane field' }, role: 'category', required: true },
    { key: 'time', label: { zh: '阶段字段', en: 'Stage field' }, role: 'time', required: true },
    { key: 'label', label: { zh: '任务名称', en: 'Task label' }, role: 'label', required: true },
    { key: 'value', label: { zh: '时长', en: 'Duration' }, role: 'value', required: false },
    { key: 'group', label: { zh: '状态字段', en: 'Status field' }, role: 'group', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showGrid: { type: 'boolean', title: { zh: '显示网格', en: 'Show grid' }, default: true },
      compact: { type: 'boolean', title: { zh: '紧凑模式', en: 'Compact' }, default: false },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '状态配色', en: 'Status palette' }, default: undefined },
      laneColor: { type: 'color', title: { zh: '泳道底色', en: 'Lane background' }, default: THEME.card },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击任务', en: 'Task click' }, payload: '{ lane, stage, label, value, group }' },
    { type: 'selection', label: { zh: '选中任务', en: 'Task selection' }, payload: '{ lane, stage, label }' },
    { type: 'filter', label: { zh: '按状态筛选', en: 'Filter by status' }, payload: '{ field: "group", value }' },
    { type: 'hover', label: { zh: '悬停任务', en: 'Task hover' }, payload: '{ label, lane }' },
  ],
  sample: () => ({
    rows: [
      { lane: '产品', stage: '第 1 周', task: '需求梳理与评审', days: 3, status: 'done' },
      { lane: '产品', stage: '第 2 周', task: '原型确认', days: 2, status: 'done' },
      { lane: '研发', stage: '第 2 周', task: '数据模型设计', days: 4, status: 'done' },
      { lane: '研发', stage: '第 3 周', task: '接口开发', days: 5, status: 'active' },
      { lane: '研发', stage: '第 4 周', task: '联调与自测', days: 4, status: 'planned' },
      { lane: '测试', stage: '第 3 周', task: '用例设计', days: 2, status: 'done' },
      { lane: '测试', stage: '第 4 周', task: '系统测试', days: 4, status: 'planned' },
      { lane: '运维', stage: '第 4 周', task: '发布与监控接入', days: 2, status: 'risk' },
    ],
    mapping: { lane: 'lane', time: 'stage', label: 'task', value: 'days', group: 'status' },
  }),
  prepare: prepareSwimlane,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [selectedKey, setSelectedKey] = useState<string | null>(null)
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    const showGrid = config['showGrid'] !== false
    const compact = optBool(style['compact'], false) || optBool(config['compact'], false)
    const laneColor = optString(style['laneColor'], THEME.card)
    const activeGroup = typeof filter['group'] === 'string' && filter['group'] !== '' ? (filter['group'] as string) : undefined
    if (data.tasks.length === 0) {
      return <div style={{ color: THEME.textDim, fontSize: 12, padding: 24, textAlign: 'center' }}>暂无数据</div>
    }
    const laneWidth = compact ? 68 : 92
    const headerHeight = compact ? 20 : 28
    const colWidth = Math.max(58, (width - laneWidth) / Math.max(1, data.stages.length))
    const hasControls = data.tasks.some(task => task.group !== '') || activeGroup !== undefined
    const rowHeight = Math.max(compact ? 24 : 30, (height - headerHeight - (hasControls ? 25 : 0)) / Math.max(1, data.lanes.length))
    const chartWidth = laneWidth + colWidth * data.stages.length
    const chartHeight = headerHeight + rowHeight * data.lanes.length
    const barHeight = Math.min(compact ? 16 : 22, rowHeight - 8)
    const groups: string[] = []
    for (const task of data.tasks) {
      if (task.group !== '' && !groups.includes(task.group)) groups.push(task.group)
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width, height, fontFamily: FONT_STACK }}>
        {hasControls && (
          <div style={{ flex: 'none', display: 'flex', flexWrap: 'wrap', gap: '3px 8px', padding: '2px 6px 5px',
            fontSize: 10, color: THEME.textDim }}>
            {groups.map((group, index) => (
              <button key={group} type="button" className="zx-compact-control" aria-pressed={activeGroup === group}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => emit('filter', { field: 'group', value: group })}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: statusColor(group, style, index) }} />
                {group}
              </button>
            ))}
            {activeGroup !== undefined && <button type="button" className="zx-compact-control" onClick={() => {
              clearFilter()
              emit('filter', { field: 'group', value: '' })
            }}>清除筛选：{activeGroup}</button>}
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', scrollbarWidth: 'thin' }}>
          <svg width={chartWidth} height={chartHeight} style={{ display: 'block' }}>
            <g fontFamily={FONT_STACK}>
              {data.lanes.map((lane, laneIndex) => (
                <rect
                  key={`lane-${lane}`}
                  x={0}
                  y={headerHeight + laneIndex * rowHeight}
                  width={Math.max(width, laneWidth + colWidth * data.stages.length)}
                  height={rowHeight}
                  fill={laneIndex % 2 === 0 ? laneColor : THEME.bg}
                  opacity={laneIndex % 2 === 0 ? 0.5 : 1}
                />
              ))}
              {showGrid && data.stages.map((stage, index) => (
                <line
                  key={`vgrid-${stage}`}
                  x1={laneWidth + index * colWidth}
                  y1={headerHeight}
                  x2={laneWidth + index * colWidth}
                  y2={headerHeight + data.lanes.length * rowHeight}
                  stroke={THEME.grid}
                  strokeDasharray="3 4"
                />
              ))}
              {showGrid && data.lanes.map((lane, index) => (
                <line
                  key={`hgrid-${lane}`}
                  x1={0}
                  y1={headerHeight + index * rowHeight}
                  x2={Math.max(width, laneWidth + colWidth * data.stages.length)}
                  y2={headerHeight + index * rowHeight}
                  stroke={THEME.grid}
                  strokeDasharray="3 4"
                />
              ))}
              {data.stages.map((stage, index) => (
                <text
                  key={`stage-${stage}`}
                  x={laneWidth + index * colWidth + colWidth / 2}
                  y={headerHeight / 2 + 4}
                  fill={THEME.text}
                  fontSize={compact ? 10 : 11}
                  fontWeight={600}
                  textAnchor="middle"
                >
                  {truncateLabel(stage, Math.max(3, Math.floor(colWidth / 11)))}
                </text>
              ))}
              {data.lanes.map((lane, index) => (
                <text
                  key={`lane-label-${lane}`}
                  x={laneWidth / 2}
                  y={headerHeight + index * rowHeight + rowHeight / 2 + 4}
                  fill={THEME.title}
                  fontSize={compact ? 10 : 12}
                  fontWeight={600}
                  textAnchor="middle"
                >
                  {truncateLabel(lane, Math.max(3, Math.floor(laneWidth / 12)))}
                </text>
              ))}
              {data.tasks.map(task => {
                const x = laneWidth + task.stageIndex * colWidth + 4
                const y = headerHeight + task.laneIndex * rowHeight + (rowHeight - barHeight) / 2
                const barWidth = Math.min(colWidth - 8, Math.max(26, colWidth * (0.35 + 0.65 * (task.value / data.maxValue))))
                const labelFont = compact ? 9 : 10
                const value = formatNumber(task.value)
                const valueWidth = textWidth(value, 9)
                const showValue = barWidth >= valueWidth + labelFont * 2 + 18
                const labelWidth = barWidth - 13 - (showValue ? valueWidth + 5 : 0)
                const color = statusColor(task.group, style, task.colorIndex)
                const selected = selectedKey === task.key
                const hovered = hoverKey === task.key
                const dimmed = activeGroup !== undefined && task.group !== activeGroup
                return (
                  <g
                    key={task.key}
                    opacity={dimmed ? 0.3 : 1}
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      setSelectedKey(selected ? null : task.key)
                      emit('click', { lane: task.lane, stage: task.stage, label: task.label, value: task.value, group: task.group })
                      emit('selection', { lane: task.lane, stage: task.stage, label: task.label })
                    }}
                    onMouseEnter={() => {
                      setHoverKey(task.key)
                      emit('hover', { label: task.label, lane: task.lane })
                    }}
                    onMouseLeave={() => setHoverKey(null)}
                  >
                    <title>{[task.label, value].join(' · ')}</title>
                    <path
                      d={roundedRect(x, y, barWidth, barHeight, 5)}
                      fill={selected ? color : THEME.card}
                      stroke={selected || hovered ? THEME.title : color}
                      strokeWidth={selected || hovered ? 2 : 1.2}
                    />
                    <rect x={x} y={y} width={3} height={barHeight} rx={1.5} fill={color} />
                    <text x={x + 8} y={y + barHeight / 2 + 4} fill={THEME.title} fontSize={labelFont} fontWeight={600}>
                      {truncateToWidth(task.label, labelWidth, labelFont)}
                    </text>
                    {showValue && <text x={x + barWidth - 6} y={y + barHeight / 2 + 4} fill={THEME.textDim} fontSize={9} textAnchor="end">
                      {value}
                    </text>}
                  </g>
                )
              })}
            </g>
          </svg>
        </div>
      </div>
    )
  },
})
