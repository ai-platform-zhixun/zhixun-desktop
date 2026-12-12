import { useState } from 'react'
import type { ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { ComponentRenderProps } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, arcPath, colorAt, formatNumber, polar, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS, LegendColumn, Tip, itemClass, pctText } from './parts'
import type { LegendEntry } from './parts'
import { EChartsPieLayer } from './echartsPie'
import type { PieLayerRing } from './echartsPie'

interface PieSlice {
  name: string
  value: number
  ratio: number
}

interface PieRing {
  slices: PieSlice[]
}

interface PieData {
  slices: PieSlice[]
  /** Outer ring then inner ring for the nested-donut mode. */
  rings: PieRing[]
  total: number
}

/** Inner ring: hierarchy split on `/` when present, otherwise top-3 plus others. */
function buildRings(slices: PieSlice[]): PieRing[] {
  const total = slices.reduce((acc, s) => acc + s.value, 0)
  const hierarchical = slices.some(s => s.name.includes('/'))
  if (hierarchical) {
    const groups = new Map<string, number>()
    for (const slice of slices) {
      const group = slice.name.split('/')[0] ?? slice.name
      groups.set(group, (groups.get(group) ?? 0) + slice.value)
    }
    return [
      { slices },
      {
        slices: [...groups.entries()].map(([name, value]) => ({
          name,
          value,
          ratio: total > 0 ? value / total : 0,
        })),
      },
    ]
  }
  const sorted = [...slices].sort((a, b) => b.value - a.value)
  const head = sorted.slice(0, 3).map(s => ({ ...s }))
  const restValue = sorted.slice(3).reduce((acc, s) => acc + s.value, 0)
  const rest = restValue > 0
    ? [{ name: '其他', value: restValue, ratio: total > 0 ? restValue / total : 0 }]
    : []
  return [{ slices }, { slices: [...head, ...rest] }]
}

function preparePie(bound: BoundData, _config: Record<string, unknown>): PieData {
  const categoryField = bound.mapping.category
  const valueField = bound.mapping.value
  const totals = new Map<string, number>()
  const order: string[] = []
  bound.rows.forEach((entry, i) => {
    const name = typeof categoryField === 'string'
      ? String(entry[categoryField] ?? '')
      : String(i + 1)
    if (!totals.has(name)) order.push(name)
    const raw = typeof valueField === 'string' ? Number(entry[valueField]) : 0
    const value = Number.isFinite(raw) ? raw : 0
    totals.set(name, (totals.get(name) ?? 0) + value)
  })
  const total = order.reduce((acc, name) => acc + Math.max(0, totals.get(name) ?? 0), 0)
  const slices = order.map(name => {
    const value = Math.max(0, totals.get(name) ?? 0)
    return { name, value, ratio: total > 0 ? value / total : 0 }
  })
  return { slices, rings: buildRings(slices), total }
}

interface SliceTip {
  x: number
  y: number
  name: string
  value: string
  pct: string
}

interface PieHover {
  key: string
  tip: SliceTip | null
}

function roundedRingPath(cx: number, cy: number, outer: number, inner: number, start: number, end: number): string {
  const sweep = end - start
  if (sweep <= 0 || sweep >= 359.99 || inner <= 0) return arcPath(cx, cy, outer, inner, start, end)
  const corner = Math.min(6, (outer - inner) / 3, inner * sweep * Math.PI / 720)
  const outerTurn = corner * 180 / (Math.PI * outer)
  const innerTurn = corner * 180 / (Math.PI * inner)
  const largeArc = sweep - 2 * outerTurn > 180 ? 1 : 0
  const largeInnerArc = sweep - 2 * innerTurn > 180 ? 1 : 0
  const point = (r: number, a: number) => polar(cx, cy, r, a).join(' ')
  return [
    `M ${point(outer - corner, start)}`,
    `Q ${point(outer, start)} ${point(outer, start + outerTurn)}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${point(outer, end - outerTurn)}`,
    `Q ${point(outer, end)} ${point(outer - corner, end)}`,
    `L ${point(inner + corner, end)}`,
    `Q ${point(inner, end)} ${point(inner, end - innerTurn)}`,
    `A ${inner} ${inner} 0 ${largeInnerArc} 0 ${point(inner, start + innerTurn)}`,
    `Q ${point(inner, start)} ${point(inner + corner, start)}`,
    'Z',
  ].join(' ')
}

