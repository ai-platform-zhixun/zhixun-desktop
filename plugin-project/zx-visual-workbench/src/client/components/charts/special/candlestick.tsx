/**
 * OHLC candlestick chart (`chart.candlestick`).
 *
 * Reads `time` (category) and `close` (value) through the mapping plus the
 * conventional `open`/`high`/`low` columns on the same row. Moving averages
 * are computed in `prepare`. A five-level dashed grid backs the plot; hovering
 * a candle or an MA legend dot dims everything else to 0.35; the OHLC tooltip
 * shows full-precision values.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { CHART_COLORS, THEME, GRID_DASH, colorAt, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'

interface Candle {
  time: string
  open: number
  high: number
  low: number
  close: number
}

interface MaLine {
  period: number
  values: (number | null)[]
}

interface CandleData {
  candles: Candle[]
  ma: MaLine[]
  min: number
  max: number
}

function numField(row: Record<string, unknown>, field: string, fallback: number): number {
  const value = Number(row[field])
  return Number.isFinite(value) ? value : fallback
}

function parsePeriods(raw: unknown): number[] {
  const list = Array.isArray(raw) ? raw : []
  const out: number[] = []
  for (const item of list) {
    const period = Math.trunc(Number(item))
    if (Number.isFinite(period) && period >= 1 && period <= 500 && !out.includes(period)) out.push(period)
  }
  return out.sort((a, b) => a - b)
}

function prepareCandles(bound: BoundData, config: Record<string, unknown>): CandleData {
  const timeField = bound.mapping.category
  const closeField = bound.mapping.value
  const openField = bound.mapping['open'] ?? 'open'
  const highField = bound.mapping['high'] ?? 'high'
  const lowField = bound.mapping['low'] ?? 'low'
  const candles: Candle[] = []
  if (timeField !== undefined && closeField !== undefined) {
    for (const row of bound.rows) {
      const close = Number(row[closeField])
      if (!Number.isFinite(close)) continue
      const open = numField(row, openField, close)
      const high = numField(row, highField, Math.max(open, close))
      const low = numField(row, lowField, Math.min(open, close))
      candles.push({
        time: String(row[timeField] ?? ''),
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
      })
    }
  }
  const periods = parsePeriods(config['maPeriods'])
  const ma = periods.map(period => ({
    period,
    values: candles.map((_, index) => {
      if (index + 1 < period) return null
      let sum = 0
      for (let k = index + 1 - period; k <= index; k += 1) sum += candles[k]?.close ?? 0
      return sum / period
    }),
  }))
  const prices = candles.flatMap(candle => [candle.high, candle.low])
  const max = prices.length === 0 ? 0 : Math.max(...prices)
  const min = prices.length === 0 ? 0 : Math.min(...prices)
  return { candles, ma, min, max }
}

const TIP_STYLE = '.zx-cdl-g .zx-cdl-tip{opacity:0;transition:opacity .12s}.zx-cdl-g:hover .zx-cdl-tip{opacity:1}'

function dateTicks(candles: readonly Candle[], left: number, band: number, width: number): Array<{ full: string; label: string; x: number }> {
  const sameYear = candles.every(candle => /^\d{4}-\d{2}-\d{2}(?:$|T)/u.test(candle.time) && candle.time.slice(0, 4) === candles[0]?.time.slice(0, 4))
  const ticks: Array<{ full: string; label: string; x: number }> = []
  const used = new Set<string>()
  let lastRight = 1
  for (const [index, candle] of candles.entries()) {
    const label = sameYear ? candle.time.slice(5, 10) : candle.time
    const half = textWidth(label, 10) / 2
    const x = Math.max(2 + half, left + (index + 0.5) * band)
    if (label === '' || used.has(label) || x - half < lastRight || x + half > width - 2) continue
    ticks.push({ full: candle.time, label, x })
    lastRight = x + half + 7
    used.add(label)
  }
  return ticks
}

/** Font size that keeps `text` inside `avail` px without truncating it. */
function fitFontSize(text: string, avail: number, font: number): number {
  const need = textWidth(text, font)
  return need <= avail ? font : Math.max(7, Math.floor((font * avail) / Math.max(1, need)))
}

