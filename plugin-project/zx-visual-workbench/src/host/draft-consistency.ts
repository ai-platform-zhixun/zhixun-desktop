/** Validate illustrated measures before committing a model-planned page. */
import { isRecord } from '../shared/schema'
import type { Block, DraftExample } from '../shared/types'
import { StoreError } from './projects'
import { DraftAreaError } from './draft-view'

type Rows = DraftExample['rows']
interface Source {
  rows: Rows
  scope: string
  dimensions: Set<string>
  measures: Set<string>
  detail: boolean
  independent: boolean
  leaders?: unknown
  areas: Set<string>
  retained: boolean
}

function invalid(message: string): never {
  throw new StoreError('invalid-draft-example', message)
}

function sums(rows: Rows, field: string, dimension?: string) {
  const values = new Map<unknown, number>()
  for (const row of rows) {
    const key = dimension ? row[dimension] : ''
    const value = row[field]
    if (key == null || typeof value !== 'number') return undefined
    values.set(key, (values.get(key) ?? 0) + value)
  }
  return values
}

function different(a: number, b: number) {
  return Math.abs(a - b) > Math.max(1, Math.abs(a), Math.abs(b)) * 1e-9
}

function attributeConsistencyError(sources: readonly Source[], check: () => void) {
  try { check() }
  catch (error) {
    if (!(error instanceof StoreError)) throw error
    const source = sources.find(item => !item.retained && item.areas.size === 1)
    const areaId = source?.areas.values().next().value
    if (!areaId) throw error
    throw new DraftAreaError(error.code, areaId, error.message)
  }
}

function checkPair(a: Source, b: Source, measure: string) {
  const first = sums(a.rows, measure)?.get('')
  const second = sums(b.rows, measure)?.get('')
  if (first === undefined || second === undefined) return
  const advice = '同一范围请共享一份交叉明细，用 example.aggregate 按维度计算。若期间或统计范围确实不同，请分别标明 draftExamples.scope。'
  if (different(first, second)) invalid(`「${measure}」同口径合计不符（${first} 与 ${second}）。${advice}`)
  for (const dim of new Set([...a.dimensions, ...b.dimensions])) {
    if (dim === measure) continue
    const left = sums(a.rows, measure, dim)
    const right = sums(b.rows, measure, dim)
    if (!left || !right) continue
    for (const [key, value] of left) {
      if (left.size !== right.size || !right.has(key) || different(value, right.get(key)!)) {
        invalid(`「${measure}」按「${dim}」分组与明细不符。${advice}`)
      }
    }
  }
}

function checkLeaders(source: Source) {
  if (source.leaders === undefined) return
  if (!isRecord(source.leaders)) invalid('differentLeaders 需要分组、数量和比率的分母。')
  const { groupBy, value, denominator } = source.leaders
  if (typeof groupBy !== 'string' || typeof value !== 'string' || typeof denominator !== 'string') {
    invalid('differentLeaders 需要 groupBy、value 和 denominator。')
  }
  const counts = sums(source.rows, value, groupBy)
  const bases = sums(source.rows, denominator, groupBy)
  if (!counts || !bases || counts.size < 2) invalid('请提供至少两组可复算的数量和分母。')
  const metrics = [...counts].map(([group, count]) => {
    const base = bases.get(group)
    if (!base || base < 0) invalid('计算排名的分母必须大于零。')
    return { count, ratio: count / base }
  })
  const top = Math.max(...metrics.map(item => item.count))
  const best = Math.max(...metrics.map(item => item.ratio))
  if (metrics.some(item => !different(item.count, top) && !different(item.ratio, best))) {
    invalid(`「${value}」最多与「${value} / ${denominator}」最高不能是同一组。请按要求调整示意明细并重新计算。`)
  }
}

/**
 * Compare only like measures within a declared population. Rates and distinct counts
 * require their own calculation and cannot be reconciled by summing the displayed values.
 * @param definitions Supplied illustrative datasets and their scopes.
 * @param rows Validated records indexed by dataset ID.
 * @param cards Selected registered cards and their original bindings.
 * @param request Original requirements, used to preserve separately named measures.
 */
