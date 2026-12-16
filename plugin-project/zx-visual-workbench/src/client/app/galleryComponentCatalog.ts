import { ECHARTS_CATEGORIES, type EChartsCategory } from '../../shared/echartsCategories'
import type { LocalText } from '../../shared/schema'
import { getDraftComponentGuidance, type DraftComponentVariant } from '../../shared/draftComponentGuidance.ts'
import { defaultComboPreviewSeries } from '../components/charts/basic/combo'
import { registry } from '../registry'
import type { ComponentDefinition } from '../registry/types'

export type GalleryVariantValues = Record<string, string | number | boolean>

export interface GalleryComponentEntry {
  id: string
  name: LocalText
  definition: ComponentDefinition<unknown>
  variant?: string
  values?: GalleryVariantValues
  aliases?: readonly string[]
  detailsName?: LocalText
  description?: LocalText
}

export interface GalleryComponentGroup {
  id: string
  name: LocalText
  components: GalleryComponentEntry[]
}

interface ChartVariant {
  id: string
  variant: string
  name: LocalText
  values: GalleryVariantValues
  aliases?: readonly string[]
  detailsName?: LocalText
  description?: LocalText
}

const combinationName = { zh: '组合图', en: 'Combination charts' }
const barLineName = { zh: '柱线组合图', en: 'Bar and line chart' }

