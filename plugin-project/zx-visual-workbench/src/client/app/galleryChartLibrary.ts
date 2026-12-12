import { ECHARTS_CATEGORIES, type EChartsCategory } from '../../shared/echartsCategories'
import { officialExamples, type OfficialExample } from '../../shared/officialExamples'
import type { LocalText } from '../../shared/schema'
import { filterGalleryComponents, galleryComponentCategories, type GalleryComponentEntry } from './galleryComponentCatalog'

type LibraryFacet = EChartsCategory | 'combo' | 'schedule' | 'materials'
type LibraryKind = 'all' | 'bindable' | 'sample'

export const galleryChartGroups = [
  { id: 'line', name: { zh: '折线图', en: 'Line charts' }, facets: ['line', 'line3D'] },
  { id: 'bar', name: { zh: '柱状图', en: 'Bar charts' }, facets: ['bar', 'pictorialBar', 'bar3D'] },
  { id: 'pie', name: { zh: '饼图', en: 'Pie charts' }, facets: ['pie'] },
  { id: 'scatter', name: { zh: '散点图', en: 'Scatter plots' }, facets: ['scatter', 'scatter3D', 'scatterGL'] },
  { id: 'graph', name: { zh: '关系图', en: 'Graphs' }, facets: ['graph', 'graphGL', 'chord'] },
  { id: 'map', name: { zh: '地图', en: 'Maps' }, facets: ['map', 'lines', 'map3D', 'lines3D', 'linesGL', 'globe'] },
  { id: 'combo', name: { zh: '组合图', en: 'Combination charts' }, facets: ['combo'] },
  { id: 'heatmap', name: { zh: '热力图', en: 'Heatmaps' }, facets: ['heatmap'] },
  { id: 'tree', name: { zh: '树图', en: 'Tree charts' }, facets: ['tree', 'treemap', 'sunburst'] },
  { id: 'radar', name: { zh: '雷达图', en: 'Radar charts' }, facets: ['radar'] },
  { id: 'funnel', name: { zh: '漏斗图', en: 'Funnel charts' }, facets: ['funnel'] },
  { id: 'gauge', name: { zh: '仪表盘', en: 'Gauges' }, facets: ['gauge'] },
  { id: 'boxplot', name: { zh: '箱线图', en: 'Box plots' }, facets: ['boxplot'] },
  { id: 'candlestick', name: { zh: 'K 线图', en: 'Candlesticks' }, facets: ['candlestick'] },
  { id: 'calendar', name: { zh: '日历图', en: 'Calendar charts' }, facets: ['calendar'] },
  { id: 'schedule', name: { zh: '甘特图', en: 'Gantt charts' }, facets: ['schedule'] },
  { id: 'sankey', name: { zh: '桑基图', en: 'Sankey diagrams' }, facets: ['sankey'] },
  { id: 'parallel', name: { zh: '平行坐标图', en: 'Parallel coordinates' }, facets: ['parallel'] },
  { id: 'matrix', name: { zh: '矩阵图', en: 'Matrix charts' }, facets: ['matrix'] },
  { id: 'themeRiver', name: { zh: '主题河流图', en: 'Theme rivers' }, facets: ['themeRiver'] },
  { id: 'surface', name: { zh: '曲面图', en: 'Surface charts' }, facets: ['surface'] },
  { id: 'flowGL', name: { zh: '流场图', en: 'Vector fields' }, facets: ['flowGL'] },
  { id: 'custom', name: { zh: '自定义图表', en: 'Custom charts' }, facets: ['custom'] },
] as const satisfies readonly { id: string; name: LocalText; facets: readonly LibraryFacet[] }[]

export const frequentlyUsedChartTypes = 7
export type GalleryChartGroupId = typeof galleryChartGroups[number]['id']
export type { LibraryFacet, LibraryKind }

export const galleryChartFacets = new Map<LibraryFacet, LocalText>([
  ...ECHARTS_CATEGORIES.map(([id, zh, en]): [LibraryFacet, LocalText] => [id, { zh, en }]),
  ['combo', { zh: '组合图', en: 'Combination charts' }],
  ['schedule', { zh: '甘特图', en: 'Gantt charts' }],
  ['materials', { zh: '页面素材', en: 'Page elements' }],
])
galleryChartFacets.set('dataZoom', { zh: '缩放与联动', en: 'Zoom and linkage' })

const featureFacets = ['dataset', 'dataZoom', 'materials'] as const
const combinationSamples = new Set(['mix-line-bar', 'mix-timeline-finance', 'calendar-pie', 'map-iceland-pie', 'calendar-graph'])
export const componentEntryKey = (entry: GalleryComponentEntry): string => `${entry.id}:${entry.variant ?? ''}`

