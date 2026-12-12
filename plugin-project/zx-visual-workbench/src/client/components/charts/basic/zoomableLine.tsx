import { useEffect, useRef, useState } from 'react'
import { graphic, init, setPlatformAPI, use } from 'echarts/core'
import type { ComposeOption, ECElementEvent, EChartsType } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import type { LineSeriesOption } from 'echarts/charts'
import {
  DataZoomSliderComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent,
} from 'echarts/components'
import type {
  DataZoomComponentOption, GridComponentOption, LegendComponentOption, TooltipComponentOption,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { ComponentRenderProps } from '../../../registry/types'
import { THEME, colorAt, formatNumber, resolveCanvasColor } from '../../../registry/toolkit'
import { chartLegend } from '../echarts/optionTypes'
import { SERIES_LEGEND_PLOT_TOP } from '../legendStyle'
import { referenceGuides } from '../referenceGuides'
import type { LineData } from './line'

use([CanvasRenderer, LineChart, GridComponent, TooltipComponent, LegendComponent,
  DataZoomSliderComponent, MarkLineComponent, MarkAreaComponent])
setPlatformAPI({
  loadImage: () => { throw new Error('The range chart renders without image resources') },
})

type LineOption = ComposeOption<
  LineSeriesOption | GridComponentOption | LegendComponentOption | TooltipComponentOption | DataZoomComponentOption
>

const RANGE_ID = 'line-time-range'
const TOOLBAR_HEIGHT = 24

function filterLabels(filter: ComponentRenderProps['filter']): string[] {
  return Object.values(filter)
    .filter(value => typeof value === 'string' || typeof value === 'number')
    .map(String)
}

function lineOption(
  { data, config, style, filter, selection, width, height, thumbnail }: ComponentRenderProps<LineData>,
  css: CSSStyleDeclaration,
): LineOption {
  const resolveColor = (color: string) => resolveCanvasColor(color, css)
  const muted = resolveColor(THEME.textDim)
  const ink = resolveColor(THEME.title)
  const grid = resolveColor(THEME.grid)
  const surface = resolveColor(THEME.card)
  const accent = resolveColor(typeof style['accent'] === 'string' ? style['accent'] : THEME.accent)
  const shown = config['mode'] === 'multi' ? data.series : data.series.slice(0, 1)
  const guides = referenceGuides(config)
  const labels = new Set(filterLabels(filter))
  const hasCategoryFilter = data.categories.some(label => labels.has(label))
  const selectedLabel = hasCategoryFilter ? null : selection
  const showLegend = !thumbnail && shown.length > 1 && height >= 144
  const showRange = !thumbnail && config['rangeZoom'] === true && data.categories.length > 1
  const showReferenceLabels = config['referenceLabels'] === true && height >= 100
  const rangeHeight = showRange ? height >= 144 ? 18 : 12 : 0
  const guideLines = [
    { name: '目标', yAxis: guides.target, lineStyle: { color: resolveColor(THEME.warn), type: 'dashed' as const } },
    { name: '基准', yAxis: guides.baseline, lineStyle: { color: muted, type: 'dotted' as const } },
  ].flatMap(line => line.yAxis === undefined ? [] : [{ ...line, yAxis: line.yAxis }])

  return {
    animation: false,
    grid: { top: showLegend ? SERIES_LEGEND_PLOT_TOP : 8, bottom: rangeHeight + 25, left: 43, right: 14 },
    legend: { ...chartLegend(showLegend, { ink, muted }, width), selectedMode: false, data: shown.map(series => series.name) },
    tooltip: {
      trigger: 'axis', renderMode: 'richText', confine: true,
      backgroundColor: resolveColor(THEME.tip), borderColor: grid,
      textStyle: { color: resolveColor(THEME.title) },
    },
    xAxis: {
      type: 'category', data: data.categories, boundaryGap: false,
      axisLabel: { color: muted, fontSize: 10, hideOverlap: true, overflow: 'truncate', width: 72 },
      axisLine: { lineStyle: { color: grid } },
    },
    yAxis: {
      type: 'value', scale: true, splitNumber: height >= 144 ? 4 : 2,
      min: typeof config['yMin'] === 'number' ? config['yMin'] : extent => Math.min(extent.min, ...guides.extent),
      max: typeof config['yMax'] === 'number' ? config['yMax'] : extent => Math.max(extent.max, ...guides.extent),
      axisLabel: { color: muted, fontSize: 10, formatter: value => formatNumber(value), hideOverlap: true, overflow: 'truncate', width: 36 },
      splitLine: { show: config['showGrid'] !== false, lineStyle: { color: grid, type: 'dashed' } },
    },
    ...(showRange ? { dataZoom: {
      id: RANGE_ID, type: 'slider', filterMode: 'none', realtime: false,
      xAxisIndex: 0, left: 43, right: 14, bottom: 4, height: rangeHeight,
      backgroundColor: surface, borderColor: grid, fillerColor: 'rgba(40, 121, 239, 0.2)',
      handleStyle: { color: surface, borderColor: accent },
      textStyle: { color: muted },
    } } : { dataZoom: [] }),
    series: shown.flatMap((series, index): LineSeriesOption[] => {
      const color = shown.length > 1 ? resolveColor(colorAt(index, style)) : accent
      const dimSeries = (labels.size > 0 && !hasCategoryFilter && !labels.has(series.name))
        || (shown.some(item => item.name === selectedLabel) && series.name !== selectedLabel)
      const focusCategory = hasCategoryFilter || (selectedLabel != null && data.categories.includes(selectedLabel))
      const main: LineSeriesOption = {
        id: series.name, name: series.name, type: 'line', smooth: config['smooth'] === true,
        step: config['step'] === 'start' || config['step'] === 'middle' || config['step'] === 'end' ? config['step'] : false,
        stack: config['stacked'] === true ? 'total' : '',
        emphasis: { focus: 'series', scale: false },
        blur: { lineStyle: { opacity: 0.35 }, itemStyle: { opacity: config['showPoints'] === false ? 0 : 0.35 } },
        showSymbol: true, symbol: 'circle',
        // Transparent symbols retain the existing point click targets when dots are hidden.
        symbolSize: 6,
        itemStyle: { color, opacity: config['showPoints'] === false ? 0 : dimSeries ? 0.25 : 1 },
        lineStyle: { color, width: 2, opacity: dimSeries ? 0.25 : 1 },
        areaStyle: config['area'] === true ? {
          color: config['areaFill'] === 'gradient'
            ? new graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color }, { offset: 1, color: 'transparent' }])
            : color,
          opacity: dimSeries ? 0.07 : config['areaFill'] === 'gradient' ? 0.32 : 0.16,
        } : { opacity: 0 },
        data: series.values.map((value, i) => {
          if (!Number.isFinite(value)) return null
          const category = data.categories[i]
          const focused = hasCategoryFilter ? labels.has(category) : category === selectedLabel
          if (series.anomalies?.has(i)) return { value, symbol: 'diamond', symbolSize: 11,
            itemStyle: { color: resolveColor(THEME.danger), opacity: focusCategory && !focused ? 0.3 : dimSeries ? 0.3 : 1 } }
          if (!focusCategory || config['showPoints'] === false) return value
          return { value, itemStyle: { opacity: focused ? 1 : 0.22 }, symbolSize: focused ? 8 : 6 }
        }),
        markLine: {
          silent: true, symbol: 'none',
          label: { show: showReferenceLabels, position: 'insideEndTop', color: muted, fontSize: 10, formatter: '{b} {c}' },
          data: index === 0 ? guideLines : [],
        },
        markArea: {
          silent: true, itemStyle: { color: 'rgba(40, 121, 239, 0.12)' },
          label: { show: showReferenceLabels, position: 'insideTopRight', color: muted, fontSize: 10 },
          data: index === 0 && guides.band ? [[{ yAxis: guides.band[0], name: '参考区间' }, { yAxis: guides.band[1] }]] : [],
        },
      }
      if (!series.intervals?.some(Boolean)) return [main]
      const band: LineSeriesOption = {
        type: 'line', stack: `interval-${index}`, stackStrategy: 'all', symbol: 'none',
        silent: true, tooltip: { show: false }, lineStyle: { opacity: 0 }, z: 1,
      }
      return [main, {
        ...band, id: `interval-low-${index}`, data: series.intervals.map(bounds => bounds?.[0] ?? null),
      }, {
        ...band, id: `interval-high-${index}`, data: series.intervals.map(bounds => bounds ? bounds[1] - bounds[0] : null),
        areaStyle: { color, opacity: 0.2 },
      }]
    }),
  }
}

