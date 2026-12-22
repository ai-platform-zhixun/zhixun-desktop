import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'

/** Exact stat number text: full digits, never abbreviated to 万/亿. */
function numberText(value: number): string {
  return Number.isFinite(value) ? String(value) : '-'
}

interface StatItem {
  label: string
  value: number
  delta?: number
  trend: number[]
}

interface SummaryData {
  items: StatItem[]
}

/** Numeric columns of a row in key order, excluding mapped label/detail fields. */
function numericSeries(row: Record<string, unknown>, exclude: Set<string>): number[] {
  const out: number[] = []
  for (const key of Object.keys(row)) {
    if (exclude.has(key)) continue
    const raw = row[key]
    if (raw === undefined || raw === null || raw === '') continue
    const num = Number(raw)
    if (Number.isFinite(num)) out.push(num)
  }
  return out
}

function prepareSummary(bound: BoundData, config: Record<string, unknown>): SummaryData {
  const labelField = bound.mapping.label
  const valueField = bound.mapping.value
  const prevField = bound.mapping.detail
  const exclude = new Set<string>()
  if (labelField !== undefined) exclude.add(labelField)
  if (prevField !== undefined) exclude.add(prevField)
  const items: StatItem[] = []
  for (const row of bound.rows) {
    const trend = numericSeries(row, exclude)
    const label = labelField === undefined ? '' : stringify(row[labelField])
    const rawValue = valueField === undefined ? trend[trend.length - 1] : Number(row[valueField])
    const value = Number.isFinite(rawValue) ? rawValue : 0
    const prevRaw = prevField === undefined ? trend[trend.length - 2] : Number(row[prevField])
    const prev = Number.isFinite(prevRaw) ? prevRaw : undefined
    items.push({
      label,
      value,
      delta: prev !== undefined && prev !== 0 ? (value - prev) / prev : undefined,
      trend,
    })
  }
  return { items }
}

export const summaryCard = defineComponent<SummaryData>({
  id: 'ui.summary-card',
  kind: 'ui',
  source: 'self',
  name: { zh: '统计摘要卡', en: 'Summary card' },
  description: {
    zh: '一组统计数字：大数值、涨跌箭头与趋势迷你条，按列数排布，适合人力总览看板的指标汇总。',
    en: 'Group of stat numbers with change arrows and mini trend bars, laid out in columns for dashboard summaries.',
  },
  keywords: ['summary', 'stat', 'kpi', 'trend', '统计', '摘要', '涨跌', '趋势'],
  version: '1.0.0',
  variants: [
    { zh: '带涨跌箭头', en: 'With change arrow' },
    { zh: '带趋势迷你条', en: 'With trend bars' },
    { zh: '多列排布', en: 'Multi-column' },
  ],
  fields: [
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '数值字段（可多列，按列序成趋势）', en: 'Value fields (multiple, ordered as trend)' }, role: 'value', required: true, multiple: true },
    { key: 'detail', label: { zh: '上期对比字段', en: 'Previous field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showTrend: { type: 'boolean', title: { zh: '显示趋势迷你条', en: 'Show trend bars' }, default: true },
      columns: { type: 'number', title: { zh: '每行列数', en: 'Columns' }, default: 2, min: 1, max: 4, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      valueSize: { type: 'number', title: { zh: '数值字号', en: 'Value size' }, default: 24, min: 14, max: 48 },
      radius: { type: 'number', title: { zh: '卡片圆角', en: 'Corner radius' }, default: 8, min: 0, max: 16 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击指标', en: 'Stat click' }, payload: '{ label, value }' },
    { type: 'selection', label: { zh: '选中指标', en: 'Stat selection' }, payload: '{ label }' },
    { type: 'drilldown', label: { zh: '下钻指标', en: 'Stat drilldown' }, payload: '{ label, value }' },
  ],
  sample: () => ({
    rows: [
      { metric: '在职人数', apr: 4690, may: 4755, jun: 4832, prev: 4755 },
      { metric: '本月入职', apr: 118, may: 132, jun: 126, prev: 132 },
      { metric: '本月离职', apr: 52, may: 45, jun: 48, prev: 45 },
      { metric: '内部转岗', apr: 29, may: 33, jun: 37, prev: 33 },
    ],
    mapping: { label: 'metric', value: 'jun', detail: 'prev' },
  }),
  prepare: prepareSummary,
  render: ({ data, config, style, emit }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const valueSize = typeof style['valueSize'] === 'number' ? style['valueSize'] : 24
    const radius = typeof style['radius'] === 'number' ? style['radius'] : 8
    const showTrend = config['showTrend'] !== false
    const columns = Math.max(1, Math.min(4, typeof config['columns'] === 'number' ? Math.round(config['columns']) : 2))
    if (data.items.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    return (
      <div
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'auto',
          display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 8, padding: 2,
        }}
      >
        {data.items.map(item => {
          const delta = item.delta ?? 0
          const deltaColor = delta >= 0 ? THEME.ok : THEME.danger
          const maxTrend = Math.max(1, ...item.trend)
          return (
            <div
              key={item.label}
              style={{
                minWidth: 0, background: THEME.card, border: `1px solid ${THEME.cardBorder}`, borderRadius: radius,
                padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4, cursor: 'pointer',
              }}
              onClick={() => {
                emit('click', { label: item.label, value: item.value })
                emit('selection', { label: item.label })
              }}
              onDoubleClick={() => emit('drilldown', { label: item.label, value: item.value })}
            >
              <span style={{ color: THEME.text, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.label}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
                <b style={{ color: THEME.title, fontSize: valueSize, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {numberText(item.value)}
                </b>
                {item.delta !== undefined && (
                  <span style={{ color: deltaColor, fontSize: 11, whiteSpace: 'nowrap' }}>
                    {delta >= 0 ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(1)}%
                  </span>
                )}
              </div>
              {showTrend && item.trend.length > 1 && (
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 22, marginTop: 2 }}>
                  {item.trend.map((point, index) => (
                    <div
                      key={index}
                      title={numberText(point)}
                      style={{
                        flex: 1, minWidth: 2, borderRadius: 2,
                        height: `${Math.max(8, (point / maxTrend) * 100)}%`,
                        background: index === item.trend.length - 1 ? accent : `${accent}59`,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  },
})
