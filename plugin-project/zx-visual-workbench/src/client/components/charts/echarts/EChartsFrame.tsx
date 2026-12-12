import { useEffect, useRef, useState } from 'react'
import { init, use } from 'echarts/core'
import type { ECElementEvent, EChartsType } from 'echarts/core'
import {
  BarChart, BoxplotChart, CandlestickChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart,
  GraphChart, HeatmapChart, LineChart, LinesChart, MapChart, ParallelChart, PieChart, PictorialBarChart, RadarChart,
  SankeyChart, ScatterChart, SunburstChart, ThemeRiverChart, TreeChart, TreemapChart,
} from 'echarts/charts'
import {
  CalendarComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent,
  ParallelComponent, RadarComponent, SingleAxisComponent, TooltipComponent, VisualMapComponent,
} from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { isRecord } from '../../../../shared/schema'
import type { ComponentRenderProps } from '../../../registry/types'
import { FONT_STACK, THEME } from '../../../registry/toolkit'
import { chartTheme, measureText, type ChartOptions } from './optionTypes'

use([
  SVGRenderer, BarChart, BoxplotChart, CandlestickChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart,
  GraphChart, HeatmapChart, LineChart, LinesChart, MapChart, ParallelChart, PieChart, PictorialBarChart, RadarChart,
  SankeyChart, ScatterChart, SunburstChart, ThemeRiverChart, TreeChart, TreemapChart,
  CalendarComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent,
  ParallelComponent, RadarComponent, SingleAxisComponent, TooltipComponent, VisualMapComponent,
])

function chartEvent(event: ECElementEvent) {
  if (event.componentType !== 'series') return
  const data: Record<string, unknown> = isRecord(event.data) ? event.data : {}
  const category = typeof data['category'] === 'string' ? data['category'] : event.name
  const value = data['rawValue'] ?? event.value
  return { category, value, series: event.seriesName, ...(isRecord(data['payload']) ? data['payload'] : {}) }
}

export function EChartsFrame<D>({ props, label, options }: {
  props: ComponentRenderProps<D>
  label: string
  options: ChartOptions<D>
}) {
  const { width, height, emit, clearFilter, filter, thumbnail } = props
  const holder = useRef<HTMLDivElement>(null)
  const chart = useRef<EChartsType>()
  const [empty, setEmpty] = useState(false)
  const [themeRevision, setThemeRevision] = useState(0)
  const showClear = !thumbnail && Object.keys(filter).some(key => !key.startsWith('__'))

  useEffect(() => {
    const node = holder.current
    if (!node) return
    const instance = init(node, undefined, { renderer: 'svg' })
    chart.current = instance
    const themeRoot = node.closest('.zx-compact')
    const observer = new MutationObserver(() => setThemeRevision(revision => revision + 1))
    if (themeRoot) observer.observe(themeRoot, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => { observer.disconnect(); instance.dispose(); chart.current = undefined }
  }, [])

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
    instance.on('mouseover', hover)
    instance.on('mouseout', leave)
    instance.on('globalout', leave)
    instance.on('click', click)
    instance.on('dblclick', drilldown)
    return () => {
      instance.off('mouseover', hover)
      instance.off('mouseout', leave)
      instance.off('globalout', leave)
      instance.off('click', click)
      instance.off('dblclick', drilldown)
    }
  }, [emit, thumbnail])

  useEffect(() => {
    chart.current?.resize({ width, height })
  }, [width, height])

  useEffect(() => {
    const node = holder.current
    const instance = chart.current
    if (!node || !instance) return
    const theme = chartTheme(getComputedStyle(node), props.style)
    const option = options(props, theme)
    setEmpty(option === undefined)
    if (!option) { instance.clear(); return }
    instance.setOption({
      animation: false,
      color: Array.from({ length: 10 }, (_, index) => theme.color(index)),
      textStyle: { color: theme.ink, fontFamily: FONT_STACK, fontSize: 11 },
      backgroundColor: 'transparent',
      tooltip: {
        show: !thumbnail, confine: true, renderMode: 'richText',
        backgroundColor: theme.tip, borderColor: theme.grid, textStyle: { color: theme.ink },
        valueFormatter: (value: unknown) => Array.isArray(value) ? value.map(measureText).join(' · ') : measureText(value),
      },
      ...option,
    }, { notMerge: true })
  }, [props, options, themeRevision, thumbnail])

  return <div style={{ position: 'relative', width, height }}>
    <div ref={holder} role="img" aria-label={label} data-chart-engine="echarts" style={{ width, height }} />
    {empty && <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: THEME.textDim }}>暂无数据</span>}
    {showClear && <button type="button" className="zx-compact-control" style={{ position: 'absolute', top: 2, right: 2 }}
      onClick={clearFilter}>清除筛选</button>}
  </div>
}