const chartVariants: ChartVariant[] = [
  { id: 'chart.bar', variant: 'horizontal', name: { zh: '横向柱状图', en: 'Horizontal bar chart' },
    values: { orientation: 'horizontal' }, aliases: ['条形图', '横向条形图'] },
  { id: 'chart.bar', variant: 'vertical', name: { zh: '纵向柱状图', en: 'Column chart' },
    values: { orientation: 'vertical' }, aliases: ['竖向柱状图', 'vertical bar chart'] },
  { id: 'chart.bar', variant: 'grouped', name: { zh: '分组柱状图', en: 'Grouped bar chart' },
    values: { mode: 'grouped' } },
  { id: 'chart.bar', variant: 'stacked', name: { zh: '堆叠柱状图', en: 'Stacked bar chart' },
    values: { mode: 'stacked' } },
  { id: 'chart.bar', variant: 'percent-stacked', name: { zh: '100% 堆叠柱状图', en: '100% stacked bar chart' },
    values: { mode: 'percent-stacked' }, aliases: ['百分比堆叠', '百分比堆叠柱状图', '100%堆叠'] },
  { id: 'chart.bar', variant: 'horizontal-stacked', name: { zh: '堆叠条形图', en: 'Horizontal stacked bar chart' },
    values: { orientation: 'horizontal', mode: 'stacked' }, aliases: ['横向堆叠柱状图'] },
  { id: 'chart.bar', variant: 'signed', name: { zh: '正负条形图', en: 'Diverging bar chart' },
    values: { orientation: 'horizontal', mode: 'stacked', sampleSigned: true } },
  { id: 'chart.bar', variant: 'ranking', name: { zh: '动态排名柱状图', en: 'Dynamic ranking chart' },
    values: { orientation: 'horizontal', mode: 'ranking' }, aliases: ['动态排序柱状图', 'bar race'] },
  { id: 'chart.line', variant: 'reference-target', name: { zh: '目标线预设', en: 'Target line preset' },
    values: { referenceTarget: 450, referenceLabels: true }, aliases: ['目标线', '达标线'],
    description: { zh: '叠加目标值，查看数值何时达到目标。', en: 'Overlay a target value to see when the series reaches it.' } },
  { id: 'chart.line', variant: 'reference-baseline', name: { zh: '基准线预设', en: 'Baseline preset' },
    values: { referenceBaseline: 400, referenceLabels: true }, aliases: ['基准线', '对照线'],
    description: { zh: '叠加一个固定基准，比较各期与基准的差异。', en: 'Compare each period with a fixed baseline.' } },
  { id: 'chart.line', variant: 'reference-band', name: { zh: '参考区间预设', en: 'Reference band preset' },
    values: { referenceLower: 320, referenceUpper: 440, referenceLabels: true }, aliases: ['参考区间', '允差带'],
    description: { zh: '用固定的上下限标出正常波动范围。', en: 'Shade the normal range between two fixed bounds.' } },
  { id: 'chart.line', variant: 'anomaly-points', name: { zh: '异常点标注', en: 'Anomaly markers' },
    values: { showAnomalies: true, anomalyThreshold: 470 }, aliases: ['异常点', '阈值标注'],
    description: { zh: '按异常字段或阈值标出折线上的数据点。', en: 'Mark line points from a flag field or a numeric threshold.' } },
  { id: 'chart.line', variant: 'multi', name: { zh: '多系列折线图', en: 'Multi-series line chart' },
    values: { mode: 'multi' } },
  { id: 'chart.line', variant: 'smooth', name: { zh: '平滑折线图', en: 'Smooth line chart' },
    values: { mode: 'multi', smooth: true } },
  { id: 'chart.line', variant: 'stacked', name: { zh: '堆叠折线图', en: 'Stacked line chart' },
    values: { mode: 'multi', stacked: true } },
  { id: 'chart.line', variant: 'stacked-area', name: { zh: '堆叠面积图', en: 'Stacked area chart' },
    values: { mode: 'multi', stacked: true, lineShape: 'area' } },
  { id: 'chart.line', variant: 'step', name: { zh: '阶梯折线图', en: 'Step line chart' },
    values: { step: 'end' }, aliases: ['阶梯线图', '方波图'] },
  { id: 'chart.line', variant: 'zoom', name: { zh: '可缩放折线图', en: 'Line chart with zoom' },
    values: { mode: 'multi', rangeZoom: true } },
  { id: 'chart.line', variant: 'interval-band', name: { zh: '区间带折线', en: 'Line with interval band' },
    values: { intervalBand: true }, aliases: ['置信带', '预测区间折线图'] },
  { id: 'chart.line', variant: 'area', name: { zh: '面积图', en: 'Area chart' },
    values: { lineShape: 'area' } },
  { id: 'chart.line', variant: 'gradient', name: { zh: '渐变面积图', en: 'Gradient area chart' },
    values: { lineShape: 'gradient' }, aliases: ['渐变折线图'] },
  { id: 'chart.pie', variant: 'pie', name: { zh: '普通饼图', en: 'Standard pie chart' },
    values: { mode: 'pie' }, aliases: ['饼图', 'pie chart'] },
  { id: 'chart.pie', variant: 'donut', name: { zh: '环形图', en: 'Donut chart' },
    values: { mode: 'donut' }, aliases: ['甜甜圈图', 'doughnut chart'] },
  { id: 'chart.pie', variant: 'half-donut', name: { zh: '半环形图', en: 'Half donut chart' },
    values: { mode: 'half-donut' } },
  { id: 'chart.pie', variant: 'rounded-donut', name: { zh: '圆角环形图', en: 'Rounded donut chart' },
    values: { mode: 'rounded-donut' } },
  { id: 'chart.pie', variant: 'nested-donut', name: { zh: '多层环形图', en: 'Nested donut chart' },
    values: { mode: 'nested-donut' }, aliases: ['多层环形', '多层环形饼图'] },
  { id: 'chart.pie', variant: 'rose', name: { zh: '玫瑰图', en: 'Rose chart' },
    values: { mode: 'rose' }, aliases: ['南丁格尔玫瑰图'] },
  { id: 'chart.scatter', variant: 'bubble', name: { zh: '气泡图', en: 'Bubble chart' },
    values: { mode: 'bubble' } },
  { id: 'chart.scatter', variant: 'brush', name: { zh: '框选联动散点图', en: 'Scatter with brush linking' },
    values: { brush: true }, aliases: ['刷选散点图', '框选联动'] },
  { id: 'chart.funnel', variant: 'pyramid', name: { zh: '金字塔图', en: 'Pyramid chart' },
    values: { mode: 'pyramid' } },
  { id: 'chart.combo', variant: 'bar-line', name: barLineName,
    values: { composition: 'bar-line' }, aliases: ['柱状图&折线图', '柱形＋折线'],
    description: { zh: '用柱形比较规模，用折线展示趋势或比率。', en: 'Compare amounts with bars and show a trend or rate with a line.' } },
  { id: 'chart.combo', variant: 'stacked-line', name: { zh: '堆叠柱＋折线', en: 'Stacked bars and line' },
    values: { composition: 'stacked-line' }, aliases: ['堆叠柱折线图', '堆叠柱加折线'],
    description: { zh: '堆叠柱显示各部分对总量的贡献，折线展示另一项指标。', en: 'Show contributions to a total with stacked bars and track another measure with a line.' } },
  { id: 'chart.combo', variant: 'area-line', name: { zh: '面积＋折线', en: 'Area and line' },
    values: { composition: 'area-line', mode: 'shared' }, aliases: ['面积折线图'],
    description: { zh: '用面积显示实际走势，叠加目标或对照折线。', en: 'Show actual values as an area and overlay a target or comparison line.' } },
  { id: 'chart.combo', variant: 'bar-scatter', name: { zh: '柱形＋散点', en: 'Bars and points' },
    values: { composition: 'bar-scatter', mode: 'shared' }, aliases: ['柱形散点图', '柱状图加散点'],
    description: { zh: '用柱形展示各分类的实际值，用点标出目标或参考值。', en: 'Show actual values as bars and mark targets or reference values with points.' } },
  { id: 'chart.combo', variant: 'pareto', name: { zh: '帕累托图', en: 'Pareto chart' },
    values: { composition: 'pareto' }, aliases: ['帕累托', '排列图'],
    description: { zh: '柱形按数值降序排列，折线显示累计占比。', en: 'Bars rank values from largest to smallest and the line shows cumulative share.' } },
  { id: 'chart.combo', variant: 'custom', name: { zh: '自定义组合', en: 'Custom combination' },
    values: { composition: 'custom' },
    description: { zh: '选择每个样例系列的图形和纵轴，即时查看组合效果。', en: 'Choose each sample series’s shape and axis and see the combination update.' } },
  { id: 'chart.combo', variant: 'shared', name: { zh: '单轴柱线图', en: 'Shared-axis bar and line chart' },
    values: { composition: 'bar-line', mode: 'shared' }, detailsName: barLineName },
  { id: 'chart.combo', variant: 'dual', name: { zh: '双轴柱线图', en: 'Dual-axis bar and line chart' },
    values: { composition: 'bar-line', mode: 'dual' }, detailsName: barLineName, aliases: ['双轴组合图'] },
]

