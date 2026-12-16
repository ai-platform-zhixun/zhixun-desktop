import { useEffect, useRef, useState } from 'react'
import { init, use } from 'echarts/core'
import type { ECElementEvent, EChartsType } from 'echarts/core'
import {
  BarChart, BoxplotChart, CandlestickChart, ChordChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart,
  GraphChart, HeatmapChart, LineChart, LinesChart, MapChart, ParallelChart, PieChart, PictorialBarChart, RadarChart,
  SankeyChart, ScatterChart, SunburstChart, ThemeRiverChart, TreeChart, TreemapChart,
} from 'echarts/charts'
import {
  BrushComponent, CalendarComponent, DatasetComponent, DataZoomComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent,
  MarkAreaComponent, MarkLineComponent, MatrixComponent, ParallelComponent, RadarComponent, SingleAxisComponent,
  TimelineComponent, TooltipComponent, TransformComponent, VisualMapComponent,
} from 'echarts/components'
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'
import { isRecord } from '../../../../shared/schema'
import type { ComponentRenderProps } from '../../../registry/types'
import { FONT_STACK, THEME } from '../../../registry/toolkit'
import { useHostFontFamily } from '../../../runtime/useHostFontFamily'
import { chartTheme, measureText, type ChartOptions } from './optionTypes'

use([
  SVGRenderer, CanvasRenderer, BarChart, BoxplotChart, CandlestickChart, ChordChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart,
  GraphChart, HeatmapChart, LineChart, LinesChart, MapChart, ParallelChart, PieChart, PictorialBarChart, RadarChart,
  SankeyChart, ScatterChart, SunburstChart, ThemeRiverChart, TreeChart, TreemapChart,
  BrushComponent, CalendarComponent, DatasetComponent, DataZoomComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent,
  MarkAreaComponent, MarkLineComponent, MatrixComponent, ParallelComponent, RadarComponent, SingleAxisComponent,
  TimelineComponent, TooltipComponent, TransformComponent, VisualMapComponent,
])

function chartEvent(event: ECElementEvent) {
  if (event.componentType !== 'series') return
  const data: Record<string, unknown> = isRecord(event.data) ? event.data : {}
  const category = typeof data['category'] === 'string' ? data['category'] : event.name
  const value = data['rawValue'] ?? event.value
  return { category, value, series: event.seriesName, ...(isRecord(data['payload']) ? data['payload'] : {}) }
}

function brushSelection(chart: EChartsType, event: unknown): { labels: string[]; active: boolean } {
  if (!isRecord(event) || !Array.isArray(event.batch)) return { labels: [], active: false }
  const series = chart.getOption()?.series
  if (!Array.isArray(series)) return { labels: [], active: false }
  const labels = new Set<string>()
  let active = false
  for (const batch of event.batch) {
    if (!isRecord(batch) || !Array.isArray(batch.selected)) continue
    if (Array.isArray(batch.areas) && batch.areas.length) active = true
    for (const selected of batch.selected) {
      if (!isRecord(selected) || typeof selected.seriesIndex !== 'number' || !Array.isArray(selected.dataIndex)) continue
      const items = series[selected.seriesIndex]?.data
      if (!Array.isArray(items)) continue
      for (const index of selected.dataIndex) {
        const item = typeof index === 'number' ? items[index] : undefined
        if (isRecord(item) && typeof item.category === 'string' && item.category !== '') labels.add(item.category)
      }
    }
  }
  return { labels: [...labels], active }
}

