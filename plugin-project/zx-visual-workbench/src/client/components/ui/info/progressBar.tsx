import type { CSSProperties, ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, colorAt } from '../../../registry/toolkit'

interface ProgressSegment {
  name: string
  value: number
  percent: number
}

interface ProgressData {
  segments: ProgressSegment[]
}

/** Accepts 0-1 fractions and 0-100 percents; fractions are scaled to percent. */
function toPercent(value: number): number {
  const ratio = value >= 0 && value <= 1 ? value * 100 : value
  return Math.max(0, Math.min(100, ratio))
}

function prepareProgress(bound: BoundData, _config: Record<string, unknown>): ProgressData {
  const valueField = bound.mapping.value
  const nameField = bound.mapping.series ?? bound.mapping.label
  const segments: ProgressSegment[] = []
  bound.rows.forEach((row, index) => {
    const rawValue = valueField === undefined ? 0 : Number(row[valueField])
    const value = Number.isFinite(rawValue) ? rawValue : 0
    const name = nameField === undefined ? `第 ${index + 1} 项` : stringify(row[nameField])
    segments.push({ name: name === '' ? `第 ${index + 1} 项` : name, value, percent: toPercent(value) })
  })
  return { segments }
}

type Status = 'ok' | 'warn' | 'danger'

function statusColor(status: Status, style: Record<string, unknown>): string {
  const key = status === 'ok' ? 'okColor' : status === 'warn' ? 'warnColor' : 'dangerColor'
  const custom = style[key]
  if (typeof custom === 'string') return custom
  return status === 'ok' ? THEME.ok : status === 'warn' ? THEME.warn : THEME.danger
}

