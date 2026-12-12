import { ECHARTS_CATEGORIES, type EChartsCategory } from '../../shared/echartsCategories'
import { officialExamples, type OfficialExample } from '../../shared/officialExamples'
import type { LocalText } from '../../shared/schema'
import { filterGalleryComponents, galleryComponentCategories, type GalleryComponentEntry } from './galleryComponentCatalog'

type LibraryFacet = EChartsCategory | 'combo' | 'schedule'
type LibraryKind = 'all' | 'bindable' | 'sample'

export const galleryChartGroups = [
  { id: 'trend', name: { zh: '折线与趋势', en: 'Lines and trends' }, facets: ['line', 'candlestick', 'themeRiver'] },
  { id: 'ranking', name: { zh: '柱状与排行', en: 'Bars and rankings' }, facets: ['bar', 'pictorialBar'] },
  { id: 'proportion', name: { zh: '占比与进度', en: 'Proportion and progress' }, facets: ['pie', 'funnel', 'gauge'] },
  { id: 'distribution', name: { zh: '分布与相关', en: 'Distribution and correlation' },
    facets: ['scatter', 'boxplot', 'heatmap', 'radar', 'parallel', 'matrix'] },
  { id: 'structure', name: { zh: '关系与结构', en: 'Relationships and structure' },
    facets: ['graph', 'tree', 'treemap', 'sunburst', 'sankey', 'chord'] },
  { id: 'geography', name: { zh: '地图与路径', en: 'Maps and paths' }, facets: ['map', 'lines'] },
  { id: 'schedule', name: { zh: '日历与排程', en: 'Calendars and schedules' }, facets: ['calendar', 'schedule'] },
  { id: 'combination', name: { zh: '组合与自定义', en: 'Combinations and custom charts' },
    facets: ['combo', 'custom', 'graphic', 'rich'] },
  { id: 'webgl', name: { zh: '三维与高性能', en: '3D and high performance' },
    facets: ['globe', 'bar3D', 'scatter3D', 'surface', 'map3D', 'lines3D', 'line3D', 'scatterGL', 'linesGL', 'flowGL', 'graphGL'] },
] as const satisfies readonly { id: string; name: LocalText; facets: readonly LibraryFacet[] }[]

export type GalleryChartGroupId = typeof galleryChartGroups[number]['id']
export type { LibraryFacet, LibraryKind }

export const galleryChartFacets = new Map<LibraryFacet, LocalText>([
  ...ECHARTS_CATEGORIES.map(([id, zh, en]): [LibraryFacet, LocalText] => [id, { zh, en }]),
  ['combo', { zh: '组合图', en: 'Combination charts' }],
  ['schedule', { zh: '甘特图', en: 'Gantt charts' }],
])
galleryChartFacets.set('dataZoom', { zh: '缩放与联动', en: 'Zoom and linkage' })

const featureFacets = ['dataset', 'dataZoom'] as const
const combinationSamples = new Set(['mix-line-bar', 'mix-timeline-finance', 'calendar-pie', 'map-iceland-pie', 'calendar-graph'])
export const componentEntryKey = (entry: GalleryComponentEntry): string => `${entry.id}:${entry.variant ?? ''}`

function exampleFacets(example: OfficialExample): Set<LibraryFacet> {
  const facets = new Set<LibraryFacet>(example.categories)
  if (combinationSamples.has(example.id)) facets.add('combo')
  if (example.id === 'custom-gantt-flight') facets.add('schedule')
  if (example.id === 'dataset-encode1') facets.add('scatter')
  return facets
}

const components = new Map<string, { entry: GalleryComponentEntry; facets: Set<LibraryFacet> }>()
for (const group of galleryComponentCategories) {
  for (const entry of group.components) {
    const key = componentEntryKey(entry)
    const record = components.get(key) ?? { entry, facets: new Set<LibraryFacet>() }
    record.facets.add(group.id)
    if (entry.id === 'chart.combo' || entry.id.startsWith('chart.linked-')) record.facets.add('combo')
    if (entry.id.startsWith('chart.linked-')) record.facets.add('dataZoom')
    if (entry.id === 'process.gantt') record.facets.add('schedule')
    components.set(key, record)
  }
}
const samples = officialExamples.map(entry => ({ entry, facets: exampleFacets(entry) }))
const visualFacets = new Set<LibraryFacet>(galleryChartGroups.flatMap<LibraryFacet>(group => group.facets))

function belongsToGroup(facets: Set<LibraryFacet>, group: typeof galleryChartGroups[number] | undefined): boolean {
  if (!group || group.facets.some(facet => facets.has(facet))) return true
  return group.id === 'combination' && featureFacets.some(facet => facets.has(facet))
    && ![...facets].some(facet => visualFacets.has(facet))
}

export function galleryLibraryResults(category: GalleryChartGroupId | undefined, facet: LibraryFacet | undefined, query: string) {
  const group = galleryChartGroups.find(item => item.id === category)
  const eligible = ({ facets }: { facets: Set<LibraryFacet> }) => belongsToGroup(facets, group) && (!facet || facets.has(facet))
  const needle = query.normalize('NFKC').trim().toLowerCase()
  const componentMatches = needle ? new Set(filterGalleryComponents(undefined, needle)
    .flatMap(group => group.components.map(componentEntryKey))) : undefined
  const bindable = [...components].filter(([key, record]) => {
    if (!eligible(record)) return false
    if (!componentMatches || componentMatches.has(key)) return true
    return [...record.facets].some(id => matchesText(needle, id, galleryChartFacets.get(id)!))
  }).map(([, record]) => record.entry)
  const builtIn = samples.filter(record => eligible(record) && (!needle || matchesText(needle, record.entry.id, record.entry.name)
    || [...record.facets].some(id => matchesText(needle, id, galleryChartFacets.get(id)!)))).map(record => record.entry)
  return { bindable, builtIn }
}

function matchesText(query: string, id: string, label: LocalText): boolean {
  return [id, label.zh, label.en].some(value => value.normalize('NFKC').toLowerCase().includes(query))
}

export function availableGalleryFacets(category: GalleryChartGroupId | undefined): readonly LibraryFacet[] {
  const group = galleryChartGroups.find(item => item.id === category)
  return [...group?.facets ?? [], ...featureFacets.filter(facet =>
    [...components.values(), ...samples].some(record => belongsToGroup(record.facets, group) && record.facets.has(facet)))]
}
