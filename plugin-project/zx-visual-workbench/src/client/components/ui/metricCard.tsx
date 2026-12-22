import { defineComponent } from '../../registry/types'
import { aggregateValues, type BoundData } from '../../../shared/transforms'
import { THEME, formatNumber } from '../../registry/toolkit'

interface MetricData {
  value: number
  label: string
  unit: string
  delta?: number
  target?: number
  previous?: number
  trend?: number[]
}

function prepareMetric(bound: BoundData, config: Record<string, unknown>): MetricData {
  const row = bound.rows[0] ?? {}
  const valueField = bound.mapping.value ?? Object.keys(row)[0]
  const labelField = bound.mapping.label
  const operation = config.aggregation
  const op = operation === 'sum' || operation === 'avg' || operation === 'countDistinct' || operation === 'count' ? operation : undefined
  const number = (value: unknown): number | undefined => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '')
    && Number.isFinite(Number(value)) ? Number(value) : undefined
  const read = (field: string | undefined) => {
    if (field === undefined) return undefined
    return op && bound.rows.length > 0 ? aggregateValues(bound.rows.map(item => item[field]), op) : number(row[field])
  }
  const value = read(valueField) ?? 0
  const prev = read(bound.mapping.detail)
  const target = bound.mapping.target ? read(bound.mapping.target) : number(config.target)
  const trend = new Map<string, unknown[]>()
  const time = bound.mapping.time
  if (config.showTrend === true && time && valueField) {
    for (const item of bound.rows) {
      const period = String(item[time] ?? '').trim()
      if (!period) continue
      const values = trend.get(period) ?? []
      values.push(item[valueField])
      trend.set(period, values)
    }
  }
  const points = [...trend.keys()].sort().slice(-12).flatMap(period => {
    const values = trend.get(period) ?? []
    const point = op ? aggregateValues(values, op) : number(values[0])
    return point === undefined ? [] : [point]
  })
  return {
    value,
    label: String((labelField === undefined ? config['label'] : row[labelField]) ?? config['label'] ?? ''),
    unit: String(config['unit'] ?? ''),
    delta: prev !== undefined && Number.isFinite(prev) && prev !== 0 ? (value - prev) / prev : undefined,
    target, previous: prev, trend: points,
  }
}

