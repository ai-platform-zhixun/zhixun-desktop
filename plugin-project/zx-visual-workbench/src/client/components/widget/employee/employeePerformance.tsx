import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME, formatNumber } from '../../../registry/toolkit'
import { metricCard } from '../../ui/metricCard'
import { lineChart } from '../../charts/basic/line'

type TrendView = ReturnType<typeof lineChart.prepare>

interface PerfQuarter {
  time: string
  label: string
  value: number
  patents: number
  grade: number
}

interface EmployeePerformanceData {
  achievements: number
  gradeValue: number
  gradeText: string
  patents: number
  trend: TrendView
  ranks: PerfQuarter[]
  quarters: number
}

/** Letter grade for a 0-100 performance score. */
function gradeOf(score: number): string {
  if (score >= 95) return 'A'
  if (score >= 90) return 'A-'
  if (score >= 85) return 'B+'
  if (score >= 80) return 'B'
  return 'C'
}

function prepareEmployeePerformance(bound: BoundData, _config: Record<string, unknown>): EmployeePerformanceData {
  const labelField = bound.mapping.label
  const valueField = bound.mapping.value
  const sizeField = bound.mapping.size
  const weightField = bound.mapping.weight
  const timeField = bound.mapping.time
  const seriesField = bound.mapping.series
  const rows = bound.rows.map(row => ({
    time: timeField === undefined ? '' : stringify(row[timeField]),
    label: labelField === undefined ? '' : stringify(row[labelField]),
    value: valueField === undefined ? 0 : Number(row[valueField]) || 0,
    patents: sizeField === undefined ? 0 : Number(row[sizeField]) || 0,
    grade: weightField === undefined ? 0 : Number(row[weightField]) || 0,
    series: seriesField === undefined ? '' : stringify(row[seriesField]),
  }))
  // Quarter facts repeat across metric rows; ranking uses the first metric series in data order.
  const firstSeries = rows[0]?.series ?? ''
  const byQuarter = new Map<string, PerfQuarter>()
  const gradeByQuarter = new Map<string, number>()
  for (const row of rows) {
    if (row.time === '') continue
    if (!gradeByQuarter.has(row.time) || row.series === firstSeries) gradeByQuarter.set(row.time, row.grade)
    const seen = byQuarter.get(row.time)
    if (seen === undefined) {
      byQuarter.set(row.time, { time: row.time, label: row.label, value: row.value, patents: row.patents, grade: row.grade })
    }
  }
  const quarters = [...byQuarter.values()].map(entry => ({ ...entry, grade: gradeByQuarter.get(entry.time) ?? entry.grade }))
  const trendRows = rows
    .map(row => ({ c: row.time, v: row.grade, s: row.series === '' ? '指标' : row.series }))
    .sort((a, b) => a.c.localeCompare(b.c))
  const trend = lineChart.prepare(
    { rows: trendRows, mapping: { category: 'c', value: 'v', series: 's' }, fields: ['c', 'v', 's'] },
    {},
  )
  const ranks = [...quarters].sort((a, b) => b.grade - a.grade || b.value - a.value).slice(0, 5)
  const latest = quarters.reduce<PerfQuarter | null>((best, entry) => (best === null || entry.time > best.time ? entry : best), null)
  const gradeValue = latest?.grade ?? 0
  return {
    achievements: quarters.reduce((sum, entry) => sum + entry.value, 0),
    gradeValue,
    gradeText: gradeOf(gradeValue),
    patents: quarters.reduce((sum, entry) => sum + entry.patents, 0),
    trend,
    ranks,
    quarters: quarters.length,
  }
}

