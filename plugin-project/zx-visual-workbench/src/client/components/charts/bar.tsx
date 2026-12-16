import { ReferenceGuides, referenceGuides, referenceGuideProperties } from './referenceGuides'
import { rankedColors } from './rankedColors'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../registry/types'
import type { ComponentRenderProps } from '../../registry/types'
import type { BoundData } from '../../../shared/transforms'
import { THEME, colorAt, formatNumber, scaleLinear, textWidth, truncateToWidth } from '../../registry/toolkit'
import { CHART_CSS, GRID_DASH, CompactLegend, Tip, itemClass, levels5, axisLabel, pctText } from './basic/parts'
import type { LegendEntry } from './basic/parts'

interface BarSeries {
  name: string
  values: number[]
  rawValues?: number[]
}

interface BarData {
  categories: string[]
  series: BarSeries[]
  total: number
  ranking?: { period: string; values: (number | null)[] }[]
}

function prepareRanking(bound: BoundData): BarData {
  const { category, value, time } = bound.mapping
  const categories = new Set<string>()
  const periods = new Map<string, Map<string, number>>()
  if (category && value && time) for (const row of bound.rows) {
    const name = String(row[category] ?? '').trim()
    const period = String(row[time] ?? '').trim()
    const raw = row[value]
    const number = raw == null || String(raw).trim() === '' ? NaN : Number(raw)
    if (!name || !period || !Number.isFinite(number)) continue
    const values = periods.get(period) ?? new Map<string, number>()
    values.set(name, (values.get(name) ?? 0) + number)
    periods.set(period, values)
    categories.add(name)
  }
  const names = [...categories]
  const order = new Intl.Collator(undefined, { numeric: true })
  const ranking = [...periods.entries()].sort(([left], [right]) => order.compare(left, right))
    .map(([period, values]) => ({ period, values: names.map(name => values.get(name) ?? null) }))
  return { categories: names, series: [], total: 0, ranking }
}

export function barRankingSample() {
  const teams = ['华东', '华南', '华北', '西部']
  const periods = [[82, 70, 51, 40], [85, 91, 57, 49], [91, 83, 96, 58], [103, 92, 78, 125]]
  return {
    rows: periods.flatMap((values, index) => teams.map((team, i) => ({ 团队: team, 月份: `${index + 1}月`, 完成量: values[i] }))),
    mapping: { category: '团队', time: '月份', value: '完成量' },
  }
}

function prepareBar(bound: BoundData, config: Record<string, unknown>): BarData {
  if (config['mode'] === 'ranking') return prepareRanking(bound)
  const categoryField = bound.mapping.category
  // Multi-column draft bindings use comma-separated names. A physical column
  // with that exact name takes precedence, as it does during validation.
  const valueField = bound.mapping.value
  const seriesFields = !valueField ? [] : bound.rows.some(entry => Object.hasOwn(entry, valueField))
    ? [valueField] : valueField.split(/[,，、;；]/u).map(name => name.trim()).filter(Boolean)
  const useSeriesField = typeof bound.mapping.series === 'string' && typeof bound.mapping.value === 'string'
  const categories: string[] = []
  const index = new Map<string, number>()
  const row = (key: string): number => {
    let i = index.get(key)
    if (i === undefined) {
      i = categories.length
      index.set(key, i)
      categories.push(key)
    }
    return i
  }
  let series: BarSeries[]
  if (useSeriesField) {
    const bySeries = new Map<string, number[]>()
    for (const entry of bound.rows) {
      const name = String(entry[bound.mapping.series as string] ?? '')
      const values = bySeries.get(name) ?? []
      const i = row(String(entry[categoryField ?? ''] ?? ''))
      values[i] = Number(entry[bound.mapping.value as string]) || 0
      bySeries.set(name, values)
    }
    series = [...bySeries.entries()].map(([name, values]) => ({
      name,
      values: categories.map((_, i) => values[i] ?? 0),
    }))
  } else {
    series = seriesFields.map(field => ({
      name: field,
      values: categories.length === 0
        ? bound.rows.map(entry => Number(entry[field]) || 0)
        : categories.map((_, i) => Number(bound.rows[i]?.[field]) || 0),
    }))
    if (categoryField !== undefined && categories.length === 0) {
      for (const entry of bound.rows) row(String(entry[categoryField] ?? ''))
      series = seriesFields.map(field => ({
        name: field,
        values: bound.rows.map(entry => Number(entry[field]) || 0),
      }))
    }
  }
  if (series.length > 1 && series[0].name === seriesFields[0] && seriesFields.length > 0 && config['seriesNames'] === true) {
    series = series.map(s => ({ ...s, name: s.name }))
  }
  const total = series.reduce((acc, s) => acc + s.values.reduce((a, b) => a + b, 0), 0)
  if (config['mode'] === 'percent-stacked') {
    const totals = categories.map((_, index) => series.reduce((parts, item) => {
      const value = item.values[index] ?? 0
      if (value < 0) parts.negative -= value
      else parts.positive += value
      return parts
    }, { negative: 0, positive: 0 }))
    series = series.map(item => ({
      ...item,
      rawValues: item.values,
      values: item.values.map((value, index) => {
        const amount = value < 0 ? totals[index].negative : totals[index].positive
        return amount === 0 ? 0 : value / amount * 100
      }),
    }))
  }
  return { categories, series, total }
}