export const candlestickChart = defineComponent<CandleData>({
  id: 'chart.candlestick',
  kind: 'chart',
  source: 'self',
  name: { zh: 'K 线图', en: 'Candlestick chart' },
  description: {
    zh: 'OHLC 蜡烛图，红涨绿跌（颜色可配），支持多周期移动平均线、五级刻度虚线网格、色点图例联动、悬停 OHLC 提示与点击选中。',
    en: 'OHLC candlesticks with configurable up/down colors (red-up by default), multi-period moving averages, five-level dashed grid, linked color-dot legend, hover OHLC tooltip and click selection.',
  },
  keywords: ['candlestick', 'kline', 'ohlc', 'stock', 'K线', '蜡烛', '行情'],
  version: '1.0.0',
  variants: [
    { zh: '纯 K 线', en: 'Candles only' },
    { zh: 'K 线 + 均线', en: 'Candles with MA' },
  ],
  fields: [
    { key: 'category', label: { zh: '时间字段', en: 'Time field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '收盘价字段', en: 'Close field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showMA: { type: 'boolean', title: { zh: '显示均线', en: 'Show MA' }, default: true },
      maPeriods: {
        type: 'string-list',
        title: { zh: '均线周期', en: 'MA periods' },
        default: ['5', '10'],
        description: { zh: '每个周期一行，如 5、10、20', en: 'One period per entry, e.g. 5, 10, 20' },
      },
      upColor: { type: 'color', title: { zh: '上涨颜色', en: 'Up color' }, default: '#f86b12' },
      downColor: { type: 'color', title: { zh: '下跌颜色', en: 'Down color' }, default: '#00c653' },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      palette: { type: 'colors', title: { zh: '均线配色', en: 'MA palette' }, default: [] },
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
    { type: 'hover', label: { zh: '悬停蜡烛', en: 'Candle hover' }, payload: '{ category, open, high, low, close }' },
    { type: 'click', label: { zh: '点击蜡烛', en: 'Candle click' }, payload: '{ category, open, high, low, close }' },
    { type: 'selection', label: { zh: '选中时间', en: 'Time selection' }, payload: '{ category }' },
  ],
  sample: () => ({
    // 30 consecutive trading sessions (weekdays) so MA5/MA10 span most of the plot.
    rows: [
      { trade_date: '2026-10-26', open: 310.8, high: 315.2, low: 309.4, close: 313.6 },
      { trade_date: '2026-10-27', open: 313.9, high: 317.8, low: 312.6, close: 316.2 },
      { trade_date: '2026-10-28', open: 316.6, high: 317.2, low: 311.5, close: 312.4 },
      { trade_date: '2026-10-29', open: 312.0, high: 318.6, low: 311.8, close: 317.8 },
      { trade_date: '2026-10-30', open: 318.1, high: 322.4, low: 317.2, close: 321.5 },
      { trade_date: '2026-11-02', open: 321.9, high: 322.6, low: 317.8, close: 318.9 },
      { trade_date: '2026-11-03', open: 318.4, high: 324.2, low: 318.1, close: 323.4 },
      { trade_date: '2026-11-04', open: 323.8, high: 327.9, low: 322.7, close: 327.1 },
      { trade_date: '2026-11-05', open: 327.4, high: 328.1, low: 323.6, close: 324.2 },
      { trade_date: '2026-11-06', open: 324.0, high: 330.2, low: 323.8, close: 329.6 },
      { trade_date: '2026-11-09', open: 330.1, high: 334.0, low: 329.2, close: 333.2 },
      { trade_date: '2026-11-10', open: 333.5, high: 334.1, low: 329.8, close: 330.5 },
      { trade_date: '2026-11-11', open: 330.2, high: 330.8, low: 325.9, close: 326.8 },
      { trade_date: '2026-11-12', open: 326.4, high: 332.1, low: 326.2, close: 331.4 },
      { trade_date: '2026-11-13', open: 331.8, high: 336.5, low: 331.0, close: 335.9 },
      { trade_date: '2026-11-16', open: 336.2, high: 336.6, low: 331.9, close: 332.7 },
      { trade_date: '2026-11-17', open: 332.3, high: 332.9, low: 327.6, close: 328.4 },
      { trade_date: '2026-11-18', open: 328.0, high: 334.5, low: 327.8, close: 333.8 },
      { trade_date: '2026-11-19', open: 334.2, high: 338.9, low: 333.6, close: 338.2 },
      { trade_date: '2026-11-20', open: 338.6, high: 343.2, low: 338.0, close: 342.6 },
      { trade_date: '2026-11-23', open: 342.9, high: 343.4, low: 338.4, close: 339.1 },
      { trade_date: '2026-11-24', open: 338.8, high: 339.5, low: 334.7, close: 335.4 },
      { trade_date: '2026-11-25', open: 335.0, high: 341.3, low: 334.8, close: 340.7 },
      { trade_date: '2026-11-26', open: 341.1, high: 345.8, low: 340.5, close: 345.2 },
      { trade_date: '2026-11-27', open: 345.5, high: 346.0, low: 341.6, close: 342.3 },
      { trade_date: '2026-11-30', open: 342.0, high: 347.4, low: 341.8, close: 346.8 },
      { trade_date: '2026-12-01', open: 347.2, high: 351.9, low: 346.6, close: 351.2 },
      { trade_date: '2026-12-02', open: 351.5, high: 352.0, low: 346.9, close: 347.6 },
      { trade_date: '2026-12-03', open: 347.2, high: 347.9, low: 343.1, close: 343.9 },
      { trade_date: '2026-12-04', open: 343.5, high: 349.1, low: 343.2, close: 348.5 },
    ],
    mapping: { category: 'trade_date', value: 'close' },
  }),
  prepare: prepareCandles,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    if (width <= 0 || height <= 0) return null
    const showMA = config['showMA'] !== false
    const upColor = typeof config['upColor'] === 'string' && config['upColor'] !== '#f86b12' ? config['upColor'] : CHART_COLORS.orange
    const downColor = typeof config['downColor'] === 'string' && config['downColor'] !== '#00c653' ? config['downColor'] : CHART_COLORS.green
    const format = (value: number): string => style['valueFormat'] === 'plain' ? String(value) : formatNumber(value)
    const filterSeries = typeof filter['series'] === 'string' ? String(filter['series']) : ''
    const filterCategory = typeof filter['category'] === 'string' ? String(filter['category']) : ''
    const focusKey = hoverKey
      ?? (filterSeries !== '' ? filterSeries : filterCategory !== '' ? `c:${filterCategory}` : null)
    const dim = (key: string): number => (focusKey === null ? 1 : key === focusKey ? 1 : 0.35)
    if (data.candles.length === 0) {
      return (
        <svg width={width} height={height} role="img">
          <rect x={0} y={0} width={width} height={height} rx={8} fill={THEME.card} />
          <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={12} textAnchor="middle">暂无数据</text>
        </svg>
      )
    }
    const padL = 7
    const padR = 56
    const padT = showMA && data.ma.length > 0 ? 21 : 14
    const padB = 21
    const plotW = Math.max(10, width - padL - padR)
    const plotH = Math.max(10, height - padT - padB)
    const span = Math.max(1e-9, data.max - data.min)
    const lo = data.min - span * 0.06
    const hi = data.max + span * 0.06
    const yOf = (price: number): number => padT + plotH - ((price - lo) / (hi - lo)) * plotH
    const band = plotW / Math.max(1, data.candles.length)
    const bodyW = Math.max(1.5, Math.min(18, band * 0.62))
    const ticks = [0, 1, 2, 3, 4].map(step => lo + ((hi - lo) * step) / 4)
    const labels = dateTicks(data.candles, padL, band, width)
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <style>{TIP_STYLE}</style>
        {ticks.map(tick => (
          <g key={tick} pointerEvents="none">
            <line x1={padL} y1={yOf(tick)} x2={padL + plotW} y2={yOf(tick)} stroke={THEME.grid} strokeWidth={1} strokeDasharray={GRID_DASH} />
            <text
              x={padL + plotW + 6}
              y={Math.max(9, Math.min(yOf(tick) + 3, height - 2))}
              fill={THEME.textDim}
              fontSize={fitFontSize(format(tick), Math.max(10, width - padL - plotW - 8), 10)}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {format(tick)}
            </text>
          </g>
        ))}
        {data.candles.map((candle, index) => {
          const cx = padL + band * (index + 0.5)
          const up = candle.close >= candle.open
          const color = up ? upColor : downColor
          const bodyTop = yOf(Math.max(candle.open, candle.close))
          const bodyH = Math.max(1, Math.abs(yOf(candle.open) - yOf(candle.close)))
          const key = `c:${candle.time}`
          const timeText = truncateToWidth(candle.time, Math.max(24, width - 24), 10)
          const rows = [`开 ${format(candle.open)}`, `高 ${format(candle.high)}`, `低 ${format(candle.low)}`, `收 ${format(candle.close)}`]
          const tipW = Math.min(
            Math.max(56, Math.max(textWidth(timeText, 10), ...rows.map(row => textWidth(row, 10))) + 16),
            Math.max(50, width - 4),
          )
          const tipH = Math.min(68, Math.max(28, height - 8))
          const rowGap = Math.max(8, Math.min(12, (tipH - 18) / rows.length))
          const tipX = Math.max(2, Math.min(width - tipW - 2, cx - tipW / 2))
          const tipY = Math.max(2, Math.min(height - tipH - 2, yOf(candle.high) - tipH - 8))
          return (
            <g
              key={`${candle.time}-${index}`}
              className="zx-cdl-g"
              data-key={key}
              opacity={dim(key)}
              onMouseEnter={() => {
                setHoverKey(key)
                emit('hover', { category: candle.time, open: candle.open, high: candle.high, low: candle.low, close: candle.close })
              }}
              onMouseLeave={() => {
                setHoverKey(null)
                emit('hover', { category: null })
              }}
            >
              <rect
                x={cx - band / 2}
                y={padT}
                width={band}
                height={plotH}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  emit('click', { category: candle.time, open: candle.open, high: candle.high, low: candle.low, close: candle.close })
                  emit('selection', { category: candle.time })
                }}
              />
              <line x1={cx} y1={yOf(candle.high)} x2={cx} y2={yOf(candle.low)} stroke={color} strokeWidth={1.5} />
              <rect x={cx - bodyW / 2} y={bodyTop} width={bodyW} height={bodyH} rx={1} fill={color} opacity={0.95} pointerEvents="none" />
              <g className="zx-cdl-tip" pointerEvents="none">
                <rect x={tipX} y={tipY} width={tipW} height={tipH} rx={6} fill={THEME.card} stroke={THEME.cardBorder} strokeWidth={1} />
                <text x={tipX + 8} y={tipY + 13} fill={THEME.title} fontSize={10}>
                  {truncateToWidth(candle.time, Math.max(24, tipW - 16), 10)}
                </text>
                {rows.map((row, ri) => (
                  <text
                    key={row}
                    x={tipX + 8}
                    y={tipY + 13 + (ri + 1) * rowGap}
                    fill={ri === 3 ? (up ? upColor : downColor) : THEME.text}
                    fontSize={fitFontSize(row, Math.max(16, tipW - 16), 10)}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {row}
                  </text>
                ))}
              </g>
            </g>
          )
        })}
        {labels.map(tick => (
          <g key={tick.full} pointerEvents="none">
            <text x={tick.x} y={padT + plotH + 15} fill={THEME.textDim} fontSize={10} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>{tick.label}</text>
            <title>{tick.full}</title>
          </g>
        ))}
        {showMA && data.ma.map((line, index) => {
          const points = line.values
            .map((value, i) => value === null ? null : `${(padL + band * (i + 0.5)).toFixed(1)},${yOf(value).toFixed(1)}`)
            .filter((point): point is string => point !== null)
          if (points.length < 2) return null
          return (
            <g key={line.period} data-key={`MA${line.period}`} opacity={dim(`MA${line.period}`)} pointerEvents="none">
              <polyline points={points.join(' ')} fill="none" stroke={colorAt(index, style)} strokeWidth={1.6} opacity={0.9} />
            </g>
          )
        })}
        {showMA && (
          <g>
            {data.ma.map((line, index) => {
              const key = `MA${line.period}`
              const x = 7 + index * 56
              if (x + 50 > width) return null
              const on = focusKey === key
              return (
                <g
                  key={line.period}
                  data-legend-key={key}
                  transform={`translate(${x}, 3)`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => {
                    setHoverKey(key)
                    emit('hover', { category: null, series: key })
                  }}
                  onMouseLeave={() => {
                    setHoverKey(null)
                    emit('hover', { category: null, series: null })
                  }}
                >
                  <rect x={0} y={1} width={8} height={8} rx={2} fill={colorAt(index, style)} />
                  <text
                    x={12}
                    y={9}
                    fill={on ? THEME.title : THEME.textDim}
                    fontSize={10}
                    fontWeight={on ? 700 : 400}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {key}
                  </text>
                </g>
              )
            })}
          </g>
        )}
        {(filterSeries !== '' || filterCategory !== '') && (() => {
          const chipW = Math.min(122, Math.max(40, width - 4))
          const chipX = Math.max(2, width - chipW - 2)
          return (
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setHoverKey(null)
                clearFilter()
              }}
            >
              <rect x={chipX} y={4} width={chipW} height={20} rx={10} fill={THEME.card} stroke={THEME.cardBorder} />
              <text x={chipX + chipW / 2} y={18} fill={THEME.text} fontSize={10} textAnchor="middle">
                {truncateToWidth('清除筛选 ×', chipW - 12, 10)}
              </text>
            </g>
          )
        })()}
      </svg>
    )
  },
})