function exampleFacets(example: OfficialExample): Set<LibraryFacet> {
  const facets = new Set<LibraryFacet>(example.categories)
  if (combinationSamples.has(example.id)) facets.add('combo')
  if (example.id === 'custom-gantt-flight') facets.add('schedule')
  if (example.id === 'dataset-encode1') facets.add('scatter')
  if (facets.has('graphic') || facets.has('rich')) facets.add('materials')
  return facets
}

const components = new Map<string, { entry: GalleryComponentEntry; facets: Set<LibraryFacet> }>()
for (const group of galleryComponentCategories) {
  for (const entry of group.components) {
    const key = componentEntryKey(entry)
    const record = components.get(key) ?? { entry, facets: new Set<LibraryFacet>() }
    if (entry.id === 'chart.combo' || entry.id.startsWith('chart.linked-')) record.facets.add('combo')
    else record.facets.add(group.id)
    if (entry.id.startsWith('chart.linked-')) record.facets.add('dataZoom')
    if (entry.id === 'process.gantt') {
      record.facets.delete('custom')
      record.facets.add('schedule')
    }
    if (group.id === 'graphic' || group.id === 'rich') record.facets.add('materials')
    components.set(key, record)
  }
}
const samples = officialExamples.map(entry => ({ entry, facets: exampleFacets(entry) }))
function belongsToGroup(facets: Set<LibraryFacet>, group: typeof galleryChartGroups[number] | undefined): boolean {
  return !group || group.facets.some(facet => facets.has(facet))
}

export function bindableGroupForSample(example: OfficialExample, currentGroup?: GalleryChartGroupId): GalleryChartGroupId | undefined {
  const facets = exampleFacets(example)
  const compatible = galleryChartGroups.filter(group => belongsToGroup(facets, group)
    && [...components.values()].some(component => belongsToGroup(component.facets, group)))
  return compatible.find(group => group.id === currentGroup)?.id
    ?? compatible.find(group => group.id === example.categories[0])?.id ?? compatible[0]?.id
}

export function galleryLibraryResults(category: GalleryChartGroupId | undefined, facet: LibraryFacet | undefined, query: string) {
  const group = galleryChartGroups.find(item => item.id === category)
  const needle = query.normalize('NFKC').trim().toLowerCase()
  const exactType = needle && galleryChartGroups.find(item => [item.id.toLowerCase(), item.name.zh, item.name.en.toLowerCase()].includes(needle))
  const requestedType = exactType || undefined
  const eligible = ({ facets }: { facets: Set<LibraryFacet> }) =>
    belongsToGroup(facets, group) && belongsToGroup(facets, requestedType) && (!facet || facets.has(facet))
  const componentMatches = needle && !requestedType ? new Set(filterGalleryComponents(undefined, needle)
    .flatMap(group => group.components.map(componentEntryKey))) : undefined
  const bindable = [...components].filter(([key, record]) => {
    if (!eligible(record)) return false
    if (!componentMatches || componentMatches.has(key)) return true
    return [...record.facets].some(id => matchesText(needle, id, galleryChartFacets.get(id)!))
  }).map(([, record]) => record.entry)
  const builtIn = samples.filter(record => eligible(record) && (!needle || requestedType || matchesText(needle, record.entry.id, record.entry.name)
    || [...record.facets].some(id => matchesText(needle, id, galleryChartFacets.get(id)!)))).map(record => record.entry)
  return { bindable, builtIn }
}

function countLibraryCards(category?: GalleryChartGroupId, selecting = false): number {
  const { bindable, builtIn } = galleryLibraryResults(category, undefined, '')
  return bindable.length + (selecting ? 0 : builtIn.length)
}

export const selectableLibraryCounts = {
  all: countLibraryCards(undefined, true),
  byType: new Map(galleryChartGroups.map(({ id }) => [id, countLibraryCards(id, true)])),
}

export const galleryLibraryCounts = {
  all: countLibraryCards(),
  byType: new Map(galleryChartGroups.map(({ id }) => [id, countLibraryCards(id)])),
}

function matchesText(query: string, id: string, label: LocalText): boolean {
  return [id, label.zh, label.en].some(value => value.normalize('NFKC').toLowerCase().includes(query))
}

export function availableGalleryFacets(category: GalleryChartGroupId | undefined): readonly LibraryFacet[] {
  const group = galleryChartGroups.find(item => item.id === category)
  const variants = group && group.facets.length > 1 ? [...group.facets] : []
  return [...variants, ...featureFacets.filter(facet =>
    [...components.values(), ...samples].some(record => belongsToGroup(record.facets, group) && record.facets.has(facet)))]
}
