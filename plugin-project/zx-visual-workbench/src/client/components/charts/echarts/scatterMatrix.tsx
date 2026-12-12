import type { EChartsOption, GraphicComponentOption, GridComponentOption, ScatterSeriesOption } from 'echarts'
import { defineComponent } from '../../../registry/types'
import { EChartsFrame } from './EChartsFrame'
import { chartOpacity, valueAxis, type ChartOptions } from './optionTypes'

const dimensionKeys = ['x', 'y', 'third', 'fourth'] as const

interface MatrixData {
  fields: string[]
  rows: { name: string; values: (number | null)[] }[]
}

const options: ChartOptions<MatrixData> = (props, theme) => {
  const { data, width, height, thumbnail } = props
  if (data.fields.length < 2 || !data.rows.length || width < 60 || height < 60) return
  const count = data.fields.length
  const margin = thumbnail ? 6 : 25
  const gap = thumbnail ? 4 : 8
  const cellWidth = (width - margin * 2 - gap * (count - 1)) / count
  const cellHeight = (height - margin * 2 - gap * (count - 1)) / count
  if (cellWidth <= 4 || cellHeight <= 4) return
  const grid: GridComponentOption[] = []
  const xAxis: NonNullable<EChartsOption['xAxis']>[] = []
  const yAxis: NonNullable<EChartsOption['yAxis']>[] = []
  const series: ScatterSeriesOption[] = []
  const labels: NonNullable<Extract<GraphicComponentOption, { elements?: unknown }>['elements']> = []
  const axis = valueAxis(theme, true)
  const bounds = data.fields.map((_, index) => {
    let min = Infinity
    let max = -Infinity
    for (const row of data.rows) {
      const value = row.values[index]
      if (value === null) continue
      min = Math.min(min, value)
      max = Math.max(max, value)
    }
    if (!Number.isFinite(min)) return { min: 0, max: 1 }
    const padding = (max - min || Math.abs(min) || 1) * 0.08
    return { min: min - padding, max: max + padding }
  })
  for (let row = 0; row < count; row++) {
    for (let col = 0; col <= row; col++) {
      const left = margin + col * (cellWidth + gap)
      const top = margin + row * (cellHeight + gap)
      if (row === col) {
        labels.push({ type: 'rect', shape: { x: left, y: top, width: cellWidth, height: cellHeight, r: 4 },
          silent: true, style: { fill: theme.surface, stroke: theme.grid } })
        labels.push({ type: 'text', left: left + 4, top: top + cellHeight / 2 - 6, silent: true,
          style: { text: data.fields[row], width: cellWidth - 8, overflow: 'truncate', fill: theme.ink, fontSize: thumbnail ? 9 : 11 } })
        continue
      }
      const gridIndex = grid.length
      grid.push({ left, top, width: cellWidth, height: cellHeight, show: true, borderColor: theme.grid })
      xAxis.push({ ...axis, ...bounds[col], gridIndex, splitNumber: 2,
        axisLabel: { ...axis.axisLabel, show: !thumbnail && row === count - 1 && cellWidth > 64, hideOverlap: true } })
      yAxis.push({ ...axis, ...bounds[row], gridIndex, splitNumber: 2,
        axisLabel: { ...axis.axisLabel, show: !thumbnail && col === 0 && cellHeight > 50, hideOverlap: true } })
      series.push({ type: 'scatter', name: `${data.fields[col]} × ${data.fields[row]}`, xAxisIndex: gridIndex, yAxisIndex: gridIndex,
        symbolSize: thumbnail ? 4 : 6, itemStyle: { color: theme.accent, opacity: 0.75 },
        emphasis: { itemStyle: { opacity: 1, borderColor: theme.ink, borderWidth: 1 } },
        data: data.rows.flatMap(({ values, name }) => values[col] == null || values[row] == null ? [] : [{
          name, category: name, value: [values[col], values[row]], itemStyle: { opacity: chartOpacity(props, name) * 0.8 },
        }]),
      })
    }
  }
  return { grid, xAxis: xAxis.flat(), yAxis: yAxis.flat(), series, graphic: { elements: labels } }
}

export const scatterMatrixChart = defineComponent<MatrixData>({
  id: 'chart.scatter-matrix',
  kind: 'chart', source: 'self', version: '1.0.0',
  name: { zh: '散点矩阵', en: 'Scatter matrix' },
  description: { zh: '将多个数值字段两两配对，查看相关性、聚集和异常点。', en: 'Compare pairs of numeric fields to see correlation, clusters and outliers.' },
  keywords: ['散点矩阵', '散点图矩阵', 'scatter matrix', 'pair plot'],
  variants: [],
  fields: [
    { key: 'x', label: { zh: '第一指标', en: 'First measure' }, role: 'value', required: true },
    { key: 'y', label: { zh: '第二指标', en: 'Second measure' }, role: 'value', required: true },
    { key: 'third', label: { zh: '第三指标', en: 'Third measure' }, role: 'value', required: false },
    { key: 'fourth', label: { zh: '第四指标', en: 'Fourth measure' }, role: 'value', required: false },
    { key: 'label', label: { zh: '对象名称', en: 'Item name' }, role: 'label', required: false },
  ],
  propsSchema: { type: 'object', properties: {} },
  styleSchema: { type: 'object', properties: { accent: { type: 'color', title: { zh: '主色', en: 'Accent' } } } },
  events: [
    { type: 'hover', label: { zh: '悬停数据点', en: 'Hover point' }, payload: '{ category, value, series }' },
    { type: 'selection', label: { zh: '选中对象', en: 'Select item' }, payload: '{ category, value, series }' },
  ],
  sample: () => ({
    rows: Array.from({ length: 24 }, (_, i) => ({
      对象: `团队 ${i + 1}`, 成本: 23 + (i * 17 % 61), 工时: 40 + i * 3 + i * 7 % 18,
      产量: 38 + i * 11 % 69 + (i * 17 % 61) * 0.6,
    })),
    mapping: { x: '成本', y: '工时', third: '产量', label: '对象' },
  }),
  prepare: ({ rows, mapping }) => {
    const fields = [...new Set(dimensionKeys.flatMap(key => mapping[key] ? [mapping[key]] : []))]
    return {
      fields,
      rows: rows.map((row, index) => ({
        name: String(row[mapping.label ?? ''] ?? index + 1),
        values: fields.map(field => {
          const raw = row[field]
          const value = typeof raw === 'number' || typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN
          return Number.isFinite(value) ? value : null
        }),
      })),
    }
  },
  render: props => <EChartsFrame props={props} label="散点矩阵" options={options} />,
})
