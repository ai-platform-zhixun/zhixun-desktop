/**
 * dsh-context stacked bar chart, ported from the zx-context implementation
 * (dsh-context/src/client/components/stackedBar.tsx): horizontal stacked rows
 * whose segments are colored by series share with rounded segments, plus the
 * chip legend rows (dot + name + absolute value + right-aligned percent).
 */

import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber } from '../../registry/toolkit'
import { hasActiveFilter, matchesFilter } from '../charts/hierarchy/common'

interface StackedSegment {
  key: string
  label: string
  value: number
  rowPct: number
}

interface StackedRow {
  key: string
  label: string
  total: number
  segments: StackedSegment[]
}

interface StackedSeries {
  key: string
  label: string
  total: number
  pct: number
}

interface StackedData {
  rows: StackedRow[]
  series: StackedSeries[]
  maxTotal: number
  total: number
}

function prepareStackedBar(bound: BoundData, _config: Record<string, unknown>): StackedData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const seriesField = bound.mapping.series
  const rowOrder: string[] = []
  const cells = new Map<string, Map<string, number>>()
  const seriesOrder: string[] = []
  const seriesTotals = new Map<string, number>()
  for (const entry of bound.rows) {
    const rowKey = categoryField === undefined ? '' : String(entry[categoryField] ?? '')
    const seriesKey = seriesField === undefined ? String(valueField ?? 'value') : String(entry[seriesField] ?? '')
    const value = valueField === undefined ? 0 : Number(entry[valueField]) || 0
    if (!cells.has(rowKey)) {
      rowOrder.push(rowKey)
      cells.set(rowKey, new Map())
    }
    if (!seriesTotals.has(seriesKey)) {
      seriesOrder.push(seriesKey)
      seriesTotals.set(seriesKey, 0)
    }
    const rowCells = cells.get(rowKey)
    const seriesCells = seriesTotals.get(seriesKey)
    if (rowCells !== undefined && seriesCells !== undefined) {
      rowCells.set(seriesKey, (rowCells.get(seriesKey) ?? 0) + value)
      seriesTotals.set(seriesKey, seriesCells + value)
    }
  }
  const rows: StackedRow[] = rowOrder.map(rowKey => {
    const rowCells = cells.get(rowKey) ?? new Map<string, number>()
    let total = 0
    for (const value of rowCells.values()) total += value
    return {
      key: rowKey,
      label: rowKey,
      total,
      segments: seriesOrder
        .map(seriesKey => ({ key: seriesKey, label: seriesKey, value: rowCells.get(seriesKey) ?? 0 }))
        .filter(segment => segment.value > 0)
        .map(segment => ({ ...segment, rowPct: total > 0 ? (segment.value / total) * 100 : 0 })),
    }
  })
  const total = rows.reduce((acc, row) => acc + row.total, 0)
  const series = seriesOrder.map(seriesKey => {
    const value = seriesTotals.get(seriesKey) ?? 0
    return { key: seriesKey, label: seriesKey, total: value, pct: total > 0 ? (value / total) * 100 : 0 }
  })
  return { rows, series, maxTotal: Math.max(0, ...rows.map(row => row.total)), total }
}

function percentText(pct: number): string {
  if (pct > 0 && pct < 1) return '<1%'
  return `${Math.round(pct)}%`
}

