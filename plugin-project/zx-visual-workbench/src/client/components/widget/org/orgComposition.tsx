/**
 * Organization composition widget: education pie, age-distribution bar and a
 * dimension summary row composed from the pie/bar/summary base components.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { stringify } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { pieChart } from '../../charts/basic/pie'
import { barChart } from '../../charts/bar'
import { summaryCard } from '../../ui/info/summaryCard'

interface CompositionSummary {
  label: string
  value: number
  trend: number[]
}

interface OrgCompositionData {
  dims: string[]
  pieDim: string
  barDim: string
  pieData: ReturnType<typeof pieChart.prepare>
  barData: ReturnType<typeof barChart.prepare>
  summary: CompositionSummary[]
  total: number
}

interface DimEntry {
  name: string
  value: number
}

function pickDim(dims: string[], wanted: unknown, fallbackIndex: number, exclude?: string): string {
  if (typeof wanted === 'string' && wanted !== '' && dims.includes(wanted)) return wanted
  return dims.find((dim, index) => index === fallbackIndex && dim !== exclude)
    ?? dims.find(dim => dim !== exclude)
    ?? dims[fallbackIndex]
    ?? dims[0]
    ?? ''
}

function prepareOrgComposition(bound: BoundData, config: Record<string, unknown>): OrgCompositionData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const seriesField = bound.mapping.series
  const dims: string[] = []
  const byDim = new Map<string, DimEntry[]>()
  for (const row of bound.rows) {
    const dim = seriesField === undefined ? '' : stringify(row[seriesField])
    const name = categoryField === undefined ? '' : stringify(row[categoryField])
    const raw = valueField === undefined ? 0 : Number(row[valueField])
    const value = Number.isFinite(raw) ? raw : 0
    if (!byDim.has(dim)) {
      byDim.set(dim, [])
      dims.push(dim)
    }
    byDim.get(dim)?.push({ name: name === '' ? `第 ${(byDim.get(dim)?.length ?? 0) + 1} 项` : name, value })
  }
  const pieDim = pickDim(dims, config['pieDimension'], 0)
  const barDim = pickDim(dims, config['barDimension'], 1, pieDim)
  const toRows = (entries: DimEntry[]): Record<string, unknown>[] =>
    entries.map(entry => ({ category: entry.name, value: entry.value }))
  const boundOf = (entries: DimEntry[]): BoundData => ({
    rows: toRows(entries),
    mapping: { category: 'category', value: 'value' },
    fields: ['category', 'value'],
  })
  const pieEntries = byDim.get(pieDim) ?? []
  const barEntries = byDim.get(barDim) ?? []
  return {
    dims,
    pieDim,
    barDim,
    pieData: pieChart.prepare(boundOf(pieEntries), {}),
    barData: barChart.prepare(boundOf(barEntries), { orientation: 'horizontal', showValues: true }),
    summary: dims.map(dim => {
      const entries = byDim.get(dim) ?? []
      return {
        label: dim === '' ? '全部' : dim,
        value: entries.reduce((acc, entry) => acc + entry.value, 0),
        trend: entries.map(entry => entry.value),
      }
    }),
    total: bound.rows.reduce((acc, row) => {
      const raw = valueField === undefined ? 0 : Number(row[valueField])
      return acc + (Number.isFinite(raw) ? raw : 0)
    }, 0),
  }
}

export const orgComposition = defineComponent<OrgCompositionData>({
  id: 'widget.org-composition',
  kind: 'widget',
  source: 'self',
  name: { zh: '人员结构分析控件', en: 'Org composition widget' },
  description: {
    zh: '组织画像人员构成：学历/职级构成环形图 + 年龄分布柱状图 + 各维度摘要行；点击构成扇区发出分类筛选，联动工作台其他控件。',
    en: 'Workforce composition: education/level donut, age-distribution bars and dimension summary rows; clicking a slice emits a category filter for cross-widget linking.',
  },
  keywords: ['composition', 'structure', 'education', 'age', '人员结构', '学历', '年龄', '构成'],
  version: '1.0.0',
  variants: [{ zh: '环形构成', en: 'Donut composition' }, { zh: '饼图构成', en: 'Pie composition' }],
  fields: [
    { key: 'category', label: { zh: '构成分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '人数字段', en: 'Value field' }, role: 'value', required: true },
    { key: 'series', label: { zh: '维度字段（学历/年龄等）', en: 'Dimension field (education / age)' }, role: 'series', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      pieDimension: { type: 'string', title: { zh: '构成图维度', en: 'Pie dimension' }, default: '学历', placeholder: { zh: '留空取第一个维度', en: 'Empty uses the first dimension' } },
      barDimension: { type: 'string', title: { zh: '分布图维度', en: 'Bar dimension' }, default: '年龄', placeholder: { zh: '留空取第二个维度', en: 'Empty uses the second dimension' } },
      pieMode: {
        type: 'enum',
        title: { zh: '构成图形式', en: 'Pie mode' },
        default: 'donut',
        options: [
          { value: 'pie', label: { zh: '普通饼图', en: 'Pie' } },
          { value: 'donut', label: { zh: '环形图', en: 'Donut' } },
          { value: 'nested-donut', label: { zh: '多层环形', en: 'Nested donut' } },
        ],
      },
      showSummary: { type: 'boolean', title: { zh: '显示维度摘要', en: 'Show summary row' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '配色', en: 'Palette' }, default: [] },
    },
  },
  events: [
    { type: 'selection', label: { zh: '选中构成分类', en: 'Category selection' }, payload: '{ category, value }' },
    { type: 'filter', label: { zh: '构成筛选', en: 'Composition filter' }, payload: '{ field: "category", value }' },
    { type: 'click', label: { zh: '点击摘要维度', en: 'Summary click' }, payload: '{ label, value }' },
    { type: 'drilldown', label: { zh: '下钻分类', en: 'Category drilldown' }, payload: '{ category, value }' },
  ],
  sample: () => ({
    rows: [
      { dim: '学历', category: '博士', count: 42 },
      { dim: '学历', category: '硕士', count: 386 },
      { dim: '学历', category: '本科', count: 1024 },
      { dim: '学历', category: '大专', count: 268 },
      { dim: '学历', category: '大专以下', count: 52 },
      { dim: '年龄', category: '25岁以下', count: 186 },
      { dim: '年龄', category: '25-30岁', count: 528 },
      { dim: '年龄', category: '31-35岁', count: 462 },
      { dim: '年龄', category: '36-45岁', count: 386 },
      { dim: '年龄', category: '46岁以上', count: 210 },
      { dim: '职级', category: 'P7及以上', count: 214 },
      { dim: '职级', category: 'P5-P6', count: 726 },
      { dim: '职级', category: 'P4及以下', count: 832 },
    ],
    mapping: { series: 'dim', category: 'category', value: 'count' },
  }),
  prepare: prepareOrgComposition,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const showSummary = config['showSummary'] !== false
    const pieMode = config['pieMode'] === 'pie' ? 'pie' : config['pieMode'] === 'nested-donut' ? 'nested-donut' : 'donut'
    const [picked, setPicked] = useState('')
    const filterValue = typeof filter['category'] === 'string' && filter['category'] !== ''
      ? (filter['category'] as string)
      : ''
    const active = filterValue !== '' ? filterValue : picked
    if (data.total <= 0) {
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textDim, fontSize: 12 }}>
          暂无人员结构数据
        </div>
      )
    }
    const pad = 10
    const gap = 8
    const headerH = 26
    const summaryH = showSummary ? 92 : 0
    const chartH = Math.max(140, height - pad * 2 - headerH - gap - summaryH - gap)
    const pieW = Math.max(190, Math.round((width - pad * 2 - gap) * 0.42))
    const barW = Math.max(150, width - pad * 2 - gap - pieW)
    const pieEmit = (type: Parameters<typeof emit>[0], payload: Record<string, unknown>): void => {
      emit(type, payload)
      if (type === 'selection') {
        const name = stringify(payload['category'])
        if (name !== '') {
          setPicked(name)
          emit('filter', { field: 'category', value: name })
        }
      }
    }
    const summaryItems = data.summary.map(item => ({ label: item.label, value: item.value, trend: item.trend }))
    return (
      <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: 'column', gap, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: headerH, flex: 'none' }}>
          <span style={{ color: THEME.title, fontSize: 13, fontWeight: 600 }}>人员结构分析</span>
          {active !== '' && (
            <>
              <span style={{ color: THEME.text, fontSize: 11 }}>已选：{active}</span>
              <button
                onClick={() => {
                  setPicked('')
                  clearFilter()
                }}
                style={{ border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 8, fontSize: 10, padding: '1px 8px', cursor: 'pointer' }}
              >
                ✕ 清除筛选
              </button>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap, height: chartH, flex: 'none' }}>
          <div style={{ width: pieW, flex: 'none', minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>{data.pieDim === '' ? '构成' : data.pieDim}构成</span>
            {pieChart.render({
              data: data.pieData,
              config: { mode: pieMode, showLegend: true, showLabels: true, showPercent: true },
              style: { accent, palette: style['palette'] },
              width: pieW,
              height: chartH - 20,
              emit: pieEmit,
              filter,
              clearFilter,
            })}
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            <span style={{ color: THEME.textDim, fontSize: 11, padding: '4px 8px 0' }}>{data.barDim === '' ? '分布' : data.barDim}分布</span>
            {barChart.render({
              data: data.barData,
              config: { orientation: 'horizontal', mode: 'single', showValues: true, showGrid: true },
              style: { accent, palette: style['palette'] },
              width: barW,
              height: chartH - 20,
              emit,
              filter,
              clearFilter,
            })}
          </div>
        </div>
        {showSummary && (
          <div style={{ height: summaryH, flex: 'none', border: `1px solid ${THEME.cardBorder}`, borderRadius: 8, background: THEME.card, overflow: 'hidden' }}>
            {summaryCard.render({
              data: { items: summaryItems },
              config: { showTrend: true, columns: Math.min(4, Math.max(1, data.summary.length)) },
              style: { accent, valueSize: 18, radius: 6 },
              width,
              height: summaryH,
              emit,
              filter,
              clearFilter,
            })}
          </div>
        )}
      </div>
    )
  },
})
