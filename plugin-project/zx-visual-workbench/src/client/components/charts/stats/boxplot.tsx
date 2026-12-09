/**
 * Box plot (`chart.boxplot`): multi-group box-and-whisker chart. `prepare`
 * derives min/q1/median/q3/max/mean and 1.5·IQR outliers deterministically
 * from repeated samples per category; clicks emit category selection events.
 */

import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { CHART_COLORS, FONT_STACK, THEME, colorAt, formatNumber, niceTicks, scaleLinear, textWidth, truncateToWidth } from '../../../registry/toolkit'
import type { LegendItem } from '../hierarchy/common'
import { SvgLegend, fitLegend, formatFull, setHighlight } from '../hierarchy/common'

interface BoxGroup {
  category: string
  count: number
  /** Whisker end below the box: smallest value within the 1.5·IQR fence. */
  min: number
  q1: number
  median: number
  q3: number
  /** Whisker end above the box: largest value within the 1.5·IQR fence. */
  max: number
  mean: number
  outliers: number[]
}

interface BoxData {
  groups: BoxGroup[]
  min: number
  max: number
  count: number
}

/** Linear-interpolation percentile of an ascending sample array. */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  if (sorted.length === 1) return sorted[0]
  const index = (sorted.length - 1) * p
  const low = Math.floor(index)
  const high = Math.ceil(index)
  if (low === high) return sorted[low]
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low)
}

