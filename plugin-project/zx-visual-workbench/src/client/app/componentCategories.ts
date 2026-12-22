import type { ComponentDefinition } from '../registry/types'

export const COMPONENT_CATEGORIES = ['charts', 'tables', 'metrics', 'information', 'interactive'] as const
export type ComponentCategory = typeof COMPONENT_CATEGORIES[number]

export const FOUNDATION_CHART_GROUPS = [
  { id: 'core-charts', name: { zh: '常用基础图形', en: 'Core charts' },
    ids: ['chart.bar', 'chart.line', 'chart.pie', 'chart.scatter', 'chart.combo', 'chart.waterfall'] },
  { id: 'distribution-charts', name: { zh: '分布与多维', en: 'Distribution and multivariate charts' },
    ids: ['chart.effect-scatter', 'chart.heatmap', 'chart.boxplot', 'chart.radar', 'chart.parallel', 'chart.histogram'] },
  { id: 'metric-charts', name: { zh: '指标与转化', en: 'Metrics and conversion' }, ids: ['chart.funnel', 'chart.gauge'] },
  { id: 'relation-charts', name: { zh: '层级与流向', en: 'Hierarchy and flow' },
    ids: ['chart.tree', 'chart.treemap', 'chart.sunburst', 'chart.graph', 'chart.sankey'] },
  { id: 'geography-charts', name: { zh: '地理图形', en: 'Geographic charts' }, ids: ['chart.map', 'chart.lines'] },
  { id: 'specialty-charts', name: { zh: '专用图形', en: 'Specialty charts' },
    ids: ['chart.candlestick', 'chart.theme-river', 'chart.pictorial-bars', 'chart.custom'] },
] as const

const LAYOUT_IDS = new Set([
  'ui.card-container', 'ui.group-container', 'ui.grid-container', 'ui.columns-container',
  'ui.tabs-container', 'ui.collapse-panel', 'ui.popup-panel',
])
const TABLE_IDS = new Set(['ui.table', 'ui.sortable-table', 'ui.filterable-table', 'ui.rank-list', 'ui.detail-list', 'ui.pivot-table'])
const METRIC_IDS = new Set([
  'ui.metric-card', 'ui.number-display', 'ui.progress-bar', 'ui.rating-bar', 'ui.compare-panel', 'chart.gauge',
])
const INTERACTIVE_IDS = new Set([
  'ui.select', 'ui.multi-select', 'ui.radio-toggle', 'ui.date-range', 'ui.search', 'ui.tooltip-hint',
  'ui.pagination', 'ui.sort-control', 'ui.drill-down', 'ui.chart-link', 'ui.number-range', 'ui.filter-status',
])

export function componentCategory({ id, kind }: Pick<ComponentDefinition, 'id' | 'kind'>): ComponentCategory | 'layout' {
  if (LAYOUT_IDS.has(id)) return 'layout'
  if (TABLE_IDS.has(id)) return 'tables'
  if (METRIC_IDS.has(id)) return 'metrics'
  if (INTERACTIVE_IDS.has(id)) return 'interactive'
  return kind === 'chart' || kind === 'process' ? 'charts' : 'information'
}

export function componentsForCategory<T extends Pick<ComponentDefinition, 'id' | 'kind'>>(
  components: readonly T[], category: ComponentCategory | 'layout',
): T[] {
  return components.filter(component => componentCategory(component) === category)
}

export function categoryForKey(current: ComponentCategory, key: string): ComponentCategory | undefined {
  const index = COMPONENT_CATEGORIES.indexOf(current)
  const last = COMPONENT_CATEGORIES.length - 1
  switch (key) {
    case 'ArrowLeft': return COMPONENT_CATEGORIES[(index + last) % (last + 1)]
    case 'ArrowRight': return COMPONENT_CATEGORIES[(index + 1) % (last + 1)]
    case 'Home': return COMPONENT_CATEGORIES[0]
    case 'End': return COMPONENT_CATEGORIES[last]
    default: return undefined
  }
}

