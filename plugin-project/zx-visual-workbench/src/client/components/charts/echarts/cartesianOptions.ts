import type { BarSeriesOption, CustomSeriesOption, EChartsOption, LineSeriesOption, ScatterSeriesOption } from 'echarts'
import { graphic } from 'echarts/core'
import type { barChart } from '../bar'
import { rankedColors } from '../rankedColors'
import type { CartesianData } from '../basic/cartesian'
import type { ScatterData } from '../basic/scatter'
import type { dshContextStackedBar } from '../../dshcontext/stackedBar'
import { referenceGuides } from '../referenceGuides'
import { categoryAxis, chartLegend, chartOpacity, plotGrid, valueAxis, type ChartOptions, type ChartTheme } from './optionTypes'

const focus = { focus: 'series' as const }
const blur = { itemStyle: { opacity: 0.35 }, lineStyle: { opacity: 0.35 } }

function referenceOptions(config: Record<string, unknown>, theme: ChartTheme, horizontal = false): Pick<BarSeriesOption, 'markLine' | 'markArea'> {
  const { target, baseline, band } = referenceGuides(config)
  const axis = horizontal ? 'xAxis' : 'yAxis'
  return {
    markLine: { silent: true, symbol: 'none', label: { show: false }, data: [
      { value: target, name: '目标', color: theme.warning, type: 'dashed' as const },
      { value: baseline, name: '基准', color: theme.muted, type: 'dotted' as const },
    ].flatMap(line => line.value === undefined ? [] : [{ name: line.name, [axis]: line.value, lineStyle: { color: line.color, type: line.type } }]) },
    markArea: { silent: true, label: { show: false }, itemStyle: { color: 'rgba(40,121,239,.12)' },
      data: band ? [[{ [axis]: band[0] }, { [axis]: band[1] }]] : [] },
  }
}

export const barOptions: ChartOptions<ReturnType<typeof barChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (data.ranking?.length) {
    const limit = typeof config['maxBars'] === 'number' ? Math.max(1, config['maxBars']) : data.categories.length
    const showTimeline = !thumbnail && data.ranking.length > 1
    const horizontal = { ...categoryAxis(data.categories, theme), inverse: true, max: Math.min(limit, data.categories.length) - 1 }
    return {
      baseOption: {
        animation: !thumbnail, animationDuration: 0, animationDurationUpdate: 560,
        grid: { ...plotGrid(false, true), bottom: showTimeline ? 54 : 24, right: 52 },
        xAxis: valueAxis(theme, config['showGrid'] !== false), yAxis: horizontal,
        timeline: { show: showTimeline, axisType: 'category', data: data.ranking.map(frame => frame.period), autoPlay: false,
          loop: false, playInterval: 1300, height: 24, bottom: 4,
          label: { color: theme.muted }, lineStyle: { color: theme.grid }, checkpointStyle: { color: theme.accent },
          controlStyle: { color: theme.ink, borderColor: theme.muted } },
        series: [{ id: 'ranking', name: '排名', type: 'bar', realtimeSort: true, barMaxWidth: 28,
          label: { show: !thumbnail, color: theme.ink, position: 'right', valueAnimation: true },
          itemStyle: { borderRadius: [0, 3, 3, 0] }, emphasis: focus, blur }],
      },
      options: data.ranking.map(frame => ({ series: [{ id: 'ranking', type: 'bar',
        data: frame.values.map((value, index) => ({ name: data.categories[index], value, category: data.categories[index],
          itemStyle: { color: config['colorMode'] === 'accent' ? theme.accent : theme.color(index) },
        })),
      }] })),
    }
  }
  if (!data.categories.length || !data.series.length) return
  const limit = typeof config['maxBars'] === 'number' ? Math.max(1, config['maxBars']) : data.categories.length
  const categories = data.categories.slice(0, limit)
  const horizontal = config['orientation'] === 'horizontal'
  const percent = config['mode'] === 'percent-stacked'
  const stacked = percent || config['mode'] === 'stacked'
  const compact = typeof config['maxBarWidth'] === 'number' && config['maxBarWidth'] > 0
  const legend = data.series.length > 1 && !thumbnail && config['showLegend'] !== false
  const compactThumbnail = compact && thumbnail
  const categoryBase = categoryAxis(categories, theme)
  const category = { ...categoryBase, inverse: horizontal, axisLabel:{...categoryBase.axisLabel, show:!compactThumbnail} }
  const valueBase = valueAxis(theme, config['showGrid'] !== false && !compactThumbnail, percent ? '%' : '')
  const values = {...valueBase, axisLabel:{...valueBase.axisLabel,show:!compactThumbnail},
    splitLine:{...valueBase.splitLine,lineStyle:{...valueBase.splitLine.lineStyle,type:compact ? 'solid' as const : 'dashed' as const}}}
  const rate = config.percent === true && !percent
  const formatRate = (value: number) => `${(value * 100).toFixed(2)}%`
  if (rate) values.axisLabel.formatter = formatRate
  const highlights = data.series.length === 1 ? rankedColors(categories, data.series[0].values, config) : undefined
  const radius = stacked ? 0 : typeof config['barRadius'] === 'number' ? config['barRadius'] : 3
  const series: BarSeriesOption[] = data.series.map((entry, index) => ({
    type: 'bar', name: entry.name, stack: stacked ? 'total' : undefined, emphasis: focus, blur,
    itemStyle: { borderRadius: radius, color: data.series.length === 1 ? theme.accent : theme.color(index) },
    ...(compact ? { barMaxWidth:Number(config['maxBarWidth']), barCategoryGap:'46%' } : {}),
    label: { show: !thumbnail && config['showValues'] === true, color: theme.ink, fontSize: 10,
      ...(compact ? { position:horizontal ? 'right' : 'top', fontSize:12 } : {}),
      ...(rate ? { formatter: (item: { value: unknown }) => formatRate(Number(item.value)) } : {}) },
    ...(rate ? { tooltip: { valueFormatter: (value: unknown) => formatRate(Number(value)) } } : {}),
    data: categories.map((name, position) => ({
      name, category: name, value: entry.values[position], rawValue: entry.rawValues?.[position] ?? entry.values[position],
      itemStyle: { opacity: chartOpacity(props, name, entry.name),
        ...(highlights?.has(position) ? { color: highlights.get(position) }
          : data.series.length === 1 && config['colorMode'] === 'category' ? { color: theme.color(position) } : {}) },
    })),
    ...(index === 0 ? referenceOptions(config, theme, horizontal) : {}),
  }))
  const grid = plotGrid(legend, horizontal)
  return { grid: compact ? {...grid,top:thumbnail ? 4 : legend ? grid.top : 24,
    ...(thumbnail ? {left:6,right:6,bottom:4} : horizontal ? {right:32} : {})} : grid,
    legend: chartLegend(legend, theme, props.width),
    xAxis: horizontal ? values : category, yAxis: horizontal ? category : values, series }
}