function Pie({ data, config, style, width, height, emit, filter, selection, clearFilter, thumbnail }: ComponentRenderProps<PieData>): ReactElement {
  const [hover, setHover] = useState<PieHover | null>(null)
  const echarts = config['renderer'] === 'echarts' && !thumbnail
  const mode = config['mode'] ?? 'donut'
  const half = mode === 'half-donut'
  const rose = mode === 'rose'
  const rounded = mode === 'rounded-donut'
  const showLabels = config['showLabels'] !== false
  const showPercent = config['showPercent'] !== false
  const innerRatio = typeof config['innerRadius'] === 'number'
    ? Math.min(0.9, Math.max(0, config['innerRadius']))
    : 0.55
  const filterValues = Object.values(filter)
    .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number')
    .map(String)
  const offOf = (name: string): boolean => filterValues.length > 0 && !filterValues.includes(name)
  if (data.slices.length === 0 || data.total <= 0) {
    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <rect x={0} y={0} width={width} height={height} fill={THEME.card} rx={8} />
        <text x={width / 2} y={height / 2} fill={THEME.textDim} fontSize={13} textAnchor="middle">暂无数据</text>
      </svg>
    )
  }
  const showLegend = config['showLegend'] !== false && width >= 160
  const legendBelow = showLegend && width < 360 && height >= 180
  const sideLegendW = showLegend ? Math.min(250, width * 0.5, Math.max(120, width * 0.43)) : 0
  const legendW = legendBelow ? width : sideLegendW
  const legendH = legendBelow ? Math.min(124, Math.floor(height * 0.38), data.slices.length * 36 + 8) : height
  const plotWidth = legendBelow ? width : width - sideLegendW
  const plotHeight = legendBelow ? height - legendH : height
  const cx = plotWidth / 2
  const outerR = Math.max(6, Math.min(cx - 8, half ? plotHeight - 38 : plotHeight / 2 - 8))
  const cy = half ? (plotHeight + outerR - 12) / 2 : plotHeight / 2
  const nested = mode === 'nested-donut'
  const labelsInPlot = showLabels && (!showLegend || (!nested && outerR >= 150 && data.slices.length <= 6))
  const colorOf = (i: number, name: string): string => {
    if (name === '其他') return '#5a6572'
    const si = data.slices.findIndex(s => s.name === name)
    return colorAt(si >= 0 ? si : i, style)
  }
  const hoverKey = hover?.key ?? null
  const focusKey = hoverKey ?? (echarts ? selection ?? null : null)
  const legendEntries: LegendEntry[] = data.slices.map(slice => ({
    key: slice.name,
    label: slice.name,
    color: colorOf(0, slice.name),
    value: formatNumber(slice.value),
    pct: pctText(slice.value, data.total),
  }))
  const hoverSlice = (name: string, value: number, x: number, y: number) => {
    setHover({ key: name, tip: { x, y, name, value: formatNumber(value), pct: pctText(value, data.total) } })
    emit('hover', { category: name, value })
  }
  const clearHover = () => {
    setHover(null)
    emit('hover', { category: null, value: null })
  }
  const clickSlice = (name: string, value: number) => {
    emit('click', { category: name, value })
    emit('selection', { category: name })
  }
  const rings = nested ? [
    { slices: data.rings[0]?.slices ?? [], outer: outerR, inner: outerR * 0.6 },
    { slices: data.rings[1]?.slices ?? [], outer: outerR * 0.56, inner: outerR * 0.24 },
  ] : [{ slices: data.slices, outer: outerR, inner: mode === 'pie' ? 0 : outerR * (rose ? 0.25 : innerRatio) }]
  const ring = (slices: PieSlice[], rOuter: number, rInner: number, key: string): ReactElement[] => {
    let angle = half ? -90 : 0
    const visibleSlices = slices.filter(slice => slice.ratio > 0)
    const roseMaximum = rose ? visibleSlices.reduce((max, slice) => Math.max(max, slice.value), 0) : 0
    return visibleSlices.map((slice, i) => {
      const spread = rose ? 360 / visibleSlices.length : slice.ratio * (half ? 180 : 360)
      const start = angle
      const end = angle + spread
      angle = end
      const outer = rose ? Math.sqrt(rInner ** 2 + (rOuter ** 2 - rInner ** 2) * (slice.value / roseMaximum)) : rOuter
      const gap = visibleSlices.length > 1 ? Math.min(rounded ? 3 : 0.8, spread * 0.15) : 0
      const draw = rounded ? roundedRingPath : arcPath
      const [lx, ly] = polar(cx, cy, (outer + rInner) / 2, (start + end) / 2)
      return (
        <g
          key={`${key}-${slice.name}`}
          className={itemClass(hoverKey !== null && hoverKey === slice.name, offOf(slice.name))}
          onMouseEnter={echarts ? undefined : () => hoverSlice(slice.name, slice.value, lx, ly)}
          onClick={echarts ? undefined : () => clickSlice(slice.name, slice.value)}
          onDoubleClick={echarts ? undefined : () => emit('drilldown', { category: slice.name, value: slice.value })}
        >
          {!echarts && <path d={draw(cx, cy, outer, rInner, start + gap / 2, end - gap / 2)} fill={colorOf(i, slice.name)} style={{ cursor: 'pointer' }}>
            <title>{`${slice.name} · ${formatNumber(slice.value)} · ${pctText(slice.value, data.total)}`}</title>
          </path>}
          {labelsInPlot && spread > 12 && (() => {
            const arcLen = (spread * Math.PI * (outer + rInner)) / 360
            const nameText = truncateToWidth(slice.name, Math.max(10, Math.min(64, arcLen * 1.6, width - 8)), 10)
            const nameHalf = textWidth(nameText, 10) / 2
            const pctTextIn = `${(slice.ratio * 100).toFixed(0)}%`
            const pctHalf = textWidth(pctTextIn, 9) / 2
            const nameY = showPercent
              ? Math.max(9, Math.min(ly, height - 15))
              : Math.max(9, Math.min(ly + 3, height - 3))
            return (
              <g pointerEvents="none">
                <text
                  x={Math.max(nameHalf + 2, Math.min(lx, width - nameHalf - 2))}
                  y={nameY}
                  fill={THEME.title}
                  fontSize={10}
                  textAnchor="middle"
                >
                  {nameText}
                </text>
                {showPercent && (
                  <text
                    className="zx-num"
                    x={Math.max(pctHalf + 2, Math.min(lx, width - pctHalf - 2))}
                    y={Math.min(nameY + 13, height - 2)}
                    fill={THEME.textDim}
                    fontSize={9}
                    textAnchor="middle"
                  >
                    {pctTextIn}
                  </text>
                )}
              </g>
            )
          })()}
        </g>
      )
    })
  }
  const overlay = (
    <svg
      width={width}
      height={height}
      role="img"
      className={hoverKey !== null ? 'zx-viz zx-dim' : 'zx-viz'}
      style={{ display: 'block', overflow: 'visible', ...(echarts ? { position: 'absolute', inset: 0, pointerEvents: 'none' } : {}) }}
      onMouseLeave={echarts ? undefined : () => setHover(null)}
    >
      <style>{CHART_CSS}</style>
      {(!echarts || labelsInPlot) && rings.map(({ slices, outer, inner }, index) => ring(slices, outer, inner, `ring-${index}`))}
      {mode !== 'pie' && !rose && (
        <g pointerEvents="none">
          <text className="zx-num" x={cx} y={cy + 1} fill={THEME.title} fontSize={18} fontWeight={600} textAnchor="middle">
            {formatNumber(data.total)}
          </text>
          <text x={cx} y={cy + 18} fill={THEME.textDim} fontSize={10} textAnchor="middle">总计</text>
        </g>
      )}
      {hover?.tip != null && (
        <Tip x={hover.tip.x} y={hover.tip.y} width={width} height={height} name={hover.tip.name} value={hover.tip.value} pct={hover.tip.pct} />
      )}
      {filterValues.length > 0 && (
        <text
          x={width - 6}
          y={12}
          fill={THEME.accent}
          fontSize={10}
          textAnchor="end"
          style={{ cursor: 'pointer', pointerEvents: echarts ? 'auto' : undefined }}
          onClick={clearFilter}
        >
          ✕ 清除筛选
        </text>
      )}
    </svg>
  )
  const hasFocus = focusKey !== null && rings.some(({ slices }) => slices.some(slice => slice.name === focusKey))
  const layers: PieLayerRing[] = rings.map(({ slices, inner, outer }) => ({
    inner, outer,
    slices: slices.filter(slice => slice.value > 0).map(({ name, value }, index) => ({
      name, value, color: colorOf(index, name),
      opacity: offOf(name) ? 0.28 : hasFocus && focusKey !== name ? 0.35 : 1,
    })),
  }))
  return <div style={{ position: 'relative', width, height }}>
    {echarts && <EChartsPieLayer width={width} height={height} center={[cx, cy]} rings={layers} half={half} rounded={rounded} rose={rose}
      onHover={hoverSlice} onLeave={clearHover} onClick={clickSlice} onDrilldown={(name, value) => emit('drilldown', { category: name, value })} />}
    {overlay}
    {showLegend && <LegendColumn
      entries={legendEntries}
      x={legendBelow ? 0 : plotWidth}
      y={legendBelow ? plotHeight : Math.max(filterValues.length ? 18 : 0, (height - legendEntries.length * 36 - 6) / 2)}
      width={legendW}
      height={legendBelow ? legendH : Math.min(height - (filterValues.length ? 18 : 0), legendEntries.length * 36 + 6)}
      hoverKey={focusKey}
      selectedKey={selection}
      offOf={offOf}
      onHover={key => {
        setHover(key === null ? null : { key, tip: null })
        if (echarts) emit('hover', { category: key, value: data.slices.find(slice => slice.name === key)?.value ?? null })
      }}
      onSelect={key => emit('selection', { category: key })}
    />}
  </div>
}