export const LIBRARY_GROUPS = {
  compare: { zh: '比较与排名', en: 'Comparison and ranking', query: /对比|比较|排名|差异|排行|compar|ranking|differences?/iu },
  trend: { zh: '走势与变化', en: 'Trends over time', query: /趋势|走势|同比|环比|随时间|change over time|trend|over time/iu },
  share: { zh: '占比与构成', en: 'Share and composition', query: /占比|构成|比例|组成|份额|饼图|pareto|share|proportion|composition|\bpie\b/iu },
  distribution: { zh: '分布与相关性', en: 'Distribution and correlation', query: /分布|关联性|相关性|相关关系|distribut|correlat/iu },
  relations: { zh: '关系与流程', en: 'Relationships and processes', query: /流程|关系图|组织架构|依赖|网络|关系链|flow|relation|dependency/iu },
  records: { zh: '记录与明细', en: 'Records and details', query: /明细|记录|表格|数据行|records?|tables?|details?/iu },
  metrics: { zh: '核心指标与目标', en: 'Metrics and targets', query: /目标|达成|进度|关键指标|指标|绩效|kpi|targets?|metrics?|progress/iu },
  profile: { zh: '摘要与画像', en: 'Summaries and profiles', query: /画像|概览|摘要|档案|profile|summary|brief/iu },
  evidence: { zh: '证据与附件', en: 'Evidence and attachments', query: /证据|来源|附件|文件|evidence|attachment|sources?/iu },
  filter: { zh: '筛选与搜索', en: 'Filters and search', query: /筛选|过滤|搜索|filter|search/iu },
  navigate: { zh: '联动与下钻', en: 'Linked views and drill-down', query: /联动|下钻|切换|drill|linked|navigate/iu },
}

export type LibraryGroup = keyof typeof LIBRARY_GROUPS
type Copy = [zh: string, en: string]
type Entry = [id: string, group: LibraryGroup, purpose: Copy, aliases?: string[]]

const CURATED: Entry[] = [
  ['chart.bar', 'compare', ['比较不同分类的数值高低', 'Compare values across categories']],
  ['chart.combo', 'compare', ['组合多种图形比较数据系列', 'Compare series using multiple chart types'], ['柱线', '组合图', '双轴']],
  ['chart.waterfall', 'compare', ['解释期初到期末的增减变化', 'Explain changes between initial and final values'], ['瀑布图', '增减', '利润桥']],
  ['chart.histogram', 'distribution', ['按区间统计原始数值的出现频率', 'Count raw observations in numerical bins'], ['直方图', '频数', '分箱']],
  ['chart.line', 'trend', ['观察按日期或顺序变化的趋势', 'Track changes over time or in order']],
  ['chart.pie', 'share', ['用扇区呈现分类占比', 'Compare categories as slices of a whole'], ['玫瑰图', '半环形图']],
  ['chart.scatter', 'distribution', ['判断两个数值是否相关', 'Look for relationships between two measures']],
  ['chart.radar', 'compare', ['比较多个对象的能力维度', 'Compare profiles across multiple dimensions']],
  ['chart.candlestick', 'trend', ['展示开盘、收盘和区间波动', 'Track open, close, and price ranges']],
  ['dsh-context.donut', 'share', ['看各分类在总体中所占的比例', 'See each category’s share of the total'], ['donut']],
  ['dsh-context.stacked-bar', 'share', ['比较各组的规模和内部构成', 'Compare category totals and their breakdowns'], ['stacked bar', '堆叠']],
  ['chart.treemap', 'share', ['用面积展示多级分类的相对规模', 'Show the relative size of hierarchical categories']],
  ['chart.sunburst', 'share', ['用由内到外的圆环呈现层级构成', 'Show hierarchical composition with concentric rings']],
  ['chart.funnel', 'share', ['查看从各环节到最终结果的转化', 'See conversion between sequential stages'], ['转化率', 'conversion']],
  ['chart.effect-scatter', 'distribution', ['突出需要关注的散点', 'Emphasize points with ripple effects']],
  ['chart.boxplot', 'distribution', ['比较分布范围、中位数和离群值', 'Compare spread, medians, and outliers']],
  ['chart.heatmap', 'distribution', ['查看两个维度交叉处的集中程度', 'Spot concentrations across two dimensions']],
  ['chart.parallel', 'distribution', ['沿多个数值维度对照记录', 'Compare records across several numeric dimensions']],
  ['chart.map', 'distribution', ['查看数据在各地理区域的分布', 'Compare values across geographic areas']],
  ['chart.lines', 'relations', ['用连线表示地点之间的路径和流向', 'Show routes and flow between locations']],
  ['chart.tree', 'relations', ['按父子节点展开数据层级', 'Explore a parent–child hierarchy']],
  ['process.flow-chart', 'relations', ['描绘流程节点、分支和先后顺序', 'Map process steps, branches, and sequencing']],
  ['process.org-tree', 'relations', ['展示组织层级和上下级关系', 'Show reporting lines and organizational hierarchy']],
  ['chart.graph', 'relations', ['查看对象之间的连接和网络结构', 'See connections and network structure']],
  ['chart.sankey', 'relations', ['追踪流量或资源在节点之间的流向', 'Trace how volume or resources flow among nodes']],
  ['chart.theme-river', 'trend', ['按时间比较不同主题的数量变化', 'Compare topic volumes over time']],
  ['chart.pictorial-bars', 'compare', ['用重复图标比较分类数量', 'Compare categories with repeated pictograms']],
  ['chart.custom', 'compare', ['用同一坐标系呈现自定义系列', 'Show a custom series on shared axes']],
  ['process.gantt', 'relations', ['按起止日期安排任务和里程碑', 'Schedule tasks and milestones with start and end dates']],
  ['process.event-timeline', 'relations', ['按时间顺序梳理关键事件', 'Present milestones and events in time order'], ['timeline']],
  ['process.data-lineage', 'relations', ['追踪数据的上游来源和下游去向', 'Trace sources and downstream consumers of data']],
  ['ui.table', 'records', ['逐行查阅完整记录', 'Read the full set of records']],
  ['ui.filterable-table', 'records', ['按列筛选，定位需要的记录', 'Find records using column filters']],
  ['ui.sortable-table', 'records', ['按字段排序，快速比较记录', 'Sort records by field to compare them']],
  ['ui.rank-list', 'compare', ['汇总排名靠前的项目', 'Summarize the highest-ranked items']],
  ['ui.detail-list', 'records', ['逐项展示一条记录的字段和值', 'Show fields and values for one record']],
  ['ui.metric-card', 'metrics', ['突出一个核心数字和目标', 'Highlight a key number and its target']],
  ['ui.compare-panel', 'metrics', ['并排对照两组指标及其差异', 'Compare two sets of indicators side by side']],
  ['ui.progress-bar', 'metrics', ['展示任务或目标的完成进度', 'Show progress toward completion or a target']],
  ['chart.gauge', 'metrics', ['用量程判断当前指标所处的水平', 'See where a measure sits on a defined scale']],
  ['ui.summary-card', 'profile', ['提炼一组数据的结论和要点', 'Summarize a dataset’s conclusions and highlights']],
  ['widget.employee-info', 'profile', ['把人员信息和标签放入一张画像', 'Present a person’s details and labels together']],
  ['ui.evidence', 'evidence', ['展示结论的证据及来源', 'Show the evidence and sources behind a finding']],
  ['ui.attachment', 'evidence', ['集中展示与结果有关的文件', 'List files attached to a result']],
  ['ui.select', 'filter', ['按一个分类筛选其他组件', 'Filter other components by one category']],
  ['ui.multi-select', 'filter', ['用多个分类一起筛选', 'Filter by several categories at once']],
  ['ui.date-range', 'filter', ['限定其他组件查看的日期范围', 'Limit other components to a range of dates']],
  ['ui.search', 'filter', ['用关键词定位匹配的数据', 'Find matching data with keywords']],
  ['ui.radio-toggle', 'filter', ['在少量互斥条件间快速切换', 'Switch between a few mutually exclusive values']],
  ['ui.drill-down', 'navigate', ['从汇总层级逐级查看明细', 'Drill from a summary down through levels']],
  ['ui.chart-link', 'navigate', ['查看并清除当前联动条件', 'Review and clear the current linked filters']],
]