export function ZoomableLine(props: ComponentRenderProps<LineData>) {
  const { width, height, emit, filter, clearFilter, config, thumbnail } = props
  const showRange = !thumbnail && config['rangeZoom'] === true && props.data.categories.length > 1
  const hasFilter = !thumbnail && filterLabels(filter).length > 0
  const toolbarHeight = showRange || hasFilter ? TOOLBAR_HEIGHT : 0
  const holder = useRef<HTMLDivElement>(null)
  const chart = useRef<EChartsType>()
  const [themeRevision, setThemeRevision] = useState(0)

  useEffect(() => {
    const node = holder.current
    if (!node) return
    const instance = init(node)
    chart.current = instance
    const theme = node.closest('.zx-compact')
    const observer = new MutationObserver(() => setThemeRevision(revision => revision + 1))
    if (theme) observer.observe(theme, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => {
      observer.disconnect()
      instance.dispose()
      chart.current = undefined
    }
  }, [])

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    const relay = (type: 'hover' | 'click') => (event: ECElementEvent) => {
      const value = typeof event.value === 'number' ? event.value : seriesValue(event.data)
      if (event.componentType !== 'series' || value === undefined) return
      const category = event.name
      emit(type, { category, series: event.seriesName, value })
      if (type === 'click') emit('selection', { category })
    }
    const hover = relay('hover')
    const click = relay('click')
    const clearHover = () => emit('hover', { category: null, series: null, value: null })
    instance.on('mouseover', hover)
    instance.on('mouseout', clearHover)
    instance.on('globalout', clearHover)
    instance.on('click', click)
    return () => {
      instance.off('mouseover', hover)
      instance.off('mouseout', clearHover)
      instance.off('globalout', clearHover)
      instance.off('click', click)
    }
  }, [emit])

  useEffect(() => {
    chart.current?.resize({ width, height: Math.max(1, height - toolbarHeight) })
  }, [width, height, toolbarHeight])

  useEffect(() => {
    if (holder.current) {
      chart.current?.setOption(lineOption(props, getComputedStyle(holder.current)), { replaceMerge: ['series', 'dataZoom'] })
    }
  }, [props, themeRevision])

  const resetRange = () => chart.current?.dispatchAction({ type: 'dataZoom', dataZoomId: RANGE_ID, start: 0, end: 100 })
  const buttonStyle = {
    padding: '1px 5px', color: THEME.focus, background: 'transparent', border: 0, cursor: 'pointer', fontSize: 11,
  }
  return (
    <div data-chart-engine="echarts" data-chart-range-zoom={showRange || undefined} style={{ width, height }}>
      {toolbarHeight > 0 && <div style={{ height: toolbarHeight, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
        {hasFilter && <button type="button" style={buttonStyle} onClick={clearFilter}>清除筛选</button>}
        {showRange && <button type="button" style={buttonStyle} onClick={resetRange}>重置时间范围</button>}
      </div>}
      <div ref={holder} role="img" aria-label={showRange ? '支持时间范围缩放的折线图' : '折线图'} style={{ width, height: Math.max(1, height - toolbarHeight) }} />
    </div>
  )
}

function seriesValue(datum: unknown): number | undefined {
  return datum !== null && typeof datum === 'object' && 'value' in datum && typeof datum.value === 'number'
    ? datum.value : undefined
}
