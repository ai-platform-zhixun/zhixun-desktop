import type { BoxplotSeriesOption, EChartsOption, HeatmapSeriesOption, RadarSeriesOption, ScatterSeriesOption } from 'echarts'
import { color } from 'echarts/core'
import type { radarChart } from '../basic/radar'
import type { boxplotChart } from '../stats/boxplot'
import type { funnelChart } from '../stats/funnel'
import type { gaugeChart } from '../stats/gauge'
import type { HeatmapData } from '../stats/heatmapData'
import type { parallelChart } from '../stats/parallel'
import { CHART_COLORS, formatNumber } from '../../../registry/toolkit'
import { LEGEND_FONT_SIZE, LEGEND_MARK_SIZE } from '../legendStyle'
import { categoryAxis, chartLegend, chartOpacity, plotGrid, valueAxis, type ChartOptions } from './optionTypes'

const focus = { focus: 'self' as const }
const blur = { itemStyle: { opacity: 0.35 } }

export const radarOptions: ChartOptions<ReturnType<typeof radarChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (data.axes.length < 3 || !data.groups.length) return
  const groups = config['mode'] === 'compare' ? data.groups : data.groups.slice(0, 1)
  const showLegend = groups.length > 1 && !thumbnail
  const series: RadarSeriesOption = { type: 'radar', emphasis: focus, blur, symbol: config['showDots'] === false ? 'none' : 'circle', symbolSize: 5,
    data: groups.map((group, index) => {
      const selectedColor = groups.length === 1 ? theme.accent : theme.color(index)
      const opacity = chartOpacity(props, group.name)
      return { name: group.name, category: group.name, value: group.values,
        itemStyle: { color: selectedColor, opacity }, lineStyle: { color: selectedColor, opacity, width: 2 },
        areaStyle: { color: selectedColor, opacity: config['showArea'] === false ? 0 : opacity * 0.18 } }
    }),
  }
  return { legend: chartLegend(showLegend, theme, props.width), radar: {
    indicator: data.axes.map(name => ({ name, max: Math.max(1, data.max * 1.05) })),
    center: ['50%', showLegend ? '54%' : '51%'], radius: thumbnail ? '77%' : '61%',
    splitNumber: Number(config['levels'] ?? 5), axisName: { color: theme.muted, fontSize: 10 },
    axisLine: { lineStyle: { color: theme.grid } }, splitLine: { lineStyle: { color: theme.grid } },
    splitArea: { show: false },
  }, series: [series] }
}

export const heatmapOptions: ChartOptions<HeatmapData> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (data.count === 0) return
  const calendar = data.mode === 'calendar' ? data.calendar : null
  const base = config['colorScale'] === 'green' ? theme.positive : theme.accent
  const ramp = Array.isArray(props.style['ramp']) ? props.style['ramp'].filter(value => typeof value === 'string').map(theme.resolve) : []
  const colors = ramp.length ? ramp : config['colorScale'] === 'multi'
    ? [theme.accent, theme.resolve(CHART_COLORS.teal), theme.positive, theme.warning]
    : [color.lerp(0.23, [theme.surface, base]) ?? theme.surface, base]
  const showLegend = config['showLegend'] !== false && !thumbnail
  const cells = calendar?.cells ?? data.matrix?.cells ?? []
  const series: HeatmapSeriesOption = {
    type: 'heatmap', coordinateSystem: calendar ? 'calendar' : 'cartesian2d', emphasis: focus, blur,
    itemStyle: { borderColor: theme.surface, borderWidth: 1 },
    label: { show: !thumbnail && config['showValues'] === true, fontSize: 10, color: theme.ink },
    data: cells.flatMap(cell => !cell?.has ? [] : [{
      name: calendar ? cell.date : cell.row, category: calendar ? cell.date : cell.row,
      value: calendar ? [cell.date, cell.value] : [cell.col, cell.row, cell.value], rawValue: cell.value,
      itemStyle: { opacity: chartOpacity(props, cell.row, cell.date, cell.col) },
      payload: { date: cell.date, row: cell.row, col: cell.col, series: cell.col },
    }]),
  }
  const visualMap = { show: showLegend, type: 'continuous' as const, min: data.min, max: data.max,
    dimension: calendar ? 1 : 2, orient: 'horizontal' as const, bottom: 1, left: 'center', itemWidth: LEGEND_MARK_SIZE, itemHeight: 75,
    textStyle: { color: theme.ink, fontSize: LEGEND_FONT_SIZE }, inRange: { color: colors }, calculable: false }
  if (calendar) return { visualMap, series: [series], calendar: {
    range: [calendar.cells[0].date, calendar.cells[calendar.cells.length - 1].date],
    left: 27, right: 10, top: 23, bottom: showLegend ? 31 : 7,
    cellSize: ['auto', 'auto'], yearLabel: { show: false },
    dayLabel: { firstDay: 1, nameMap: ['日', '一', '二', '三', '四', '五', '六'], color: theme.muted },
    monthLabel: { color: theme.muted }, splitLine: { show: false },
    itemStyle: { color: theme.grid, borderColor: theme.surface },
  } }
  return { visualMap, series: [series], grid: { ...plotGrid(false, true), bottom: showLegend ? 44 : 26 },
    xAxis: categoryAxis(data.matrix?.cols ?? [], theme), yAxis: { ...categoryAxis(data.matrix?.rows ?? [], theme), inverse: true } }
}