interface BarTip {
  x: number
  y: number
  name: string
  value: string
  pct: string
}

interface BarHover {
  key: string
  tip: BarTip | null
}

function BarSvg({ data, config, style, width, height, emit }: ComponentRenderProps<BarData>): ReactElement {
  const [hover, setHover] = useState<BarHover | null>(null)
  const orientation = config['orientation'] === 'horizontal' ? 'horizontal' : 'vertical'
  const percent = config['mode'] === 'percent-stacked'
  const mode = config['mode'] === 'grouped' ? 'grouped' : config['mode'] === 'stacked' || percent ? 'stacked' : 'single'
  const colorMode = config['colorMode'] === 'series' ? 'series' : config['colorMode'] === 'accent' ? 'accent' : 'category'
  const showValues = config['showValues'] === true
  const showGrid = config['showGrid'] !== false
  const radius = typeof config['barRadius'] === 'number' ? config['barRadius'] : 3
  const maxBarWidth = typeof config['maxBarWidth'] === 'number' && config['maxBarWidth'] > 0 ? config['maxBarWidth'] : Infinity
  const maxBars = typeof config['maxBars'] === 'number' ? config['maxBars'] : 30
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  if (data.categories.length === 0 || data.series.length === 0) {
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <rect x={0} y={0} width={width} height={height} fill={THEME.card} rx={8} />
        <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={13} textAnchor="middle">暂无数据</text>
      </svg>
    )
  }
  const categories = data.categories.slice(0, maxBars)
  const series = data.series.map(s => ({ ...s, values: s.values.slice(0, maxBars) }))
  const single = mode === 'single' || series.length <= 1
  const stacked = mode === 'stacked' && !single
  const items = single ? series.slice(0, 1) : series
  let min = 0
  let max = 0
  for (let i = 0; i < categories.length; i++) {
    let negative = 0
    let positive = 0
    for (const item of items) {
      const value = item.values[i] ?? 0
      negative = stacked ? negative + Math.min(0, value) : Math.min(negative, value)
      positive = stacked ? positive + Math.max(0, value) : Math.max(positive, value)
    }
    min = Math.min(min, negative)
    max = Math.max(max, positive)
  }
  if (percent) {
    min = min < 0 ? -100 : 0
    max = max > 0 || min === 0 ? 100 : 0
  } else if (min === 0) max = Math.max(1, max)
  const format = (value: number): string => config.percent === true && !percent ? `${(value * 100).toFixed(2)}%` : style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
  const formatPercent = (value: number) => `${Number(value.toFixed(1))}%`
  const share = (value: number): string => percent || min < 0 || config.percent === true ? '' : pctText(value, data.total)
  const highlights = single ? rankedColors(categories, series[0].values, config) : undefined
  const barColor = (ci: number, si: number): string => {
    const highlight = highlights?.get(ci)
    if (highlight) return highlight
    if (single && colorMode === 'category') return colorAt(ci, style)
    if (single && colorMode === 'accent') return accent
    return colorAt(si, style)
  }
  const keyOf = (ci: number, si: number): string =>
    single && colorMode === 'category' ? categories[ci] ?? String(ci) : series[si]?.name ?? String(si)
  const totals = categories.map((_, ci) => series.reduce((acc, s) => acc + ((s.rawValues ?? s.values)[ci] ?? 0), 0))
  const seriesTotals = series.map(s => (s.rawValues ?? s.values).slice(0, maxBars).reduce((a, b) => a + b, 0))
  const legendEntries: LegendEntry[] = single && colorMode === 'category'
    ? categories.map((category, ci) => ({
      key: category,
      label: category,
      color: barColor(ci, 0),
      value: format(totals[ci] ?? 0),
      pct: share(totals[ci] ?? 0),
    }))
    : series.map((s, si) => ({
      key: s.name,
      label: s.name,
      color: barColor(0, si),
      value: format(seriesTotals[si] ?? 0),
      pct: share(seriesTotals[si] ?? 0),
    }))
  const showLegend = config['showLegend'] !== false && legendEntries.length > 0 && height >= 64
  const legendWidth = legendEntries.reduce((sum, entry) => sum + 26 + textWidth(entry.label, 11) + textWidth(entry.pct, 11), 0)
  const legendH = showLegend ? Math.min(Math.max(20, Math.floor(height * 0.3)), Math.ceil(legendWidth / Math.max(width - 12, 1)) * 22) : 0
  const padT = legendH + (showValues ? 19 : Math.min(7, Math.round(height * 0.06)))
  const padB = Math.max(18, Math.min(24, Math.round(height * 0.3)))
  const guides = referenceGuides(config)
  if (!percent) {
    min = Math.min(min, ...guides.extent)
    max = Math.max(max, ...guides.extent)
  }
  const tickStep = (max - min) / 4
  const ticks = levels5(min, max)
  const tickLabel = (tick: number) => percent ? formatPercent(tick) : axisLabel(tick, tickStep)
  const tickLabelW = Math.max(...ticks.map(tick => textWidth(tickLabel(tick), 10)))
  const padL = orientation === 'horizontal'
    ? Math.round(Math.min(72, Math.max(28, width * 0.32)))
    : Math.round(Math.min(44, Math.max(tickLabelW + 10, 18), Math.max(18, width * 0.35)))
  const padR = orientation === 'horizontal' ? 8 : Math.round(Math.min(14, Math.max(6, width * 0.05)))
  const plotW = Math.max(10, width - padL - padR)
  const plotH = Math.max(10, height - padT - padB)
  const gx0 = padL
  const gx1 = padL + plotW
  const gy0 = padT
  const gy1 = padT + plotH
  const valueScale = scaleLinear(min, max, orientation === 'horizontal' ? plotW : plotH)
  const zero = valueScale(0)
  const band = (orientation === 'horizontal' ? plotH : plotW) / Math.max(1, categories.length)
  const labelStep = Math.max(1, Math.ceil(categories.length / Math.max(1, Math.floor((orientation === 'horizontal' ? plotH : plotW) / 40))))
  const hoverKey = hover?.key ?? null
  return (
    <svg
      width={width}
      height={height}
      role="img"
      className={hoverKey !== null ? 'zx-viz zx-dim' : 'zx-viz'}
      style={{ display: 'block', overflow: 'visible' }}
      onMouseLeave={() => {
        setHover(null)
        emit('hover', { category: null })
      }}
    >
      <style>{CHART_CSS}</style>
      {guides.extent.length > 0 && <ReferenceGuides guides={guides} x0={gx0} x1={gx1} y0={gy0} y1={gy1}
        horizontal={orientation === 'horizontal'} position={value => orientation === 'horizontal' ? gx0 + valueScale(value) : gy1 - valueScale(value)} />}
      {showLegend && (
        <CompactLegend
          entries={legendEntries}
          x={4}
          y={0}
          width={Math.max(1, width - 8)}
          height={legendH}
          hoverKey={hoverKey}
          offOf={() => false}
          onHover={key => setHover(key === null ? null : { key, tip: null })}
          onSelect={key => emit('selection', { category: key })}
        />
      )}
      {showGrid && ticks.map((tick, i) => {
        const at = valueScale(tick)
        return orientation === 'horizontal' ? (
          <line
            key={`grid-${tick}`}
            className="zx-grid"
            x1={gx0 + at}
            y1={gy0}
            x2={gx0 + at}
            y2={gy1}
            stroke={THEME.grid}
            strokeWidth={1}
            strokeDasharray={i === 0 ? undefined : GRID_DASH}
          />
        ) : (
          <line
            key={`grid-${tick}`}
            className="zx-grid"
            x1={gx0}
            y1={gy1 - at}
            x2={gx1}
            y2={gy1 - at}
            stroke={THEME.grid}
            strokeWidth={1}
            strokeDasharray={i === 0 ? undefined : GRID_DASH}
          />
        )
      })}
      {ticks.map(tick => {
        const label = tickLabel(tick)
        const half = textWidth(label, 10) / 2
        return orientation === 'horizontal' ? (
          <text
            key={`tick-${tick}`}
            className="zx-num"
            x={Math.max(half + 2, Math.min(gx0 + valueScale(tick), width - half - 2))}
            y={gy1 + 14}
            fill={THEME.textDim}
            fontSize={10}
            textAnchor="middle"
          >
            {label}
          </text>
        ) : (
          <text
            key={`tick-${tick}`}
            className="zx-num"
            x={gx0 - 6}
            y={Math.max(9, Math.min(gy1 - valueScale(tick) + 3, height - 2))}
            fill={THEME.textDim}
            fontSize={10}
            textAnchor="end"
          >
            {label}
          </text>
        )
      })}
      {min < 0 && (orientation === 'horizontal'
        ? <line x1={gx0 + zero} x2={gx0 + zero} y1={gy0} y2={gy1} stroke={THEME.textDim} />
        : <line x1={gx0} x2={gx1} y1={gy1 - zero} y2={gy1 - zero} stroke={THEME.textDim} />)}
      {categories.map((category, ci) => {
        const slotStart = (orientation === 'horizontal' ? gy0 : gx0) + ci * band
        const each = stacked ? band : band / Math.max(1, items.length)
        let negative = 0
        let positive = 0
        return (
          <g key={category}>
            {items.map((s, si) => {
              const value = s.values[ci] ?? 0
              const raw = s.rawValues?.[ci] ?? value
              const displayValue = percent ? formatPercent(value) : format(value)
              const point = { category, series: s.name, value: raw, ...(percent ? { percent: value } : {}) }
              const startValue = stacked ? (value < 0 ? negative : positive) : 0
              const endValue = startValue + value
              if (stacked && value < 0) negative = endValue
              if (stacked && value >= 0) positive = endValue
              const start = valueScale(startValue)
              const end = valueScale(endValue)
              const size = Math.abs(end - start)
              const barW = Math.min(maxBarWidth,stacked ? band * 0.62 : each * 0.72)
              const at = slotStart + (stacked ? (band - barW) / 2 : si * each + (each - barW) / 2)
              const rect = orientation === 'horizontal'
                ? { x: gx0 + Math.min(start, end), y: at, w: size, h: barW }
                : { x: at, y: gy1 - Math.max(start, end), w: barW, h: size }
              const key = keyOf(ci, si)
              return (
                <g key={`${category}-${si}`}>
                  <rect
                    className={itemClass(hoverKey !== null && hoverKey === key, false)}
                    x={rect.x}
                    y={rect.y}
                    width={Math.max(0, rect.w)}
                    height={Math.max(0, rect.h)}
                    rx={radius}
                    fill={barColor(ci, si)}
                    opacity={0.92}
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      emit('click', point)
                      emit('selection', { category })
                    }}
                    onDoubleClick={() => emit('drilldown', point)}
                    onMouseEnter={() => {
                      setHover({
                        key,
                        tip: {
                          x: orientation === 'horizontal' ? gx0 + end : rect.x + rect.w / 2,
                          y: orientation === 'horizontal' ? rect.y + rect.h / 2 : gy1 - end,
                          name: single && colorMode === 'category' ? category : `${category}/${s?.name ?? category}`,
                          value: format(raw),
                          pct: percent ? displayValue : share(value),
                        },
                      })
                      emit('hover', point)
                    }}
                  />
                  {showValues && (
                    orientation === 'horizontal' ? (
                      <text
                        className="zx-num"
                        x={value < 0 ? Math.max(rect.x - 4, gx0 + textWidth(displayValue, 10))
                          : Math.min(rect.x + rect.w + 4, width - textWidth(displayValue, 10) - 2)}
                        y={rect.y + rect.h / 2 + 3}
                        fill={THEME.text}
                        fontSize={10}
                        textAnchor={value < 0 ? 'end' : 'start'}
                      >
                        {displayValue}
                      </text>
                    ) : (
                      <text
                        className="zx-num"
                        x={Math.max(textWidth(displayValue, 10) / 2, Math.min(rect.x + rect.w / 2, width - textWidth(displayValue, 10) / 2))}
                        y={value < 0 ? Math.min(rect.y + rect.h + 11, gy1 - 3) : rect.y >= 13 ? rect.y - 3 : rect.y + 11}
                        fill={THEME.text}
                        fontSize={10}
                        textAnchor="middle"
                      >
                        {displayValue}
                      </text>
                    )
                  )}
                </g>
              )
            })}
            {(ci % labelStep === 0 || ci === categories.length - 1) && (() => {
              if (orientation === 'horizontal') {
                const text = truncateToWidth(category, padL - 8, 11)
                return (
                  <text
                    x={padL - 6}
                    y={Math.max(11, Math.min(slotStart + band / 2 + 3, height - 3))}
                    fill={THEME.text}
                    fontSize={11}
                    textAnchor="end"
                  >
                    {text}
                  </text>
                )
              }
              const text = truncateToWidth(category, Math.max(12, band - 2), 11)
              return (
                <text x={slotStart + band / 2} y={gy1 + 14} fill={THEME.text} fontSize={11} textAnchor="middle">
                  {text}
                </text>
              )
            })()}
          </g>
        )
      })}
      {hover?.tip != null && (
        <Tip x={hover.tip.x} y={hover.tip.y} width={width} height={height} name={hover.tip.name} value={hover.tip.value} pct={hover.tip.pct} />
      )}
    </svg>
  )
}

