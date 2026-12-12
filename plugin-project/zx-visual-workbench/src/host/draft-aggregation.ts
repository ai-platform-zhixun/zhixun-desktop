import { isRecord } from '../shared/schema'
import type { DraftExample } from '../shared/types'
import { StoreError } from './projects'

type Rows = DraftExample['rows']

/**
 * Align the model's field references with the output of an explicitly requested aggregation.
 * A shared additive column may be grouped on another dimension without duplicating the spec.
 * @param charts Registered view proposals for the current page.
 * @param rows Validated synthetic records.
 * @returns Proposals with unambiguous bindings resolved, leaving raw records unchanged.
 */
export function resolveDraftAggregations(charts: readonly unknown[], rows: ReadonlyMap<string, Rows>): unknown[] {
  const sums = new Set<string>()
  for (const item of charts) {
    if (!isRecord(item) || !isRecord(item.example)) continue
    const { dataset, aggregate } = item.example
    if (isRecord(aggregate) && aggregate.method === 'sum') sums.add(JSON.stringify([dataset, aggregate.value]))
  }
  return charts.map(item => {
    if (!isRecord(item) || !isRecord(item.example) || !isRecord(item.example.mapping)) return item
    const { dataset, mapping, aggregate } = item.example
    if (typeof dataset !== 'string') return item
    // Tables already show every column. A model may repeat physical column names as roles.
    if (item.componentId === 'ui.table' && !aggregate && Object.keys(mapping).length &&
      Object.entries(mapping).every(([key, value]) => key === value && rows.get(dataset)?.some(row => Object.hasOwn(row, key)))) {
      return { ...item, example: { ...item.example, mapping: {} } }
    }
    if (isRecord(aggregate) && typeof aggregate.value === 'string' && mapping.value === aggregate.value
      && mapping.category === aggregate.groupBy && aggregate.output !== aggregate.value && aggregate.output !== aggregate.groupBy) {
      return { ...item, example: { ...item.example, mapping: { ...mapping, value: aggregate.output } } }
    }
    const { category, value } = mapping
    if (aggregate !== undefined || Object.keys(mapping).some(key => key !== 'category' && key !== 'value')
      || typeof category !== 'string' || typeof value !== 'string' || category === value
      || !sums.has(JSON.stringify([dataset, value]))) return item
    const records = rows.get(dataset)
    if (!records || new Set(records.map(row => row[category])).size === records.length) return item
    return { ...item, example: { ...item.example, aggregate: { method: 'sum', groupBy: category, value, output: value } } }
  })
}

/** Derive the chart from the same illustrative records that feed the detail table. */
export function aggregateDraftRows(rows: Rows | undefined, spec: unknown, title: string): Rows | undefined {
  if (spec === undefined) return rows
  const invalid = (): never => {
    throw new StoreError('invalid-draft-example',
      `「${title}」无法从示意明细计算。请检查 groupBy、value、output 和数值列；计算比率时提供 denominator，确保每组分母大于零。`)
  }
  if (!rows?.length || !isRecord(spec)) return invalid()
  const { groupBy, value, output, method, denominator, percentage, order } = spec
  if (typeof groupBy !== 'string' || typeof value !== 'string' || typeof output !== 'string' ||
    !output.trim() || output.length > 48 || output === groupBy || ['__proto__', 'constructor', 'prototype'].includes(output) ||
    !['sum', 'average', 'ratio'].includes(String(method)) || method === 'ratio' && typeof denominator !== 'string' ||
    order !== undefined && order !== 'asc' && order !== 'desc' ||
    percentage !== undefined && (typeof percentage !== 'boolean' || method !== 'ratio')) return invalid()

  const groups = new Map<string | number, { sum: number; count: number; denominator: number }>()
  for (const row of rows) {
    const group = row[groupBy]
    const measure = row[value]
    const weight = method === 'ratio' && typeof denominator === 'string' ? row[denominator] : 0
    if (group === '' || typeof group !== 'number' && typeof group !== 'string' || typeof measure !== 'number' ||
      typeof weight !== 'number' || weight < 0) return invalid()
    const totals = groups.get(group) ?? { sum: 0, count: 0, denominator: 0 }
    totals.sum += measure
    totals.count++
    totals.denominator += weight
    groups.set(group, totals)
  }
  const totals = [...groups].map(([group, { sum, count, denominator }]) => {
    if (method === 'ratio' && denominator <= 0) return invalid()
    const measure = method === 'ratio' ? sum / denominator * (percentage ? 100 : 1) : method === 'average' ? sum / count : sum
    if (!Number.isFinite(measure)) return invalid()
    return { group, measure }
  })
  if (order) totals.sort((left, right) => order === 'desc' ? right.measure - left.measure : left.measure - right.measure)
  return totals.map(({ group, measure }) => ({ [groupBy]: group, [output]: measure }))
}
