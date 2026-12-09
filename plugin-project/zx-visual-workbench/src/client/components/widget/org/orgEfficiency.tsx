/**
 * Organization efficiency widget: per-capita efficiency metric card, trend
 * line chart and target-achievement progress bars.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { metricCard } from '../../ui/metricCard'
import { lineChart } from '../../charts/basic/line'
import { progressBar } from '../../ui/info/progressBar'

interface EfficiencyPoint {
  time: string
  value: number
  target: number
}

interface OrgEfficiencyData {
  label: string
  points: EfficiencyPoint[]
  line: ReturnType<typeof lineChart.prepare>
  segments: { name: string; value: number; percent: number }[]
  latest: { time: string; value: number; delta?: number }
}

function prepareOrgEfficiency(bound: BoundData, config: Record<string, unknown>): OrgEfficiencyData {
  const timeField = bound.mapping.time
  const valueField = bound.mapping.value
  const labelField = bound.mapping.label
  const detailField = bound.mapping.detail
  const points: EfficiencyPoint[] = bound.rows.map((row, index) => {
    const time = timeField === undefined ? '' : stringify(row[timeField])
    const raw = valueField === undefined ? 0 : Number(row[valueField])
    const targetRaw = detailField === undefined ? 0 : Number(row[detailField])
    return {
      time: time === '' ? `第 ${index + 1} 期` : time,
      value: Number.isFinite(raw) ? raw : 0,
      target: Number.isFinite(targetRaw) ? targetRaw : 0,
    }
  })
  const label = labelField === undefined || bound.rows.length === 0
    ? '人均效能'
    : stringify(bound.rows[0][labelField]) || '人均效能'
  const lineRows: Record<string, unknown>[] = []
  for (const point of points) {
    lineRows.push({ time: point.time, kind: label, val: point.value })
    lineRows.push({ time: point.time, kind: '目标线', val: point.target })
  }
  const maxPeriods = typeof config['maxPeriods'] === 'number' ? Math.max(1, Math.round(config['maxPeriods'])) : 12
  const shown = points.slice(-maxPeriods)
  const last = points[points.length - 1]
  const prev = points[points.length - 2]
  return {
    label,
    points,
    line: lineChart.prepare(
      { rows: lineRows, mapping: { category: 'time', value: 'val', series: 'kind' }, fields: ['time', 'val', 'kind'] },
      {},
    ),
    segments: shown.map(point => {
      const ratio = point.target > 0 ? point.value / point.target : 0
      return { name: point.time, value: ratio, percent: Math.max(0, Math.min(100, ratio * 100)) }
    }),
    latest: {
      time: last?.time ?? '',
      value: last?.value ?? 0,
      delta: prev !== undefined && prev.value !== 0 && last !== undefined ? (last.value - prev.value) / prev.value : undefined,
    },
  }
}

export const orgEfficiency = defineComponent<OrgEfficiencyData>({
  id: 'widget.org-efficiency',
  kind: 'widget',
  source: 'self',
  name: { zh: '组织效能分析控件', en: 'Org efficiency widget' },
  description: {
    zh: '组织画像效能：人均效能指标卡（含环比）+ 效能趋势折线（实际对比目标线）+ 分期目标达成进度；点击趋势点下钻到对应期间。',
    en: 'Organization efficiency: per-capita efficiency metric card with delta, actual-vs-target trend line and per-period target achievement; clicking a trend point drills into that period.',
  },
  keywords: ['efficiency', 'productivity', 'trend', '组织效能', '人均效能', '目标达成', '趋势'],
  version: '1.0.0',
  variants: [{ zh: '趋势对比', en: 'Trend with target' }, { zh: '达成进度', en: 'Achievement progress' }],
  fields: [
    { key: 'time', label: { zh: '期间字段', en: 'Time field' }, role: 'time', required: true },
    { key: 'value', label: { zh: '人均效能字段', en: 'Efficiency value field' }, role: 'value', required: true },
    { key: 'label', label: { zh: '指标名字段', en: 'Metric name field' }, role: 'label', required: true },
    { key: 'detail', label: { zh: '目标值字段', en: 'Target field' }, role: 'detail', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      unit: { type: 'string', title: { zh: '效能单位', en: 'Value unit' }, default: '万元/人' },
      maxPeriods: { type: 'number', title: { zh: '达成进度显示期数', en: 'Achievement periods' }, default: 12, min: 3, max: 24, step: 1 },
      showTarget: { type: 'boolean', title: { zh: '显示目标线', en: 'Show target line' }, default: true },
      smooth: { type: 'boolean', title: { zh: '平滑曲线', en: 'Smooth curve' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '趋势配色', en: 'Trend palette' }, default: [] },
    },
  },
  events: [
    { type: 'selection', label: { zh: '选中期间', en: 'Period selection' }, payload: '{ category: time, value }' },
    { type: 'drilldown', label: { zh: '下钻期间', en: 'Period drilldown' }, payload: '{ time, value }' },
    { type: 'click', label: { zh: '点击趋势点', en: 'Trend point click' }, payload: '{ category, series, value }' },
    { type: 'filter', label: { zh: '期间筛选', en: 'Period filter' }, payload: '{ field: "time", value }' },
  ],
  sample: () => ({
    rows: [
      { month: '2026-01', metric: '人均营收', amount: 38.6, target: 36 },
      { month: '2026-02', metric: '人均营收', amount: 35.2, target: 36 },
      { month: '2026-03', metric: '人均营收', amount: 41.8, target: 38 },
      { month: '2026-04', metric: '人均营收', amount: 43.5, target: 38 },
      { month: '2026-05', metric: '人均营收', amount: 42.1, target: 40 },
      { month: '2026-06', metric: '人均营收', amount: 46.7, target: 40 },
      { month: '2026-07', metric: '人均营收', amount: 45.3, target: 42 },
      { month: '2026-08', metric: '人均营收', amount: 48.9, target: 42 },
      { month: '2026-09', metric: '人均营收', amount: 51.2, target: 45 },
      { month: '2026-10', metric: '人均营收', amount: 49.6, target: 45 },
      { month: '2026-11', metric: '人均营收', amount: 53.4, target: 48 },
      { month: '2026-12', metric: '人均营收', amount: 55.8, target: 48 },
    ],
    mapping: { time: 'month', value: 'amount', label: 'metric', detail: 'target' },
  }),
  prepare: prepareOrgEfficiency,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const unit = typeof config['unit'] === 'string' && config['unit'] !== '' ? config['unit'] : '万元/人'
    const showTarget = config['showTarget'] !== false
    const smooth = config['smooth'] !== false
    const [period, setPeriod] = useState('')
    const filterTime = typeof filter['time'] === 'string' && filter['time'] !== '' ? (filter['time'] as string) : ''
    const activeTime = filterTime !== '' ? filterTime : period
    if (data.points.length === 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无效能数据
        </div>
      )
    }
    const pad = 10
    const gap = 8
    const headerH = 26
    const bodyH = Math.max(150, height - pad * 2 - headerH - gap)
    const metricW = 232
    const progressW = Math.max(180, width - pad * 2 - gap - metricW)
    const shownPoint = data.points.find(point => point.time === activeTime) ?? data.points[data.points.length - 1]
    const shownPrevIndex = data.points.findIndex(point => point.time === shownPoint.time) - 1
    const shownPrev = shownPrevIndex >= 0 ? data.points[shownPrevIndex] : undefined
    const shownDelta = shownPrev !== undefined && shownPrev.value !== 0 ? (shownPoint.value - shownPrev.value) / shownPrev.value : undefined
    const lineEmit = (type: Parameters<typeof emit>[0], payload: Record<string, unknown>): void => {
      emit(type, payload)
      if (type === 'selection') {
        const time = stringify(payload['category'])
        if (time !== '') {
          setPeriod(time)
          emit('drilldown', { time, value: payload['value'] })
          emit('filter', { field: 'time', value: time })
        }
      }
    }
    const lineSeries = showTarget
      ? data.line.series
      : data.line.series.filter(series => series.name !== '目标线')
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: 'column', gap, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: headerH, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>组织效能分析</span>
          {activeTime !== '' && activeTime !== data.latest.time && (
            <>
              <span style={{ color: THEME.text, fontSize: 11 }}>期间：{activeTime}</span>
              <button
                onClick={() => {
                  setPeriod('')
                  clearFilter()
                }}
                style={{ border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 8, fontSize: 10, padding: '1px 8px', cursor: 'pointer' }}
              >
                ✕ 清除筛选
              </button>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap, height: bodyH, flex: 'none' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap, width: metricW, flex: 'none' }}>
            <div style={{ height: 100, flex: 'none', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.bg, overflow: 'hidden' }}>
              {metricCard.render({
                data: {
                  value: shownPoint.value,
                  label: `${data.label}（${shownPoint.time}）`,
                  unit,
                  delta: shownDelta,
                },
                config: { clickable: true, showDelta: shownDelta !== undefined, deltaLabel: '较上期', target: 0 },
                style: { accent, valueSize: 26, align: 'left' },
                width: metricW, height: 100, emit, filter, clearFilter,
              })}
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
              <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>目标达成</span>
              <div style={{ flex: 1, minHeight: 0, padding: '0 6px 4px' }}>
                {progressBar.render({
                  data: { segments: data.segments },
                  config: { mode: 'single', showPercent: true, thickness: 8, warnAt: 100, dangerAt: 90 },
                  style: { accent },
                  width: metricW - 12,
                  height: bodyH - 116,
                  emit,
                  filter,
                  clearFilter,
                })}
              </div>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>效能趋势（实际 vs 目标）</span>
            {lineChart.render({
              data: { categories: data.line.categories, series: lineSeries, total: data.line.total },
              config: { mode: 'multi', area: true, smooth, showPoints: true, showGrid: true },
              style: { accent, palette: style['palette'] },
              width: progressW,
              height: bodyH - 20,
              emit: lineEmit,
              filter,
              clearFilter,
            })}
          </div>
        </div>
      </div>
    )
  },
})