type CatalogDefinition = Pick<ComponentDefinition, 'id' | 'kind' | 'name' | 'keywords'>

export interface LibraryComponent<T extends CatalogDefinition = ComponentDefinition> {
  definition: T
  category: ComponentCategory
  group: LibraryGroup
  purpose: { zh: string; en: string }
  aliases: string[]
}

export function curatedComponents<T extends CatalogDefinition>(definitions: readonly T[]): LibraryComponent<T>[] {
  const byId = new Map(definitions.map(definition => [definition.id, definition]))
  return CURATED.flatMap(([id, group, [zh, en], aliases = []]) => {
    const definition = byId.get(id)
    if (definition === undefined) return []
    const category = componentCategory(definition)
    return category === 'layout' ? [] : [{ definition, category, group, purpose: { zh, en }, aliases }]
  })
}

export function searchLibrary<T extends CatalogDefinition>(entries: readonly LibraryComponent<T>[], query: string): LibraryComponent<T>[] {
  const needle = query.normalize('NFKC').trim().toLowerCase()
  if (!needle) return [...entries]
  if (/^(?:chart|ui|process|widget|dsh-context)\.[\w.-]*$/u.test(needle)) {
    return entries.filter(entry => entry.definition.id.startsWith(needle))
  }
  const terms = needle.split(/\s+/u)
  return entries.flatMap(entry => {
    const { definition, purpose, aliases, group } = entry
    const names = [definition.name.zh, definition.name.en, ...aliases].map(name => name.toLowerCase())
    const haystack = [definition.id, ...names, ...definition.keywords, purpose.zh, purpose.en].join(' ').toLowerCase()
    const score = names.includes(needle) || definition.id === needle ? 4
      : names.some(name => name.includes(needle)) ? 3
      : terms.every(term => haystack.includes(term)) ? 2
      : LIBRARY_GROUPS[group].query.test(needle) ? 1 : 0
    return score > 0 ? [{ entry, score }] : []
  }).sort((left, right) => right.score - left.score).map(({ entry }) => entry)
}
