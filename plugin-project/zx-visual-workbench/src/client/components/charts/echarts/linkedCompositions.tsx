import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { EChartsOption } from 'echarts'
import type { BoundData } from '../../../../shared/transforms'
import { defineComponent, type ComponentRenderProps } from '../../../registry/types'
import { THEME, formatNumber } from '../../../registry/toolkit'
import { table, buildTable, type TableData } from '../../ui/data/table'
import { EChartsFrame } from './EChartsFrame'
import { categoryAxis, valueAxis, type ChartOptions } from './optionTypes'

const emptySchema = { type: 'object', properties: {} } as const
const selectionEvents = [{ type: 'selection', label: { zh: '选择分类', en: 'Select category' }, payload: '{ category }' }] as const
const detailsLimit = 500
const periodOrder = new Intl.Collator('zh-CN', { numeric: true })

type ChartData<T extends number | null = number> = { labels: string[]; values: T[] }
type RankedEntity = { name: string; total: number; trend: ChartData<number | null> }
type StatusDetails = { counts: ChartData; records: TableData; statuses: string[] }

const headingStyle: CSSProperties = { color: THEME.title, fontSize: 11, fontWeight: 600, overflow: 'hidden',
  textOverflow: 'ellipsis', whiteSpace: 'nowrap', alignSelf: 'center' }

const textKey = (value: unknown) => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
  ? String(value).trim() : ''
const statusKey = (value: unknown) => textKey(value) || '未填写'
const ignoreEvent = () => {}

function splitLayout(width: number, height: number, thumbnail?: boolean) {
  const stacked = width < 380 && height >= 220 && !thumbnail
  const gap = 8
  const labelHeight = 24
  const leftWidth = stacked ? width : Math.floor((width - gap) * 0.42)
  const rightWidth = stacked ? width : width - gap - leftWidth
  const leftHeight = Math.max(30, stacked ? Math.floor((height - gap) * 0.44) - labelHeight : height - labelHeight)
  const rightHeight = Math.max(30, stacked ? height - gap - leftHeight - 2 * labelHeight : height - labelHeight)
  const container: CSSProperties = { width, height, overflow: 'hidden', display: 'grid', gap, alignContent: 'start',
    gridTemplateColumns: stacked ? 'minmax(0, 1fr)' : `${leftWidth}px minmax(0, 1fr)` }
  return { leftWidth, rightWidth, leftHeight, rightHeight, container }
}

function ChoiceHeading({ title, choices, value, thumbnail, allLabel, onChange }: {
  title: string; choices: string[]; value: string; thumbnail?: boolean; allLabel?: string; onChange: (value: string) => void
}) {
  return <div style={{ display: 'flex', height: 24, gap: 4, paddingInline: 4, alignItems: 'center', minWidth: 0 }}>
    <span style={headingStyle}>{title}</span>
    {!thumbnail && choices.length > 0 && <select className="zx-compact-control" aria-label={title}
      style={{ fontSize: 11, width: 'auto', maxWidth: '60%', minWidth: 24 }} value={value}
      onChange={event => onChange(event.currentTarget.value)}>
      {allLabel && <option value="">{allLabel}</option>}
      {choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}
    </select>}
  </div>
}

const rankOptions: ChartOptions<ChartData> = ({ data, selection, height, thumbnail }, theme) => {
  if (!data.labels.length) return
  return {
    grid: { left: thumbnail ? 45 : 70, right: 20, top: 4, bottom: 20 },
    xAxis: { ...valueAxis(theme), splitNumber: 2, axisLabel: { show: !thumbnail && height > 95, color: theme.muted, fontSize: 10 } },
    yAxis: { ...categoryAxis(data.labels, theme), inverse: true,
      axisLabel: { color: theme.muted, fontSize: 10, width: thumbnail ? 39 : 62, overflow: 'truncate' } },
    series: [{ type: 'bar', name: '累计值', barMaxWidth: 14,
      data: data.labels.map((name, index) => ({ name, category: name, value: data.values[index],
        itemStyle: { color: name === selection ? theme.accent : theme.color(7), opacity: name === selection ? 1 : 0.52, borderRadius: 2 } })),
      emphasis: { itemStyle: { opacity: 1 } } }],
  }
}

const trendOptions: ChartOptions<ChartData<number | null>> = ({ data, thumbnail }, theme) => {
  if (!data.labels.length) return
  return {
    grid: { left: thumbnail ? 26 : 44, right: 20, top: 5, bottom: 24 },
    xAxis: { ...categoryAxis(data.labels, theme), boundaryGap: false },
    yAxis: { ...valueAxis(theme), scale: true, splitNumber: thumbnail ? 2 : 4 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', backgroundColor: theme.tip,
      borderColor: theme.grid, textStyle: { color: theme.ink } },
    series: [{ type: 'line', name: '数值', symbol: 'circle', symbolSize: 5,
      lineStyle: { width: 2, color: theme.accent }, itemStyle: { color: theme.accent }, data: data.values }],
  }
}

