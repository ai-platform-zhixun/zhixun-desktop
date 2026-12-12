import { useEffect, useRef, useState } from 'react'
import { init, use } from 'echarts/core'
import type { ECElementEvent, EChartsType } from 'echarts/core'
import { PieChart } from 'echarts/charts'
import type { PieSeriesOption } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import { resolveCanvasColor } from '../../../registry/toolkit'

use([CanvasRenderer, PieChart])

export interface PieLayerRing {
  inner: number
  outer: number
  slices: { name: string; value: number; color: string; opacity: number }[]
}

interface PieLayerProps {
  width: number
  height: number
  center: [number, number]
  rings: PieLayerRing[]
  half: boolean
  rounded: boolean
  rose: boolean
  onHover: (name: string, value: number, x: number, y: number) => void
  onLeave: () => void
  onClick: (name: string, value: number) => void
  onDrilldown: (name: string, value: number) => void
}

function seriesOptions(props: PieLayerProps, css: CSSStyleDeclaration): PieSeriesOption[] {
  return props.rings.map(({ inner, outer, slices }, ringIndex) => {
    const total = slices.reduce((sum, slice) => sum + slice.value, 0)
    const max = slices.reduce((value, slice) => Math.max(value, slice.value), 0)
    const smallest = slices.reduce((value, slice) => Math.min(value, slice.value), max)
    const sweep = props.half ? 180 : 360
    const minSliceAngle = props.rose ? sweep / slices.length : sweep * smallest / total
    const padAngle = slices.length > 1 ? Math.min(props.rounded ? 3 : 0.8, minSliceAngle * 0.15) : 0

    return {
      id: `pie-ring-${ringIndex}`,
      type: 'pie', center: props.center, radius: [inner, outer],
      startAngle: props.half ? 180 : 90, endAngle: props.half ? 0 : 'auto',
      padAngle, roseType: props.rose ? 'area' : undefined,
      label: { show: false }, labelLine: { show: false },
      emphasis: { disabled: true }, stillShowZeroSum: false,
      itemStyle: { borderRadius: props.rounded ? Math.min(6, (outer - inner) / 3) : 0 },
      data: slices.map(({ name, value, color, opacity }) => ({
        name,
        // ECharts maps the rose value to radius. Preserve the original area encoding.
        value: props.rose ? (Math.sqrt(inner ** 2 + (outer ** 2 - inner ** 2) * value / max) - inner) / (outer - inner) : value,
        itemStyle: { color: resolveCanvasColor(color, css), opacity },
      })),
    }
  })
}

export function EChartsPieLayer(props: PieLayerProps) {
  const { width, height, rings, onHover, onLeave, onClick, onDrilldown } = props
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
    const hover = (event: ECElementEvent) => {
      const slice = event.componentType === 'series' && event.seriesIndex !== undefined && event.dataIndex !== undefined
        && rings[event.seriesIndex]?.slices[event.dataIndex]
      if (slice && event.event) onHover(slice.name, slice.value, event.event.offsetX, event.event.offsetY)
    }
    const relay = (callback: PieLayerProps['onClick']) => (event: ECElementEvent) => {
      const slice = event.componentType === 'series' && event.seriesIndex !== undefined && event.dataIndex !== undefined
        && rings[event.seriesIndex]?.slices[event.dataIndex]
      if (slice) callback(slice.name, slice.value)
    }
    const click = relay(onClick)
    const drilldown = relay(onDrilldown)
    instance.on('mouseover', hover)
    instance.on('mouseout', onLeave)
    instance.on('globalout', onLeave)
    instance.on('click', click)
    instance.on('dblclick', drilldown)
    return () => {
      instance.off('mouseover', hover)
      instance.off('mouseout', onLeave)
      instance.off('globalout', onLeave)
      instance.off('click', click)
      instance.off('dblclick', drilldown)
    }
  }, [rings, onHover, onClick, onDrilldown, onLeave])

  useEffect(() => {
    chart.current?.resize({ width, height })
  }, [width, height])

  useEffect(() => {
    if (holder.current) chart.current?.setOption({
      animation: false, series: seriesOptions(props, getComputedStyle(holder.current)),
    }, { replaceMerge: ['series'] })
  }, [props, themeRevision])

  return <div ref={holder} data-chart-engine="echarts" data-chart-echarts-pie aria-hidden="true" style={{ width, height }} />
}