export const metricCard = defineComponent<MetricData>({
  id: 'ui.metric-card',
  kind: 'ui',
  source: 'self',
  name: { zh: '指标卡', en: 'Metric card' },
  description: {
    zh: '单指标展示卡：大数字、单位、环比变化与目标完成度，支持点击下钻。',
    en: 'Single-metric card with large value, unit, delta and target progress, clickable for drilldown.',
  },
  keywords: ['metric', 'kpi', '指标', '数值卡'],
  version: '1.0.0',
  variants: [{ zh: '带环比', en: 'With delta' }, { zh: '带目标进度', en: 'With target' }],
  fields: [
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: false },
    { key: 'target', label: { zh: '目标字段', en: 'Target field' }, role: 'value', required: false },
    { key: 'time', label: { zh: '短趋势时间字段', en: 'Trend time' }, role: 'time', required: false },
    { key: 'detail', label: { zh: '对比字段', en: 'Compare field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      label: { type: 'string', title: { zh: '指标名称', en: 'Metric label' }, default: '总人数' },
      unit: { type: 'string', title: { zh: '单位', en: 'Unit' }, default: '' },
      target: { type: 'number', title: { zh: '目标值', en: 'Target' }, default: 0, min: 0 },
      aggregation: { type: 'enum', title: { zh: '数值计算', en: 'Calculation' }, default: 'first', options: [
        { value: 'first', label: { zh: '首行', en: 'First row' } }, { value: 'sum', label: { zh: '求和', en: 'Sum' } },
        { value: 'avg', label: { zh: '平均', en: 'Average' } }, { value: 'count', label: { zh: '计数', en: 'Count' } },
        { value: 'countDistinct', label: { zh: '去重计数', en: 'Distinct count' } },
      ] },
      showTrend: { type: 'boolean', title: { zh: '显示短趋势', en: 'Show trend' }, default: false },
      showDelta: { type: 'boolean', title: { zh: '显示环比', en: 'Show delta' }, default: true },
      lowerIsBetter: { type: 'boolean', title: { zh: '指标越低越好', en: 'Lower values are better' }, default: false },
      showComparison: { type: 'boolean', title: { zh: '显示本期与上期条形', en: 'Show current and previous bars' }, default: false },
      deltaLabel: { type: 'string', title: { zh: '环比说明', en: 'Delta caption' }, default: '较上期' },
      clickable: { type: 'boolean', title: { zh: '允许点击下钻', en: 'Drilldown enabled' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      valueSize: { type: 'number', title: { zh: '数值字号', en: 'Value size' }, default: 30, min: 16, max: 56 },
      align: {
        type: 'enum',
        title: { zh: '对齐', en: 'Alignment' },
        default: 'left',
        options: [
          { value: 'left', label: { zh: '左对齐', en: 'Left' } },
          { value: 'center', label: { zh: '居中', en: 'Center' } },
        ],
      },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击指标', en: 'Metric click' }, payload: '{ label, value }' },
    { type: 'drilldown', label: { zh: '下钻', en: 'Drilldown' }, payload: '{ label, value }' },
  ],
  sample: () => ({
    rows: [{ headcount: 4832, prev: 4560 }],
    mapping: { value: 'headcount', detail: 'prev' },
  }),
  prepare: prepareMetric,
  render: ({ data, config, style, emit }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const valueSize = typeof style['valueSize'] === 'number' ? style['valueSize'] : 30
    const align = style['align'] === 'center' ? 'center' : 'flex-start'
    const showDelta = config['showDelta'] !== false && data.delta !== undefined
    const comparison = config.showComparison === true && data.previous !== undefined && data.previous >= 0 && data.value >= 0
      ? [{ label: '本期', value: data.value, color: accent }, { label: '上期', value: data.previous, color: THEME.textDim }] : []
    const comparisonMax = Math.max(1, ...comparison.map(item => item.value))
    const delta = data.delta ?? 0
    const improved = config.lowerIsBetter === true ? delta < 0 : delta > 0
    const deltaColor = config.lowerIsBetter === true && delta === 0 ? THEME.textDim : improved || delta === 0 ? THEME.ok : THEME.danger
    const target = typeof data.target === 'number' && data.target > 0 ? data.target : undefined
    const progress = target === undefined ? undefined : Math.min(1, Math.max(0, data.value / target))
    const trend = data.trend ?? []
    const largest = Math.max(1, ...trend.map(value => Math.abs(value)))
    const clickable = config['clickable'] !== false
    return (
      <div
        style={{
          display: 'flex', flexDirection: 'column', gap: 6, alignItems: align, justifyContent: 'center',
          width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 14px', cursor: clickable ? 'pointer' : 'default',
        }}
        onClick={() => {
          if (!clickable) return
          emit('click', { label: data.label, value: data.value })
          emit('drilldown', { label: data.label, value: data.value })
        }}
      >
        {data.label && <span style={{ color: THEME.text, fontSize: 12 }}>{data.label}</span>}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <b style={{ color: THEME.title, fontSize: valueSize, lineHeight: 1.1, fontFamily: 'inherit' }}>{config.percent ? (data.value * 100).toFixed(2) + '%' : formatNumber(data.value)}</b>
          {!config.percent && data.unit !== '' && <span style={{ color: THEME.textDim, fontSize: 12 }}>{data.unit}</span>}
        </div>
        {showDelta && (
          <span style={{ color: deltaColor, fontSize: 12 }}>
            {String(config['deltaLabel'] ?? '较上期')} {delta >= 0 ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(1)}%
            {data.previous === undefined || comparison.length ? '' : `（差额 ${formatNumber(data.value - data.previous)}）`}
          </span>
        )}
        {comparison.length > 0 && <div style={{ display: 'grid', width: '100%', gap: 4 }}>
          {comparison.map(item => <div key={item.label} style={{ display: 'grid', gridTemplateColumns: '2.7em 1fr auto',
            alignItems: 'center', gap: 8, fontSize: 11, color: THEME.textDim }}>
            <span>{item.label}</span>
            <span aria-hidden="true" style={{ display: 'block', height: 4, background: THEME.grid, borderRadius: 2 }}>
              <span style={{ display: 'block', width: `${100 * item.value / comparisonMax}%`, height: '100%',
                borderRadius: 2, background: item.color }} />
            </span>
            <span>{formatNumber(item.value)}</span>
          </div>)}
        </div>}
        {trend.length > 1 && <div role="img" aria-label={`近 ${trend.length} 期：${trend.map(value => formatNumber(value)).join('、')}`}
          style={{ display: 'flex', alignItems: 'end', gap: 3, width: '100%', height: 24, minHeight: 12 }}>
          {trend.map((value, index) => <span key={index} title={formatNumber(value)}
            style={{ width: 10, height: `${Math.max(5, Math.abs(value) / largest * 100)}%`, background: value < 0 ? THEME.danger : accent }} />)}
        </div>}
        {target !== undefined && <span style={{ color: THEME.textDim, fontSize: 11 }}>目标 {formatNumber(target)}</span>}
        {progress !== undefined && (
          <div style={{ width: '100%', height: 5, borderRadius: 3, background: THEME.grid, overflow: 'hidden' }}>
            <div style={{ width: `${progress * 100}%`, height: '100%', background: accent, borderRadius: 3 }} />
          </div>
        )}
      </div>
    )
  },
})
