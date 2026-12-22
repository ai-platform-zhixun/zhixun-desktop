/**
 * Real China map chart (`chart.map`): true provincial boundaries from
 * `src/assets/geo/china.json` plus travel-route sketching.
 *
 * Row kinds come from a literal `type` column (`province` default): province
 * rows paint the choropleth from `category` + `value`, `city` rows project
 * `label` through the built-in 58-city coordinate table as travel-destination
 * markers, and `route` rows draw quadratic-bezier travel arcs between the
 * `source`/`target` cities (mapping `relation`/`node` override those columns,
 * the chart.graph convention). Hover dims everything else to 0.35 and links
 * both ways with the five-level scale legend; clicks emit `selection` and
 * province `drilldown`. Flow `<animate>` nodes live and die with their path —
 * no JS timers to clean up.
 */

import { useState } from 'react'
import type { MouseEvent as ReactMouseEvent, ReactElement } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { THEME, formatNumber, textWidth, truncateToWidth } from '../../../registry/toolkit'
import { CHART_CSS } from '../basic/parts'
import type { LegendItem } from '../hierarchy/common'
import {
  ClearChip, EmptyState, SvgLegend, fitLegend, formatFull, hasActiveFilter, matchesFilter,
  percentText, setHighlight,
} from '../hierarchy/common'
import type { LabelBox, LabelItem, MapCity, MapColorScale, MapData, MapRoute } from './mapRealData'
import { VIEW_H, VIEW_W, arcControl, levelColorOf, placeLabels, prepareMap } from './mapRealData'

interface MapTipProps {
  x: number
  y: number
  width: number
  height: number
  text: string
}

/** `名称 · 数值 · 占比` bubble in the Tip visual spec, clamped inside the canvas. */
function MapTip(props: MapTipProps): ReactElement {
  const text = truncateToWidth(props.text, Math.max(8, props.width - 18), 10)
  const w = Math.min(Math.max(28, props.width - 4), textWidth(text, 10) + 14)
  const x = Math.max(2, Math.min(props.width - w - 2, props.x - w / 2))
  const y = Math.max(2, Math.min(props.height - 22, props.y - 26))
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={20} rx={3} fill={THEME.tip} stroke={THEME.cardBorder} strokeWidth={1} />
      <text className="zx-num" x={x + 7} y={y + 13} fontSize={10} fill={THEME.textDim}>{text}</text>
    </g>
  )
}

