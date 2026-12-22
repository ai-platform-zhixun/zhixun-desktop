import type { DataSource, FieldMapping } from '../../shared/types'
import type { ComponentDefinition, DataFieldRole, FieldRole } from '../registry/types'

export interface ComponentBindingRecommendation {
  sourceId: string
  mapping: FieldMapping
}

type RecommendationInput = Pick<ComponentDefinition, 'id' | 'fields' | 'sample'>
type Profile = { name: string; alias: string; numeric: boolean; temporal: boolean; text: boolean; negative: boolean; positive: boolean }

const TABLES = new Set(['ui.table', 'ui.sortable-table', 'ui.filterable-table'])
const SHARE_CHARTS = new Set(['dsh-context.donut', 'chart.pie', 'chart.funnel'])
const TRENDS = new Set(['chart.line', 'dsh-context.timeline', 'process.event-timeline'])
const GENERIC_KEYS = new Set(['category', 'value', 'label', 'size', 'weight', 'x', 'y', 'series', 'group', 'time', 'node', 'relation', 'detail'])
const RELATIONSHIP_KEY = /(?:^|[^a-z])(?:from|to|source|target|parent|node)(?:id)?(?:$|[^a-z])|来源|父级|上级|目标|节点|起点|终点/iu

const ROLE_ALIASES: Partial<Record<FieldRole, RegExp>> = {
  category: /^(category|type|kind|class|region|area|segment|department|dept|team|product|日期|月份|年份|年|月|分类|类别|类型|区域|地区|部门|团队|产品)$/iu,
  label: /^(label|name|title|employee|employeeName|person|姓名|人员|员工|名称|标题|标签)$/iu,
  value: /^(value|count|amount|total|quantity|qty|revenue|sales|price|metric|score|rate|balance|总额|收入|销售额|金额|总量|总数|数量|销量|人数|数值|值|得分|评分|价格|比率|完成率|占比)$/iu,
  time: /^(time|date|day|timestamp|createdat|updatedat|occurredat|month|year|quarter|时间|日期|统计日期|更新日期|月份|年份|季度|月|年)$/iu,
  series: /^(series|type|segment|kind|系列|类型|系列名)$/iu,
  group: /^(group|department|dept|team|分组|部门|团队)$/iu,
  node: /^(node|nodeid|id|from|source|sourceid|节点|节点id|编号|起点|来源)$/iu,
  relation: /^(relation|parent|parentid|target|targetid|to|上级|上级id|目标|目标id|终点|父级|父节点)$/iu,
  size: /^(size|scale|magnitude|大小|规模)$/iu,
  weight: /^(weight|权重|权值)$/iu,
  detail: /^(detail|description|summary|note|详情|描述|摘要|备注)$/iu,
}

const normalized = (field: string) => field.normalize('NFKC').toLowerCase().replace(/[\s_.-]+/gu, '')
const numeric = (value: unknown): boolean => typeof value === 'number' ? Number.isFinite(value)
  : typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(value.trim()) && Number.isFinite(Number(value))
const temporal = (value: unknown): boolean => typeof value === 'string'
  && /^\d{4}(?:[-/年]\d{1,2}(?:[-/月]\d{1,2}日?)?(?:[T\s]\d{2}:\d{2}.*)?|[- /]?q[1-4]|年)?$/iu.test(value.trim())

function profile(source: DataSource): Profile[] {
  const fields = new Map<string, unknown[]>()
  for (const name of source.fields ?? []) fields.set(name, [])
  for (const row of source.rows.slice(0, 64)) {
    for (const [name, value] of Object.entries(row)) {
      if (!fields.has(name)) fields.set(name, [])
      if (value !== null && value !== undefined && value !== '') fields.get(name)?.push(value)
    }
  }
  return [...fields].map(([name, cells]) => ({
    name, alias: normalized(name),
    numeric: cells.length > 0 && cells.every(numeric),
    temporal: cells.length > 0 && cells.every(temporal),
    text: cells.length > 0 && cells.every(value => typeof value === 'string' && !numeric(value)),
    negative: cells.some(cell => numeric(cell) && Number(cell) < 0),
    positive: cells.some(cell => numeric(cell) && Number(cell) > 0),
  }))
}

