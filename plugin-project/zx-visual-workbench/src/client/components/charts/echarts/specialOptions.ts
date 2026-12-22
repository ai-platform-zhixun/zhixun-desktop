import type { EChartsOption, LinesSeriesOption, MapSeriesOption, ScatterSeriesOption } from 'echarts'
import { getMap, registerMap } from 'echarts/core'
import type { candlestickChart } from '../special/candlestick'
import type { customChart } from '../special/custom'
import type { linesChart } from '../special/lines'
import { GEO_PROVINCES, levelColorOf, unprojectLngLat, VIEW_H, VIEW_W, type MapData } from '../special/mapRealData'
import { pictorialSymbol, type pictorialBarsChart } from '../special/pictorialBars'
import type { themeRiverChart } from '../special/themeRiver'
import { cartesianOptions } from './cartesianOptions'
import { categoryAxis, chartLegend, chartOpacity, plotGrid, valueAxis, type ChartOptions } from './optionTypes'

const mapName = 'zx-workbench-provinces'

function registerProvinces(id: string, coordinates: (x: number, y: number) => [number, number]): string {
  if (getMap(id)) return id
  registerMap(id, { specialAreas: {}, geoJSON: { type: 'FeatureCollection', features: GEO_PROVINCES.map(province => ({
    type: 'Feature', properties: { name: province.name, cp: coordinates(...province.center) },
    geometry: { type: 'MultiPolygon', coordinates: province.paths.flatMap(path => {
      const vertices = [...path.matchAll(/(?:M|L)\s*(-?[\d.]+)[,\s]+(-?[\d.]+)/gu)].map(([, x, y]) => coordinates(Number(x), Number(y)))
      if (vertices.length < 3) return []
      return [[vertices.concat([vertices[0]])]]
    }) },
  })) } })
  return id
}

export function geographicProvinceMap(): string {
  return registerProvinces('zx-workbench-provinces-lng-lat', unprojectLngLat)
}

export const mapOptions: ChartOptions<MapData> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.hasProvinceData && !data.cities.length && !data.routes.length) return
  registerProvinces(mapName, (x, y) => [x, -y])
  const showLegend = !thumbnail && config['showLegend'] !== false && data.hasProvinceData
  const regionColor = (level: number) => levelColorOf(level, data.levels.length, config['colorScale'] === 'green' ? 'green' : 'blue')
  const showNames = !thumbnail && config['showLabels'] !== false && config['showProvinceNames'] !== false
  const series: (MapSeriesOption | LinesSeriesOption | ScatterSeriesOption)[] = [{ type: 'map', map: mapName, geoIndex: 0,
    emphasis: { itemStyle: { borderColor: theme.accent, borderWidth: 2 } },
    label: { show: showNames, color: theme.ink, fontSize: 10 },
    data: data.provinces.filter(province => province.hasValue).map(province => ({ name: province.name,
      category: province.name, value: province.value, payload: { province: province.name, percent: province.percent },
      itemStyle: { areaColor: regionColor(province.level), opacity: chartOpacity(props, province.name) },
    })),
  }]
  if (config['showRoutes'] !== false && data.routes.length) series.push({ type: 'lines', coordinateSystem: 'geo', geoIndex: 0,
    z: 3, effect: { show: !thumbnail && config['animated'] === true, symbolSize: 4, period: 3 },
    lineStyle: { color: theme.accent, curveness: 0.2 },
    data: data.routes.map(route => ({ name: `${route.source} → ${route.target}`, category: route.source,
      coords: [[route.sx, -route.sy], [route.tx, -route.ty]], value: route.value,
      payload: { source: route.source, target: route.target },
      lineStyle: { width: 0.8 + route.weight * 2.2, opacity: chartOpacity(props, route.source, route.target) * 0.65 },
    })),
  } as LinesSeriesOption)
  if (config['showMarkers'] !== false && data.cities.length) series.push({ type: 'scatter', coordinateSystem: 'geo', geoIndex: 0,
    z: 4, itemStyle: { color: theme.accent, borderWidth: 1, borderColor: theme.surface },
    label: { show: !thumbnail && config['showLabels'] === true, formatter: '{b}', position: 'right', color: theme.ink },
    data: data.cities.map(city => ({ name: city.name, category: city.name, value: [city.x, -city.y, city.value], rawValue: city.value,
      payload: { city: city.name }, symbolSize: city.radius * Number(config['markerScale'] ?? 1) * 2, itemStyle: { opacity: chartOpacity(props, city.name) },
    })),
  } as ScatterSeriesOption)
  const format = (value: number) => String(Number(value.toPrecision(5)))
  const labels = data.levels.map(level => level.lo === level.hi ? format(level.lo) : `${format(level.lo)}–${format(level.hi)}`)
  const slot = Math.max(68, ...labels.map(label => label.length * 6 + 24))
  const columns = Math.max(1, Math.floor((props.width - 16) / slot))
  const rows = showLegend ? Math.ceil(labels.length / columns) : 0
  const legend = showLegend ? labels.map((text, index) => ({ type: 'group' as const,
    bottom: 6 + (rows - 1 - Math.floor(index / columns)) * 16, left: 9 + index % columns * slot, silent: true,
    children: [{ type: 'rect' as const, shape: { width: 7, height: 7 }, style: { fill: regionColor(index) } },
      { type: 'text' as const, x: 10, style: { text, fontSize: 10, fill: theme.muted } }],
  })) : []
  const height = Math.max(1, props.height - 16 - rows * 16)
  const layoutSize = Math.max(1, Math.min(props.width - 18, height * VIEW_W / VIEW_H))
  // With geoIndex the geo component paints both polygons and labels. Give populated
  // regions first choice of space and keep nearby labels available on hover.
  const scale = layoutSize / VIEW_W
  const placed: { x: number; y: number; halfWidth: number }[] = []
  const regions = [...data.provinces].sort((a, b) => Number(b.hasValue) - Number(a.hasValue)).map(province => {
    const x = province.center[0] * scale
    const y = province.center[1] * scale
    const halfWidth = province.name.length * 5 + 2
    const show = showNames && (!data.hasProvinceData || province.hasValue) &&
      !placed.some(label => Math.abs(x - label.x) < halfWidth + label.halfWidth && Math.abs(y - label.y) < 13)
    if (show) placed.push({ x, y, halfWidth })
    return { name: province.name, label: { show, ...(province.hasValue ? {
      color: '#fff', textBorderColor: 'rgba(0,0,0,0.45)', textBorderWidth: 2,
    } : {}) }, ...(province.hasValue
      ? { itemStyle: { areaColor: regionColor(province.level), opacity: chartOpacity(props, province.name) } } : {}) }
  })
  return { geo: { map: mapName, regions, roam: !thumbnail, aspectScale: 1,
    layoutCenter: ['50%', `${(height / 2 + 8) * 100 / Math.max(1, props.height)}%`],
    layoutSize, label: { show: showNames, color: theme.ink, fontSize: 10 },
    itemStyle: { areaColor: theme.surface, borderColor: theme.grid },
    emphasis: { label: { show: showNames }, itemStyle: { borderColor: theme.accent } },
  }, graphic: legend, series }
}