export const mapChart = defineComponent<MapData>({
  id: 'chart.map',
  kind: 'chart',
  source: 'self',
  name: { zh: '真实中国地图', en: 'China map' },
  description: {
    zh: '真实省界的中国地图：省份按数值五级色阶着色，内置 58 个主要城市经纬度投影标记出差目的地，二次贝塞尔弧线连接出差路线（线宽按次数归一），支持流动动画、悬停降透明、图例双向联动与省份下钻选中。',
    en: 'China map with real province boundaries: a five-level choropleth, built-in coordinates for 58 major cities marking travel destinations, quadratic-bezier travel routes width-scaled by trip count, flow animation, hover dimming, two-way legend linking, and province drilldown selection.',
  },
  keywords: ['map', 'china', 'geo', 'choropleth', 'route', 'travel', '地图', '中国地图', '省界', '出差', '路线', '着色'],
  version: '1.0.0',
  variants: [
    { zh: '省份数值着色', en: 'Province choropleth' },
    { zh: '城市标记 + 出差路线', en: 'City markers and travel routes' },
    { zh: '着色地图 + 标记 + 路线', en: 'Choropleth with markers and routes' },
  ],
  fields: [
    { key: 'category', label: { zh: '省份/分类', en: 'Province or category' }, role: 'category', required: true },
    { key: 'value', label: { zh: '数值', en: 'Value' }, role: 'value', required: true },
    { key: 'label', label: { zh: '城市名', en: 'City name' }, role: 'label', required: false },
    { key: 'size', label: { zh: '标记大小', en: 'Marker size' }, role: 'size', required: false },
    { key: 'series', label: { zh: '路线数值列', en: 'Route value column' }, role: 'series', required: false },
  ],
  propsSchema: {
    type: 'object',
    properties: {
      showLegend: { type: 'boolean', title: { zh: '显示色阶图例', en: 'Show scale legend' }, default: true },
      showLabels: { type: 'boolean', title: { zh: '显示标签（省名与城市名）', en: 'Show labels' }, default: true },
      showMarkers: { type: 'boolean', title: { zh: '显示城市标记', en: 'Show city markers' }, default: true },
      showRoutes: { type: 'boolean', title: { zh: '显示出差路线', en: 'Show travel routes' }, default: true },
      showProvinceNames: { type: 'boolean', title: { zh: '显示省名', en: 'Show province names' }, default: true },
      markerScale: { type: 'number', title: { zh: '标记缩放', en: 'Marker scale' }, default: 1, min: 0.5, max: 2, step: 0.1 },
      animated: { type: 'boolean', title: { zh: '路线流动动画', en: 'Route flow animation' }, default: true },
      colorScale: {
        type: 'enum',
        title: { zh: '数值色阶', en: 'Color scale' },
        default: 'blue',
        options: [
          { value: 'blue', label: { zh: '蓝色阶', en: 'Blue' } },
          { value: 'green', label: { zh: '绿色阶', en: 'Green' } },
        ],
      },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '标记/路线主色', en: 'Marker and route accent' }, default: THEME.accent },
      provinceFill: { type: 'color', title: { zh: '无数据省面底色', en: 'Province base fill' }, default: THEME.card },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击省份/城市/路线', en: 'Element click' }, payload: '{ category, value, percent } / { label, value } / { source, target, value }' },
    { type: 'selection', label: { zh: '选中省份/城市/路线', en: 'Element selection' }, payload: '{ category } / { label } / { source, target, value }' },
    { type: 'drilldown', label: { zh: '省份下钻', en: 'Province drilldown' }, payload: '{ category }' },
    { type: 'hover', label: { zh: '悬停省份/城市/路线', en: 'Element hover' }, payload: '{ category, value, percent } / { label, value } / { source, target, value }' },
  ],
  sample: () => ({
    rows: [
      { type: 'province', category: '上海', value: 24 },
      { type: 'province', category: '北京', value: 18 },
      { type: 'province', category: '广东', value: 15 },
      { type: 'province', category: '浙江', value: 12 },
      { type: 'province', category: '江苏', value: 6 },
      { type: 'province', category: '四川', value: 8 },
      { type: 'province', category: '湖北', value: 7 },
      { type: 'province', category: '陕西', value: 5 },
      { type: 'city', label: '上海', value: 24 },
      { type: 'city', label: '北京', value: 18 },
      { type: 'city', label: '广州', value: 11 },
      { type: 'city', label: '深圳', value: 9 },
      { type: 'city', label: '杭州', value: 8 },
      { type: 'city', label: '成都', value: 6 },
      { type: 'city', label: '武汉', value: 5 },
      { type: 'city', label: '西安', value: 4 },
      { type: 'city', label: '南京', value: 3 },
      { type: 'city', label: '天津', value: 2 },
      { type: 'route', source: '上海', target: '北京', value: 8 },
      { type: 'route', source: '上海', target: '广州', value: 5 },
      { type: 'route', source: '上海', target: '深圳', value: 4 },
      { type: 'route', source: '上海', target: '杭州', value: 6 },
      { type: 'route', source: '上海', target: '成都', value: 3 },
      { type: 'route', source: '上海', target: '武汉', value: 3 },
      { type: 'route', source: '上海', target: '西安', value: 2 },
      { type: 'route', source: '上海', target: '南京', value: 2 },
    ],
    mapping: { category: 'category', value: 'value', label: 'label', size: 'size', series: 'series' },
  }),
  prepare: prepareMap,
  render: ({ data, config, style, width, height, emit, filter, clearFilter }) => {
    const [hoverKey, setHoverKey] = useState<string | null>(null)
    const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
    if (width <= 0 || height <= 0) return null
    if (!data.hasProvinceData && data.cities.length === 0 && data.routes.length === 0) {
      return <EmptyState width={width} height={height} />
    }
    const showLegend = config['showLegend'] !== false && data.levels.length > 0
    const showLabels = config['showLabels'] !== false
    const showMarkers = config['showMarkers'] !== false
    const showRoutes = config['showRoutes'] !== false
    const showProvinceNames = config['showProvinceNames'] !== false
    const animated = config['animated'] !== false
    const colorScale: MapColorScale = config['colorScale'] === 'green' ? 'green' : 'blue'
    const rawScale = config['markerScale']
    const markerScale = typeof rawScale === 'number' && Number.isFinite(rawScale)
      ? Math.max(0.5, Math.min(2, rawScale))
      : 1
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const provinceFill = typeof style['provinceFill'] === 'string' ? (style['provinceFill'] as string) : THEME.card
    const dimmed = hasActiveFilter(filter)

    const legendItems: LegendItem[] = data.levels.map((level, index) => ({
      key: `l:${index}`,
      label: `${formatFull(level.lo)} – ${formatFull(level.hi)}`,
      value: formatFull(level.hi),
      color: levelColorOf(index, data.levels.length, colorScale),
    }))
    const legendFit = showLegend
      ? fitLegend(legendItems, width - 8, height)
      : { rowH: 14, fontSize: 10, rows: 0, strip: 0, y: 0, overlay: false }
    const plotH = Math.max(8, height - legendFit.strip)
    const k = Math.round(Math.min(width / VIEW_W, plotH / VIEW_H) * 1e4) / 1e4
    const ox = Math.round(((width - VIEW_W * k) / 2) * 100) / 100
    const oy = Math.round(((plotH - VIEW_H * k) / 2) * 100) / 100
    const sx = (x: number): number => Math.round((x * k + ox) * 100) / 100
    const sy = (y: number): number => Math.round((y * k + oy) * 100) / 100

    const obstacles: LabelBox[] = []
    if (showLegend) {
      obstacles.push({
        x0: 2,
        y0: legendFit.y - 2,
        x1: width - 2,
        y1: Math.min(height, legendFit.y - 2 + legendFit.rows * legendFit.rowH + 4),
      })
    }
    if (dimmed) {
      const chipW = Math.max(28, Math.min(92, width - 4))
      obstacles.push({ x0: width - chipW - 10, y0: 6, x1: width - 2, y1: 34 })
    }

    const labelFont = width >= 200 ? 10 : 9
    const cityRadius = (city: MapCity, cx: number, cy: number): number =>
      Math.max(0, Math.min(city.radius * markerScale, cx, width - cx, cy, height - cy))
    const dotRadius = (x: number, y: number): number => Math.max(0, Math.min(2, x, width - x, y, height - y))
    const labelItems: LabelItem[] = []
    if (showLabels && showMarkers) {
      for (const city of data.cities) {
        const cx = sx(city.x)
        const cy = sy(city.y)
        labelItems.push({ key: `c:${city.name}`, text: city.name, cx, cy, radius: cityRadius(city, cx, cy), fontSize: labelFont })
      }
    }
    if (showLabels && showProvinceNames) {
      for (const province of data.provinces) {
        labelItems.push({
          key: `p:${province.name}`,
          text: province.name,
          cx: sx(province.center[0]),
          cy: sy(province.center[1]),
          radius: 2,
          fontSize: labelFont,
        })
      }
    }
    const labels = placeLabels(labelItems, obstacles, width, height)

    const provinceFull = (name: string): number => (dimmed && !matchesFilter(filter, [name]) ? 0.2 : 1)
    const cityFull = (name: string): number => (dimmed && !matchesFilter(filter, [name]) ? 0.2 : 1)
    const routeFull = (route: MapRoute): number => (dimmed && !matchesFilter(filter, [route.source, route.target]) ? 0.2 : 1)
    const fullOfLabel = new Map(labels.map(label => [
      label.key,
      label.key.startsWith('c:') ? cityFull(label.key.slice(2)) : provinceFull(label.key.slice(2)),
    ]))

    const activeKeys = (key: string): Set<string> => {
      const out = new Set<string>([key])
      if (key.startsWith('l:')) {
        const index = Number(key.slice(2))
        for (const province of data.provinces) {
          if (province.hasValue && province.level === index) out.add(`p:${province.name}`)
        }
      } else if (key.startsWith('p:')) {
        const province = data.provinces.find(item => `p:${item.name}` === key)
        if (province !== undefined && province.hasValue) out.add(`l:${province.level}`)
      } else if (key.startsWith('c:')) {
        const name = key.slice(2)
        data.routes.forEach((route, index) => {
          if (route.source === name || route.target === name) out.add(`r:${index}`)
        })
      } else if (key.startsWith('r:')) {
        const route = data.routes[Number(key.slice(2))]
        if (route !== undefined) {
          out.add(`c:${route.source}`)
          out.add(`c:${route.target}`)
        }
      }
      return out
    }
    const pointer = (event: ReactMouseEvent<SVGElement>): { x: number; y: number } => {
      const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
      return rect === undefined ? { x: width / 2, y: height / 2 } : { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }
    const enter = (key: string, tipText: string, payload: Record<string, unknown>) =>
      (event: ReactMouseEvent<SVGElement>): void => {
        const point = pointer(event)
        setHoverKey(key)
        setTip({ x: point.x, y: point.y, text: tipText })
        setHighlight(event.currentTarget.ownerSVGElement, activeKeys(key))
        emit('hover', payload)
      }
    const leave = (event: ReactMouseEvent<SVGElement>): void => {
      setHoverKey(null)
      setTip(null)
      setHighlight(event.currentTarget.ownerSVGElement, null)
      emit('hover', { category: null, label: null, source: null, target: null })
    }

    return (
      <svg width={width} height={height} role="img" style={{ display: 'block' }}>
        <style>{CHART_CSS}</style>
        <g data-map="province-layer" transform={`translate(${ox} ${oy}) scale(${k})`}>
          {data.provinces.map(province => province.paths.map((d, ring) => {
            const key = `p:${province.name}`
            const full = provinceFull(province.name)
            const on = hoverKey === key
            const tipText = `${province.name} · ${formatNumber(province.value)} · ${percentText(province.percent)}`
            return (
              <path
                key={`${key}:${ring}`}
                data-key={key}
                data-full={String(full)}
                data-map="province"
                data-name={province.name}
                data-level={province.hasValue ? String(province.level + 1) : '0'}
                d={d}
                fill={province.hasValue ? levelColorOf(province.level, data.levels.length, colorScale) : provinceFill}
                stroke={on ? THEME.title : THEME.cardBorder}
                strokeWidth={Number(((on ? 1.2 : 0.6) / k).toFixed(2))}
                opacity={full}
                style={{ cursor: 'pointer' }}
                onMouseEnter={enter(key, tipText, { category: province.name, value: province.value, percent: province.percent })}
                onMouseLeave={leave}
                onClick={() => {
                  emit('click', { category: province.name, value: province.value, percent: province.percent })
                  emit('selection', { category: province.name })
                  emit('drilldown', { category: province.name })
                }}
              >
                {ring === 0 && <title>{tipText}</title>}
              </path>
            )
          }))}
        </g>
        {showRoutes && data.routes.map((route, index) => {
          const key = `r:${index}`
          const full = routeFull(route)
          const on = hoverKey === key
          const from: [number, number] = [sx(route.sx), sy(route.sy)]
          const to: [number, number] = [sx(route.tx), sy(route.ty)]
          const control = arcControl(from, to, width, plotH)
          const d = `M ${from[0].toFixed(1)} ${from[1].toFixed(1)} Q ${control[0].toFixed(1)} ${control[1].toFixed(1)} ${to[0].toFixed(1)} ${to[1].toFixed(1)}`
          const tipText = `${route.source} → ${route.target} · ${formatNumber(route.value)}`
          return (
            <g key={key} data-key={key} data-full={String(full)} opacity={full}>
              <path
                data-map="route"
                data-from={route.source}
                data-to={route.target}
                d={d}
                fill="none"
                stroke={accent}
                strokeWidth={0.8 + route.weight * 2.2}
                strokeLinecap="round"
                strokeDasharray={animated ? '5 7' : undefined}
                opacity={on ? 1 : 0.75}
                style={{ cursor: 'pointer' }}
                onMouseEnter={enter(key, tipText, { source: route.source, target: route.target, value: route.value })}
                onMouseLeave={leave}
                onClick={() => {
                  emit('click', { source: route.source, target: route.target, value: route.value })
                  emit('selection', { source: route.source, target: route.target, value: route.value })
                }}
              >
                <title>{tipText}</title>
                {animated && (
                  <animate attributeName="stroke-dashoffset" from="12" to="0" dur="1.6s" repeatCount="indefinite" />
                )}
              </path>
              <g pointerEvents="none">
                <circle data-map="route-dot" cx={from[0]} cy={from[1]} r={dotRadius(from[0], from[1])} fill={accent} />
                <circle data-map="route-dot" cx={to[0]} cy={to[1]} r={dotRadius(to[0], to[1])} fill={THEME.card} stroke={accent} strokeWidth={1.5} />
              </g>
            </g>
          )
        })}
        {showMarkers && data.cities.map(city => {
          const key = `c:${city.name}`
          const full = cityFull(city.name)
          const cx = sx(city.x)
          const cy = sy(city.y)
          const tipText = `${city.name} · ${formatNumber(city.value)}`
          return (
            <g key={key} data-key={key} data-full={String(full)} opacity={full}>
              <circle
                data-map="city"
                data-name={city.name}
                cx={cx}
                cy={cy}
                r={cityRadius(city, cx, cy)}
                fill={accent}
                stroke={THEME.card}
                strokeWidth={1}
                style={{ cursor: 'pointer' }}
                onMouseEnter={enter(key, tipText, { label: city.name, value: city.value })}
                onMouseLeave={leave}
                onClick={() => {
                  emit('click', { label: city.name, value: city.value })
                  emit('selection', { label: city.name })
                }}
              >
                <title>{tipText}</title>
              </circle>
            </g>
          )
        })}
        {labels.map(label => {
          const isCity = label.key.startsWith('c:')
          return (
            <text
              key={label.key}
              data-key={label.key}
              data-full={String(fullOfLabel.get(label.key) ?? 1)}
              data-map={isCity ? 'city-label' : 'province-label'}
              data-name={label.key.slice(2)}
              x={label.x}
              y={label.y}
              textAnchor={label.anchor}
              fontSize={label.fontSize}
              fill={isCity ? THEME.text : THEME.textDim}
              opacity={fullOfLabel.get(label.key) ?? 1}
              style={{ pointerEvents: 'none' }}
            >
              {label.text}
            </text>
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
            onEnter={(key, root) => setHighlight(root, activeKeys(key))}
            onLeave={root => setHighlight(root, null)}
          />
        )}
        {tip !== null && <MapTip x={tip.x} y={tip.y} width={width} height={height} text={tip.text} />}
        {dimmed && <ClearChip width={width} y={8} onClear={clearFilter} />}
      </svg>
    )
  },
})
