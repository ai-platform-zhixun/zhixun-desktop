/**
 * Deterministic data preparation pipeline: field mapping and pure transforms
 * between raw data-source rows and the shape a component's `prepare` consumes.
 * Every step is a pure function so statistics stay reproducible and testable.
 */

import type { Aggregation, DateBucketUnit, FieldMapping, TransformOp } from './types'
import { isRecord } from './schema.ts'

export interface BoundData {
  rows: Record<string, unknown>[]
  mapping: FieldMapping
  fields: string[]
}

/** Applies transforms in order to raw rows. Missing fields leave rows unchanged per op. */
export function applyTransforms(rows: Record<string, unknown>[], transforms: TransformOp[]): Record<string, unknown>[] {
  let out = rows
  for (const step of transforms) out = applyTransform(out, step)
  return out
}

function applyTransform(rows: Record<string, unknown>[], step: TransformOp): Record<string, unknown>[] {
  switch (step.op) {
    case 'filter':
      return rows.filter(row => stringify(row[step.field]) === step.equals)
    case 'sort':
      return [...rows].sort((left, right) => {
        const a = left[step.field]
        const b = right[step.field]
        if (a == null || b == null) return Number(a == null) - Number(b == null)
        return compareValues(a, b) * (step.order === 'desc' ? -1 : 1)
      })
    case 'aggregate': {
      const groups = new Map<string, unknown[]>()
      for (const row of rows) {
        const key = stringify(row[step.groupField])
        const values = groups.get(key) ?? []
        values.push(row[step.valueField])
        groups.set(key, values)
      }
      return [...groups].map(([key, values]) => ({
        ...(step.groupField ? { [step.groupField]: key } : {}),
        [step.as ?? step.valueField]: aggregateValues(values, step.fn),
      }))
    }
    case 'dateBucket':
      return rows.map(row => ({ ...row, [step.as]: dateBucket(row[step.field], step.unit) }))
    case 'timeRange':
      return rows.filter(row => {
        const stamp = Date.parse(stringify(row[step.field]))
        if (!Number.isFinite(stamp)) return true
        if (step.from !== undefined && step.from !== '' && stamp < Date.parse(step.from)) return false
        if (step.to !== undefined && step.to !== '' && stamp > Date.parse(step.to)) return false
        return true
      })
    case 'ratioOfSums':
      return ratioGroups(rows, step).map(item => ({
        ...(step.groupField ? { [step.groupField]: item.category } : {}), [step.as]: item.value,
      }))
    case 'ratio': {
      let total = 0
      for (const row of rows) {
        const value = Number(row[step.field])
        if (Number.isFinite(value)) total += value
      }
      return rows.map(row => {
        const value = Number(row[step.field])
        return { ...row, [step.as]: total > 0 && Number.isFinite(value) ? value / total : 0 }
      })
    }
    case 'format':
      return rows.map(row => ({ ...row, [step.as]: formatValue(row[step.field], step.pattern) }))
    case 'fill':
      return rows.map(row => (row[step.field] === undefined || row[step.field] === null || row[step.field] === ''
        ? { ...row, [step.field]: step.value }
        : row))
    case 'limit':
      return rows.slice(0, Math.max(0, Math.trunc(step.count)))
    default:
      throw new Error('无法识别的数据处理步骤，请升级数图工作台')
  }
}

export interface MetricEvidence {
  category?: string
  metric: string
  numerator: number | null
  denominator: number | null
  value: number | null
  count: number
  issue?: string
}

/** Preserve the two sums independently so that a missing denominator never becomes zero. */
export function ratioGroups(rows: Record<string, unknown>[], step: Extract<TransformOp, { op: 'ratioOfSums' }>): MetricEvidence[] {
  const groups = new Map<string | undefined, MetricEvidence>()
  for (const row of rows) {
    const category = step.groupField ? stringify(row[step.groupField]) : undefined
    let group = groups.get(category)
    if (!group) {
      group = { category, metric: step.as, numerator: 0, denominator: 0, value: null, count: 0 }
      groups.set(category, group)
    }
    group.count++
    for (const part of ['numerator', 'denominator'] as const) {
      const raw = row[step[part]]
      const value = typeof raw === 'number' || typeof raw === 'string' && raw.trim() ? Number(raw) : NaN
      const total = (group[part] ?? NaN) + value
      group[part] = Number.isFinite(total) ? total : null
    }
  }
  for (const group of groups.values()) {
    if (group.numerator === null) group.issue = '分子缺失或无效'
    else if (group.denominator === null) group.issue = '分母缺失或无效'
    else if (group.denominator === 0) group.issue = '分母合计为零'
    else if (!Number.isFinite(group.numerator / group.denominator)) group.issue = '比率超出数值范围'
    else group.value = group.numerator / group.denominator
  }
  return [...groups.values()]
}