export function EChartsFrame<D>({ props, label, options, webgl = false }: {
  props: ComponentRenderProps<D>
  label: string
  options: ChartOptions<D>
  webgl?: boolean
}) {
  const { width, height, emit, clearFilter, filter, thumbnail } = props
  const holder = useRef<HTMLDivElement>(null)
  const chart = useRef<EChartsType>()
  const hostFont = useHostFontFamily()
  const [empty, setEmpty] = useState(false)
  const [ready, setReady] = useState(!webgl)
  const [unavailable, setUnavailable] = useState(false)
  const [themeRevision, setThemeRevision] = useState(0)
  const [brushActive, setBrushActive] = useState(false)
  const brushEnabled = !thumbnail && props.config['brush'] === true
  const showClear = !thumbnail && Object.keys(filter).some(key => !key.startsWith('__'))

  useEffect(() => {
    const node = holder.current
    if (!node) return
    let disposed = false
    const start = () => {
      if (disposed) return
      chart.current = init(node, undefined, { renderer: webgl ? 'canvas' : 'svg' })
      setReady(true)
    }
    if (webgl) {
      void import('./glEngine').then(start).catch(() => { if (!disposed) setUnavailable(true) })
    } else start()
    const themeRoot = node.closest('.zx-compact')
    const observer = new MutationObserver(() => setThemeRevision(revision => revision + 1))
    if (themeRoot) observer.observe(themeRoot, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => {
      disposed = true
      observer.disconnect()
      chart.current?.dispose()
      chart.current = undefined
    }
  }, [webgl])

  useEffect(() => {
    const instance = chart.current
    if (!instance || thumbnail) return
    const hover = (event: ECElementEvent) => {
      const payload = chartEvent(event)
      if (payload) emit('hover', payload)
    }
    const leave = () => emit('hover', { category: null, series: null, value: null })
    const click = (event: ECElementEvent) => {
      const payload = chartEvent(event)
      if (!payload) return
      emit('click', payload)
      if (payload.category) emit('selection', { ...payload, category: payload.category })
    }
    const drilldown = (event: ECElementEvent) => {
      const payload = chartEvent(event)
      if (payload) emit('drilldown', payload)
    }
    const onBrush = (event: unknown) => {
      const { labels, active } = brushSelection(instance, event)
      setBrushActive(active)
      emit('filter', { labels, categories: labels, selected: labels.length > 0, active })
    }
    instance.on('mouseover', hover)
    instance.on('mouseout', leave)
    instance.on('globalout', leave)
    instance.on('click', click)
    instance.on('dblclick', drilldown)
    if (brushEnabled) instance.on('brushselected', onBrush)
    return () => {
      instance.off('mouseover', hover)
      instance.off('mouseout', leave)
      instance.off('globalout', leave)
      instance.off('click', click)
      instance.off('dblclick', drilldown)
      if (brushEnabled) instance.off('brushselected', onBrush)
    }
  }, [brushEnabled, emit, ready, thumbnail])

  useEffect(() => {
    chart.current?.resize({ width, height })
  }, [width, height, ready])

  useEffect(() => {
    const node = holder.current
    const instance = chart.current
    if (!node || !instance) return
    const theme = chartTheme(getComputedStyle(node), props.style, hostFont)
    const option = options(props, theme)
    setEmpty(option === undefined)
    if (!option) { instance.clear(); return }
    const common = {
      animation: false,
      color: Array.from({ length: 10 }, (_, index) => theme.color(index)),
      textStyle: { color: theme.ink, fontFamily: theme.fontFamily, fontSize: 11 },
      backgroundColor: 'transparent',
      tooltip: {
        show: !thumbnail, confine: true, renderMode: 'richText' as const,
        backgroundColor: theme.tip, borderColor: theme.grid, textStyle: { color: theme.ink, fontFamily: theme.fontFamily },
        valueFormatter: (value: unknown) => Array.isArray(value) ? value.map(measureText).join(' · ') : measureText(value),
      },
    }
    instance.setOption(option.baseOption
      ? { ...option, baseOption: { ...common, ...option.baseOption } }
      : { ...common, ...option }, { notMerge: true })
    if (brushEnabled) instance.dispatchAction({
      type: 'takeGlobalCursor', key: 'brush', brushOption: { brushType: 'rect', brushMode: 'single' },
    })
  }, [brushEnabled, hostFont, props, options, ready, themeRevision, thumbnail])

  const clearBrush = () => {
    chart.current?.dispatchAction({ type: 'brush', areas: [] })
    setBrushActive(false)
    emit('filter', { labels: [], categories: [], selected: false, active: false })
  }

  return <div style={{ position: 'relative', width, height }}>
    <div ref={holder} role="img" aria-label={label} data-chart-engine="echarts" data-chart-renderer={webgl ? 'webgl' : 'svg'} style={{ width, height, fontFamily: FONT_STACK }} />
    {unavailable && <span role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: THEME.textDim }}>WebGL 图表加载失败</span>}
    {empty && <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: THEME.textDim }}>暂无数据</span>}
    {brushEnabled && !empty && <button type="button" className="zx-compact-control" data-chart-brush-clear=""
      disabled={!brushActive} style={{ position: 'absolute', top: 2, right: showClear ? 70 : 2 }}
      onClick={clearBrush}>清除框选</button>}
    {showClear && <button type="button" className="zx-compact-control" style={{ position: 'absolute', top: 2, right: 2 }}
      onClick={clearFilter}>清除筛选</button>}
  </div>
}
