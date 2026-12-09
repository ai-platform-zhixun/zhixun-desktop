/**
 * Deterministic data preparation pipeline: field mapping and pure transforms
 * between raw data-source rows and the shape a component's `prepare` consumes.
 * Every step is a pure function so statistics stay reproducible and testable.
 */

import type { FieldMapping, TransformOp } from './types'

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
      return [...rows].sort((left, right) => compareValues(left[step.field], right[step.field]) * (step.order === 'desc' ? -1 : 1))
    case 'aggregate': {
      const groups = new Map<string, { key: string; values: number[]; count: number }>()
      for (const row of rows) {
        const key = stringify(row[step.groupField])
        const entry = groups.get(key) ?? { key, values: [], count: 0 }
        entry.count += 1
        const value = Number(row[step.valueField])
        if (Number.isFinite(value)) entry.values.push(value)
        groups.set(key, entry)
      }
      return [...groups.values()].map(entry => ({
        [step.groupField]: entry.key,
        [step.valueField]: reduceValues(entry.values, entry.count, step.fn),
      }))
    }
    case 'timeRange':
      return rows.filter(row => {
        const stamp = Date.parse(stringify(row[step.field]))
        if (!Number.isFinite(stamp)) return true
        if (step.from !== undefined && step.from !== '' && stamp < Date.parse(step.from)) return false
        if (step.to !== undefined && step.to !== '' && stamp > Date.parse(step.to)) return false
        return true
      })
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
  }
}

function reduceValues(values: number[], count: number, fn: 'sum' | 'avg' | 'count' | 'min' | 'max'): number {
  switch (fn) {
    case 'count':
      return count
    case 'sum':
      return values.reduce((acc, value) => acc + value, 0)
    case 'avg':
      return values.length === 0 ? 0 : values.reduce((acc, value) => acc + value, 0) / values.length
    case 'min':
      return values.length === 0 ? 0 : Math.min(...values)
    case 'max':
      return values.length === 0 ? 0 : Math.max(...values)
  }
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
): BoundData {
  let out = rows
  for (const [field, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue
    out = out.filter(row => stringify(row[field]) === stringify(value))
  }
  out = applyTransforms(out, transforms)
  return { rows: out, mapping, fields: rows.length > 0 ? Object.keys(rows[0]) : [] }
}

/** Reads a mapped value from a row using the mapping role keys. */
export function mapped(row: Record<string, unknown>, mapping: FieldMapping, role: keyof FieldMapping): unknown {
  const field = mapping[role]
  return field === undefined ? undefined : row[field]
}
