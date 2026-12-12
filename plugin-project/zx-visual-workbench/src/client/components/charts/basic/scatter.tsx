import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, scaleLinear, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS, GRID_DASH, LegendRow, Tip, itemClass, levels5, axisLabel, pctText, textBox } from './parts'
import type { LegendEntry } from './parts'

export interface ScatterPoint {
  x: number
  y: number
  size: number
  label: string
  series: string
}

export interface ScatterTrend {
  slope: number
  intercept: number
}

export interface ScatterData {
  points: ScatterPoint[]
  xField?: string
  yField?: string
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  sizeMin: number
  sizeMax: number
  seriesNames: string[]
  trend: ScatterTrend | null
}

/** Deterministic least-squares fit `y = slope * x + intercept`; null when underdetermined. */
export function leastSquares(points: ScatterPoint[]): ScatterTrend | null {
  if (points.length < 2) return null
  const n = points.length
  const mx = points.reduce((acc, p) => acc + p.x, 0) / n
  const my = points.reduce((acc, p) => acc + p.y, 0) / n
  let num = 0
  let den = 0
  for (const p of points) {
    num += (p.x - mx) * (p.y - my)
    den += (p.x - mx) * (p.x - mx)
  }
  if (den === 0) return null
  const slope = num / den
  return { slope, intercept: my - slope * mx }
}

/** Liang-Barsky clip of a segment to a rect; null when the segment misses the rect. */
export function clipSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  xmin: number,
  ymin: number,
  xmax: number,
  ymax: number,
): [number, number, number, number] | null {
  const dx = x2 - x1
  const dy = y2 - y1
  const p = [-dx, dx, -dy, dy]
  const q = [x1 - xmin, xmax - x1, y1 - ymin, ymax - y1]
  let t0 = 0
  let t1 = 1
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return null
      continue
    }
    const r = q[i] / p[i]
    if (p[i] < 0) {
      if (r > t1) return null
      if (r > t0) t0 = r
    } else {
      if (r < t0) return null
      if (r < t1) t1 = r
    }
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy]
}

export function prepareScatter(bound: BoundData, config: Record<string, unknown>): ScatterData {
  const xField = bound.mapping.x
  const yField = bound.mapping.y
  const sizeField = bound.mapping.size
  const labelField = bound.mapping.label
  const seriesField = bound.mapping.series
  const points: ScatterPoint[] = []
  bound.rows.forEach(entry => {
    const x = typeof xField === 'string' && entry[xField] != null && String(entry[xField]).trim() ? Number(entry[xField]) : NaN
    const y = typeof yField === 'string' && entry[yField] != null && String(entry[yField]).trim() ? Number(entry[yField]) : NaN
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const size = typeof sizeField === 'string' ? Number(entry[sizeField]) : NaN
    points.push({
      x,
      y,
      size: Number.isFinite(size) ? size : 1,
      label: typeof labelField === 'string' ? String(entry[labelField] ?? '') : '',
      series: typeof seriesField === 'string' ? String(entry[seriesField] ?? '') : '',
    })
  })
  const xs = points.map(p => p.x)
  const ys = points.map(p => p.y)
  const sizes = points.map(p => p.size)
  const seriesNames = [...new Set(points.map(p => p.series))].filter(name => name !== '')
  return {
    points,
    ...(typeof xField === 'string' ? { xField } : {}),
    ...(typeof yField === 'string' ? { yField } : {}),
    xMin: xs.length > 0 ? Math.min(...xs) : 0,
    xMax: xs.length > 0 ? Math.max(...xs) : 1,
    yMin: ys.length > 0 ? Math.min(...ys) : 0,
    yMax: ys.length > 0 ? Math.max(...ys) : 1,
    sizeMin: sizes.length > 0 ? Math.min(...sizes) : 0,
    sizeMax: sizes.length > 0 ? Math.max(...sizes) : 1,
    seriesNames,
    trend: config['showTrend'] === true ? leastSquares(points) : null,
  }
}

interface PointTip {
  x: number
  y: number
  name: string
  value: string
  pct: string
}