export type GalleryComponentCategory = EChartsCategory

const calendarName = { zh: '日历热力图', en: 'Calendar heatmap' }

function componentEntry(id: string): GalleryComponentEntry {
  const definition = registry.get(id)
  if (!definition) throw new Error(`Missing ECharts gallery component: ${id}`)
  return { id, definition, name: definition.name }
}

const variants = chartVariants.map(variant => ({ ...componentEntry(variant.id), ...variant }))
const zoomLine = variants.find(entry => entry.id === 'chart.line' && entry.variant === 'zoom')
const combinationPresets = variants.filter(entry => entry.id === 'chart.combo')
const namedVariants = new Map<string, string>([
  ['chart.radar', 'mode'], ['chart.graph', 'mode'], ['chart.tree', 'orientation'], ['chart.gauge', 'mode'],
  ['chart.boxplot', 'orientation'], ['chart.dataset', 'mode'], ['chart.data-zoom', 'mode'],
  ['chart.rich-text', 'mode'], ['chart.bar-3d', 'mode'], ['chart.scatter-3d', 'mode'],
  ['chart.surface', 'mode'], ['chart.map-3d', 'mode'], ['chart.scatter-gl', 'mode'],
  ['chart.globe', 'mode'], ['chart.flow-gl', 'mode'],
])

function categoryEntries(category: EChartsCategory, id: string): GalleryComponentEntry[] {
  const entry = componentEntry(id)
  if (category === 'calendar') return [{ ...entry, name: calendarName, variant: 'calendar', values: { mode: 'calendar' } }]
  if (category === 'heatmap') return [{ ...entry, values: { mode: 'matrix' } }]
  const presets = variants.filter(preset => preset.id === id)
  const dimension = namedVariants.get(id)
  const schema = entry.definition.propsSchema
  const control = dimension && schema.type === 'object' ? schema.properties[dimension] : undefined
  if (dimension && control?.type === 'enum') {
    for (const { value, label } of control.options) {
      if (value === control.default) continue
      presets.push({ ...entry, variant: String(value), name: { zh: `${entry.name.zh} · ${label.zh}`,
        en: `${entry.name.en} · ${label.en}` }, values: { [dimension]: value } })
    }
  }
  return id === 'chart.pie' ? presets : [entry, ...presets]
}