export const boxplotOptions: ChartOptions<ReturnType<typeof boxplotChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.groups.length) return
  const groups = data.groups.slice(0, Number(config['maxGroups'] ?? data.groups.length))
  const horizontal = config['orientation'] === 'horizontal'
  const categories = { ...categoryAxis(groups.map(group => group.category), theme), inverse: horizontal }
  const values = { ...valueAxis(theme, config['showGrid'] !== false), scale: true }
  const series: (BoxplotSeriesOption | ScatterSeriesOption)[] = [{ type: 'boxplot', name: '四分位区间', layout: horizontal ? 'vertical' : 'horizontal',
    emphasis: focus, blur, itemStyle: { color: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
    data: groups.map(group => ({ name: group.category, category: group.category,
      value: [group.min, group.q1, group.median, group.q3, group.max], rawValue: group.median,
      payload: { ...group }, itemStyle: { opacity: chartOpacity(props, group.category) } })),
  }]
  const points = (valuesOf: (group: typeof groups[number]) => readonly number[]) => groups.flatMap((group, index) => valuesOf(group).map(value => ({
    name: group.category, category: group.category, value: horizontal ? [value, index] : [index, value], rawValue: value,
    itemStyle: { opacity: chartOpacity(props, group.category) },
  })))
  if (config['showOutliers'] !== false) series.push({ type: 'scatter', name: '离群值', symbolSize: 6, itemStyle: { color: theme.warning }, data: points(group => group.outliers) })
  if (config['showMean'] === true) series.push({ type: 'scatter', name: '平均值', symbol: 'diamond', symbolSize: 7, itemStyle: { color: theme.positive }, data: points(group => [group.mean]) })
  const legend = !thumbnail && config['showLegend'] !== false
  return { xAxis: horizontal ? values : categories, yAxis: horizontal ? categories : values,
    grid: plotGrid(legend, horizontal), legend: chartLegend(legend, theme, props.width), series }
}

export const funnelOptions: ChartOptions<ReturnType<typeof funnelChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.stages.length) return
  const stages = config['mode'] === 'pyramid' ? [...data.stages].reverse() : data.stages
  return { series: [{ type: 'funnel', sort: 'none', left: '9%', right: '9%', top: 8, bottom: 8, minSize: '16%', gap: 2,
    label: { show: !thumbnail, position: 'inside', color: '#fff', fontSize: 11, formatter: item => {
      const stage = stages[item.dataIndex]
      if (!stage) return item.name
      return [stage.category, config['showValue'] !== false ? formatNumber(stage.value) : '',
        config['showPercent'] !== false ? `${(stage.share * 100).toFixed(1)}%` : ''].filter(Boolean).join('  ')
    } }, emphasis: focus, blur,
    data: stages.map((stage, index) => ({ name: stage.category, category: stage.category,
      value: stage.value, payload: { share: stage.share, conversion: stage.conversion },
      itemStyle: { color: theme.color(index), opacity: chartOpacity(props, stage.category) } })),
  }] }
}

export const gaugeOptions: ChartOptions<ReturnType<typeof gaugeChart.prepare>> = ({ data, config, thumbnail }, theme) => {
  if (!data.hasValue) return
  const semi = config['mode'] === 'semicircle'
  const normalized = (value: number) => Math.max(0, Math.min(1, (value - data.min) / (data.max - data.min || 1)))
  const warn = normalized(Number(config['warnAt'] ?? 70))
  const danger = Math.max(warn, normalized(Number(config['dangerAt'] ?? 90)))
  const valueColor = data.band === 'danger' ? theme.negative : data.band === 'warn' ? theme.warning : theme.positive
  return { series: [{ type: 'gauge', min: data.min, max: data.max, startAngle: semi ? 180 : 90, endAngle: semi ? 0 : -269.9,
    center: ['50%', semi ? '65%' : '50%'], radius: thumbnail ? '88%' : '79%',
    progress: { show: false }, axisLine: { lineStyle: { width: 12, color: [[warn, theme.positive], [danger, theme.warning], [1, theme.negative]] } },
    axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
    pointer: { show: config['showPointer'] !== false, length: '62%', width: 4, itemStyle: { color: valueColor } },
    anchor: { show: config['showPointer'] !== false, size: 6 },
    title: { show: !thumbnail, color: theme.muted, fontSize: 11, offsetCenter: [0, semi ? '21%' : '50%'] },
    detail: { show: !thumbnail && config['showValue'] !== false, color: theme.ink, fontSize: 20,
      valueAnimation: false, formatter: formatNumber, offsetCenter: [0, semi ? '45%' : '29%'] },
    data: [{ name: data.label, category: data.label, value: data.value, payload: { band: data.band } }],
  }] }
}

export const parallelOptions: ChartOptions<ReturnType<typeof parallelChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (data.axes.length < 2 || !data.rows.length) return
  const groups = [...new Set(data.rows.map(row => row.group))]
  const legend = !thumbnail && config['showLegend'] !== false && groups.length > 1
  const normalize = config['normalize'] === true
  return { legend: chartLegend(legend, theme, props.width), parallel: { left: 41, right: 41, top: legend ? 45 : 28, bottom: 22 },
    parallelAxis: data.axes.map((axis, dim) => ({ dim, name: axis.field,
      min: normalize ? axis.min : data.globalMin, max: normalize ? axis.max : data.globalMax,
      axisLabel: { color: theme.muted, fontSize: 9 }, nameTextStyle: { color: theme.ink },
      axisLine: { lineStyle: { color: theme.grid } }, areaSelectStyle: { width: config['showBrush'] === false ? 0 : 18 },
    })),
    series: groups.map((group, index) => ({ type: 'parallel', name: group, emphasis: focus,
      lineStyle: { color: theme.color(index), width: 1.2, opacity: 0.65 },
      data: data.rows.filter(row => row.group === group).map(row => ({ name: row.label, category: row.label,
        value: row.values.map(value => value ?? '-'), lineStyle: { opacity: chartOpacity(props, row.label, row.group) * 0.65 },
        payload: { label: row.label, group: row.group },
      })),
    })),
  }
}