export const cartesianOptions: ChartOptions<CartesianData> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (data.categories.length === 0 || data.series.length === 0) return
  if (data.layout === 'waterfall') {
    const items = data.series[0].points.flatMap((point, index) => point === null ? [] : [{
      name: data.categories[index], category: data.categories[index], value: [index, point.base ?? 0, point.value],
      rawValue: point.raw ?? point.value, itemStyle: { color: point.tone === 'negative' ? theme.negative : point.tone === 'positive' ? theme.positive : theme.accent,
        opacity: chartOpacity(props, data.categories[index]) },
    }])
    const series: CustomSeriesOption = {
      type: 'custom', encode: { x: 0, y: [1, 2] }, data: items,
      renderItem: (_params, api) => {
        const x = api.value(0)
        const start = api.coord([x, api.value(1)])
        const end = api.coord([x, api.value(2)])
        const unit = api.size?.([1, 0])
        const width = Array.isArray(unit) ? unit[0] * 0.62 : 12
        return { type: 'rect', shape: { x: start[0] - width / 2, y: Math.min(start[1], end[1]), width, height: Math.max(1, Math.abs(start[1] - end[1])) }, style: api.style() }
      },
    }
    return { xAxis: categoryAxis(data.categories, theme), yAxis: valueAxis(theme, true, String(config['leftUnit'] ?? '')), grid: plotGrid(false), series: [series] }
  }
  const legend = data.series.length > 1 && !thumbnail
  const hasRight = data.series.some(entry => entry.axis === 'right')
  const guides = referenceOptions(config, theme)
  const series = data.series.map((entry, index): BarSeriesOption | LineSeriesOption | ScatterSeriesOption => {
    const color = data.series.length === 1 ? theme.accent : theme.color(index)
    const options = {
      name: entry.name, yAxisIndex: entry.axis === 'right' ? 1 : 0, emphasis: focus, blur,
      itemStyle: { color },
      data: entry.points.map((point, position) => ({
        name: data.categories[position], category: data.categories[position], value: point?.value ?? null,
        rawValue: point?.raw ?? point?.value, itemStyle: { opacity: chartOpacity(props, data.categories[position], entry.name) },
      })),
      ...(index === 0 ? guides : {}),
    }
    if (entry.kind === 'bar') return { ...options, type: 'bar', stack: data.stackBars ? 'bar' : undefined,
      barCategoryGap: data.layout === 'histogram' ? '4%' : '30%' }
    if (entry.kind === 'scatter') return { ...options, type: 'scatter', symbolSize: 8 }
    return { ...options, type: 'line', lineStyle: { color, width: 2 }, symbolSize: 6,
      ...(entry.kind === 'area' ? { areaStyle: { opacity: 0.18 } } : {}) }
  })
  const y = valueAxis(theme, true, String(config['leftUnit'] ?? ''))
  const right = { ...valueAxis(theme, false, data.rightPercent ? '%' : String(config['rightUnit'] ?? '')),
    ...(data.rightPercent ? { min: 0, max: 100 } : {}) }
  return { grid: { ...plotGrid(legend), right: hasRight ? 48 : 20 }, legend: chartLegend(legend, theme, props.width),
    xAxis: categoryAxis(data.categories, theme), yAxis: hasRight ? [y, right] : y, series }
}

