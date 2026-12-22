import type { Block, DatasetSnapshot, TransformOp, WorkbenchDoc } from './types'
import type { BoundData, MetricEvidence } from './transforms'
import { bindRows, ratioGroups, stringify } from './transforms.ts'
import { datasetSnapshot } from './datasetSnapshot.ts'

export interface QueryResult extends BoundData {
  snapshot: DatasetSnapshot
  status: 'ok' | 'empty' | 'invalid' | 'unavailable' | 'error' | 'pending'
  diagnostics: string[]
  evidence: MetricEvidence[]
  details: BoundData['rows']
  total: number
  truncated: boolean
  filters: Record<string, unknown>
}

export function missingFields(snapshot: DatasetSnapshot): string[] {
  let known = new Set(snapshot.fields.map(field => field.fieldId))
  const missing = new Set<string>()
  const require = (field: string) => {
    if (!known.has(field)) missing.add(field)
  }
  for (const step of snapshot.transforms) {
    if ('field' in step) require(step.field)
    if (step.op === 'ratioOfSums') {
      if (step.groupField) require(step.groupField)
      require(step.numerator)
      require(step.denominator)
      known = new Set(step.groupField ? [step.groupField] : [])
    } else if (step.op === 'aggregate') {
      require(step.valueField)
      if (step.groupField) require(step.groupField)
      known = new Set([step.groupField, step.as ?? step.valueField])
    }
    if ('as' in step && step.as) known.add(step.as)
  }
  for (const field of Object.values(snapshot.mapping)) {
    if (field && !known.has(field)) for (const key of field.split(',')) require(key.trim())
  }
  return [...missing]
}

function checkKeys(rows: BoundData['rows'], keys: string[]): string | undefined {
  if (!keys.length) return
  const seen = new Set<string>()
  for (const row of rows) {
    const parts = keys.map(field => stringify(row[field]).trim())
    if (parts.includes('')) return '记录缺少主键值 · ' + keys.join('、')
    const key = JSON.stringify(parts)
    if (seen.has(key)) return '记录主键重复 · ' + parts.join('、')
    seen.add(key)
  }
}

/** A metric reference on a binding is resolved locally. No formulas or scripts are evaluated. */
function resolveMetric(snapshot: DatasetSnapshot): DatasetSnapshot {
  const metric = snapshot.metrics.find(entry => entry.metricId === snapshot.mapping.value)
  if (!metric || snapshot.transforms.some(step => 'as' in step && step.as === metric.metricId)) return snapshot
  const groupField = snapshot.mapping.category
  const steps: TransformOp[] = (metric.filters ?? []).map(filter => ({ op: 'filter', ...filter }))
  if (metric.operation === 'ratioOfSums') {
    steps.push({ op: 'ratioOfSums', groupField, numerator: metric.numerator, denominator: metric.denominator, as: metric.metricId })
  } else if (metric.operation === 'ratio') {
    if (groupField) steps.push({ op: 'aggregate', groupField, valueField: metric.field, fn: 'sum' })
    steps.push({ op: 'ratio', field: metric.field, as: metric.metricId })
  } else {
    steps.push({ op: 'aggregate', groupField: groupField ?? '', valueField: metric.field, fn: metric.operation, as: metric.metricId })
  }
  const base = snapshot.transforms.filter(step => step.op === 'timeRange' || step.op === 'dateBucket' || step.op === 'filter' && step.field !== metric.metricId)
  return { ...snapshot, transforms: [...base, ...steps, ...snapshot.transforms.filter(step => !base.includes(step))] }
}

