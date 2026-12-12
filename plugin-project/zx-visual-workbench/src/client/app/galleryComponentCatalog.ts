import type { LocalText } from '../../shared/schema'
import { getDraftComponentGuidance, type DraftComponentVariant } from '../../shared/draftComponentGuidance.ts'
import { defaultComboPreviewSeries } from '../components/charts/basic/combo'
import { registry } from '../registry'
import type { ComponentDefinition } from '../registry/types'

type ChartPurpose = 'compare' | 'trend' | 'share' | 'distribution' | 'conversion'
export type ChartFindMode = 'shape' | 'purpose'
export type GalleryVariantValues = Record<string, string | number | boolean>

export interface GalleryComponentEntry {
  id: string
  name: LocalText
  definition: ComponentDefinition<unknown>
  purposes?: readonly ChartPurpose[]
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

const purposes: Record<ChartPurpose, LocalText> = {
  compare: { zh: '做比较', en: 'Compare values' },
  trend: { zh: '看趋势', en: 'Track trends' },
  share: { zh: '看占比', en: 'See composition' },
  distribution: { zh: '看分布', en: 'Explore distributions' },
  conversion: { zh: '看转化', en: 'Track conversion' },
}

const charts: readonly [string, ...ChartPurpose[]][] = [
  ['chart.bar', 'compare'],
  ['chart.line', 'trend'],
  ['chart.pie', 'share'],
  ['chart.scatter', 'distribution'],
  ['chart.combo', 'compare', 'trend'],
  ['chart.waterfall', 'compare'],
  ['chart.histogram', 'distribution'],
  ['chart.heatmap', 'distribution'],
  ['chart.boxplot', 'distribution'],
  ['chart.radar', 'compare'],
  ['chart.funnel', 'conversion'],
  ['chart.treemap', 'share'],
  ['chart.sunburst', 'share'],
  ['chart.parallel', 'distribution'],
  ['chart.map', 'distribution'],
  ['chart.candlestick', 'trend'],
  ['chart.theme-river', 'trend'],
]

const categories = {
  charts: { name: { zh: '图表', en: 'Charts' }, ids: charts.map(([id]) => id) },
  tables: { name: { zh: '表格', en: 'Tables' }, ids: ['ui.table', 'ui.detail-list', 'ui.rank-list', 'ui.pivot-table'] },
  metrics: { name: { zh: '指标卡', en: 'Metric cards' }, ids: ['ui.metric-card', 'ui.compare-panel', 'ui.progress-bar', 'chart.gauge'] },
  process: { name: { zh: '关系与流程', en: 'Relationships and processes' }, ids: [
    'chart.tree', 'chart.graph', 'chart.sankey', 'chart.lines', 'process.flow-chart', 'process.event-timeline',
    'process.org-tree', 'process.gantt', 'process.swimlane', 'process.dependency-graph',
  ] },
  filters: { name: { zh: '筛选器', en: 'Filters' }, ids: ['ui.select', 'ui.multi-select', 'ui.date-range', 'ui.search', 'ui.radio-toggle', 'ui.number-range', 'ui.filter-status'] },
  content: { name: { zh: '文字与标注', en: 'Text and annotations' }, ids: ['ui.text-block', 'ui.image-block', 'ui.annotation'] },
}

export type GalleryComponentCategory = keyof typeof categories
const chartPurposes = new Map(charts.map(([id, ...tags]) => [id, tags] as const))

const baseCategories = (Object.keys(categories) as GalleryComponentCategory[]).map(id => ({
  id,
  name: categories[id].name,
  components: categories[id].ids.flatMap<GalleryComponentEntry>(componentId => {
    const definition = registry.get(componentId)
    if (!definition) return []
    return [{
      id: componentId, name: definition.name, definition, purposes: chartPurposes.get(componentId),
      ...(componentId === 'chart.pie' ? { values: { mode: 'pie' } } : {}),
    }]
  }),
}))

interface ChartVariant {
  id: string
  variant: string
  name: LocalText
  values: GalleryVariantValues
  purposes: readonly ChartPurpose[]
  featured?: true
  standalone?: true
  aliases?: readonly string[]
  detailsName?: LocalText
  description?: LocalText
}

const combinationName = { zh: '组合图', en: 'Combination charts' }
const barLineName = { zh: '柱线组合图', en: 'Bar and line chart' }

const chartVariants: ChartVariant[] = [
  { id: 'chart.bar', variant: 'horizontal', name: { zh: '横向柱状图', en: 'Horizontal bar chart' },
    values: { orientation: 'horizontal' }, purposes: ['compare'], featured: true, aliases: ['条形图', '横向条形图'] },
  { id: 'chart.bar', variant: 'vertical', name: { zh: '纵向柱状图', en: 'Column chart' },
    values: { orientation: 'vertical' }, purposes: ['compare'], aliases: ['竖向柱状图', 'vertical bar chart'] },
  { id: 'chart.bar', variant: 'grouped', name: { zh: '分组柱状图', en: 'Grouped bar chart' },
    values: { mode: 'grouped' }, purposes: ['compare'], featured: true },
  { id: 'chart.bar', variant: 'stacked', name: { zh: '堆叠柱状图', en: 'Stacked bar chart' },
    values: { mode: 'stacked' }, purposes: ['share'], featured: true },
  { id: 'chart.bar', variant: 'percent-stacked', name: { zh: '100% 堆叠柱状图', en: '100% stacked bar chart' },
    values: { mode: 'percent-stacked' }, purposes: ['share'], featured: true, aliases: ['百分比堆叠', '百分比堆叠柱状图', '100%堆叠'] },
  { id: 'chart.bar', variant: 'horizontal-stacked', name: { zh: '堆叠条形图', en: 'Horizontal stacked bar chart' },
    values: { orientation: 'horizontal', mode: 'stacked' }, purposes: ['share'], aliases: ['横向堆叠柱状图'] },
  { id: 'chart.bar', variant: 'signed', name: { zh: '正负条形图', en: 'Diverging bar chart' },
    values: { orientation: 'horizontal', mode: 'stacked', sampleSigned: true }, purposes: ['compare'] },
  { id: 'chart.line', variant: 'area', name: { zh: '面积图', en: 'Area chart' },
    values: { lineShape: 'area' }, purposes: ['trend'], featured: true },
  { id: 'chart.line', variant: 'gradient', name: { zh: '渐变面积图', en: 'Gradient area chart' },
    values: { lineShape: 'gradient' }, purposes: ['trend'], aliases: ['渐变折线图'] },
  { id: 'chart.pie', variant: 'pie', name: { zh: '普通饼图', en: 'Standard pie chart' },
    values: { mode: 'pie' }, purposes: ['share'], aliases: ['饼图', 'pie chart'] },
  { id: 'chart.pie', variant: 'donut', name: { zh: '环形图', en: 'Donut chart' },
    values: { mode: 'donut' }, purposes: ['share'], featured: true, aliases: ['甜甜圈图', 'doughnut chart'] },
  { id: 'chart.pie', variant: 'half-donut', name: { zh: '半环形图', en: 'Half donut chart' },
    values: { mode: 'half-donut' }, purposes: ['share'] },
  { id: 'chart.pie', variant: 'rounded-donut', name: { zh: '圆角环形图', en: 'Rounded donut chart' },
    values: { mode: 'rounded-donut' }, purposes: ['share'] },
  { id: 'chart.pie', variant: 'nested-donut', name: { zh: '多层环形图', en: 'Nested donut chart' },
    values: { mode: 'nested-donut' }, purposes: ['share'], aliases: ['多层环形', '多层环形饼图'] },
  { id: 'chart.pie', variant: 'rose', name: { zh: '玫瑰图', en: 'Rose chart' },
    values: { mode: 'rose' }, purposes: ['share'], aliases: ['南丁格尔玫瑰图'] },
  { id: 'chart.scatter', variant: 'bubble', name: { zh: '气泡图', en: 'Bubble chart' },
    values: { mode: 'bubble' }, purposes: ['distribution'], featured: true },
  { id: 'chart.funnel', variant: 'pyramid', name: { zh: '金字塔图', en: 'Pyramid chart' },
    values: { mode: 'pyramid' }, purposes: ['conversion'], featured: true },
  { id: 'chart.combo', variant: 'bar-line', name: barLineName,
    values: { composition: 'bar-line' }, purposes: ['compare', 'trend'], standalone: true, aliases: ['柱状图&折线图', '柱形＋折线'],
    description: { zh: '用柱形比较规模，用折线展示趋势或比率。', en: 'Compare amounts with bars and show a trend or rate with a line.' } },
  { id: 'chart.combo', variant: 'stacked-line', name: { zh: '堆叠柱＋折线', en: 'Stacked bars and line' },
    values: { composition: 'stacked-line' }, purposes: ['compare', 'trend'], standalone: true, aliases: ['堆叠柱折线图', '堆叠柱加折线'],
    description: { zh: '堆叠柱显示各部分对总量的贡献，折线展示另一项指标。', en: 'Show contributions to a total with stacked bars and track another measure with a line.' } },
  { id: 'chart.combo', variant: 'area-line', name: { zh: '面积＋折线', en: 'Area and line' },
    values: { composition: 'area-line', mode: 'shared' }, purposes: ['trend'], standalone: true, aliases: ['面积折线图'],
    description: { zh: '用面积显示实际走势，叠加目标或对照折线。', en: 'Show actual values as an area and overlay a target or comparison line.' } },
  { id: 'chart.combo', variant: 'bar-scatter', name: { zh: '柱形＋散点', en: 'Bars and points' },
    values: { composition: 'bar-scatter', mode: 'shared' }, purposes: ['compare'], standalone: true, aliases: ['柱形散点图', '柱状图加散点'],
    description: { zh: '用柱形展示各分类的实际值，用点标出目标或参考值。', en: 'Show actual values as bars and mark targets or reference values with points.' } },
  { id: 'chart.combo', variant: 'pareto', name: { zh: '帕累托图', en: 'Pareto chart' },
    values: { composition: 'pareto' }, purposes: ['compare'], standalone: true, aliases: ['帕累托', '排列图'],
    description: { zh: '柱形按数值降序排列，折线显示累计占比。', en: 'Bars rank values from largest to smallest and the line shows cumulative share.' } },
  { id: 'chart.combo', variant: 'custom', name: { zh: '自定义组合', en: 'Custom combination' },
    values: { composition: 'custom' }, purposes: ['compare', 'trend'], standalone: true,
    description: { zh: '选择每个样例系列的图形和纵轴，即时查看组合效果。', en: 'Choose each sample series’s shape and axis and see the combination update.' } },
  { id: 'chart.combo', variant: 'shared', name: { zh: '单轴柱线图', en: 'Shared-axis bar and line chart' },
    values: { composition: 'bar-line', mode: 'shared' }, purposes: ['compare', 'trend'], detailsName: barLineName },
  { id: 'chart.combo', variant: 'dual', name: { zh: '双轴柱线图', en: 'Dual-axis bar and line chart' },
    values: { composition: 'bar-line', mode: 'dual' }, purposes: ['compare', 'trend'], detailsName: barLineName, aliases: ['双轴组合图'] },
]

const baseCharts = baseCategories.find(group => group.id === 'charts')?.components ?? []
export const echartsLibraryName = { zh: '组件库（EChart）', en: 'Component library (EChart)' }
const echartsPresets = [
  { id: 'line', componentId: 'chart.line', aliases: ['ECharts', '趋势', '看趋势', '面积图', '时间序列'],
    values: { rangeZoom: true, mode: 'multi' } },
  { id: 'pie', componentId: 'chart.pie', aliases: ['ECharts', '占比', '构成', '甜甜圈', '环形图', '玫瑰图', '南丁格尔'],
    values: { renderer: 'echarts', mode: 'pie' } },
] as const
export type EChartsGalleryCategory = typeof echartsPresets[number]['id']
export const echartsGalleryCategories = echartsPresets.flatMap(preset => {
  const entry = baseCharts.find(item => item.id === preset.componentId)
  return entry ? [{ id: preset.id, name: entry.name, components: [{
    ...entry, variant: 'echarts', aliases: preset.aliases, values: preset.values,
  }] }] : []
}) satisfies GalleryComponentGroup[]

const variants = chartVariants.flatMap<GalleryComponentEntry & Pick<ChartVariant, 'featured' | 'standalone'>>(variant => {
  const entry = baseCharts.find(chart => chart.id === variant.id)
  return entry ? [{ ...entry, ...variant }] : []
})
const standaloneCombinations = variants.filter(entry => entry.standalone)
const extraVariants = variants.filter(entry => !entry.standalone)
export const galleryComponentCategories = baseCategories.map(group => group.id === 'charts'
  ? { ...group, components: [...group.components.filter(component => component.id !== 'chart.combo'), ...standaloneCombinations] }
  : group)
const directoryByCategory = new Map(galleryComponentCategories.map(group => [group.id, group]))

function groupByShape(groups: GalleryComponentGroup[]): GalleryComponentGroup[] {
  return groups.flatMap(group => group.id === 'charts' ? [
    { ...group, components: group.components.filter(entry => entry.id !== 'chart.combo') },
    { id: 'combinations', name: combinationName, components: group.components.filter(entry => entry.id === 'chart.combo') },
  ].filter(section => section.components.length > 0) : [group])
}

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().trim()

function searchEntries(entries: readonly GalleryComponentEntry[], query: string): GalleryComponentEntry[] {
  if ([normalize(combinationName.zh), normalize(combinationName.en), 'chart.combo'].includes(query)) {
    return standaloneCombinations.filter(entry => entries.includes(entry))
  }
  const terms = query.split(/\s+/u)
  const matches = (values: readonly string[]) => terms.every(term => values.some(value => normalize(value).includes(term)))
  const names = (entry: GalleryComponentEntry) => [entry.name.zh, entry.name.en, ...(entry.aliases ?? [])]
  const exact = entries.filter(entry => [...names(entry), entry.variant ? '' : entry.id].some(value => normalize(value) === query))
  if (exact.length > 0) return exact
  return entries.filter(entry => matches(names(entry)) || (!entry.variant && matches([
    ...names(entry), entry.id, ...entry.definition.keywords, entry.definition.description.zh, entry.definition.description.en,
  ])))
}

export function filterEChartsGalleryComponents(query: string, category?: EChartsGalleryCategory): GalleryComponentGroup[] {
  const search = normalize(query)
  return echartsGalleryCategories.filter(group => category === undefined || group.id === category).flatMap(group => {
    const components = searchEntries(group.components, search)
    return components.length > 0 ? [{ ...group, components }] : []
  })
}

/** Lists gallery components for one category or searches the entire gallery when category is omitted. */
export function filterGalleryComponents(category: GalleryComponentCategory | undefined, mode: ChartFindMode, query: string): GalleryComponentGroup[] {
  const search = normalize(query)
  if (category === undefined) {
    if (!search) return groupByShape(galleryComponentCategories)
    const groups = galleryComponentCategories.map(group => group.id === 'charts'
      ? { ...group, components: [...group.components, ...extraVariants] } : group)
    const matches = new Set(searchEntries(groups.flatMap(group => group.components), search))
    return groupByShape(groups.map(group => ({ ...group, components: group.components.filter(entry => matches.has(entry)) }))
      .filter(group => group.components.length > 0))
  }
  const group = directoryByCategory.get(category)
  if (!group) return []
  const usePurposes = category === 'charts' && mode === 'purpose'
  const entries = category === 'charts' && (search || usePurposes)
    ? [...group.components, ...extraVariants.filter(variant => search || variant.featured)] : group.components
  const components = search ? searchEntries(entries, search) : entries
  if (!usePurposes) return groupByShape([{ ...group, components }])
  return (Object.keys(purposes) as ChartPurpose[]).map(id => ({
    id,
    name: purposes[id],
    components: components.filter(entry => entry.purposes?.includes(id)),
  })).filter(purpose => purpose.components.length > 0)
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
  const dimension = commonDraftVariants.get(componentId)
  const field = dimension && schema.properties[dimension]
  if (!dimension || !field || field.type !== 'enum') return presets
  return [...presets, ...field.options.map(({ value, label }) => {
    const props = { [dimension]: value }
    return { id: String(value), name: label, props, guidance: getDraftComponentGuidance(componentId, props) }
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