export const dshContextStackedBar = defineComponent<StackedData>({
  id: 'dsh-context.stacked-bar',
  kind: 'chart',
  source: 'dsh-context',
  name: { zh: '堆叠条形图', en: 'Stacked bar chart' },
  description: {
    zh: '横向堆叠条形图：每个分类一行，段按系列占比分色、圆角段，右侧显示行合计，底部图例行给出系列色点、名称、绝对量与右对齐百分比。移植自 dsh-context/zx-context。',
    en: 'Horizontal stacked bars: one row per category, segments colored by series share with rounded corners, row totals on the right, and legend rows with dot, name, absolute value and right-aligned percent. Ported from dsh-context/zx-context.',
  },
  keywords: ['dsh-context', 'stacked', 'bar', 'horizontal', 'composition', '堆叠', '条形', '构成'],
  version: '1.0.0',
  variants: [
    { zh: '横向堆叠条 + 图例行', en: 'Stacked rows with legend' },
    { zh: '横向堆叠条（隐藏图例）', en: 'Stacked rows only' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'series', label: { zh: '系列字段', en: 'Series field' }, role: 'series', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      showValues: { type: 'boolean', title: { zh: '显示行合计', en: 'Show row totals' }, default: true },
      interactive: { type: 'boolean', title: { zh: '悬停联动', en: 'Hover linking' }, default: true },
      maxRows: { type: 'number', title: { zh: '最大行数', en: 'Max rows' }, default: 20, min: 1, max: 100 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '系列配色', en: 'Series palette' }, default: [] },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击条段', en: 'Segment click' }, payload: '{ category, series, value, percent }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category }' },
  ],
  sample: () => ({
    rows: [
      { dept: '研发一部', kind: '正式', count: 86 },
      { dept: '研发一部', kind: '实习', count: 12 },
      { dept: '研发一部', kind: '外包', count: 18 },
      { dept: '研发二部', kind: '正式', count: 74 },
      { dept: '研发二部', kind: '实习', count: 8 },
      { dept: '研发二部', kind: '外包', count: 22 },
      { dept: '数据平台', kind: '正式', count: 52 },
      { dept: '数据平台', kind: '实习', count: 6 },
      { dept: '数据平台', kind: '外包', count: 9 },
      { dept: '质量保障', kind: '正式', count: 41 },
      { dept: '质量保障', kind: '实习', count: 4 },
      { dept: '质量保障', kind: '外包', count: 11 },
      { dept: '产品设计', kind: '正式', count: 35 },
      { dept: '产品设计', kind: '实习', count: 5 },
      { dept: '客户成功', kind: '正式', count: 48 },
      { dept: '客户成功', kind: '外包', count: 7 },
    ],
    mapping: { category: 'dept', value: 'count', series: 'kind' },
  }),
  prepare: prepareStackedBar,
  render: ({ data, config, style, width, height, thumbnail, emit, filter, clearFilter }) => {
    const [hoverCell, setHoverCell] = useState<string | null>(null)
    const [hoverSeries, setHoverSeries] = useState<string | null>(null)
    const interactive = config['interactive'] !== false
    const showLegend = config['showLegend'] !== false
    const showValues = config['showValues'] !== false
    const maxRows = typeof config['maxRows'] === 'number' ? Math.max(1, Math.trunc(config['maxRows'])) : 20
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const dimmed = hasActiveFilter(filter)

    if (data.rows.length === 0) {
      return (
        <div style={{ width, height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12, fontFamily: FONT_STACK }}>
          暂无数据
        </div>
      )
    }

    const seriesIndex = new Map(data.series.map((series, index) => [series.key, index]))
    const rows = data.rows.slice(0, maxRows)
    const perRow = Math.max(1, Math.floor((width - 12) / 118))
    const legendH = showLegend ? Math.ceil(data.series.length / perRow) * 20 + 6 : 0
    const rowH = thumbnail
      ? Math.max(8, Math.min(22, (height - 6 - 4 * (rows.length - 1)) / rows.length))
      : Math.max(22, Math.min(40, (height - legendH - 8) / Math.max(1, rows.length)))
    const barH = Math.max(8, Math.min(16, Math.round(rowH * 0.5)))
    const cellOpacity = (row: StackedRow, segment: StackedSegment): number => {
      const key = `${row.key}|${segment.key}`
      if (dimmed && !matchesFilter(filter, [row.label, segment.label])) return 0.18
      if (hoverCell !== null) return hoverCell === key ? 1 : 0.35
      if (hoverSeries !== null) return hoverSeries === segment.key ? 1 : 0.35
      return 0.92
    }

    return (
      <div style={{ width, height, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', padding: '4px 4px 2px', position: 'relative', fontFamily: FONT_STACK }}>
        {dimmed && (
          <button
            onClick={clearFilter}
            style={{ position: 'absolute', top: 2, right: 2, zIndex: 1, border: `1px solid ${THEME.cardBorder}`, background: THEME.card, color: THEME.text, borderRadius: 10, fontSize: 10, padding: '2px 8px', cursor: 'pointer' }}
          >
            清除筛选 ✕
          </button>
        )}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {rows.map(row => (
            <div
              key={row.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                height: rowH,
                flex: 'none',
                borderRadius: 4,
                background: hoverCell !== null && hoverCell.startsWith(`${row.key}|`) ? THEME.tile : 'transparent',
                opacity: dimmed && !matchesFilter(filter, [row.label]) ? 0.35 : 1,
              }}
            >
              {!thumbnail && <span title={row.label} style={{ width: 72, flex: 'none', color: THEME.text, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {row.label}
              </span>}
              <div style={{ flex: 1, minWidth: 0, height: barH, display: 'flex', gap: 2 }}>
                {row.segments.map(segment => {
                  const key = `${row.key}|${segment.key}`
                  return (
                    <div
                      key={segment.key}
                      title={`${row.label} · ${segment.label} ${formatNumber(segment.value)} (${percentText(segment.rowPct)})`}
                      style={{
                        width: `${data.maxTotal > 0 ? (segment.value / data.maxTotal) * 100 : 0}%`,
                        height: '100%',
                        borderRadius: 3,
                        background: colorAt(seriesIndex.get(segment.key) ?? 0, style),
                        opacity: cellOpacity(row, segment),
                        cursor: 'pointer',
                      }}
                      onMouseEnter={() => { if (interactive) setHoverCell(key) }}
                      onMouseLeave={() => { if (interactive) setHoverCell(null) }}
                      onClick={() => {
                        emit('click', { category: row.label, series: segment.label, value: segment.value, percent: segment.rowPct })
                        emit('selection', { category: row.label })
                      }}
                    />
                  )
                })}
              </div>
              {showValues && (
                <span style={{ width: 52, flex: 'none', textAlign: 'right', color: THEME.text, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(row.total)}
                </span>
              )}
            </div>
          ))}
        </div>
        {showLegend && (
          <div style={{ flex: 'none', display: 'flex', flexWrap: 'wrap', gap: '2px 12px', paddingTop: 4, marginTop: 2, borderTop: `1px solid ${THEME.grid}` }}
            onMouseLeave={() => { if (interactive) setHoverSeries(null) }}
          >
            {data.series.map((series, index) => {
              const on = hoverSeries === series.key
              return (
                <span
                  key={series.key}
                  onMouseEnter={() => { if (interactive) setHoverSeries(series.key) }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11,
                    color: on ? accent : THEME.text,
                    opacity: dimmed && !matchesFilter(filter, [series.label]) ? 0.35 : 1,
                    maxWidth: 180,
                  }}
                >
                  <i style={{ width: 8, height: 8, borderRadius: 2, background: colorAt(index, style), flex: 'none' }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{series.label}</span>
                  <span style={{ color: THEME.textDim, fontVariantNumeric: 'tabular-nums' }}>{formatNumber(series.total)}</span>
                  <span style={{ color: THEME.title, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{percentText(series.pct)}</span>
                </span>
              )
            })}
          </div>
        )}
      </div>
    )
  },
})