function numStyle(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function prepareBox(bound: BoundData, config: Record<string, unknown>): BoxData {
  const categoryField = bound.mapping.category ?? ''
  const valueField = bound.mapping.value ?? ''
  const order: string[] = []
  const samples = new Map<string, number[]>()
  for (const row of bound.rows) {
    const value = valueField === '' ? NaN : Number(row[valueField])
    if (!Number.isFinite(value)) continue
    const category = categoryField === '' ? '全部' : String(row[categoryField] ?? '')
    const list = samples.get(category)
    if (list === undefined) {
      order.push(category)
      samples.set(category, [value])
    } else {
      list.push(value)
    }
  }
  const groups: BoxGroup[] = []
  let min = Infinity
  let max = -Infinity
  for (const category of order) {
    const values = [...(samples.get(category) ?? [])].sort((a, b) => a - b)
    const q1 = percentile(values, 0.25)
    const median = percentile(values, 0.5)
    const q3 = percentile(values, 0.75)
    const iqr = q3 - q1
    const lowFence = q1 - 1.5 * iqr
    const highFence = q3 + 1.5 * iqr
    const outliers = values.filter(value => value < lowFence || value > highFence)
    const inside = values.filter(value => value >= lowFence && value <= highFence)
    const groupMin = inside.length === 0 ? Math.min(...values) : inside[0]
    const groupMax = inside.length === 0 ? Math.max(...values) : inside[inside.length - 1]
    const mean = values.reduce((acc, value) => acc + value, 0) / values.length
    groups.push({ category, count: values.length, min: groupMin, q1, median, q3, max: groupMax, mean, outliers })
    min = Math.min(min, groupMin, ...outliers)
    max = Math.max(max, groupMax, ...outliers)
  }
  if (groups.length === 0) return { groups: [], min: 0, max: 0, count: 0 }
  return { groups, min, max, count: bound.rows.length }
}

export const boxplotChart = defineComponent<BoxData>({
  id: 'chart.boxplot',
  kind: 'chart',
  source: 'self',
  name: { zh: '箱线图', en: 'Box plot' },
  description: {
    zh: '多组箱线图，按组确定性计算四分位、均值与离群点，支持纵向/横向，五级刻度虚线网格，分组图例与箱体悬停双向联动。',
    en: 'Multi-group box plot with deterministic quartiles, mean and outlier detection, vertical and horizontal layouts, five-level dashed grid, and two-way group legend ↔ box hover linking.',
  },
  keywords: ['boxplot', 'box', 'quartile', 'outlier', '箱线', '四分位', '离群', '分布'],
  version: '1.0.0',
  variants: [
    { zh: '纵向箱线', en: 'Vertical' },
    { zh: '横向箱线', en: 'Horizontal' },
  ],
  fields: [
    { key: 'category', label: { zh: '分组字段', en: 'Group field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      orientation: {
        type: 'enum',
        title: { zh: '方向', en: 'Orientation' },
        default: 'vertical',
        options: [
          { value: 'vertical', label: { zh: '纵向', en: 'Vertical' } },
          { value: 'horizontal', label: { zh: '横向', en: 'Horizontal' } },
        ],
      },
      showOutliers: { type: 'boolean', title: { zh: '显示离群点', en: 'Show outliers' }, default: true },
      showMean: { type: 'boolean', title: { zh: '显示均值', en: 'Show mean' }, default: true },
      showGrid: { type: 'boolean', title: { zh: '显示网格线', en: 'Show grid' }, default: true },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      maxGroups: { type: 'number', title: { zh: '最大分组数', en: 'Max groups' }, default: 20, min: 1, max: 100, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '分组配色', en: 'Group palette' }, default: [] },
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
    { type: 'hover', label: { zh: '悬停分组', en: 'Group hover' }, payload: '{ category, median, mean }' },
    { type: 'click', label: { zh: '点击箱体', en: 'Box click' }, payload: '{ category, median }' },
    { type: 'selection', label: { zh: '选中分组', en: 'Group selection' }, payload: '{ category }' },
    { type: 'drilldown', label: { zh: '下钻分组', en: 'Group drilldown' }, payload: '{ category, value }' },
  ],
  sample: () => {
    // Each group keeps a tight core plus 1–2 far values, so the 1.5·IQR rule
    // surfaces 9 outliers across the five groups (high and low sides).
    const samples: Array<[string, number[]]> = [
      ['研发一部', [1.2, 3.2, 3.5, 3.8, 4.0, 4.2, 4.4, 4.6, 4.8, 5.0, 5.3, 9.8]],
      ['研发二部', [4.5, 4.8, 5.0, 5.2, 5.4, 5.6, 5.8, 6.0, 6.2, 6.5, 11.2]],
      ['数据平台', [0.5, 2.4, 2.7, 2.9, 3.1, 3.3, 3.5, 3.7, 3.9, 4.2, 8.9]],
      ['质量保障', [5.5, 5.8, 6.1, 6.4, 6.7, 7.0, 7.3, 7.6, 7.9, 11.8, 12.9]],
      ['产品设计', [0.9, 2.8, 3.0, 3.2, 3.4, 3.6, 3.8, 4.0, 4.2, 4.6, 7.8]],
    ]
    const rows: Record<string, unknown>[] = []
    for (const [team, values] of samples) {
      for (const hours of values) rows.push({ team, hours })
    }
    return { rows, mapping: { category: 'team', value: 'hours' } }
  },
  prepare: prepareBox,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const horizontal = config['orientation'] === 'horizontal'
    const showOutliers = config['showOutliers'] !== false
    const showMean = config['showMean'] !== false
    const showGrid = config['showGrid'] !== false
    const showLegend = config['showLegend'] !== false
    const maxGroups = numStyle(config['maxGroups'], 20)
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
    const filtersActive = Object.entries(filter).some(([, value]) => value !== undefined && value !== null && value !== '')

    if (data.groups.length === 0) {
      return (
        <svg width={width} height={height} role="img" style={{ display: 'block', fontFamily: FONT_STACK }}>
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }

    const groups = data.groups.slice(0, Math.max(1, Math.round(maxGroups)))
    const span = Math.max(1e-6, data.max - data.min)
    const domainMin = data.min - span * 0.08
    const domainMax = data.max + span * 0.08
    const legendItems: LegendItem[] = groups.map((group, index) => ({
      key: group.category,
      label: group.category,
      value: `中位 ${formatFull(group.median)}`,
      color: groups.length > 1 ? colorAt(index, style) : accent,
    }))
    const legendFit = fitLegend(legendItems, width - 8, height, false)
    const legendH = showLegend ? legendFit.strip : 0
    const padLeft = horizontal ? 88 : 44
    const padBottom = 24 + legendH
    const padTop = 10
    const plotW = Math.max(20, width - padLeft - 10)
    const plotH = Math.max(20, height - padTop - padBottom)
    const band = (horizontal ? plotH : plotW) / groups.length
    const boxSize = Math.max(6, Math.min(34, band * 0.5))
    const scale = scaleLinear(domainMin, domainMax, horizontal ? plotW : plotH)
    const pos = (value: number): number => horizontal ? padLeft + scale(value) : padTop + plotH - scale(value)
    const ticks = niceTicks(domainMin, domainMax, 5).filter(tick => tick >= domainMin && tick <= domainMax)
    const groupColor = (index: number): string => groups.length > 1 ? colorAt(index, style) : accent
    const selected = (category: string): boolean => {
      const entries = Object.entries(filter).filter(([, value]) => value !== undefined && value !== null && value !== '')
      if (entries.length === 0) return true
      return entries.some(([field, value]) => (field === '*' || field === 'category') && String(value) === category)
    }
    const clearChip = filtersActive ? (
      <g style={{ cursor: 'pointer' }} onClick={() => clearFilter()}>
        <rect x={Math.max(0, width - 78)} y={0} width={76} height={18} rx={9} fill={THEME.card} stroke={THEME.cardBorder} />
        <text x={Math.max(38, width - 40)} y={13} fill={THEME.text} fontSize={10} textAnchor="middle">清除筛选</text>
      </g>
    ) : null

    return (
      <svg width={width} height={height} role="img" style={{ display: 'block', overflow: 'visible', fontFamily: FONT_STACK }}>
        {showGrid && ticks.map(tick => (
          horizontal ? (
            <g key={tick}>
              <line x1={pos(tick)} y1={padTop} x2={pos(tick)} y2={padTop + plotH} stroke={THEME.grid} strokeWidth={1} strokeDasharray="2 3" />
              <text
                x={Math.max(20, Math.min(pos(tick), width - 20))}
                y={padTop + plotH + 14}
                fill={THEME.textDim}
                fontSize={10}
                textAnchor="middle"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {format(tick)}
              </text>
            </g>
          ) : (
            <g key={tick}>
              <line x1={padLeft} y1={pos(tick)} x2={padLeft + plotW} y2={pos(tick)} stroke={THEME.grid} strokeWidth={1} strokeDasharray="2 3" />
              <text x={padLeft - 6} y={Math.max(padTop + 3, Math.min(pos(tick) + 3, padTop + plotH))} fill={THEME.textDim} fontSize={10} textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(tick)}</text>
            </g>
          )
        ))}
        {groups.map((group, index) => {
          const color = groupColor(index)
          const center = (horizontal ? padTop : padLeft) + (index + 0.5) * band
          const lo = pos(group.min)
          const hi = pos(group.max)
          const q1 = pos(group.q1)
          const q3 = pos(group.q3)
          const med = pos(group.median)
          const avg = pos(group.mean)
          const boxX = horizontal ? q1 : center - boxSize / 2
          const boxY = horizontal ? center - boxSize / 2 : q3
          const boxW = horizontal ? Math.max(1, q3 - q1) : boxSize
          const boxH = horizontal ? boxSize : Math.max(1, q1 - q3)
          const summary = [
            `${group.category}`,
            `中位 ${format(group.median)} · 均值 ${format(group.mean)}`,
            `Q1 ${format(group.q1)} · Q3 ${format(group.q3)}`,
            `须 ${format(group.min)} ~ ${format(group.max)} · 样本 ${group.count}`,
            `离群点 ${group.outliers.length} 个`,
          ].join('\n')
          return (
            <g
              key={group.category}
              data-key={group.category}
              data-full={String(filtersActive && !selected(group.category) ? 0.22 : 1)}
              style={{ cursor: 'pointer', opacity: filtersActive && !selected(group.category) ? 0.22 : 1 }}
              onMouseEnter={event => {
                setHighlight(event.currentTarget.ownerSVGElement, new Set([group.category]))
                emit('hover', { category: group.category, median: group.median, mean: group.mean })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              onClick={() => {
                emit('click', { category: group.category, median: group.median })
                emit('selection', { category: group.category })
              }}
              onDoubleClick={() => emit('drilldown', { category: group.category, value: group.median })}
            >
              <title>{summary}</title>
              <line
                x1={horizontal ? lo : center}
                y1={horizontal ? center : lo}
                x2={horizontal ? hi : center}
                y2={horizontal ? center : hi}
                stroke={color}
                strokeWidth={1.5}
                opacity={0.85}
              />
              <line
                x1={horizontal ? lo : center - boxSize * 0.3}
                y1={horizontal ? center - boxSize * 0.3 : lo}
                x2={horizontal ? lo : center + boxSize * 0.3}
                y2={horizontal ? center + boxSize * 0.3 : lo}
                stroke={color}
                strokeWidth={1.5}
              />
              <line
                x1={horizontal ? hi : center - boxSize * 0.3}
                y1={horizontal ? center - boxSize * 0.3 : hi}
                x2={horizontal ? hi : center + boxSize * 0.3}
                y2={horizontal ? center + boxSize * 0.3 : hi}
                stroke={color}
                strokeWidth={1.5}
              />
              <rect x={boxX} y={boxY} width={boxW} height={boxH} rx={2} fill={color} opacity={0.28} stroke={color} strokeWidth={1.2} />
              <line
                x1={horizontal ? med : center - boxSize / 2}
                y1={horizontal ? center - boxSize / 2 : med}
                x2={horizontal ? med : center + boxSize / 2}
                y2={horizontal ? center + boxSize / 2 : med}
                stroke={THEME.title}
                strokeWidth={2}
                data-boxplot-mark="median"
              >
                <title>{`${group.category} · 中位数 ${format(group.median)}`}</title>
              </line>
              {showMean && (() => {
                const meanX = horizontal ? avg : center
                const meanY = horizontal ? center : avg
                return (
                  <path data-boxplot-mark="mean"
                    d={`M ${meanX} ${meanY - 4.5} L ${meanX + 4.5} ${meanY} L ${meanX} ${meanY + 4.5} L ${meanX - 4.5} ${meanY} Z`}
                    fill={THEME.card} stroke={THEME.title} strokeWidth={1.5} strokeLinejoin="round">
                    <title>{`${group.category} · 均值 ${format(group.mean)}`}</title>
                  </path>
                )
              })()}
              {showOutliers && group.outliers.map((value, oi) => {
                const px = horizontal ? pos(value) : center
                const py = horizontal ? center : pos(value)
                const text = format(value)
                const rawW = textWidth(text, 9)
                // Label sits beside the dot (vertical) or above it (horizontal),
                // flipped/clamped so it never leaves the canvas.
                let labelX = px
                let labelY = py + 3
                let anchor: 'start' | 'end' | 'middle' = 'start'
                let label = text
                if (horizontal) {
                  label = truncateToWidth(text, Math.max(8, width - 4), 9)
                  const half = textWidth(label, 9) / 2
                  labelX = Math.max(half + 2, Math.min(px, width - half - 2))
                  labelY = Math.max(9, center - 7)
                  anchor = 'middle'
                } else {
                  const spaceRight = width - (center + 7) - 2
                  const useRight = spaceRight >= Math.min(rawW, 24)
                  label = truncateToWidth(text, Math.max(8, useRight ? spaceRight : center - 9), 9)
                  labelX = useRight ? center + 7 : center - 7
                  anchor = useRight ? 'start' : 'end'
                }
                return (
                  <g key={`${group.category}-${oi}-${value}`}>
                    <circle
                      cx={px}
                      cy={py}
                      r={3.5}
                      fill={THEME.card}
                      stroke={CHART_COLORS.orange}
                      strokeWidth={1.6}
                      data-boxplot-mark="outlier"
                    >
                      <title>{`${group.category} · 离群点 ${format(value)}`}</title>
                    </circle>
                    <text
                      x={labelX}
                      y={labelY}
                      fill={THEME.textDim}
                      fontSize={9}
                      textAnchor={anchor}
                      pointerEvents="none"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {label}
                    </text>
                  </g>
                )
              })}
              <text
                x={horizontal ? padLeft - 6 : center}
                y={horizontal ? center + 3 : padTop + plotH + 16}
                fill={THEME.text}
                fontSize={11}
                textAnchor={horizontal ? 'end' : 'middle'}
              >
                {horizontal ? truncateToWidth(group.category, padLeft - 12, 11) : truncateToWidth(group.category, Math.max(12, band - 2), 11)}
              </text>
            </g>
          )
        })}
        {showLegend && (
          <SvgLegend
            items={legendItems}
            x={4}
            y={legendFit.y}
            width={width - 8}
            rowH={legendFit.rowH}
            fontSize={legendFit.fontSize}
            backdrop={legendFit.overlay}
            onEnter={(key, root) => setHighlight(root, new Set([key]))}
            onLeave={root => setHighlight(root, null)}
            onClick={key => {
              const group = data.groups.find(candidate => candidate.category === key)
              if (group === undefined) return
              emit('click', { category: group.category, median: group.median })
              emit('selection', { category: group.category })
            }}
          />
        )}
        {clearChip}
      </svg>
    )
  },
})