const statusOptions: ChartOptions<ChartData> = ({ data, selection, thumbnail }, theme): EChartsOption | undefined => {
  if (!data.labels.length) return
  return {
    series: [{ type: 'pie', name: '记录数', radius: ['47%', '73%'], center: ['50%', '48%'], padAngle: 2,
      label: { show: !thumbnail && data.labels.length <= 4, color: theme.muted, fontSize: 10, formatter: '{b}' },
      itemStyle: { borderRadius: 3 },
      data: data.labels.map((name, index) => ({ name, category: name, value: data.values[index],
        itemStyle: { color: name === '正常' ? theme.positive : name === '预警' ? theme.warning : name === '异常' ? theme.negative : theme.color(index),
          opacity: selection && name !== selection ? 0.34 : 1 } })),
      emphasis: { itemStyle: { opacity: 1 }, scaleSize: 4 } }],
  }
}

function prepareRanking({ rows, mapping }: BoundData): RankedEntity[] {
  const { category, time, value } = mapping
  if (!category || !time || !value) return []
  const periodsByEntity = new Map<string, Map<string, number>>()
  const periods = new Set<string>()
  for (const row of rows) {
    const name = textKey(row[category])
    const period = textKey(row[time])
    const valueText = textKey(row[value])
    const amount = Number(valueText)
    if (!name || !period || !valueText || !Number.isFinite(amount)) continue
    const values = periodsByEntity.get(name) ?? new Map<string, number>()
    values.set(period, (values.get(period) ?? 0) + amount)
    periodsByEntity.set(name, values)
    periods.add(period)
  }
  const labels = [...periods].sort(periodOrder.compare)
  return [...periodsByEntity].map(([name, byPeriod]) => ({
    name, byPeriod, total: [...byPeriod.values()].reduce((sum, value) => sum + value, 0),
  })).sort((a, b) => b.total - a.total || periodOrder.compare(a.name, b.name)).slice(0, 8)
    .map(({ name, total, byPeriod }) => ({ name, total, trend: { labels, values: labels.map(key => byPeriod.get(key) ?? null) } }))
}

function prepareStatusDetails(bound: BoundData): StatusDetails {
  const field = bound.mapping.category
  const counts = new Map<string, number>()
  const statuses = field ? bound.rows.map(row => {
    const status = statusKey(row[field])
    counts.set(status, (counts.get(status) ?? 0) + 1)
    return status
  }) : []
  return { counts: { labels: [...counts.keys()], values: [...counts.values()] }, statuses,
    records: buildTable({ ...bound, rows: field ? bound.rows : [], mapping: { ...bound.mapping, label: bound.mapping.label || field } }) }
}

function RankingTrend(props: ComponentRenderProps<RankedEntity[]>) {
  const { data, width, height, thumbnail, emit } = props
  const [selected, setSelected] = useState('')
  const active = data.find(entity => entity.name === selected) ?? data[0]
  const chart: ChartData = { labels: data.map(entity => entity.name), values: data.map(entity => entity.total) }
  const layout = splitLayout(width, height, thumbnail)
  const choose = (category: string) => {
    setSelected(category)
    emit('selection', { category })
  }
  return <div style={layout.container}>
    <section style={{ minWidth: 0 }}>
      <ChoiceHeading title="排行" choices={chart.labels} value={active?.name ?? ''} onChange={choose} thumbnail={thumbnail} />
      <EChartsFrame label="排行" options={rankOptions} props={{ ...props, data: chart, selection: active?.name,
        width: layout.leftWidth, height: layout.leftHeight, emit: (type, payload) => {
          if (type === 'selection' && typeof payload.category === 'string') choose(payload.category)
        } }} />
    </section>
    <section style={{ minWidth: 0 }}>
      <div role="status" style={{ ...headingStyle, height: 24, lineHeight: '24px', paddingInline: 4 }}>
        {active ? `${active.name} · 趋势` : '趋势'}
      </div>
      <EChartsFrame label="趋势" options={trendOptions} props={{ ...props, data: active?.trend ?? { labels: [], values: [] },
        width: layout.rightWidth, height: layout.rightHeight, emit: ignoreEvent }} />
    </section>
  </div>
}

