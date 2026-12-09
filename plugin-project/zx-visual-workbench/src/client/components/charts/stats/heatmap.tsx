/**
 * Heatmap chart (`chart.heatmap`): calendar contribution grid plus category ×
 * series matrix, both filling the whole canvas after fixed label margins. Cell
 * colors use a deterministic five-step grading function; the five-level legend
 * (8×8 dot, band name, right-aligned count and share) links to cell hover in
 * both directions, and clicks emit selection events.
 */

import { defineComponent } from '../../../registry/types'
import { CHART_COLORS, FONT_STACK, THEME, textWidth, tint } from '../../../registry/toolkit'
import {
  LEVELS, LEVEL_NAMES, cellSelected, fitHeatLabel, planHeatLayout, prepareHeatmap,
} from './heatmapData'
import type { HeatCell, HeatLegendText, HeatmapData } from './heatmapData'
import type { LegendItem } from '../hierarchy/common'
import { SvgLegend, formatFull, percentText, setHighlight } from '../hierarchy/common'

type HeatScale = 'blue' | 'green' | 'multi'

/** Five-step ramps per color scale; index 0 is the coolest level. */
const scaleRamp = (color: string): string[] => [22, 39, 56, 76, 100]
  .map(step => tint(color, step))
const HEAT_COLORS: Record<HeatScale, string[]> = {
  blue: scaleRamp(CHART_COLORS.blue),
  green: scaleRamp(CHART_COLORS.green),
  multi: [...scaleRamp(CHART_COLORS.blue).slice(0, 2), CHART_COLORS.teal, CHART_COLORS.green, CHART_COLORS.amber],
}

const DAY_NAMES = ['一', '二', '三', '四', '五', '六', '日']

/** Maps a level 0..4 onto a ramp of any length without randomness. */
function rampColor(ramp: string[], level: number): string {
  if (ramp.length === 0) return THEME.accent
  const index = Math.round((level / (LEVELS - 1)) * (ramp.length - 1))
  return ramp[Math.min(ramp.length - 1, Math.max(0, index))]
}