export const progressBar = defineComponent<ProgressData>({
  id: 'ui.progress-bar',
  kind: 'ui',
  source: 'self',
  name: { zh: '进度条', en: 'Progress bar' },
  description: {
    zh: '单条或多段堆叠进度：0-1/0-100 自动识别、百分比标注、条纹填充与按阈值的状态着色，点击分段联动选择。',
    en: 'Single or stacked progress bar with 0-1/0-100 auto detection, percent labels, stripes and threshold-based status colors.',
  },
  keywords: ['progress', 'bar', 'stacked', 'percent', '进度', '完成率', '堆叠'],
  version: '1.0.0',
  variants: [
    { zh: '单条进度', en: 'Single bar' },
    { zh: '多段堆叠', en: 'Stacked segments' },
    { zh: '条纹填充', en: 'Striped' },
    { zh: '状态着色', en: 'Status colors' },
  ],
  fields: [
    { key: 'value', label: { zh: '进度值字段（0-1 或 0-100）', en: 'Value field (0-1 or 0-100)' }, role: 'value', required: true },
    { key: 'series', label: { zh: '分段名称字段', en: 'Segment name field' }, role: 'series', required: false },
    { key: 'label', label: { zh: '名称字段（备选）', en: 'Name field (fallback)' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '模式', en: 'Mode' },
        default: 'single',
        options: [
          { value: 'single', label: { zh: '单条', en: 'Single' } },
          { value: 'stacked', label: { zh: '堆叠多段', en: 'Stacked' } },
        ],
      },
      showPercent: { type: 'boolean', title: { zh: '显示百分比', en: 'Show percent' }, default: true },
      thickness: { type: 'number', title: { zh: '条高', en: 'Thickness' }, default: 8, min: 4, max: 24, step: 1 },
      striped: { type: 'boolean', title: { zh: '条纹填充', en: 'Striped' }, default: false },
      status: {
        type: 'enum',
        title: { zh: '状态', en: 'Status' },
        default: 'auto',
        options: [
          { value: 'auto', label: { zh: '按阈值自动', en: 'Auto' } },
          { value: 'ok', label: { zh: '正常', en: 'Ok' } },
          { value: 'warn', label: { zh: '预警', en: 'Warn' } },
          { value: 'danger', label: { zh: '危险', en: 'Danger' } },
        ],
      },
      warnAt: { type: 'number', title: { zh: '预警阈值（百分比）', en: 'Warn threshold (%)' }, default: 80, min: 0, max: 100, step: 5 },
      dangerAt: { type: 'number', title: { zh: '危险阈值（百分比）', en: 'Danger threshold (%)' }, default: 50, min: 0, max: 100, step: 5 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '单条颜色', en: 'Single color' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分段配色', en: 'Segment palette' }, default: [] },
      track: { type: 'color', title: { zh: '轨道颜色', en: 'Track color' }, default: THEME.grid },
    },
  },
  events: [
    { type: 'selection', label: { zh: '选中分段', en: 'Segment selection' }, payload: '{ segment, value, percent }' },
    { type: 'click', label: { zh: '点击分段', en: 'Segment click' }, payload: '{ segment, percent }' },
    { type: 'drilldown', label: { zh: '下钻分段', en: 'Segment drilldown' }, payload: '{ segment, value }' },
  ],
  sample: () => ({
    rows: [
      { stage: '简历初筛', done: 0.92 },
      { stage: '技术面试', done: 0.68 },
      { stage: '总监复试', done: 0.45 },
      { stage: 'Offer 发放', done: 0.3 },
    ],
    mapping: { series: 'stage', value: 'done' },
  }),
  prepare: prepareProgress,
  render: ({ data, config, style, emit }) => {
    const mode = config['mode'] === 'stacked' ? 'stacked' : 'single'
    const showPercent = config['showPercent'] !== false
    const thickness = Math.max(4, Math.min(24, typeof config['thickness'] === 'number' ? config['thickness'] : 8))
    const striped = config['striped'] === true
    const manualStatus = config['status'] === 'ok' || config['status'] === 'warn' || config['status'] === 'danger'
      ? (config['status'] as Status)
      : undefined
    const warnAt = typeof config['warnAt'] === 'number' ? config['warnAt'] : 80
    const dangerAt = typeof config['dangerAt'] === 'number' ? config['dangerAt'] : 50
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const track = typeof style['track'] === 'string' ? (style['track'] as string) : THEME.grid
    const palette = Array.isArray(style['palette']) ? (style['palette'] as string[]) : []
    const segmentColor = (index: number): string => palette.length > 0 ? colorAt(index, { palette }) : colorAt(index)
    const autoStatus = (percent: number): Status => (percent >= warnAt ? 'ok' : percent >= dangerAt ? 'warn' : 'danger')
    const fillStyle = (color: string): CSSProperties => ({
      background: striped
        ? `repeating-linear-gradient(45deg, rgba(255,255,255,0.16) 0 6px, rgba(255,255,255,0) 6px 12px), ${color}`
        : color,
      borderRadius: thickness / 2,
    })
    if (data.segments.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const bar = (name: string, percent: number, color: string, value: number): ReactElement => (
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, cursor: 'pointer', width: '100%' }}
        onClick={() => {
          emit('selection', { segment: name, value, percent })
          emit('click', { segment: name, percent })
        }}
        onDoubleClick={() => emit('drilldown', { segment: name, value })}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{ width: '100%', height: thickness, background: track, borderRadius: thickness / 2, overflow: 'hidden' }}
            title={`${name} ${percent.toFixed(1)}%`}
          >
            <div style={{ width: `${percent}%`, height: '100%', ...fillStyle(color) }} />
          </div>
        </div>
        {showPercent && (
          <span style={{ color: THEME.text, fontSize: 11, width: 44, textAlign: 'right', flex: 'none' }}>
            {percent.toFixed(0)}%
          </span>
        )}
      </div>
    )
    if (mode === 'single') {
      return (
        <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, padding: '8px 10px' }}>
          {data.segments.map((segment, index) => {
            const color = manualStatus ? statusColor(manualStatus, style) : statusColor(autoStatus(segment.percent), style)
            return (
              <div key={`${segment.name}-${index}`} style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ color: THEME.text, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {segment.name}
                  </span>
                </div>
                {bar(segment.name, segment.percent, color, segment.value)}
              </div>
            )
          })}
        </div>
      )
    }
    const total = data.segments.reduce((acc, segment) => acc + segment.percent, 0)
    const scale = total > 100 ? 100 / total : 1
    const overall = Math.min(100, total)
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, padding: '8px 10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', height: thickness, background: track, borderRadius: thickness / 2, overflow: 'hidden' }}>
            {data.segments.map((segment, index) => {
              const width = segment.percent * scale
              return (
                <div
                  key={`${segment.name}-${index}`}
                  title={`${segment.name} ${segment.percent.toFixed(1)}%`}
                  style={{ width: `${width}%`, height: '100%', ...fillStyle(segmentColor(index)), borderRadius: 0, cursor: 'pointer' }}
                  onClick={() => {
                    emit('selection', { segment: segment.name, value: segment.value, percent: segment.percent })
                    emit('click', { segment: segment.name, percent: segment.percent })
                  }}
                  onDoubleClick={() => emit('drilldown', { segment: segment.name, value: segment.value })}
                />
              )
            })}
          </div>
          {showPercent && (
            <span style={{ color: THEME.text, fontSize: 11, width: 44, textAlign: 'right', flex: 'none' }}>
              {overall.toFixed(0)}%
            </span>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
          {data.segments.map((segment, index) => (
            <span key={`${segment.name}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: THEME.text, fontSize: 11, minWidth: 0 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: segmentColor(index), flex: 'none' }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{segment.name}</span>
              <span style={{ color: THEME.textDim }}>{segment.percent.toFixed(0)}%</span>
            </span>
          ))}
        </div>
      </div>
    )
  },
})