export const pieChart = defineComponent<PieData>({
  id: 'chart.pie',
  kind: 'chart',
  source: 'self',
  name: { zh: '饼图', en: 'Pie chart' },
  description: {
    zh: '饼图，支持普通饼图、环形图与多层环形图，环形中心显示总计，点击扇区选中并可下钻。',
    en: 'Pie chart with pie, donut and nested-donut modes, donut center total, slice selection and drilldown.',
  },
  keywords: ['pie', 'donut', 'ring', 'proportion', '饼图', '环形', '占比'],
  version: '1.0.0',
  variants: [
    { zh: '普通饼图', en: 'Pie' },
    { zh: '环形图', en: 'Donut' },
    { zh: '南丁格尔玫瑰图', en: 'Nightingale rose chart' },
    { zh: '半环形图', en: 'Half donut' },
    { zh: '圆角环形图', en: 'Rounded donut' },
    { zh: '多层环形', en: 'Nested donut' },
  ],
  fields: [
    { key: 'category', label: { zh: '分类字段', en: 'Category field' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值字段', en: 'Value field' }, role: 'value', required: true },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'enum',
        title: { zh: '展示形式', en: 'Mode' },
        default: 'donut',
        options: [
          { value: 'pie', label: { zh: '普通饼图', en: 'Pie' } },
          { value: 'donut', label: { zh: '环形图', en: 'Donut' } },
          { value: 'rose', label: { zh: '南丁格尔玫瑰图', en: 'Nightingale rose chart' } },
          { value: 'half-donut', label: { zh: '半环形图', en: 'Half donut' } },
          { value: 'rounded-donut', label: { zh: '圆角环形图', en: 'Rounded donut' } },
          { value: 'nested-donut', label: { zh: '多层环形', en: 'Nested donut' } },
        ],
      },
      innerRadius: {
        type: 'number',
        title: { zh: '内半径比例', en: 'Inner radius ratio' },
        description: { zh: '环形图内半径与外半径之比', en: 'Inner radius as a fraction of the outer radius' },
        default: 0.55,
        min: 0,
        max: 0.9,
        step: 0.05,
      },
      showLegend: { type: 'boolean', title: { zh: '显示图例', en: 'Show legend' }, default: true },
      showLabels: { type: 'boolean', title: { zh: '显示扇区标签', en: 'Show slice labels' }, default: true },
      showPercent: { type: 'boolean', title: { zh: '显示百分比', en: 'Show percent' }, default: true },
      renderer: {
        type: 'enum', title: { zh: '渲染方式', en: 'Renderer' }, default: 'svg',
        options: [
          { value: 'svg', label: { zh: '原生 SVG', en: 'Native SVG' } },
          { value: 'echarts', label: { zh: 'ECharts', en: 'ECharts' } },
        ],
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '主色', en: 'Accent' }, default: THEME.accent },
      palette: { type: 'colors', title: { zh: '扇区配色', en: 'Slice palette' }, default: [] },
    },
  },
  events: [
    { type: 'hover', label: { zh: '悬浮扇区', en: 'Slice hover' }, payload: '{ category, value }' },
    { type: 'click', label: { zh: '点击扇区', en: 'Slice click' }, payload: '{ category, value }' },
    { type: 'selection', label: { zh: '选中分类', en: 'Category selection' }, payload: '{ category }' },
    { type: 'drilldown', label: { zh: '下钻分类', en: 'Category drilldown' }, payload: '{ category, value }' },
  ],
  sample: () => ({
    rows: [
      { domain: '云平台/计算', budget: 112 },
      { domain: '云平台/存储', budget: 74 },
      { domain: '数据智能/算法', budget: 88 },
      { domain: '数据智能/数据工程', budget: 54 },
      { domain: '应用研发/业务中台', budget: 70 },
      { domain: '应用研发/前端', budget: 48 },
      { domain: '信息安全/合规', budget: 45 },
      { domain: '信息安全/攻防', budget: 31 },
      { domain: '运维支持', budget: 54 },
      { domain: '其他', budget: 31 },
    ],
    mapping: { category: 'domain', value: 'budget' },
  }),
  prepare: preparePie,
  render: props => <Pie {...props} />,
})