export const linesOptions: ChartOptions<ReturnType<typeof linesChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.arcs.length) return
  const showLegend = !thumbnail && config['showLegend'] !== false
  const sources = [...new Set(data.arcs.map(arc => arc.source))]
  const series: EChartsOption['series'] = sources.map(source => ({
    name: source, type: 'lines', coordinateSystem: 'cartesian2d',
    effect: { show: !thumbnail && config['animated'] === true, symbolSize: 4, period: 3 },
    emphasis: { focus: 'series' }, blur: { lineStyle: { opacity: 0.35 } },
    data: data.arcs.filter(arc => arc.source === source).map(arc => ({ name: `${arc.source} → ${arc.target}`, category: arc.source,
      coords: [arc.from, arc.to], value: arc.value, payload: { source: arc.source, target: arc.target },
      lineStyle: { color: theme.resolve(arc.color), width: Math.max(1, arc.width / 3), opacity: chartOpacity(props, arc.source, arc.target) * 0.78,
        curveness: Math.min(0.5, Number(config['arcHeight'] ?? 30) / 100) },
    })),
  }))
  if (config['showPoints'] !== false) {
    const points = new Map(data.arcs.flatMap(arc => [[arc.source, arc.from] as const, [arc.target, arc.to] as const]))
    series.push({ type: 'scatter', symbolSize: 6, itemStyle: { color: theme.accent },
      label: { show: !thumbnail, formatter: '{b}', position: 'bottom', color: theme.ink, fontSize: 9 },
      data: [...points].map(([name, value]) => ({ name, value, category: name })),
    })
  }
  return { grid: { ...plotGrid(showLegend), left: 9, right: 9, bottom: 12 }, legend: chartLegend(showLegend, theme, props.width),
    xAxis: { type: 'value', show: false, min: 75, max: 940 }, yAxis: { type: 'value', show: false, inverse: true, min: 55, max: 680 }, series }
}