interface ScatterHover {
  key: string
  tip: PointTip | null
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

function ScatterSvg({ data, config, style, width, height, emit, filter, clearFilter }: ComponentRenderProps<ScatterData>): ReactElement {
  const [hover, setHover] = useState<ScatterHover | null>(null)
  const mode = config['mode'] === 'bubble' ? 'bubble' : 'scatter'
  const showTrend = config['showTrend'] === true
  const showGrid = config['showGrid'] !== false
  const xLabel = typeof config['xLabel'] === 'string' ? config['xLabel'] : ''
  const yLabel = typeof config['yLabel'] === 'string' ? config['yLabel'] : ''
  const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
  const filterValues = Object.values(filter)
    .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number')
    .map(String)
  const offOf = (names: string[]): boolean =>
    filterValues.length > 0 && !names.some(name => filterValues.includes(name))
  if (data.points.length === 0) {
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <rect x={0} y={0} width={width} height={height} fill={THEME.card} rx={8} />
        <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={13} textAnchor="middle">暂无数据</text>
      </svg>
    )
  }
  let xMin = data.xMin
  let xMax = data.xMax
  let yMin = data.yMin
  let yMax = data.yMax
  if (!(xMax > xMin)) {
    xMin -= 1
    xMax += 1
  }
  if (!(yMax > yMin)) {
    yMin -= 1
    yMax += 1
  }
  const xLevels = levels5(xMin, xMax)
  const yLevels = levels5(yMin, yMax)
  const xStep = (xMax - xMin) / 4
  const yStep = (yMax - yMin) / 4
  const yLabelW = Math.max(...yLevels.map(tick => textWidth(axisLabel(tick, yStep), 10)))
  const padL = Math.round(Math.min(44, Math.max(yLabelW + 10, 18), Math.max(18, width * 0.35)))
  const padR = Math.round(Math.min(14, Math.max(6, width * 0.05)))
  const legendStep = width / Math.max(1, data.seriesNames.length)
  const showLegend = data.seriesNames.length > 0 && legendStep >= 24
  const legendTwoLine = showLegend && height >= 110 && legendStep >= 40
  const legendH = showLegend ? (legendTwoLine ? 26 : 14) : 0
  const padT = (showLegend ? legendH + 7 : 0) + Math.min(10, Math.round(height * 0.12))
  const padB = Math.max(18, Math.min(xLabel !== '' ? 32 : 22, Math.round(height * 0.3)))
  const plotW = Math.max(10, width - padL - padR)
  const plotH = Math.max(10, height - padT - padB)
  const gx0 = padL
  const gx1 = padL + plotW
  const gy0 = padT
  const gy1 = padT + plotH
  const xScale = scaleLinear(xMin, xMax, plotW)
  const yScale = scaleLinear(yMin, yMax, plotH)
  const xAt = (p: ScatterPoint): number => gx0 + xScale(p.x)
  const yAt = (p: ScatterPoint): number => gy1 - yScale(p.y)
  const colorOf = (p: ScatterPoint): string =>
    data.seriesNames.length > 0 ? colorAt(Math.max(0, data.seriesNames.indexOf(p.series)), style) : accent
  const sizeTotal = data.points.reduce((acc, p) => acc + p.size, 0)
  const legendEntries: LegendEntry[] = data.seriesNames.map((name, si) => {
    let value = 0
    for (const p of data.points) if (p.series === name) value += p.size
    return {
      key: name,
      label: name,
      color: colorAt(si, style),
      value: formatNumber(value),
      pct: pctText(value, sizeTotal),
    }
  })
  const radiusOf = (p: ScatterPoint): number => {
    const base = mode !== 'bubble'
      ? 5
      : (() => {
        const t = data.sizeMax > data.sizeMin ? (p.size - data.sizeMin) / (data.sizeMax - data.sizeMin) : 0.5
        return 4 + Math.sqrt(Math.max(0, Math.min(1, t))) * 12
      })()
    return Math.max(1, Math.min(base, plotW / 2, plotH / 2))
  }
  let trend: [number, number, number, number] | null = null
  if (showTrend && data.trend) {
    const y1 = data.trend.slope * xMin + data.trend.intercept
    const y2 = data.trend.slope * xMax + data.trend.intercept
    trend = clipSegment(gx0, gy1 - yScale(y1), gx1, gy1 - yScale(y2), gx0, gy0, gx1, gy1)
  }
  const hoverKey = hover?.key ?? null
  return (
    <svg
      width={width}
      height={height}
      role="img"
      className={hoverKey !== null ? 'zx-viz zx-dim' : 'zx-viz'}
      style={{ display: 'block', overflow: 'visible' }}
      onMouseLeave={() => setHover(null)}
    >
      <style>{CHART_CSS}</style>
      <rect className="zx-plot" x={gx0} y={gy0} width={plotW} height={plotH} fill="none" pointerEvents="none" />
      {showGrid && (
        <g>
          {xLevels.map((tick, i) => (
            <line
              key={`vx-${tick}`}
              className="zx-grid"
              x1={gx0 + xScale(tick)}
              y1={gy0}
              x2={gx0 + xScale(tick)}
              y2={gy1}
              stroke={THEME.grid}
              strokeWidth={1}
              strokeDasharray={i === 0 ? undefined : GRID_DASH}
            />
          ))}
          {yLevels.map((tick, i) => (
            <line
              key={`hy-${tick}`}
              className="zx-grid"
              x1={gx0}
              y1={gy1 - yScale(tick)}
              x2={gx1}
              y2={gy1 - yScale(tick)}
              stroke={THEME.grid}
              strokeWidth={1}
              strokeDasharray={i === 0 ? undefined : GRID_DASH}
            />
          ))}
        </g>
      )}
      {xLevels.map(tick => {
        const tickLabel = axisLabel(tick, xStep)
        const half = textWidth(tickLabel, 10) / 2
        return (
          <text
            key={`tx-${tick}`}
            className="zx-num"
            x={Math.max(half + 2, Math.min(gx0 + xScale(tick), width - half - 2))}
            y={gy1 + 14}
            fill={THEME.textDim}
            fontSize={10}
            textAnchor="middle"
          >
            {tickLabel}
          </text>
        )
      })}
      {yLevels.map(tick => (
        <text
          key={`ty-${tick}`}
          className="zx-num"
          x={gx0 - 6}
          y={Math.max(9, Math.min(gy1 - yScale(tick) + 3, height - 2))}
          fill={THEME.textDim}
          fontSize={10}
          textAnchor="end"
        >
          {axisLabel(tick, yStep)}
        </text>
      ))}
      {trend && (
        <line
          x1={trend[0]}
          y1={trend[1]}
          x2={trend[2]}
          y2={trend[3]}
          stroke={accent}
          strokeWidth={1.6}
          strokeDasharray="5 4"
          opacity={0.9}
        />
      )}
      {data.points.map((p, i) => {
        const r = radiusOf(p)
        const cx = clamp(xAt(p), gx0 + r, gx1 - r)
        const cy = clamp(yAt(p), gy0 + r, gy1 - r)
        const key = p.series
        const tip: PointTip = {
          x: cx,
          y: cy,
          name: p.label !== '' ? p.label : formatNumber(p.x),
          value: formatNumber(p.y),
          pct: pctText(p.size, sizeTotal),
        }
        return (
          <g
            key={`pt-${p.label}-${i}`}
            className={itemClass(hoverKey !== null && hoverKey === key, offOf([p.label, p.series]))}
            onMouseEnter={() => {
              setHover({ key, tip })
              emit('hover', { label: p.label, x: p.x, y: p.y, series: p.series })
            }}
            onClick={() => {
              emit('click', { x: p.x, y: p.y, label: p.label, series: p.series })
              emit('selection', { label: p.label })
            }}
          >
            <circle cx={cx} cy={cy} r={r} fill={colorOf(p)} opacity={0.82} style={{ cursor: 'pointer' }} />
            {p.label !== '' && data.points.length <= 40 && (() => {
              const text = truncateToWidth(p.label, Math.min(84, plotW - 4), 9)
              const half = textWidth(text, 9) / 2
              const lx = clamp(cx, gx0 + half + 1, gx1 - half - 1)
              const fits = (at: number): boolean => {
                const box = textBox(lx, at, text, 9, 'middle')
                return box.y0 >= gy0 && box.y1 <= gy1
              }
              const mid = clamp(cy, gy0 + 7.65, gy1 - 2.7)
              const ly = fits(cy - r - 5) ? cy - r - 5 : fits(cy + r + 12) ? cy + r + 12 : fits(mid) ? mid : null
              return ly === null
                ? null
                : (
                  <text
                    className="zx-point-label"
                    x={lx}
                    y={ly}
                    fill={THEME.text}
                    fontSize={9}
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {text}
                  </text>
                )
            })()}
          </g>
        )
      })}
      {showLegend && (
        <LegendRow
          entries={legendEntries}
          x={0}
          y={7}
          width={width}
          twoLine={legendTwoLine}
          hoverKey={hoverKey}
          offOf={key => offOf([key])}
          onHover={key => setHover(key === null ? null : { key, tip: null })}
          onSelect={key => emit('selection', { label: key })}
        />
      )}
      {hover?.tip != null && (
        <Tip x={hover.tip.x} y={hover.tip.y} width={width} height={height} name={hover.tip.name} value={hover.tip.value} pct={hover.tip.pct} />
      )}
      {xLabel !== '' && (
        <text x={gx0 + plotW / 2} y={height - 4} fill={THEME.text} fontSize={11} textAnchor="middle">{truncateToWidth(xLabel, width - 8, 11)}</text>
      )}
      {yLabel !== '' && (
        <text
          transform={`translate(12 ${gy0 + plotH / 2}) rotate(-90)`}
          fill={THEME.text}
          fontSize={11}
          textAnchor="middle"
        >
          {truncateToWidth(yLabel, height - 8, 11)}
        </text>
      )}
      {filterValues.length > 0 && (
        <text
          x={width - 6}
          y={12}
          fill={THEME.accent}
          fontSize={10}
          textAnchor="end"
          style={{ cursor: 'pointer' }}
          onClick={clearFilter}
        >
          ✕ 清除筛选
        </text>
      )}
    </svg>
  )
}

