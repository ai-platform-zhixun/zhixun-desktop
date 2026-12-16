import { isRecord } from './schema'
import { normalizeDraftRelation } from './draftRelations'
import type { DraftExample } from './types'

type Rows = DraftExample['rows']
interface ExampleField { key: string; required: boolean; multiple?: boolean; role: string }
const chinaProvince = /^(?:北京|天津|河北|山西|内蒙古|辽宁|吉林|黑龙江|上海|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|广西|海南|重庆|四川|贵州|云南|西藏|陕西|甘肃|青海|宁夏|新疆|香港|澳门|台湾)(?:维吾尔自治区|壮族自治区|回族自治区|特别行政区|自治区|省|市)?$/u

function exampleRows(value: unknown): Rows | undefined {
  if (!Array.isArray(value) || !value.length || value.length > 36) return undefined
  const rows: Rows = []
  const fields = new Set<string>()
  for (const record of value) {
    if (!isRecord(record)) return undefined
    const row: Rows[number] = {}
    for (const [name, cell] of Object.entries(record)) {
      if (!name.trim() || name.length > 48 || /^(?:__proto__|constructor|prototype)$/u.test(name)) return undefined
      if (cell !== null && !(typeof cell === 'string' && cell.length <= 100) &&
        typeof cell !== 'boolean' && !(typeof cell === 'number' && Number.isFinite(cell))) return undefined
      fields.add(name)
      row[name] = cell
    }
    if (!Object.keys(row).length || fields.size > 16) return undefined
    rows.push(row)
  }
  return rows
}

function unpivotRows(rows: Rows, spec: unknown): Rows | undefined {
  if (!isRecord(spec) || !rows[0]) return undefined
  const { key, dimension, value } = spec
  if (typeof key !== 'string' || typeof dimension !== 'string' || typeof value !== 'string'
    || new Set([key, dimension, value]).size !== 3) return undefined
  const columns = Object.keys(rows[0]).filter(column => column !== key)
  if (!columns.length || columns.length * rows.length > 36) return undefined
  const records: Rows = []
  for (const row of rows) {
    if (!Object.hasOwn(row, key) || row[key] == null || Object.keys(row).length !== columns.length + 1) return undefined
    for (const column of columns) {
      if (typeof row[column] !== 'number') return undefined
      records.push({ [key]: row[key], [dimension]: column, [value]: row[column] })
    }
  }
  return exampleRows(records)
}

/** Expand compact synthetic tables once so every view receives the same ordered records.
 * @param value Dataset declarations from a draft operation.
 * @returns Bounded records available for aggregation or direct preview.
 */
export function indexDraftExampleRows(value: unknown): ReadonlyMap<string, Rows> {
  const tables = new Map<string, Rows>()
  if (!Array.isArray(value) || value.length > 6) return tables
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !/^[\w-]{1,32}$/u.test(entry.id) || tables.has(entry.id)) continue
    const raw = exampleRows(entry.rows)
    const rows = raw && entry.unpivot !== undefined ? unpivotRows(raw, entry.unpivot) : raw
    if (rows) tables.set(entry.id, rows)
  }
  return tables
}

export function validateDraftExample(value: unknown, fields?: readonly ExampleField[], componentId?: string): DraftExample | undefined {
  if (!isRecord(value) || !isRecord(value.mapping)) return undefined
  const rows = exampleRows(value.rows)
  if (!rows) return undefined
  const names = new Set(rows.flatMap(row => Object.keys(row)))
  const entries = Object.entries(value.mapping)
  if (entries.length > 16) return undefined
  const mapping: DraftExample['mapping'] = {}
  for (const [key, expression] of entries) {
    if (!/^[a-z][a-zA-Z0-9]*$/u.test(key) || key === 'constructor' || key === 'prototype') return undefined
    const field = fields?.find(field => field.key === key)
    if (fields && !field) continue
    const value = Array.isArray(expression) && expression.length > 0 && expression.length <= 16 &&
      expression.every(column => typeof column === 'string' && names.has(column))
      ? expression.join(',') : expression
    if (typeof value !== 'string' || value.length > 200) return undefined
    const columns = names.has(value) ? [value] : value.split(/[,，、;；]/u).map(name => name.trim())
    if (columns.some(column => !names.has(column)) || columns.length > 1 && field && !field.multiple) return undefined
    if (field && ['value', 'size', 'weight'].includes(field.role)) {
      for (const column of columns) {
        const numbers = rows.flatMap(row => typeof row[column] === 'number' ? [row[column]] : [])
        if (!numbers.length || (componentId === 'chart.pie' || componentId === 'dsh-context.donut') &&
          (numbers.some(number => number < 0) || numbers.every(number => number === 0))) return undefined
      }
    }
    mapping[key] = value
  }
  if (fields?.some(field => field.required && !mapping[field.key])) return undefined
  if (componentId === 'chart.map' && !rows.some(row => row.type === 'city' && mapping.label && typeof row[mapping.label] === 'string'
    || row.type === 'route' && typeof row.source === 'string' && typeof row.target === 'string'
    || mapping.category && chinaProvince.test(String(row[mapping.category] ?? '').trim()))) return undefined
  if (componentId === 'process.gantt') {
    const tasks = rows.filter(row => {
      const type = String(row.type ?? '').trim().toLowerCase()
      return type !== 'link' && type !== 'edge' && (type === 'node' || row.target === undefined || row.source !== undefined)
    })
    const { label, time, detail } = mapping
    if (!label || !time || !detail || !tasks.length || tasks.some(row => {
      const start = Date.parse(String(row[time] ?? ''))
      const finish = Date.parse(String(row[detail] ?? ''))
      return !String(row[label] ?? '').trim() || !Number.isFinite(start) || !Number.isFinite(finish) || finish < start
    })) return undefined
  }
  const example = { rows, mapping }
  return componentId ? normalizeDraftRelation(example, componentId) : example
}