function StatusDetailView(props: ComponentRenderProps<StatusDetails>) {
  const { data, width, height, thumbnail, emit } = props
  const [selected, setSelected] = useState('')
  const active = data.counts.labels.includes(selected) ? selected : ''
  const layout = splitLayout(width, height, thumbnail)
  const choose = (category: string) => {
    setSelected(category)
    emit('selection', { category: category || null })
  }
  const matching = active ? data.records.rows.filter((_, index) => data.statuses[index] === active) : data.records.rows
  const rows = matching.slice(0, thumbnail ? 4 : detailsLimit)
  const Table = table.render
  return <div style={layout.container}>
    <section style={{ minWidth: 0 }}>
      <ChoiceHeading title="状态分布" choices={data.counts.labels} allLabel="所有状态"
        value={active} onChange={choose} thumbnail={thumbnail} />
      <EChartsFrame label="状态分布" options={statusOptions} props={{ ...props, data: data.counts, selection: active,
        width: layout.leftWidth, height: layout.leftHeight, emit: (type, payload) => {
          if (type === 'selection' && typeof payload.category === 'string') choose(payload.category === active ? '' : payload.category)
        } }} />
    </section>
    <section style={{ minWidth: 0 }}>
      <div role="status" style={{ ...headingStyle, height: 24, lineHeight: '24px', paddingInline: 4 }}>
        {`${active || '全部'} · ${formatNumber(matching.length)} 条`}
      </div>
      <div style={{ width: layout.rightWidth, height: layout.rightHeight, overflow: 'hidden' }}>
        <Table {...props} data={{ ...data.records, rows, total: matching.length }} config={{}} filter={{}} emit={ignoreEvent} />
      </div>
    </section>
  </div>
}

export const linkedRankingTrend = defineComponent({
  id: 'chart.linked-ranking-trend', kind: 'chart', source: 'self', version: '1.0.0',
  name: { zh: '排行＋趋势', en: 'Ranking and trend' },
  description: { zh: '按累计值展示前八名。点击排行查看所选对象的时间趋势。', en: 'Ranks the top eight entities by sum. Select a bar to see that entity’s trend.' },
  keywords: ['排行', '趋势', '联动', 'ranking', 'trend', 'linked'], variants: [],
  fields: [
    { key: 'category', role: 'category', required: true, label: { zh: '排行对象', en: 'Ranked entity' } },
    { key: 'time', role: 'time', required: true, label: { zh: '时间字段', en: 'Period' } },
    { key: 'value', role: 'value', required: true, label: { zh: '数值字段', en: 'Measure' } },
  ],
  propsSchema: emptySchema, styleSchema: emptySchema, events: [...selectionEvents],
  sample: () => ({
    rows: ([
      ['华东', [19, 25, 22, 30, 31]], ['华南', [13, 20, 18, 24, 23]],
      ['华北', [17, 12, 15, 21, 17]], ['西部', [9, 13, 12, 14, 18]],
    ] as const).flatMap(([region, values]) => values.map((value, index) => ({ 区域: region, 月份: `${index + 1}月`, 订单量: value }))),
    mapping: { category: '区域', time: '月份', value: '订单量' },
  }),
  prepare: prepareRanking, render: RankingTrend,
})

export const linkedStatusDetails = defineComponent({
  id: 'chart.linked-status-details', kind: 'chart', source: 'self', version: '1.0.0',
  name: { zh: '状态分布＋明细', en: 'Status distribution and records' },
  description: { zh: '统计每种状态的记录数。点击环形图筛选对应明细，再点一次恢复全部。', en: 'Counts records by state. Select a ring segment to filter the records, and select it again to reset.' },
  keywords: ['状态', '分布', '明细', '联动', 'status', 'records', 'linked'], variants: [],
  fields: [
    { key: 'category', role: 'category', required: true, label: { zh: '状态字段', en: 'Status field' } },
    ...table.fields,
  ],
  propsSchema: emptySchema, styleSchema: emptySchema, events: [...selectionEvents],
  sample: () => ({
    rows: [
      { 工单: 'TK-106', 状态: '异常', 处理组: '运维' }, { 工单: 'TK-105', 状态: '预警', 处理组: '质量' },
      { 工单: 'TK-104', 状态: '正常', 处理组: '生产' }, { 工单: 'TK-103', 状态: '正常', 处理组: '运维' },
      { 工单: 'TK-102', 状态: '正常', 处理组: '质检' }, { 工单: 'TK-101', 状态: '预警', 处理组: '运维' },
    ],
    mapping: { category: '状态', label: '工单', detail: '状态,处理组' },
  }),
  prepare: prepareStatusDetails, render: StatusDetailView,
})
