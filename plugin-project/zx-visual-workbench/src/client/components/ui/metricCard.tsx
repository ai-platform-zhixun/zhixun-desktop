import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { THEME, formatNumber } from '../../registry/toolkit'

interface MetricData {
  value: number
  label: string
  unit: string
  delta?: number
  target?: number
}

function prepareMetric(bound: BoundData, config: Record<string, unknown>): MetricData {
  const row = bound.rows[0] ?? {}
  const valueField = bound.mapping.value ?? Object.keys(row)[0]
  const labelField = bound.mapping.label
  const value = Number(row[valueField]) || 0
  const prevField = bound.mapping.detail
  const prev = prevField === undefined ? undefined : Number(row[prevField])
  return {
    value,
    label: String((labelField === undefined ? config['label'] : row[labelField]) ?? config['label'] ?? ''),
    unit: String(config['unit'] ?? ''),
    delta: prev !== undefined && Number.isFinite(prev) && prev !== 0 ? (value - prev) / prev : undefined,
    target: typeof config['target'] === 'number' ? config['target'] : undefined,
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
    { key: 'detail', label: { zh: '对比字段', en: 'Compare field' }, role: 'detail', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      label: { type: 'string', title: { zh: '指标名称', en: 'Metric label' }, default: '总人数' },
      unit: { type: 'string', title: { zh: '单位', en: 'Unit' }, default: '' },
      target: { type: 'number', title: { zh: '目标值', en: 'Target' }, default: 0, min: 0 },
      showDelta: { type: 'boolean', title: { zh: '显示环比', en: 'Show delta' }, default: true },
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
    const delta = data.delta ?? 0
    const deltaColor = delta >= 0 ? THEME.ok : THEME.danger
    const target = typeof data.target === 'number' && data.target > 0 ? data.target : undefined
    const progress = target === undefined ? undefined : Math.min(1, data.value / target)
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
        <span style={{ color: THEME.text, fontSize: 12 }}>{data.label}</span>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <b style={{ color: THEME.title, fontSize: valueSize, lineHeight: 1.1, fontFamily: 'inherit' }}>{formatNumber(data.value)}</b>
          {data.unit !== '' && <span style={{ color: THEME.textDim, fontSize: 12 }}>{data.unit}</span>}
        </div>
        {showDelta && (
          <span style={{ color: deltaColor, fontSize: 12 }}>
            {String(config['deltaLabel'] ?? '较上期')} {delta >= 0 ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(1)}%
          </span>
        )}
        {progress !== undefined && (
          <div style={{ width: '100%', height: 5, borderRadius: 3, background: THEME.grid, overflow: 'hidden' }}>
            <div style={{ width: `${progress * 100}%`, height: '100%', background: accent, borderRadius: 3 }} />
          </div>
        )}
      </div>
    )
  },
})