export const barChart = defineComponent<BarData>({
  id: 'chart.bar',
  kind: 'chart',
  source: 'self',
  name: { zh: '柱状图', en: 'Bar chart' },
  description: {
    zh: '柱状图，支持横向、纵向、分组和堆叠四种展示形式，支持点击选中与数值下钻。',
    en: 'Bar chart with horizontal, vertical, grouped, and stacked variants, click selection and value drilldown.',
  },
  keywords: ['bar', 'column', 'histogram', '柱状', '分组', '堆叠'],
  version: '1.0.0',
  variants: [
    { zh: '纵向', en: 'Vertical' },
    { zh: '横向', en: 'Horizontal' },
    { zh: '分组', en: 'Grouped' },
    { zh: '堆叠', en: 'Stacked' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true, multiple: true },
    { key: 'series', label: { zh: '系列字段', en: 'Series field' }, role: 'series', required: false },
    { key: 'time', label: { zh: '排名期次', en: 'Ranking period' }, role: 'time', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      ...referenceGuideProperties,
      orientation: {
        type: 'enum',
        title: { zh: '方向', en: 'Orientation' },
        default: 'vertical',
        options: [
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
        ],
      },
      mode: {
        type: 'enum',
        title: { zh: '展示形式', en: 'Mode' },
        default: 'single',
        options: [
          { value: 'single', label: { zh: '单系列', en: 'Single' } },
          { value: 'grouped', label: { zh: '分组', en: 'Grouped' } },
          { value: 'stacked', label: { zh: '堆叠', en: 'Stacked' } },
          { value: 'percent-stacked', label: { zh: '100% 堆叠', en: '100% stacked' } },
          { value: 'ranking', label: { zh: '动态排名', en: 'Dynamic ranking' } },
        ],
      },
      colorMode: {
        type: 'enum',
        title: { zh: '着色方式', en: 'Color mode' },
        description: {
          zh: '单系列按分类逐柱着色，分组/堆叠按系列着色；主色保持单色行为',
          en: 'Single mode colors each bar by category, grouped/stacked color by series; accent keeps the single-color behavior',
        },
        default: 'category',
        options: [
          { value: 'category', label: { zh: '按分类', en: 'By category' } },
          { value: 'series', label: { zh: '按系列', en: 'By series' } },
          { value: 'accent', label: { zh: '主色', en: 'Accent' } },
        ],
      },
      showValues: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: false },
      showGrid: { type: 'boolean', title: { zh: '显示网格线', en: 'Show grid' }, default: true },
      barRadius: { type: 'number', title: { zh: '圆角', en: 'Corner radius' }, default: 3, min: 0, max: 12 },
      maxBarWidth: { type: 'number', title: { zh: '柱宽上限', en: 'Maximum bar width' }, default: 0, min: 0, max: 200 },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      maxBars: { type: 'number', title: { zh: '最大柱数', en: 'Max bars' }, default: 30, min: 2, max: 200 },
      highlightTop: { type: 'number', title: { zh: '单系列高亮前几名', en: 'Highlight top bars' }, default: 0, min: 0, max: 200 },
      highlightColor: { type: 'color', title: { zh: '高亮颜色', en: 'Highlight color' }, default: '#dc2626' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '系列配色', en: 'Series palette' }, default: [] },
      valueFormat: {
        type: 'enum',
        title: { zh: '数值格式', en: 'Value format' },
        default: 'auto',
        options: [
          { value: 'auto', label: { zh: '自动', en: 'Auto' } },
          { value: 'plain', label: { zh: '原始值', en: 'Plain' } },
        ],
      },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击柱体', en: 'Bar click' }, payload: '{ category, series, value }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category }' },
    { type: 'drilldown', label: { zh: '下钻分类', en: 'Category drilldown' }, payload: '{ category, value }' },
  ],
  sample: () => ({
    rows: [
      { dept: '研发一部', kind: '正式', count: 86 },
      { dept: '研发一部', kind: '实习', count: 12 },
      { dept: '研发二部', kind: '正式', count: 74 },
      { dept: '研发二部', kind: '实习', count: 8 },
      { dept: '数据平台', kind: '正式', count: 52 },
      { dept: '数据平台', kind: '实习', count: 6 },
      { dept: '质量保障', kind: '正式', count: 41 },
      { dept: '质量保障', kind: '实习', count: 4 },
      { dept: '产品设计', kind: '正式', count: 35 },
      { dept: '产品设计', kind: '实习', count: 5 },
      { dept: '客户成功', kind: '正式', count: 48 },
      { dept: '客户成功', kind: '实习', count: 9 },
    ],
    mapping: { category: 'dept', value: 'count', series: 'kind' },
  }),
  prepare: prepareBar,
  render: props => <BarSvg {...props} />,
})
