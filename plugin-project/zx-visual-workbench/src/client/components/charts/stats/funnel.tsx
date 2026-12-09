/**
 * Funnel chart (`chart.funnel`): trapezoid segments narrowing per stage, with
 * standard (wide top) and pyramid (wide bottom) layouts. Widths follow each
 * stage's share of the leading stage. Each segment has a linked label beside
 * it with its values and conversion rate (current / previous).
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { FONT_STACK, THEME, colorAt, formatNumber } from '../../../registry/toolkit'

interface FunnelStage {
  category: string
  value: number
  /** Value divided by the leading stage value, in [0,1]. */
  share: number
  /** Value divided by the previous stage value; null for the leading stage. */
  conversion: number | null
}

interface FunnelData {
  stages: FunnelStage[]
  total: number
  count: number
  keyField: string
}

function numConfig(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function prepareFunnel(bound: BoundData, config: Record<string, unknown>): FunnelData {
  const categoryField = bound.mapping.category ?? ''
  const valueField = bound.mapping.value ?? ''
  const order: string[] = []
  const totals = new Map<string, number>()
  for (const row of bound.rows) {
    const value = valueField === '' ? NaN : Number(row[valueField])
    if (!Number.isFinite(value)) continue
    const category = categoryField === '' ? '全部' : String(row[categoryField] ?? '')
    if (!totals.has(category)) order.push(category)
    totals.set(category, (totals.get(category) ?? 0) + value)
  }
  const sorted = order
    .map((category, index) => ({ category, value: totals.get(category) ?? 0, index }))
    .sort((left, right) => (config['sortDesc'] === false
      ? left.value - right.value || left.index - right.index
      : right.value - left.value || left.index - right.index))
  const lead = sorted.length === 0 ? 0 : sorted[0].value
  const stages: FunnelStage[] = sorted.map((entry, position) => {
    const previous = position === 0 ? null : sorted[position - 1].value
    return {
      category: entry.category,
      value: entry.value,
      share: lead > 0 ? entry.value / lead : 0,
      conversion: previous !== null && previous > 0 ? entry.value / previous : null,
    }
  })
  return {
    stages,
    total: stages.reduce((acc, stage) => acc + stage.value, 0),
    count: stages.length,
    keyField: categoryField,
  }
}

export const funnelChart = defineComponent<FunnelData>({
  id: 'chart.funnel',
  kind: 'chart',
  source: 'self',
  name: { zh: '漏斗图', en: 'Funnel' },
  description: {
    zh: '梯形分段漏斗图，支持标准和金字塔布局。每段旁边显示阶段名称、数值、占比与转化率。',
    en: 'Trapezoid funnel with standard and pyramid layouts. Each segment is linked to its name, value, share and conversion rate.',
  },
  keywords: ['funnel', 'pyramid', 'conversion', '漏斗', '金字塔', '转化率', '流程'],
  version: '1.0.0',
  variants: [
    { zh: '标准漏斗', en: 'Standard' },
    { zh: '金字塔', en: 'Pyramid' },
  ],
  fields: [
    { key: 'category', label: { zh: '阶段字段', en: 'Stage field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '模式', en: 'Mode' },
        default: 'standard',
        options: [
          { value: 'standard', label: { zh: '标准漏斗', en: 'Standard' } },
          { value: 'pyramid', label: { zh: '金字塔', en: 'Pyramid' } },
        ],
      },
      showPercent: { type: 'boolean', title: { zh: '显示占比', en: 'Show percent' }, default: true },
      showValue: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: true },
      sortDesc: { type: 'boolean', title: { zh: '按数值降序', en: 'Sort descending' }, default: true },
      maxStages: { type: 'number', title: { zh: '最大阶段数', en: 'Max stages' }, default: 12, min: 2, max: 50, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '阶段配色', en: 'Stage palette' }, default: [] },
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
    { type: 'hover', label: { zh: '悬停阶段', en: 'Stage hover' }, payload: '{ category, value, share, conversion }' },
    { type: 'click', label: { zh: '点击阶段', en: 'Stage click' }, payload: '{ category, value }' },
    { type: 'selection', label: { zh: '选中阶段', en: 'Stage selection' }, payload: '{ category }' },
    { type: 'drilldown', label: { zh: '下钻阶段', en: 'Stage drilldown' }, payload: '{ category, value }' },
  ],
  sample: () => ({
    rows: [
      { stage: '简历投递', candidates: 1280 },
      { stage: '初筛通过', candidates: 640 },
      { stage: '技术面试', candidates: 352 },
      { stage: '终面', candidates: 168 },
      { stage: '发放 Offer', candidates: 86 },
      { stage: '入职', candidates: 62 },
    ],
    mapping: { category: 'stage', value: 'candidates' },
  }),
  prepare: prepareFunnel,
  render: ({ data, config, style, width, height, thumbnail, emit, filter, clearFilter }) => {
    const [hovered, setHovered] = useState<string | null>(null)
    const pyramid = config['mode'] === 'pyramid'
    const showPercent = config['showPercent'] !== false
    const showValue = config['showValue'] !== false
    const maxStages = numConfig(config['maxStages'], 12)
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
    const activeFilters = Object.entries(filter).filter(([, value]) => value !== undefined && value !== null && value !== '')
    const filtersActive = activeFilters.length > 0
    const share = (value: number): string => `${(value * 100).toFixed(1)}%`

    if (data.count === 0) {
      return (
        <svg width={width} height={height} role="img" style={{ display: 'block', fontFamily: FONT_STACK }}>
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }

    const stages = data.stages.slice(0, Math.max(2, Math.round(maxStages)))
    const stageOrder = stages.map((_, index) => index)
    if (pyramid) stageOrder.reverse()
    const plotWidth = thumbnail ? width : Math.min(330, Math.floor(width * (width < 420 ? 0.43 : 0.54)))
    const contentHeight = Math.max(0, height - (filtersActive && !thumbnail ? 26 : 0))
    const maxWidth = Math.max(0, plotWidth - (thumbnail ? 16 : 28))
    const center = plotWidth / 2
    const widths = stages.map(stage => Math.max(2, maxWidth * Math.max(0, Math.min(1, stage.share))))
    const chartLabel = pyramid ? '金字塔图' : '漏斗图'
    const opacity = (category: string): number => {
      const selected = !filtersActive || activeFilters.some(([field, value]) =>
        (field === '*' || field === 'category') && String(value) === category)
      if (!selected) return 0.22
      return hovered !== null && hovered !== category ? 0.38 : 1
    }
    const stageActions = (stage: FunnelStage) => ({
      onMouseEnter() {
        setHovered(stage.category)
        emit('hover', { category: stage.category, value: stage.value, share: stage.share, conversion: stage.conversion })
      },
      onMouseLeave: () => setHovered(null),
      onClick() {
        emit('click', { category: stage.category, value: stage.value })
        emit('selection', { category: stage.category })
      },
      onDoubleClick: () => emit('drilldown', { category: stage.category, value: stage.value }),
    })

    const segment = (index: number, y: number, segmentHeight: number, leader = false) => {
      const stage = stages[index]
      const last = index === stages.length - 1
      const topWidth = pyramid ? (last ? widths[index] * 0.28 : widths[index + 1]) : widths[index]
      const bottomWidth = pyramid ? widths[index] : last ? widths[index] * 0.72 : widths[index + 1]
      const points = [
        `${center - topWidth / 2},${y}`, `${center + topWidth / 2},${y}`,
        `${center + bottomWidth / 2},${y + segmentHeight}`, `${center - bottomWidth / 2},${y + segmentHeight}`,
      ].join(' ')
      const midpoint = y + segmentHeight / 2
      const edge = center + (topWidth + bottomWidth) / 4
      const color = colorAt(index, style)
      return (
        <g key={stage.category} data-key={stage.category} style={{ cursor: 'pointer' }} {...stageActions(stage)}>
          <title>{`${stage.category} · ${format(stage.value)} · 占比 ${share(stage.share)}` +
            (stage.conversion === null ? '' : ` · 转化率 ${share(stage.conversion)}`)}</title>
          <polygon points={points} fill={color} opacity={0.88} stroke={THEME.bg} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {leader && <>
            <line x1={edge} y1={midpoint} x2={plotWidth - 7} y2={midpoint} stroke={color}
              opacity={0.6} vectorEffect="non-scaling-stroke" pointerEvents="none" />
            <circle cx={plotWidth - 6} cy={midpoint} r={2.5} fill={color} pointerEvents="none" />
          </>}
        </g>
      )
    }

    if (thumbnail) {
      const rowHeight = Math.max(0, (height - 8) / stages.length)
      const shapeHeight = rowHeight - Math.min(4, rowHeight * 0.24)
      const inset = 4 + (rowHeight - shapeHeight) / 2
      return (
        <svg width={width} height={height} role="img" aria-label={chartLabel} style={{ display: 'block' }}>
          {stageOrder.map((index, row) => segment(index, inset + row * rowHeight, shapeHeight))}
        </svg>
      )
    }

    return (
      <div role="group" aria-label={chartLabel} style={{ width, height, color: THEME.text, fontFamily: FONT_STACK }}>
        {filtersActive && <div style={{ height: 26, textAlign: 'end' }}>
          <button type="button" className="zx-compact-control" onClick={() => clearFilter()}>清除筛选</button>
        </div>}
        <ol role="list" aria-label="阶段明细" style={{ height: contentHeight, display: 'flex', flexDirection: 'column',
          margin: 0, padding: '0 3px 0 0', listStyle: 'none', overflowY: 'auto', scrollbarWidth: 'thin' }}>
          {stageOrder.map(index => {
            const stage = stages[index]
            return (
              <li key={stage.category} style={{ flex: '1 0 auto', minHeight: 52, display: 'grid',
                gridTemplateColumns: `${plotWidth}px minmax(0, 1fr)`, alignItems: 'center', columnGap: 4,
                opacity: opacity(stage.category) }}>
                <svg width={plotWidth} height={52} viewBox={`0 0 ${plotWidth} 52`} preserveAspectRatio="none" aria-hidden="true"
                  style={{ display: 'block', width: '100%', height: '100%', minHeight: 52 }}>
                  {segment(index, 2, 48, true)}
                </svg>
                <button type="button" {...stageActions(stage)} onFocus={() => setHovered(stage.category)} onBlur={() => setHovered(null)}
                  style={{ boxSizing: 'border-box', minWidth: 0, width: '100%', textAlign: 'start', font: 'inherit', color: 'inherit',
                    border: 0, borderBottom: `1px solid ${THEME.cardBorder}`, background: 'transparent',
                    cursor: 'pointer', padding: '5px 3px', overflowWrap: 'anywhere' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8 }}>
                    <span style={{ color: THEME.title }}>{stage.category}</span>
                    {showValue && <span title={String(stage.value)}>{format(stage.value)}</span>}
                  </span>
                  <span style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 9px', fontSize: 11, color: THEME.textDim }}>
                    {showPercent && <span>占比 {share(stage.share)}</span>}
                    <span>转化率 {stage.conversion === null ? '—' : share(stage.conversion)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    )
  },
})