export function checkDraftConsistency(definitions: unknown, rows: ReadonlyMap<string, Rows>,
  cards: readonly { chart: unknown; block: Block; areaId?: string }[], request = ''): void {
  if (!Array.isArray(definitions)) return
  const sources = new Map<string, Source>()
  for (const definition of definitions) {
    if (!isRecord(definition) || typeof definition.id !== 'string') invalid('请为每份示意数据提供唯一 ID。')
    if (sources.has(definition.id)) invalid(`示意数据 ID「${definition.id}」重复。`)
    const records = rows.get(definition.id)
    if (!records) invalid(`请检查示意记录「${definition.id}」的字段、数值和行数。`)
    const scope = typeof definition.scope === 'string' ? definition.scope.trim() : ''
    sources.set(definition.id, { rows: records, scope, dimensions: new Set(), measures: new Set(), detail: false,
      independent: definition.independentMeasures === true, leaders: definition.differentLeaders,
      areas: new Set(), retained: false })
  }
  for (const { chart, block, areaId } of cards) {
    if (!isRecord(chart) || !isRecord(chart.example) || typeof chart.example.dataset !== 'string') continue
    const source = sources.get(chart.example.dataset)
    if (!source) invalid(`「${block.title}」引用的示意数据不存在。`)
    if (areaId) source.areas.add(areaId)
    else source.retained = true
    const aggregate = chart.example.aggregate
    const mapping = block.draftExample?.mapping
    if (block.componentId === 'ui.table' && !aggregate) {
      source.detail = true
      if (/(?:各批|每批|逐批|批次)(?:次)?(?:的)?明细/u.test(request) && !Object.keys(source.rows[0] ?? {}).some(key =>
        /批次|批号|批编号|batch/iu.test(key) && source.rows.every(row => String(row[key] ?? '').trim()))) {
        const message = '要求逐批明细，每行需提供批号或批次。'
        if (areaId) throw new DraftAreaError('invalid-draft-example', areaId, message)
        invalid(message)
      }
    }
    if (isRecord(aggregate) && aggregate.method !== 'sum') continue
    const measure = isRecord(aggregate) ? aggregate.value : mapping?.value
    const dimension = isRecord(aggregate) ? aggregate.groupBy : mapping?.category
    if (typeof dimension === 'string') source.dimensions.add(dimension)
    if (typeof measure !== 'string' || !dimension) continue
    if (!aggregate && /率|比例|均|占比|去重|单价|%|％|ratio|average|percent|rate|distinct/iu.test(measure)) continue
    source.measures.add(measure)
  }
  const used = [...sources.values()]
  // An ambiguous alias warrants a retry. Distinct fields alone do not imply a shared measure.
  const ambiguousMeasures = (measures: Set<string>) => {
    const names = [...measures].map(key => key.replace(/(?:[（(][^()（）]+[）)]|_[\p{Script=Han}]{1,3})$/u, ''))
    const stem = (key: string) => key.toLowerCase().replace(/(?:次数|数量|总量|总数|量|数|_count|_total)$/u, '')
    return names.some((name, index) => names.slice(index + 1).some(other => {
      if (name === other) return true
      if (request.includes(name) && request.includes(other) && !name.includes(other) && !other.includes(name)) return false
      return (stem(name).length >= 2 && stem(name) === stem(other)) ||
        (name.length >= 3 && name.slice(-3) === other.slice(-3) && /\p{Script=Han}/u.test(name.slice(-3)))
    }))
  }
  const sharedMeasure = '不同维度分析同一指标时，请共用一张交叉表和一个数值列，分别按维度 sum。若确实是不同指标，声明 independentMeasures 为 true。'
  for (const [i, a] of used.entries()) {
    attributeConsistencyError([a], () => {
      checkLeaders(a)
      if (!a.independent && a.dimensions.size > 1 && ambiguousMeasures(a.measures)) invalid(sharedMeasure)
    })
    for (const b of used.slice(i + 1)) {
      if (a.scope !== b.scope) {
        // A label describing a grouping alone is not evidence for two different populations.
        const scopes = [a.scope, b.scope]
        const spatial = scopes.some(scope => /按(?:省份|区域|地区|城市|门店)汇总/u.test(scope))
        const temporal = scopes.some(scope => /按(?:月|周|日|季)汇总/u.test(scope))
        if (spatial && temporal && !a.independent && !b.independent && !/上年|去年|最近|截至|分别统计|不同期间/u.test(request)) {
          for (const key of a.measures) if (b.measures.has(key)) attributeConsistencyError([b, a], () => checkPair(a, b, key))
        }
        continue
      }
      if (!a.independent && !b.independent && a.measures.size && b.measures.size &&
        new Set([...a.dimensions, ...b.dimensions]).size > 1 && ![...a.measures].some(key => b.measures.has(key))
        && ambiguousMeasures(new Set([...a.measures, ...b.measures]))) {
        attributeConsistencyError([b, a], () => invalid(sharedMeasure))
      }
      for (const key of new Set([...a.measures, ...b.measures])) {
        if ((a.detail || a.measures.has(key)) && (b.detail || b.measures.has(key))) {
          attributeConsistencyError([b, a], () => checkPair(a, b, key))
        }
      }
    }
  }
}