export const employeePerformance = defineComponent<EmployeePerformanceData>({
  id: 'widget.employee-performance',
  kind: 'widget',
  source: 'self',
  name: { zh: '成果绩效控件', en: 'Employee performance widget' },
  description: {
    zh: '员工成果绩效：成果数/绩效等级/专利数指标卡、季度绩效趋势折线图与成果排名列表，支持点击选中与下钻。',
    en: 'Employee performance: metric cards (achievements / performance grade / patents), quarterly performance trend line chart and an achievement ranking list with selection and drilldown.',
  },
  keywords: ['employee', 'performance', '绩效', '成果', '排名', '专利'],
  version: '1.0.0',
  variants: [{ zh: '多指标趋势', en: 'Multi-metric trend' }, { zh: '排名 Top5', en: 'Top 5 ranking' }],
  fields: [
    { key: 'label', label: { zh: '成果名称字段', en: 'Achievement name field' }, role: 'label', required: true },
    { key: 'value', label: { zh: '成果数字段', en: 'Achievement count field' }, role: 'value', required: true },
    { key: 'size', label: { zh: '专利数字段', en: 'Patent count field' }, role: 'size', required: false },
    { key: 'weight', label: { zh: '绩效字段（0-100）', en: 'Performance field (0-100)' }, role: 'weight', required: true },
    { key: 'time', label: { zh: '季度字段', en: 'Quarter field' }, role: 'time', required: true },
    { key: 'series', label: { zh: '指标字段', en: 'Metric field' }, role: 'series', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showCards: { type: 'boolean', title: { zh: '显示指标卡', en: 'Show metric cards' }, default: true },
      showTrend: { type: 'boolean', title: { zh: '显示季度趋势', en: 'Show trend' }, default: true },
      showRanking: { type: 'boolean', title: { zh: '显示排名列表', en: 'Show ranking' }, default: true },
      trendArea: { type: 'boolean', title: { zh: '趋势面积填充', en: 'Trend area fill' }, default: true },
      trendSmooth: { type: 'boolean', title: { zh: '趋势平滑曲线', en: 'Trend smooth curve' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '指标配色', en: 'Metric palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击指标/成果', en: 'Metric / achievement click' }, payload: '{ label, value }' },
    { type: 'selection', label: { zh: '选中成果/季度', en: 'Achievement / quarter selection' }, payload: '{ label, time }' },
    { type: 'drilldown', label: { zh: '下钻成果', en: 'Achievement drilldown' }, payload: '{ label, value, time }' },
  ],
  sample: () => ({
    rows: [
      { quarter: '2025Q1', metric: '绩效得分', score: 88.5, result: '实时数仓 v2 上线', results: 6, patents: 1 },
      { quarter: '2025Q2', metric: '绩效得分', score: 91.2, result: '数据治理专项验收', results: 8, patents: 2 },
      { quarter: '2025Q3', metric: '绩效得分', score: 93.6, result: '指标中台建设', results: 7, patents: 1 },
      { quarter: '2025Q4', metric: '绩效得分', score: 92.4, result: 'AI 能力平台规划', results: 9, patents: 2 },
      { quarter: '2025Q1', metric: '目标完成率', score: 92.0, result: '实时数仓 v2 上线', results: 6, patents: 1 },
      { quarter: '2025Q2', metric: '目标完成率', score: 95.4, result: '数据治理专项验收', results: 8, patents: 2 },
      { quarter: '2025Q3', metric: '目标完成率', score: 97.1, result: '指标中台建设', results: 7, patents: 1 },
      { quarter: '2025Q4', metric: '目标完成率', score: 94.8, result: 'AI 能力平台规划', results: 9, patents: 2 },
    ],
    mapping: { label: 'result', value: 'results', size: 'patents', weight: 'score', time: 'quarter', series: 'metric' },
  }),
  prepare: prepareEmployeePerformance,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const palette = Array.isArray(style['palette']) ? (style['palette'] as string[]) : []
    const showCards = config['showCards'] !== false
    const showTrend = config['showTrend'] !== false
    const showRanking = config['showRanking'] !== false
    const active = typeof filter['category'] === 'string' && filter['category'] !== ''
      ? (filter['category'] as string)
      : typeof filter['value'] === 'string' && filter['value'] !== ''
        ? (filter['value'] as string)
        : undefined
    if (data.quarters === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无数据
        </div>
      )
    }
    const chartH = Math.max(140, Math.round(height * 0.38))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', padding: '10px 12px', background: THEME.bg, gap: 10, overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 14, fontWeight: 600 }}>成果绩效</span>
          <span style={{ color: THEME.textDim, fontSize: 11 }}>近 {data.quarters} 个季度</span>
          {active !== undefined && (
            <button
              onClick={() => clearFilter()}
              style={{ marginLeft: 'auto', border: `1px solid ${accent}66`, background: `${accent}1f`, color: accent, borderRadius: 10, fontSize: 11, padding: '2px 10px', cursor: 'pointer' }}
            >
              筛选：{active} ×
            </button>
          )}
        </div>
        {showCards && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 'none' }}>
            {([
              { label: '成果数', value: data.achievements, unit: '项' },
              { label: '绩效等级', value: data.gradeValue, unit: `${data.gradeText} 级` },
              { label: '专利数', value: data.patents, unit: '项' },
            ] as const).map(card => (
              <div key={card.label} style={{ flex: '1 1 130px', minWidth: 120, border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, height: 82 }}>
                {metricCard.render({
                  data: { value: card.value, label: card.label, unit: card.unit },
                  config: { clickable: true, showDelta: false },
                  style: { accent, valueSize: 24, align: 'left' },
                  width,
                  height: 82,
                  emit,
                  filter,
                  clearFilter,
                })}
              </div>
            ))}
          </div>
        )}
        {showTrend && (
          <div style={{ flex: 'none', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <div style={{ padding: '8px 12px 0', color: THEME.textDim, fontSize: 11 }}>季度绩效趋势</div>
            {lineChart.render({
              data: data.trend,
              config: { mode: 'multi', area: config['trendArea'] !== false, smooth: config['trendSmooth'] !== false, showPoints: true, showGrid: true },
              style: { accent, palette },
              width,
              height: chartH,
              emit,
              filter,
              clearFilter,
            })}
          </div>
        )}
        {showRanking && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minHeight: 0 }}>
            <span style={{ color: THEME.textDim, fontSize: 11, flex: 'none' }}>成果排名（按绩效得分）</span>
            {data.ranks.length === 0 && (
              <div style={{ color: THEME.textDim, fontSize: 12, padding: '12px 2px' }}>暂无数据</div>
            )}
            {data.ranks.map((row, index) => {
              const lit = active === undefined || active === row.label || active === row.time
              const medal = index === 0 ? '#ff9d00' : index === 1 ? '#9fb3c8' : index === 2 ? '#d08b5b' : THEME.grid
              return (
                <div
                  key={`${row.time}-${row.label}`}
                  onClick={() => {
                    emit('click', { label: row.label, value: row.value, time: row.time })
                    emit('selection', { label: row.label, time: row.time })
                    emit('drilldown', { label: row.label, value: row.value, time: row.time })
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', opacity: lit ? 1 : 0.38,
                    border: `1px solid ${active === row.label || active === row.time ? accent : THEME.cardBorder}`,
                    borderRadius: 8, background: THEME.card, padding: '7px 10px', flex: 'none',
                  }}
                >
                  <span
                    style={{
                      width: 22, height: 22, borderRadius: '50%', flex: 'none', background: `${medal}2c`, color: medal,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600,
                    }}
                  >
                    {index + 1}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: THEME.title, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.label === '' ? row.time : row.label}
                    </div>
                    <div style={{ color: THEME.textDim, fontSize: 11, marginTop: 2 }}>
                      {row.time} · 成果 {formatNumber(row.value)} 项 · 专利 {formatNumber(row.patents)} 项
                    </div>
                  </div>
                  <span style={{ color: THEME.text, fontSize: 12, flex: 'none', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(Math.round(row.grade * 10) / 10)}
                  </span>
                  <span
                    style={{
                      flex: 'none', fontSize: 11, borderRadius: 10, padding: '2px 10px',
                      color: accent, border: `1px solid ${accent}55`, background: `${accent}1a`,
                    }}
                  >
                    {gradeOf(row.grade)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  },
})