export const scatterChart = defineComponent<ScatterData>({
  id: 'chart.scatter',
  kind: 'chart',
  source: 'self',
  name: { zh: '散点图', en: 'Scatter chart' },
  description: {
    zh: '散点图与气泡图，可按系列分色、按数值映射气泡大小，可叠加确定性最小二乘趋势线。',
    en: 'Scatter and bubble chart with series coloring, size-mapped bubbles, and an optional least-squares trend line.',
  },
  keywords: ['scatter', 'bubble', 'correlation', '散点', '气泡', '相关性'],
  version: '1.0.0',
  variants: [
    { zh: '散点图', en: 'Scatter' },
    { zh: '气泡图', en: 'Bubble' },
    { zh: '趋势线', en: 'Trend line' },
  ],
  fields: [
    { key: 'x', label: { zh: 'X 轴数值', en: 'X value' }, role: 'value', required: true },
    { key: 'y', label: { zh: 'Y 轴数值', en: 'Y value' }, role: 'value', required: true },
    { key: 'size', label: { zh: '大小数值', en: 'Size value' }, role: 'size', required: false },
    { key: 'series', label: { zh: '系列字段', en: 'Series field' }, role: 'series', required: false },
    { key: 'label', label: { zh: '标签字段', en: 'Label field' }, role: 'label', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '展示形式', en: 'Mode' },
        default: 'scatter',
        options: [
          { value: 'scatter', label: { zh: '散点图', en: 'Scatter' } },
          { value: 'bubble', label: { zh: '气泡图', en: 'Bubble' } },
        ],
      },
      showTrend: { type: 'boolean', title: { zh: '显示趋势线', en: 'Show trend line' }, default: false },
      brush: { type: 'boolean', title: { zh: '框选联动', en: 'Brush linking' }, default: false,
        labels: { true: { zh: '开启', en: 'On' }, false: { zh: '关闭', en: 'Off' } } },
      showGrid: { type: 'boolean', title: { zh: '显示网格线', en: 'Show grid' }, default: true },
      xLabel: { type: 'string', title: { zh: 'X 轴标题', en: 'X axis label' }, default: '', maxLength: 24 },
      yLabel: { type: 'string', title: { zh: 'Y 轴标题', en: 'Y axis label' }, default: '', maxLength: 24 },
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
    { type: 'hover', label: { zh: '悬浮数据点', en: 'Point hover' }, payload: '{ label, x, y, series }' },
    { type: 'click', label: { zh: '点击数据点', en: 'Point click' }, payload: '{ x, y, label, series }' },
    { type: 'selection', label: { zh: '选中数据点', en: 'Point selection' }, payload: '{ label }' },
    { type: 'filter', label: { zh: '框选标签', en: 'Brushed labels' }, payload: '{ categories, labels, selected }' },
  ],
  sample: () => ({
    rows: [
      { team: '平台组', hours: 42, output: 88, headcount: 12, center: '技术中心' },
      { team: '算法组', hours: 38, output: 92, headcount: 8, center: '技术中心' },
      { team: '前端组', hours: 45, output: 79, headcount: 10, center: '技术中心' },
      { team: '数据组', hours: 36, output: 84, headcount: 7, center: '技术中心' },
      { team: '实施组', hours: 52, output: 71, headcount: 15, center: '交付中心' },
      { team: '测试组', hours: 40, output: 76, headcount: 11, center: '交付中心' },
      { team: '运维组', hours: 48, output: 68, headcount: 9, center: '交付中心' },
      { team: '咨询组', hours: 33, output: 81, headcount: 6, center: '交付中心' },
    ],
    mapping: { x: 'hours', y: 'output', size: 'headcount', label: 'team', series: 'center' },
  }),
  prepare: prepareScatter,
  render: props => <ScatterSvg {...props} />,
})
