import { useMemo } from 'react'
import type { ReactElement } from 'react'
import { bindRows } from '../../shared/transforms'
import { comboChartSample, comboPreviewMeasures } from '../components/charts/basic/combo'
import { barRankingSample } from '../components/charts/bar'
import { CHART_COLORS } from '../registry/toolkit'
import type { ComponentDefinition, ComponentRenderProps } from '../registry/types'
import { defaultPropsOf, defaultStyleOf } from '../runtime/BlockFrame'

export interface SamplePreviewOptions {
  sample?: ReturnType<ComponentDefinition['sample']>
  interaction?: Pick<ComponentRenderProps, 'emit' | 'filter' | 'clearFilter' | 'selection'>
}

interface Props extends SamplePreviewOptions {
  definition: ComponentDefinition<unknown>
  width: number
  height: number
  thumbnail?: boolean
  previewConfig?: Record<string, unknown>
  previewStyle?: Record<string, unknown>
  includeSampleGroup?: boolean
}

const ignoreEvent = () => {}

const { blue, teal, orange, amber, pink, purple } = CHART_COLORS
const customComboPalette = [teal, orange, purple]
const comboPalettes: Record<string, string[]> = {
  'bar-line': [blue, amber],
  'stacked-line': [blue, teal, orange],
  'area-line': [purple, teal],
  'bar-scatter': [blue, pink],
  pareto: [purple, amber],
}

function comboSamplePalette(config: Record<string, unknown>): string[] {
  const composition = config['composition']
  const series = config['comboPreviewSeries']
  if (composition === 'custom' && Array.isArray(series)) {
    // Keep each sample measure's color when a preceding series is hidden.
    return series.map((entry, index) =>
      customComboPalette[comboPreviewMeasures.findIndex(name => name === entry?.name)] ?? customComboPalette[index % customComboPalette.length])
  }
  return typeof composition === 'string' ? comboPalettes[composition] ?? comboPalettes['bar-line'] : comboPalettes['bar-line']
}

const thumbnailOptions = ['showLegend', 'showLabels', 'showPercent', 'showValue', 'showValues', 'showBrush', 'interactive']
const heatThumbnailValues = [
  [14, 25, 42, 69, 94, 74, 53],
  [24, 34, 58, 87, 98, 84, 62],
  [37, 58, 77, 94, 79, 57, 36],
  [56, 77, 83, 64, 47, 30, 21],
]
const heatThumbnailSample = {
  rows: heatThumbnailValues.flatMap((values, row) => values.map((value, column) => ({ row, column, value }))),
  mapping: { category: 'row', series: 'column', value: 'value' },
}
const signedBarSample = {
  rows: [
    ['一月', 46, -32], ['二月', 62, -38], ['三月', 54, -21], ['四月', 80, -48], ['五月', 41, -43],
  ].flatMap(([period, inflow, outflow]) => [
    { period, type: '流入', value: inflow }, { period, type: '流出', value: outflow },
  ]),
  mapping: { category: 'period', series: 'type', value: 'value' },
}

const intervalLineSample = {
  rows: [55, 62, 59, 72, 78, 74, 83, 89].map((value, index) => ({
    周次: `第 ${index + 1} 周`, 完成量: value, 下限: value - 7 - index % 3, 上限: value + 9 + index % 4,
  })),
  mapping: { category: '周次', value: '完成量', lower: '下限', upper: '上限' },
}

export type SampleConfiguration = Pick<Props, 'sample' | 'previewConfig' | 'includeSampleGroup' | 'thumbnail'>

export function componentSample(definition: ComponentDefinition<unknown>, {
  sample: previewSample, previewConfig, includeSampleGroup = true, thumbnail = false,
}: SampleConfiguration = {}) {
  const sample = previewSample ?? (thumbnail && definition.id === 'chart.heatmap' && previewConfig?.['mode'] !== 'calendar' ? heatThumbnailSample
    : definition.id === 'chart.bar' && previewConfig?.['sampleSigned'] === true ? signedBarSample
    : definition.id === 'chart.bar' && previewConfig?.['mode'] === 'ranking' ? barRankingSample()
    : definition.id === 'chart.line' && previewConfig?.['intervalBand'] === true ? intervalLineSample
    : definition.id === 'chart.combo' ? comboChartSample(previewConfig?.['composition'])
    : definition.sample())
  const config = { ...defaultPropsOf(definition), ...previewConfig }
  if (definition.id === 'chart.combo' && config['mode'] === 'dual' &&
    (config['composition'] === 'bar-line' || config['composition'] === 'stacked-line')) config['rightUnit'] = '%'
  const mapping: Record<string, string> = { ...sample.mapping }
  if (!includeSampleGroup) delete mapping['group']
  let rows = sample.rows
  if (thumbnail) {
    for (const key of thumbnailOptions) {
      if (typeof config[key] === 'boolean') config[key] = false
    }
    if (definition.id === 'chart.pie' && previewConfig?.['mode'] === undefined) config['mode'] = 'pie'
    if (definition.id === 'chart.heatmap' && previewConfig?.['mode'] !== 'calendar') config['mode'] = 'matrix'
    if (definition.id === 'chart.parallel') {
      config['axisCount'] = 5
      rows = rows.slice(0, 4)
    }
  }
  const style = defaultStyleOf(definition)
  if (definition.id === 'chart.combo') style['palette'] = comboSamplePalette(config)
  return { sample: { rows, mapping }, config, style }
}

export function ComponentSample({ definition, width, height, thumbnail = false, previewConfig, previewStyle, includeSampleGroup = true,
  sample: previewSample, interaction }: Props): ReactElement {
  const { data, config, style } = useMemo(() => {
    const { sample, config, style } = componentSample(definition, { sample: previewSample, previewConfig, includeSampleGroup, thumbnail })
    return {
      data: definition.prepare(bindRows(sample.rows, sample.mapping, [], {}), config),
      config,
      style: previewStyle ? { ...style, ...previewStyle } : style,
    }
  }, [definition, thumbnail, previewConfig, previewStyle, includeSampleGroup, previewSample])
  const Preview = definition.render
  return <Preview data={data} config={config} style={style} width={width} height={height}
    thumbnail={thumbnail} emit={ignoreEvent} filter={{}} clearFilter={ignoreEvent} {...interaction} />
}
