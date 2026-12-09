import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, colorAt, formatNumber, scaleLinear, seededRandom, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS, GRID_DASH, LegendRow, Tip, itemClass, levels5, axisLabel, pctText, textBox } from './parts'
import type { LegendEntry } from './parts'
import { prepareScatter } from './scatter'
import type { ScatterData, ScatterPoint } from './scatter'

/** Stable FNV-style hash so ripple phases repeat identically on every render. */
function textHash(text: string): number {
  let acc = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    acc = ((acc ^ text.charCodeAt(i)) * 16777619) >>> 0
  }
  return acc || 1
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

function EffectScatterSvg({ data, config, style, width, height, thumbnail, emit, filter, clearFilter }: ComponentRenderProps<ScatterData>): ReactElement {
  const [hover, setHover] = useState<ScatterHover | null>(null)
  const mode = config['mode'] === 'bubble' ? 'bubble' : 'scatter'
  const showGrid = config['showGrid'] !== false
  const dur = typeof config['rippleDuration'] === 'number'
    ? Math.min(6, Math.max(0.8, config['rippleDuration']))
    : 2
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
  const padL = thumbnail ? 18 : Math.round(Math.min(44, Math.max(yLabelW + 10, 18), Math.max(18, width * 0.35)))
  const padR = thumbnail ? 18 : Math.round(Math.min(14, Math.max(6, width * 0.05)))
  const legendStep = width / Math.max(1, data.seriesNames.length)
  const showLegend = !thumbnail && data.seriesNames.length > 0 && legendStep >= 24
  const legendTwoLine = showLegend && height >= 110 && legendStep >= 40
  const legendH = showLegend ? (legendTwoLine ? 26 : 14) : 0
  const padT = thumbnail ? 18 : (showLegend ? legendH + 7 : 0) + Math.min(10, Math.round(height * 0.12))
  const padB = thumbnail ? 18 : Math.max(18, Math.min(xLabel !== '' ? 32 : 22, Math.round(height * 0.3)))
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
      {data.points.map((p, i) => {
        const r = radiusOf(p)
        // Points and their ripples stay inside the plot grid: centers clamp to a
        // margin that reserves the full 3x ripple where the grid has room (never
        // less than the core radius), and the ripple max radius never exceeds the
        // remaining clearance.
        const marginX = Math.max(r, Math.min(r * 3, plotW * 0.3))
        const marginY = Math.max(r, Math.min(r * 3, plotH * 0.3))
        const cx = clamp(xAt(p), gx0 + marginX, gx1 - marginX)
        const cy = clamp(yAt(p), gy0 + marginY, gy1 - marginY)
        const clear = Math.min(cx - gx0, gx1 - cx, cy - gy0, gy1 - cy)
        const rippleMax = Math.min(r * 3, clear)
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
            {[0, 1].map(wave => (
              <circle
                key={`wave-${wave}`}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={colorOf(p)}
                strokeWidth={1.4}
                pointerEvents="none"
              >
                <animate
                  attributeName="r"
                  values={`${r};${rippleMax}`}
                  dur={`${dur}s`}
                  begin={`${seededRandom(textHash(`${p.label}:${p.series}:${i}`))() * dur + (wave * dur) / 2}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.7;0"
                  dur={`${dur}s`}
                  begin={`${seededRandom(textHash(`${p.label}:${p.series}:${i}`))() * dur + (wave * dur) / 2}s`}
                  repeatCount="indefinite"
                />
              </circle>
            ))}
            <circle cx={cx} cy={cy} r={r} fill={colorOf(p)} opacity={0.9} style={{ cursor: 'pointer' }} />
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

export const effectScatterChart = defineComponent<ScatterData>({
  id: 'chart.effect-scatter',
  kind: 'chart',
  source: 'self',
  name: { zh: '涟漪散点图', en: 'Ripple scatter chart' },
  description: {
    zh: '散点图外圈带脉冲涟漪动画（SVG animate 自清理），按系列分色，点击选中数据点。',
    en: 'Scatter chart with self-cleaning SVG ripple pulses around each point, series coloring and point selection.',
  },
  keywords: ['effect', 'ripple', 'scatter', 'pulse', '涟漪', '脉冲', '散点'],
  version: '1.0.0',
  variants: [
    { zh: '涟漪散点', en: 'Ripple scatter' },
    { zh: '涟漪气泡', en: 'Ripple bubble' },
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
      showGrid: { type: 'boolean', title: { zh: '显示网格线', en: 'Show grid' }, default: true },
      rippleDuration: {
        type: 'number',
        title: { zh: '涟漪周期', en: 'Ripple duration' },
        description: { zh: '单次涟漪动画时长（秒）', en: 'Seconds per ripple pulse' },
        default: 2,
        min: 0.8,
        max: 6,
        step: 0.2,
      },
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
  ],
  sample: () => ({
    rows: [
      { city: '北京', visits: 860, conv: 6.8, orders: 58, region: '华北' },
      { city: '上海', visits: 920, conv: 7.4, orders: 68, region: '华东' },
      { city: '广州', visits: 640, conv: 5.9, orders: 38, region: '华南' },
      { city: '深圳', visits: 780, conv: 7.1, orders: 55, region: '华南' },
      { city: '杭州', visits: 520, conv: 6.2, orders: 32, region: '华东' },
      { city: '成都', visits: 460, conv: 5.4, orders: 25, region: '西南' },
      { city: '武汉', visits: 380, conv: 5.1, orders: 19, region: '华中' },
    ],
    mapping: { x: 'visits', y: 'conv', size: 'orders', label: 'city', series: 'region' },
  }),
  prepare: prepareScatter,
  render: props => <EffectScatterSvg {...props} />,
})