export const scatterOptions = (effect: boolean): ChartOptions<ScatterData> => (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.points.length) return
  // Missing group labels still represent observations, including an entirely ungrouped dataset.
  const names = [...new Set(data.points.map(point => point.series))]
  const showLegend = !thumbnail && names.length > 1
  const bubbles = config['mode'] === 'bubble'
  const series: EChartsOption['series'] = names.map((name, index) => ({
    name: name || (showLegend ? '未分组' : ''), type: effect ? 'effectScatter' : 'scatter', emphasis: focus, blur,
    itemStyle: { color: theme.color(index) },
    ...(effect && !thumbnail ? { rippleEffect: { period: Math.max(0.1, Number(config['rippleDuration'] ?? 3)), scale: 2 } } : {}),
    data: data.points.filter(point => point.series === name).map(point => ({
      name: point.label, category: point.label, value: [point.x, point.y], rawValue: point.y,
      symbolSize: bubbles ? 7 + 23 * (point.size - data.sizeMin) / (data.sizeMax - data.sizeMin || 1) : 8,
      payload: { label: point.label, x: point.x, y: point.y, size: point.size, series: name },
      itemStyle: { opacity: chartOpacity(props, point.label, name) },
    })),
  }))
  const trend = data.trend
  if (!effect && trend && config['showTrend'] !== false) series.push({ type: 'line', silent: true, symbol: 'none',
    lineStyle: { color: theme.muted, type: 'dashed', width: 1 }, data: [data.xMin, data.xMax].map(x => [x, x * trend.slope + trend.intercept]) })
  const axis = { ...valueAxis(theme, config['showGrid'] !== false), scale: true, nameLocation: 'middle' as const,
    nameTextStyle: { color: theme.muted, fontSize: 11 } }
  const x = thumbnail ? '' : String(config['xLabel'] || data.xField || '')
  const y = thumbnail ? '' : String(config['yLabel'] || data.yField || '')
  const brush = !thumbnail && !effect && config['brush'] === true
  return { grid: { ...plotGrid(showLegend), ...(brush ? { top: showLegend ? 56 : 26 } : {}),
      left: y ? 67 : 49, bottom: x ? 46 : 26 },
    legend: chartLegend(showLegend, theme, props.width),
    ...(brush ? { brush: { toolbox: [], xAxisIndex: 0, yAxisIndex: 0,
      outOfBrush: { colorAlpha: 0.22 }, brushStyle: { borderColor: theme.accent, color: 'rgba(40,121,239,.12)', borderWidth: 1 },
    } } : {}),
    xAxis: { ...axis, name: x, nameGap: 28, nameTruncate: { maxWidth: Math.max(30, props.width - 90) } },
    yAxis: { ...axis, name: y, nameGap: 45, nameTruncate: { maxWidth: Math.max(30, props.height - 70) } }, series }
}

export const contextStackedOptions: ChartOptions<ReturnType<typeof dshContextStackedBar.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  const rows = data.rows.slice(0, Number(config['maxRows'] ?? data.rows.length))
  if (!rows.length) return
  const showLegend = !thumbnail && config['showLegend'] !== false
  return { grid: plotGrid(showLegend, true), tooltip: { show: !thumbnail && config['interactive'] !== false },
    legend: chartLegend(showLegend, theme, props.width), xAxis: valueAxis(theme, false),
    yAxis: { ...categoryAxis(rows.map(row => row.label), theme), inverse: true },
    series: data.series.map((entry, index): BarSeriesOption => ({ type: 'bar', stack: 'total', name: entry.label,
      emphasis: focus, blur, itemStyle: { color: theme.color(index) },
      label: { show: !thumbnail && config['showValues'] === true, color: theme.ink },
      data: rows.map(row => ({ name: row.label, category: row.key, value: row.segments.find(segment => segment.key === entry.key)?.value ?? 0,
        payload: { row: row.key, series: entry.key }, itemStyle: { opacity: chartOpacity(props, row.key, entry.key) } })),
    })),
  }
}

export const fadeToTransparent = (color: string) => new graphic.LinearGradient(0, 0, 0, 1, [
  { offset: 0, color }, { offset: 1, color: 'transparent' },
])