function rankField(componentId: string, role: DataFieldRole, column: Profile, sampleName: string | undefined): number {
  const { key, role: type, required } = role
  const exact = column.alias === normalized(key) || sampleName !== undefined && column.alias === normalized(sampleName)
  const known = ROLE_ALIASES[type]?.test(column.alias) === true
  const numericRole = type === 'value' || type === 'size' || type === 'weight'
  if (numericRole && (!column.numeric || SHARE_CHARTS.has(componentId) && (column.negative || !column.positive))) return 0
  if (type === 'time' && !(column.temporal || (exact || known) && column.numeric)) return 0
  if ((type === 'node' || type === 'relation') && !(exact || known)) return 0
  if (key !== type && !GENERIC_KEYS.has(key) && !exact && !(RELATIONSHIP_KEY.test(key) && known)) return 0
  if (type === 'category' && TRENDS.has(componentId) && column.temporal) return exact ? 10 : 8
  if (exact) return 7
  if (known && (required || key === type)) return 5
  if (!required) return 0
  if (type === 'time' && column.temporal) return 2
  if (type === 'series' && (componentId === 'ui.select' || componentId === 'ui.multi-select') && column.text && !column.temporal) return 2
  if ((type === 'category' || type === 'label') && column.text && !componentId.startsWith('widget.')) return 2
  if (/^(?:id|.*id|year|month|quarter|编号|年份|年|月份|月|季度)$/iu.test(column.alias)) return 0
  return numericRole ? 2 : 0
}

function matchingBinding(
  definition: RecommendationInput, columns: Profile[], sampleMapping: Record<string, string>,
): { mapping: FieldMapping; score: number } | undefined {
  if (TABLES.has(definition.id)) {
    if (columns.length === 0) return undefined
    return { mapping: { label: columns[0].name, ...(columns.length > 1 ? { detail: columns.slice(1).map(column => column.name).join(',') } : {}) }, score: 10 }
  }
  const mapping: FieldMapping = {}
  const used = new Set<string>()
  const roles = [...definition.fields].sort((a, b) => Number(b.required) - Number(a.required))
  let score = 0
  for (const role of roles) {
    const sampleName = sampleMapping[role.key]
    const match = columns
      .filter(column => !used.has(column.name))
      .map(column => ({ column, rank: rankField(definition.id, role, column, sampleName) }))
      .reduce<{ column: Profile; rank: number } | undefined>((best, next) => next.rank > (best?.rank ?? 0) ? next : best, undefined)
    if (!match) {
      if (role.required) return undefined
      continue
    }
    mapping[role.key] = match.column.name
    used.add(match.column.name)
    score += match.rank
  }
  return score > 0 ? { mapping, score } : undefined
}

export function recommendComponentBinding(
  definition: RecommendationInput, sources: readonly DataSource[], preferredSourceId?: string,
): ComponentBindingRecommendation | undefined {
  const usable = sources.filter(source => source.rows.length > 0 &&
    (source.classification !== 'sample' || source.dataset?.status === 'sample'))
  if (usable.length === 0) return undefined
  const sampleMapping = definition.sample().mapping
  let best: { sourceId: string; mapping: FieldMapping; score: number; sample: boolean } | undefined
  for (const source of usable) {
    const match = matchingBinding(definition, profile(source), sampleMapping)
    if (!match) continue
    if (source.id === preferredSourceId) return { sourceId: source.id, mapping: match.mapping }
    const sample = source.classification === 'sample'
    if (!best || best.sample && !sample || sample === best.sample && match.score > best.score) {
      best = { sourceId: source.id, ...match, sample }
    }
  }
  return best && { sourceId: best.sourceId, mapping: best.mapping }
}
