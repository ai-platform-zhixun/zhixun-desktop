import { isRecord } from '../shared/schema'
import type { DraftExample } from '../shared/types'
import { StoreError } from './projects'

type Rows = DraftExample['rows']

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