/** Computes a measure over source cells; distinct counts omit missing and blank identifiers. */
export function aggregateValues(cells: readonly unknown[], fn: Aggregation): number {
  if (fn === 'count') return cells.length
  if (fn === 'countDistinct') return new Set(cells.map(cell => stringify(cell).trim()).filter(Boolean)).size
  const values = cells.map(Number).filter(Number.isFinite)
  switch (fn) {
    case 'sum':
      return values.reduce((acc, value) => acc + value, 0)
    case 'avg':
      return values.length === 0 ? 0 : values.reduce((acc, value) => acc + value, 0) / values.length
    case 'min':
      return values.length === 0 ? 0 : values.reduce((left, right) => Math.min(left, right))
    case 'max':
      return values.length === 0 ? 0 : values.reduce((left, right) => Math.max(left, right))
  }
}

function dateBucket(value: unknown, unit: DateBucketUnit): string {
  const stamp = Date.parse(stringify(value))
  if (!Number.isFinite(stamp)) return ''
  const date = new Date(stamp)
  const year = date.getUTCFullYear()
  if (unit === 'year') return String(year)
  if (unit === 'quarter') return `${year}-Q${Math.floor(date.getUTCMonth() / 3) + 1}`
  return date.toISOString().slice(0, unit === 'day' ? 10 : 7)
}

function formatValue(value: unknown, pattern: 'number' | 'percent' | 'date'): string {
  if (pattern === 'date') {
    const stamp = Date.parse(stringify(value))
    return Number.isFinite(stamp) ? new Date(stamp).toISOString().slice(0, 10) : stringify(value)
  }
  const num = Number(value)
  if (!Number.isFinite(num)) return stringify(value)
  return pattern === 'percent' ? `${(num * 100).toFixed(1)}%` : String(Math.round(num * 100) / 100)
}

export function compareValues(left: unknown, right: unknown): number {
  const ln = Number(left)
  const rn = Number(right)
  if (Number.isFinite(ln) && Number.isFinite(rn)) return ln - rn
  return stringify(left).localeCompare(stringify(right))
}

export function stringify(value: unknown): string {
  if (value === undefined || value === null) return ''
  return typeof value === 'string' ? value : String(value)
}

/** Collects the distinct string values of a field across rows, stable in first-seen order. */
export function distinctValues(rows: Record<string, unknown>[], field: string): string[] {
  const seen = new Set<string>()
  for (const row of rows) {
    const value = stringify(row[field])
    if (value !== '') seen.add(value)
  }
  return [...seen]
}

/** Builds the component input from raw rows: applies filters and reports field names. */
export function bindRows(
  rows: Record<string, unknown>[],
  mapping: FieldMapping,
  transforms: TransformOp[],
  filters: Record<string, unknown> = {},
  beforeStep?: (step: TransformOp, input: BoundData['rows']) => BoundData['rows'] | undefined,
): BoundData {
  const derived = new Set(transforms.flatMap(step => 'as' in step && step.as ? [step.as] : []))
  const predicates = Object.entries(filters)
  let out = filterRows(rows, predicates.filter(([field]) => !derived.has(field)))
  const pending = new Map(predicates.filter(([field]) => derived.has(field)))
  let sorted = false
  for (const step of transforms) {
    out = beforeStep?.(step, out) ?? out
    if (step.op === 'sort' && !sorted && mapping.category) {
      const field = mapping.category
      out = [...out].sort((left, right) => compareValues(left[field], right[field]))
      sorted = true
    }
    out = applyTransforms(out, [step])
    if ('as' in step && step.as && pending.has(step.as)) {
      out = filterRows(out, [[step.as, pending.get(step.as)]])
      pending.delete(step.as)
    }
  }
  return { rows: out, mapping, fields: Object.keys(out[0] ?? rows[0] ?? {}) }
}

function filterRows(rows: Record<string, unknown>[], predicates: [string, unknown][]): Record<string, unknown>[] {
  let out = rows
  for (const [field, value] of predicates) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      const allowed = new Set(value.map(stringify))
      if (allowed.size > 0) out = out.filter(row => allowed.has(stringify(row[field])))
    } else if (isRecord(value) && (typeof value.min === 'number' || typeof value.max === 'number')) {
      const min = typeof value.min === 'number' ? value.min : -Infinity
      const max = typeof value.max === 'number' ? value.max : Infinity
      out = out.filter(row => {
        const raw = row[field]
        const number = (typeof raw === 'number' || typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN
        return Number.isFinite(number) && number >= min && number <= max
      })
    } else {
      out = out.filter(row => stringify(row[field]) === stringify(value))
    }
  }
  return out
}

/** Reads a mapped value from a row using the mapping role keys. */
export function mapped(row: Record<string, unknown>, mapping: FieldMapping, role: keyof FieldMapping): unknown {
  const field = mapping[role]
  return field === undefined ? undefined : row[field]
}