export const candlestickOptions: ChartOptions<ReturnType<typeof candlestickChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail, width } = props
  if (!data.candles.length) return
  const averages = config['showMA'] !== false ? data.ma : []
  const legend = averages.length > 0 && !thumbnail
  const up = theme.resolve(typeof config['upColor'] === 'string' ? config['upColor'] : theme.positive)
  const down = theme.resolve(typeof config['downColor'] === 'string' ? config['downColor'] : theme.negative)
  const series: EChartsOption['series'] = [{ type: 'candlestick', name: 'K 线', emphasis: { focus: 'self' },
    itemStyle: { color: up, color0: down, borderColor: up, borderColor0: down },
    data: data.candles.map(candle => ({ name: candle.time, category: candle.time,
      value: [candle.open, candle.close, candle.low, candle.high], rawValue: candle.close,
      payload: { ...candle }, itemStyle: { opacity: chartOpacity(props, candle.time) } })),
  }]
  averages.forEach((line, index) => series.push({ type: 'line', name: `MA ${line.period}`, symbol: 'none',
    lineStyle: { width: 1.2, color: theme.color(index + 1) }, data: line.values.map(value => value ?? '-') }))
  const days = categoryAxis(data.candles.map(candle => candle.time), theme)
  return { grid: plotGrid(legend), legend: chartLegend(legend, theme, props.width),
    xAxis: { ...days, axisLabel: { ...days.axisLabel, formatter: (time: string) => width < 300 ? time.replace(/^\d{4}-/u, '') : time } },
    yAxis: { ...valueAxis(theme), scale: true }, series }
}

export const riverOptions: ChartOptions<ReturnType<typeof themeRiverChart.prepare>> = ({ data, config, width, thumbnail }, theme) => {
  if (!data.times.length || !data.bands.length) return
  const start = Date.UTC(2000, 0, 1)
  const interval = 365 * 86400000
  const dates = data.times.map((_, index) => start + index * interval)
  const legend = config['showLegend'] !== false && !thumbnail
  return { legend: chartLegend(legend, theme, width), singleAxis: { type: 'time', left: 19, right: 19, top: legend ? 38 : 14, bottom: 22,
    minInterval: interval, axisLabel: { color: theme.muted, formatter: value => data.times[Math.round((Number(value) - start) / interval)] ?? '' },
    axisLine: { lineStyle: { color: theme.grid } }, splitLine: { show: false },
  }, series: [{ type: 'themeRiver', label: { show: !thumbnail && config['showLabels'] !== false, color: '#fff', fontSize: 10 },
    emphasis: { focus: 'self' }, data: data.bands.flatMap(band => dates.map((date, index): [number, number, string] =>
      [date, Math.max(0, band.upper[index] - band.lower[index]), band.name])),
  }] }
}

export const pictorialOptions: ChartOptions<ReturnType<typeof pictorialBarsChart.prepare>> = (props, theme) => {
  const { data, config, thumbnail } = props
  if (!data.items.length) return
  const horizontal = config['orientation'] === 'horizontal'
  const axes = { ...categoryAxis(data.items.map(item => item.category), theme), inverse: horizontal }
  const axis = valueAxis(theme, false)
  const values = { ...axis, axisLabel: { ...axis.axisLabel, formatter: (value: number) => axis.axisLabel.formatter(value * data.unitValue) } }
  return { xAxis: horizontal ? values : axes, yAxis: horizontal ? axes : values, grid: plotGrid(false, horizontal),
    series: [{ type: 'pictorialBar', symbol: pictorialSymbol(config['icon']), symbolRepeat: true, symbolClip: true,
      symbolSize: [13, 14], symbolMargin: Math.max(1, Number(config['gap'] ?? 2)), symbolBoundingData: data.maxStack,
      emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: 0.35 } },
      label: { show: !thumbnail, color: theme.ink, position: horizontal ? 'right' : 'top', formatter: entry => String(data.items[entry.dataIndex]?.value ?? '') },
      data: data.items.map((item, index) => ({ name: item.category, category: item.category,
        value: item.value / data.unitValue, rawValue: item.value, itemStyle: { color: theme.color(index), opacity: chartOpacity(props, item.category) },
      })),
    }] }
}

export const customOptions: ChartOptions<ReturnType<typeof customChart.prepare>> = (props, theme) => {
  const { data, config } = props
  const kind = config['chartType'] === 'dot' ? 'scatter' : config['chartType'] === 'bar' ? 'bar' : config['chartType'] === 'area' ? 'area' : 'line'
  return cartesianOptions({ ...props, config: { ...config,
    ...(config['showThreshold'] === true ? { referenceTarget: config['threshold'] } : {}),
    ...(config['showBand'] === true ? { referenceLower: config['bandMin'], referenceUpper: config['bandMax'] } : {}),
  }, data: { categories: data.categories, series: data.series.map(entry => ({ name: entry.name, kind, axis: 'left',
    points: entry.values.map(value => Number.isFinite(value) ? { value } : null),
  })) } }, theme)
}