export const heatmapChart = defineComponent<HeatmapData>({
  id: 'chart.heatmap',
  kind: 'chart',
  source: 'self',
  name: { zh: '热力图', en: 'Heatmap' },
  description: {
    zh: '热力图，支持日历热力图与矩阵热力图两种形式，色块铺满画布，五级渐变着色，五级色点图例与格子悬停双向联动，点击选中。',
    en: 'Heatmap with calendar and matrix variants filling the canvas, deterministic level-graded coloring, five-level dot legend linked to cell hover, and click selection.',
  },
  keywords: ['heatmap', 'calendar', 'matrix', 'density', '热力', '日历', '矩阵', '密度'],
  version: '1.0.0',
  variants: [
    { zh: '日历热力图', en: 'Calendar' },
    { zh: '矩阵热力图', en: 'Matrix' },
  ],
  fields: [
    { key: 'time', label: { zh: '时间字段（日历）', en: 'Time field (calendar)' }, role: 'time', required: false },
    { key: 'category', label: { zh: '行分类字段（矩阵）', en: 'Row category (matrix)' }, role: 'category', required: false },
    { key: 'series', label: { zh: '列系列字段（矩阵）', en: 'Column series (matrix)' }, role: 'series', required: false },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '模式', en: 'Mode' },
        default: 'calendar',
        options: [
          { value: 'calendar', label: { zh: '日历热力图', en: 'Calendar' } },
          { value: 'matrix', label: { zh: '矩阵热力图', en: 'Matrix' } },
        ],
      },
      colorScale: {
        type: 'enum',
        title: { zh: '色阶', en: 'Color scale' },
        default: 'blue',
        options: [
          { value: 'blue', label: { zh: '蓝色', en: 'Blue' } },
          { value: 'green', label: { zh: '绿色', en: 'Green' } },
          { value: 'multi', label: { zh: '多色', en: 'Multi-hue' } },
        ],
      },
      showValues: { type: 'boolean', title: { zh: '显示数值', en: 'Show values' }, default: false },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      weeks: { type: 'number', title: { zh: '日历周数', en: 'Calendar weeks' }, default: 12, min: 2, max: 26, step: 1 },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      ramp: { type: 'colors', title: { zh: '自定义色阶', en: 'Custom ramp' }, default: [] },
      cellRadius: { type: 'number', title: { zh: '格子圆角', en: 'Cell radius' }, default: 2, min: 0, max: 8 },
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
    { type: 'hover', label: { zh: '悬停格子', en: 'Cell hover' }, payload: '{ date|category, series, value }' },
    { type: 'click', label: { zh: '点击格子', en: 'Cell click' }, payload: '{ date|category, series, value }' },
    { type: 'selection', label: { zh: '选中格子', en: 'Cell selection' }, payload: '{ date|category, series, value }' },
  ],
  sample: () => ({
    rows: [
      { date: '2026-01-06', month: '1月', team: '研发一部', hours: 128 },
      { date: '2026-01-13', month: '1月', team: '研发二部', hours: 96 },
      { date: '2026-01-20', month: '1月', team: '数据平台', hours: 74 },
      { date: '2026-01-27', month: '1月', team: '质量保障', hours: 58 },
      { date: '2026-02-03', month: '2月', team: '研发一部', hours: 118 },
      { date: '2026-02-10', month: '2月', team: '研发二部', hours: 102 },
      { date: '2026-02-17', month: '2月', team: '数据平台', hours: 81 },
      { date: '2026-02-24', month: '2月', team: '质量保障', hours: 55 },
      { date: '2026-03-03', month: '3月', team: '研发一部', hours: 134 },
      { date: '2026-03-10', month: '3月', team: '研发二部', hours: 89 },
      { date: '2026-03-17', month: '3月', team: '数据平台', hours: 88 },
      { date: '2026-03-24', month: '3月', team: '质量保障', hours: 61 },
    ],
    mapping: { time: 'date', value: 'hours', category: 'team', series: 'month' },
  }),
  prepare: prepareHeatmap,
  render: ({ data, config, style, width, height, thumbnail, emit, filter, clearFilter }) => {
    const customRamp = Array.isArray(style['ramp']) ? (style['ramp'] as string[]) : []
    const colors = customRamp.length >= 2
      ? customRamp
      : HEAT_COLORS[config['colorScale'] === 'green' ? 'green' : config['colorScale'] === 'multi' ? 'multi' : 'blue']
    const showValues = config['showValues'] === true
    const showLegend = config['showLegend'] !== false
    const radius = typeof style['cellRadius'] === 'number' ? style['cellRadius'] : 2
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatFull(value)
    const colorOf = (level: number): string => rampColor(colors, level)
    const filtersActive = Object.entries(filter).some(([, value]) => value !== undefined && value !== null && value !== '')

    if (data.count === 0) {
      return (
        <svg width={width} height={height} role="img" style={{ display: 'block', fontFamily: FONT_STACK }}>
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }

    const calendarCells: HeatCell[] = data.calendar?.cells ?? []
    const matrixCells = (data.matrix?.cells ?? []).filter((entry): entry is HeatCell => entry !== null)
    const levelCounts = [0, 0, 0, 0, 0]
    const levelKeys: string[][] = [[], [], [], [], []]
    const pushLevel = (entry: HeatCell, key: string): void => {
      if (!entry.has) return
      levelCounts[entry.level] += 1
      levelKeys[entry.level].push(key)
    }
    for (const entry of calendarCells) pushLevel(entry, `cell:${entry.date}`)
    for (const entry of matrixCells) pushLevel(entry, `cell:${entry.row}\u0000${entry.col}`)
    const valued = levelCounts.reduce((acc, count) => acc + count, 0)

    const withCount = width >= 420
    const legendItems: LegendItem[] = LEVEL_NAMES.map((name, level) => ({
      key: `level:${level}`,
      label: name,
      value: withCount
        ? `${formatFull(levelCounts[level])} · ${percentText(valued > 0 ? (levelCounts[level] / valued) * 100 : 0)}`
        : percentText(valued > 0 ? (levelCounts[level] / valued) * 100 : 0),
      color: colorOf(level),
    }))
    const legendTexts: HeatLegendText[] = legendItems.map(item => ({ label: item.label, value: item.value }))
    const rowLabelW = data.mode === 'calendar'
      ? textWidth(DAY_NAMES[0], 10)
      : Math.max(...(data.matrix?.rows ?? ['']).map(row => textWidth(row, 10)), 16)
    const plan = planHeatLayout(width, height, rowLabelW, legendTexts)
    const legendRows = plan.legendRows
    const legendRowH = Math.min(plan.legendRowH, Math.max(6, (height - 4) / legendRows))
    const legendBlockH = legendRows * legendRowH + 4
    const legendY = plan.legendOverlay
      ? Math.max(2, height - legendBlockH - 2)
      : plan.grid.y + plan.grid.h + 2

    const tooltip = (text: string, x: number, y: number, cell: number, key: string) => {
      const w = Math.min(textWidth(text, 11) + 14, Math.max(16, width - 4))
      const tipX = Math.min(Math.max(2, x + cell / 2 - w / 2), Math.max(2, width - w - 2))
      const tipY = Math.max(2, y - 26)
      return (
        <g className="zx-hm-tip" pointerEvents="none">
          <rect x={tipX} y={tipY} width={w} height={22} rx={4} fill={THEME.tip} stroke={THEME.cardBorder} />
          <text x={tipX + 7} y={tipY + 15} fill={THEME.title} fontSize={11} key={key}>
            {fitHeatLabel(text, Math.max(8, w - 14), 11)}
          </text>
        </g>
      )
    }

    const clearChip = filtersActive ? (
      <g style={{ cursor: 'pointer' }} onClick={() => clearFilter()}>
        <rect x={Math.max(0, width - 78)} y={0} width={76} height={18} rx={9} fill={THEME.card} stroke={THEME.cardBorder} />
        <text x={Math.max(38, width - 40)} y={13} fill={THEME.text} fontSize={10} textAnchor="middle">清除筛选</text>
      </g>
    ) : null

    const legend = showLegend ? (
      <SvgLegend
        items={legendItems}
        x={2}
        y={legendY}
        width={width - 4}
        rowH={legendRowH}
        fontSize={plan.legendFont}
        backdrop={plan.legendOverlay}
        onEnter={(key, root) => {
          const level = Number(key.slice('level:'.length))
          setHighlight(root, new Set([key, ...(levelKeys[level] ?? [])]))
        }}
        onLeave={root => setHighlight(root, null)}
      />
    ) : null

    if (data.mode === 'calendar' && data.calendar) {
      const grid = data.calendar
      const { grid: box, padLeft, padTop, labelFont } = plan
      const cellW = box.w / Math.max(1, grid.weeks)
      const cellH = box.h / 7
      const gap = Math.min(0.5, cellW * 0.05, cellH * 0.05)
      const monthBaseline = Math.max(labelFont + 1, labelFont * 0.85 + Math.max(0, (padTop - labelFont * 1.15) / 2))
      let lastMonthRight = -Infinity
      return (
        <svg width={width} height={height} role="img" style={{ display: 'block', overflow: 'hidden', fontFamily: FONT_STACK }}>
          <style>{'.zx-hm-cell .zx-hm-tip{opacity:0;transition:opacity .12s ease}.zx-hm-cell:hover .zx-hm-tip{opacity:1}'}</style>
          {grid.monthLabels.map(label => {
            const x = box.x + label.week * cellW
            const text = fitHeatLabel(label.text, Math.max(6, width - x - 2), labelFont)
            const right = x + textWidth(text, labelFont)
            if (x < lastMonthRight + 3) return null
            lastMonthRight = right
            return (
              <text key={label.week} x={x} y={monthBaseline} fill={THEME.textDim} fontSize={labelFont}>
                {text}
              </text>
            )
          })}
          {grid.cells.map((entry, index) => {
            const day = index % 7
            const x = box.x + Number(entry.col) * cellW
            const y = box.y + day * cellH
            const selected = cellSelected(filter, data.keyField, entry.date)
            const key = `cell:${entry.date}`
            const text = `${entry.date} · ${format(entry.value)}`
            return (
              <g
                key={entry.date}
                className="zx-hm-cell"
                data-key={key}
                data-group={entry.has ? `level:${entry.level}` : undefined}
                data-full={String(filtersActive && !selected ? 0.22 : 1)}
                opacity={filtersActive && !selected ? 0.22 : 1}
                style={{ cursor: 'pointer' }}
                onMouseEnter={event => {
                  setHighlight(event.currentTarget.ownerSVGElement, new Set([key, `level:${entry.level}`]))
                  emit('hover', { date: entry.date, value: entry.value })
                }}
                onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
                onClick={() => {
                  emit('click', { date: entry.date, value: entry.value })
                  emit('selection', { date: entry.date, value: entry.value })
                }}
              >
                <rect
                  data-cell="1"
                  x={x + gap / 2}
                  y={y + gap / 2}
                  width={Math.max(1, cellW - gap)}
                  height={Math.max(1, cellH - gap)}
                  rx={radius}
                  fill={entry.has ? colorOf(entry.level) : THEME.tile}
                />
                {tooltip(text, x, y, cellW, entry.date)}
              </g>
            )
          })}
          {[0, 2, 4].map(day => (
            <text
              key={day}
              x={padLeft - 4}
              y={box.y + day * cellH + cellH / 2 + labelFont * 0.35}
              fill={THEME.textDim}
              fontSize={labelFont}
              textAnchor="end"
            >
              {fitHeatLabel(DAY_NAMES[day], Math.max(4, padLeft - 6), labelFont)}
            </text>
          ))}
          {legend}
          {clearChip}
        </svg>
      )
    }

    const grid = data.matrix
    if (!grid) return null
    const { padLeft, padTop, labelFont } = plan
    const box = thumbnail ? { x: 4, y: 4, w: Math.max(1, width - 8), h: Math.max(1, height - 8) } : plan.grid
    const cellW = box.w / Math.max(1, grid.cols.length)
    const cellH = box.h / Math.max(1, grid.rows.length)
    const gap = thumbnail ? Math.min(3, cellW * 0.12, cellH * 0.12) : Math.min(0.5, cellW * 0.05, cellH * 0.05)
    const colBaseline = labelFont * 0.85 + Math.max(0, (padTop - labelFont * 1.15) / 2)
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block', overflow: 'hidden', fontFamily: FONT_STACK }}>
        <style>{'.zx-hm-cell .zx-hm-tip{opacity:0;transition:opacity .12s ease}.zx-hm-cell:hover .zx-hm-tip{opacity:1}'}</style>
        {grid.cols.map((col, ci) => (
          <text
            key={col}
            x={box.x + ci * cellW + cellW / 2}
            y={colBaseline}
            fill={THEME.textDim}
            fontSize={labelFont}
            textAnchor="middle"
          >
            {fitHeatLabel(col, Math.max(4, cellW - 2), labelFont)}
          </text>
        ))}
        {grid.rows.map((row, ri) => (
          <text
            key={row}
            x={padLeft - 4}
            y={box.y + ri * cellH + cellH / 2 + labelFont * 0.35}
            fill={THEME.text}
            fontSize={labelFont}
            textAnchor="end"
          >
            {fitHeatLabel(row, Math.max(4, padLeft - 6), labelFont)}
          </text>
        ))}
        {grid.cells.map((entry, index) => {
          const ri = Math.floor(index / grid.cols.length)
          const ci = index % grid.cols.length
          const x = box.x + ci * cellW
          const y = box.y + ri * cellH
          const rect = (
            <rect
              data-cell="1"
              x={x + gap / 2}
              y={y + gap / 2}
              width={Math.max(1, cellW - gap)}
              height={Math.max(1, cellH - gap)}
              rx={radius}
              fill={entry === null ? THEME.tile : colorOf(entry.level)}
            />
          )
          if (entry === null) return <g key={`empty-${ri}-${ci}`}>{rect}</g>
          const key = `cell:${entry.row}\u0000${entry.col}`
          const text = `${entry.row} / ${entry.col} · ${format(entry.value)}`
          const selected = cellSelected(filter, data.keyField, entry.row)
          return (
            <g
              key={key}
              className="zx-hm-cell"
              data-key={key}
              data-group={`level:${entry.level}`}
              data-full={String(filtersActive && !selected ? 0.22 : 1)}
              opacity={filtersActive && !selected ? 0.22 : 1}
              style={{ cursor: 'pointer' }}
              onMouseEnter={event => {
                setHighlight(event.currentTarget.ownerSVGElement, new Set([key, `level:${entry.level}`]))
                emit('hover', { category: entry.row, series: entry.col, value: entry.value })
              }}
              onMouseLeave={event => setHighlight(event.currentTarget.ownerSVGElement, null)}
              onClick={() => {
                emit('click', { category: entry.row, series: entry.col, value: entry.value })
                emit('selection', { category: entry.row, series: entry.col, value: entry.value })
              }}
            >
              {rect}
              {showValues && cellW >= 34 && cellH >= 15 && (
                <text
                  x={x + cellW / 2}
                  y={y + cellH / 2 + 3.5}
                  fill={THEME.title}
                  fontSize={10}
                  textAnchor="middle"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {format(entry.value)}
                </text>
              )}
              {tooltip(text, x, y, cellW, `${entry.row}-${entry.col}`)}
            </g>
          )
        })}
        {legend}
        {clearChip}
      </svg>
    )
  },
})