export const galleryComponentCategories = ECHARTS_CATEGORIES.map(([id, zh, en, ...componentIds]) => {
  const components = componentIds.flatMap(componentId => categoryEntries(id, componentId))
  if (id === 'bar') components.push(...combinationPresets.filter(entry => !['area-line', 'custom'].includes(entry.variant)))
  if (id === 'line') components.push(...combinationPresets.filter(entry => entry.variant === 'area-line'))
  if (id === 'custom') components.push(...combinationPresets.filter(entry => entry.variant === 'custom'),
    componentEntry('chart.linked-ranking-trend'), componentEntry('chart.linked-status-details'))
  if (id === 'graphic') components.push(componentEntry('ui.section-heading'), componentEntry('ui.status-marker'))
  if (id === 'dataZoom' && zoomLine) components.push(zoomLine)
  return { id, name: { zh, en }, components }
})

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().trim()

export function filterGalleryComponents(category: GalleryComponentCategory | undefined, query: string): GalleryComponentGroup[] {
  const groups = category ? galleryComponentCategories.filter(group => group.id === category) : galleryComponentCategories
  const search = normalize(query)
  if (!search) return groups
  const terms = search.split(/\s+/u)
  const exact = new Set(groups.flatMap(group => group.components.filter(entry =>
    [entry.name.zh, entry.name.en, ...(entry.aliases ?? []), entry.variant ? '' : entry.id]
      .some(name => normalize(name) === search))))
  return groups.flatMap(group => {
    const components = group.components.filter(entry => {
      if (exact.size) return exact.has(entry)
      const fields = [entry.name.zh, entry.name.en, entry.id, ...(entry.aliases ?? []),
        group.id, group.name.zh, group.name.en, ...entry.definition.keywords]
      if (entry.id === 'chart.combo') fields.push(combinationName.zh, combinationName.en)
      return terms.every(term => fields.some(field => normalize(field).includes(term)))
    })
    return components.length ? [{ ...group, components }] : []
  })
}

export function galleryVariantPreview(definition: ComponentDefinition<unknown>, values: GalleryVariantValues) {
  const { sampleGrouping, lineShape, ...config } = values
  if (typeof lineShape === 'string') {
    config['area'] = lineShape !== 'line'
    config['areaFill'] = lineShape === 'gradient' ? 'gradient' : 'solid'
  }
  if (definition.id === 'dsh-context.timeline' && sampleGrouping === false) config['showBands'] = false
  const previewConfig = definition.id === 'chart.combo' && config['composition'] === 'custom'
    ? { ...config, comboPreviewSeries: defaultComboPreviewSeries } : config
  return { previewConfig, includeSampleGroup: sampleGrouping !== false }
}

/** Keep the tool's draft choices aligned with the presets the gallery can open. */
export function draftComponentVariants(componentId: string): DraftComponentVariant[] {
  const presets = variants.flatMap(entry => {
    const { variant, values, definition, name, aliases } = entry
    if (entry.id !== componentId || !variant || !values) return []
    const { previewConfig } = galleryVariantPreview(definition, values)
    const { comboPreviewSeries: _previewSeries, ...props } = previewConfig
    return [{ id: variant, name, props, aliases, guidance: getDraftComponentGuidance(componentId, props) }]
  })
  const schema = registry.get(componentId)?.propsSchema
  if (schema?.type !== 'object') return presets
  const dimension = commonDraftVariants.get(componentId) ?? namedVariants.get(componentId)
  const field = dimension && schema.properties[dimension]
  if (!dimension || !field || field.type !== 'enum') return presets
  return [...presets, ...field.options.filter(({ value }) => !presets.some(preset => preset.id === value)).map(({ value, label }) => {
    const props = { [dimension]: value }
    // A standalone component may inherit an older variant's name. Preserve the qualified variant request.
    const parent = registry.get(componentId)
    const collision = parent && registry.all().some(item => item.id !== componentId && item.name.zh === label.zh)
    const name = collision ? { ...label, zh: parent.name.zh + '（' + label.zh + '）' } : label
    return { id: String(value), name, props, guidance: getDraftComponentGuidance(componentId, props) }
  })]
}

const commonDraftVariants = new Map([
  ['chart.line', 'mode'],
  ['chart.heatmap', 'mode'],
  ['chart.gauge', 'mode'],
  ['chart.radar', 'mode'],
  ['chart.graph', 'mode'],
  ['chart.tree', 'orientation'],
  ['chart.boxplot', 'orientation'],
])