export function queryBlock(doc: WorkbenchDoc, block: Block, filter: Record<string, unknown> = {},
  options: { category?: string; offset?: number; limit?: number } = {}): QueryResult {
  const snapshot = resolveMetric(datasetSnapshot(doc, block))
  const { mapping, transforms, keyFields } = snapshot
  const filters: Record<string, unknown> = {}
  const fail = (status: QueryResult['status'], message: string): QueryResult => ({
    snapshot, status, mapping, filters, rows: [], fields: snapshot.fields.map(field => field.fieldId),
    diagnostics: [message], evidence: [], details: [], total: 0, truncated: false,
  })
  if (snapshot.status === 'pending') return fail('pending', '待绑定数据')
  if (snapshot.status === 'unreadable') return fail('unavailable', '数据集版本不可用，请重新选择')
  if (snapshot.rows.length === 0) return fail('empty', '数据集没有记录')
  try {
    const missing = missingFields(snapshot)
    if (missing.length) return fail('invalid', '缺少字段 · ' + missing.join('、'))
    const known = new Set([...snapshot.fields.map(field => field.fieldId), ...transforms.flatMap(step => 'as' in step && step.as ? [step.as] : [])])
    for (const [key, value] of Object.entries(filter)) {
      if (key.startsWith('__')) continue
      const field = known.has(key) ? key : mapping[key]
      if (field && known.has(field)) filters[field] = value
    }
    const stack = filter['__drilldown']
    const level = Array.isArray(stack) ? stack.at(-1) : undefined
    const timeField = mapping.time ?? mapping.category
    if (typeof level === 'string' && timeField && known.has(timeField) && block.componentId !== 'ui.drill-down') filters[timeField] = level

    const metric = snapshot.metrics.find(item => item.metricId === mapping.value)
    let records: BoundData['rows'] | undefined
    let invalidMetric: string | undefined
    let groupField = mapping.category
    let evidence: MetricEvidence[] = []
    const bound = bindRows(snapshot.rows, mapping, transforms, filters, (step, rows) => {
      if (metric && !records && (step.op === 'ratioOfSums' || step.op === 'aggregate' || step.op === 'ratio')) {
        const inputs = metric.operation === 'ratioOfSums' ? [metric.numerator, metric.denominator] : [metric.field]
        const numeric = metric.operation !== 'countDistinct' && metric.operation !== 'count'
        const valid = rows.filter(row => inputs.every(key => {
          const raw = row[key]
          return raw != null && stringify(raw).trim() && (!numeric || (typeof raw === 'number' || typeof raw === 'string') && Number.isFinite(Number(raw)))
        }))
        if (metric.nulls === 'exclude') rows = valid
        else if (valid.length !== rows.length && (metric.nulls === 'reject' || numeric && step.op !== 'ratioOfSums')) {
          invalidMetric = metric.label + '不可计算 · 缺失或无效字段 ' + inputs.join('、')
        }
      }
      if (step.op === 'ratioOfSums' || step.op === 'aggregate') {
        records ??= rows
        groupField = step.groupField || undefined
        if (step.op === 'ratioOfSums') evidence = ratioGroups(rows, step)
      } else if (step.op === 'ratio') {
        records ??= rows
        const sum = rows.reduce((total, row) => total + (Number.isFinite(Number(row[step.field])) ? Number(row[step.field]) : 0), 0)
        evidence = rows.map(row => {
          const category = groupField ? stringify(row[groupField]) : undefined
          const numerator = Number(row[step.field])
          return { category, metric: step.as, numerator, denominator: sum, value: sum > 0 ? numerator / sum : null,
            count: 1, issue: sum > 0 ? undefined : '占比分母合计必须大于零' }
        })
      } else if (step.op === 'limit') records ??= rows
      return rows
    })
    if (invalidMetric) return fail('invalid', invalidMetric)
    const conflict = checkKeys(records ?? bound.rows, keyFields)
    if (conflict) return fail('invalid', conflict)
    if (bound.rows.length === 0) return fail('empty', '当前筛选范围没有记录')
    const categories = new Set(groupField ? bound.rows.map(row => stringify(row[groupField!])) : [])
    if (options.category !== undefined && groupField) {
      if (!categories.has(options.category)) return fail('empty', '当前筛选范围没有该分组')
      categories.clear()
      categories.add(options.category)
    }
    const all = records ?? bound.rows
    const matched = groupField ? all.filter(row => categories.has(stringify(row[groupField!]))) : all
    const counts = new Map<string, number>()
    if (groupField) for (const row of matched) {
      const key = stringify(row[groupField])
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    evidence = evidence.filter(item => item.category === undefined || categories.has(item.category))
      .map(item => ({ ...item, count: item.category === undefined ? matched.length : counts.get(item.category) ?? 0 }))
    const diagnostics = evidence.flatMap(item => item.issue ? [(item.category ?? item.metric) + ' 不可计算 · ' + item.issue] : [])
    const offset = Math.max(0, Math.trunc(options.offset ?? 0))
    const details = matched.slice(offset, offset + Math.max(0, Math.trunc(options.limit ?? matched.length)))
    return { ...bound, snapshot, status: 'ok', diagnostics, evidence, filters, details, total: matched.length, truncated: details.length < matched.length }
  } catch (error) {
    return fail('error', '查询失败 · ' + (error instanceof Error ? error.message : String(error)))
  }
}
