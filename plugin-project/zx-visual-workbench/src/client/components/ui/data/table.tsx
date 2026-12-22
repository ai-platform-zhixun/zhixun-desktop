/**
 * Standard data table (`ui.table`).
 *
 * Multi-column table with sticky header, zebra striping, optional cell borders,
 * numeric cell formatting, and row-click selection. This module also hosts the
 * shared table model used by `ui.sortable-table` and `ui.filterable-table`:
 * column resolution (mapping `label`/`detail` ordering, multi-column `detail`
 * names, inline-object `detail` cells, remaining row fields) and cell text
 * formatting. All helpers are pure and DOM-free.
 */

import { defineComponent } from '../../../registry/types'
import type { DataFieldRole } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { isRecord } from '../../../../shared/schema'
import { THEME } from '../../../registry/toolkit'

export interface TableColumn {
  key: string
  label: string
  numeric: boolean
}

export interface TableRow {
  key: string
  values: Record<string, unknown>
}

export interface TableData {
  columns: TableColumn[]
  rows: TableRow[]
  /** Row count before any display limit is applied. */
  total: number
}

/** Splits the `detail` mapping into column names (multi-column name convention). */
export function detailFields(mapping: Record<string, string | undefined>): string[] {
  const raw = mapping.detail
  if (typeof raw !== 'string' || raw.trim() === '') return []
  const names: string[] = []
  for (const part of raw.split(/[,，、;；]/)) {
    const name = part.trim()
    if (name !== '' && !names.includes(name)) names.push(name)
  }
  return names
}

/** Expands inline-object `detail` cells into sibling fields, keeping field order. */
export function expandRows(rows: Record<string, unknown>[], mapping: Record<string, string | undefined>): Record<string, unknown>[] {
  const detailNames = detailFields(mapping)
  return rows.map(row => {
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(row)) {
      if (detailNames.includes(key) && isRecord(value)) {
        for (const [subKey, subValue] of Object.entries(value)) out[subKey] = subValue
      } else {
        out[key] = value
      }
    }
    return out
  })
}

/**
 * Resolves display columns from bound rows: `mapping.label` first,
 * `mapping.detail` columns next, then every remaining row field in first-seen order.
 */
export function resolveColumns(rows: Record<string, unknown>[], mapping: Record<string, string | undefined>): TableColumn[] {
  const ordered: string[] = []
  const seen = new Set<string>()
  const push = (key: string | undefined): void => {
    if (key === undefined || key === '' || seen.has(key)) return
    if (rows.length > 0 && !rows.some(row => key in row)) return
    seen.add(key)
    ordered.push(key)
  }
  push(mapping.label)
  for (const name of detailFields(mapping)) push(name)
  for (const row of rows) for (const key of Object.keys(row)) push(key)
  return ordered.map(key => ({ key, label: key, numeric: isNumericColumn(rows, key) }))
}

function isNumericValue(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value)
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
}

function isNumericColumn(rows: Record<string, unknown>[], key: string): boolean {
  let seen = 0
  for (const row of rows) {
    const value = row[key]
    if (value === undefined || value === null || value === '') continue
    seen += 1
    if (!isNumericValue(value)) return false
  }
  return seen > 0
}

/** Exact number text for display: full digits, never abbreviated to 万/亿. */
export function numberText(value: number): string {
  return Number.isFinite(value) ? String(value) : '-'
}

/** Deterministic cell text: exact numbers, joined lists, flattened inline objects. */
export function cellText(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'number') return numberText(value)
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (Array.isArray(value)) return value.map(cellText).join('、')
  if (isRecord(value)) return Object.entries(value).map(([key, item]) => `${key}: ${cellText(item)}`).join('，')
  return String(value)
}

export function linkedRowHighlight(row: Record<string, unknown>, filter: Record<string, unknown>): boolean {
  const target = filter['__hoverSelection'] ?? filter['__selection']
  if (isRecord(target)) return Object.entries(target).length > 0 && Object.entries(target).every(([field, value]) => cellText(row[field]) === cellText(value))
  return (typeof target === 'string' || typeof target === 'number')
    && Object.values(row).some(value => cellText(value) === String(target))
}

/** Builds display columns and keyed rows from bound data. Pure and deterministic. */
export function buildTable(bound: BoundData): TableData {
  const rows = expandRows(bound.rows, bound.mapping)
  const columns = resolveColumns(rows, bound.mapping)
  return {
    columns,
    rows: rows.map((row, index) => {
      const values: Record<string, unknown> = {}
      for (const column of columns) values[column.key] = row[column.key]
      return { key: `${index}:${cellText(values[bound.mapping.label ?? ''])}`, values }
    }),
    total: rows.length,
  }
}

/** Shared field roles of the table family: first column plus remaining columns. */
export const tableFields: DataFieldRole[] = [
  { key: 'label', label: { zh: '首列字段', en: 'First column field' }, role: 'label', required: false },
  { key: 'detail', label: { zh: '其余列字段', en: 'Remaining columns' }, role: 'detail', required: false, multiple: true },
]

function prepareTable(bound: BoundData, config: Record<string, unknown>): TableData {
  const table = buildTable(bound)
  const maxRows = typeof config['maxRows'] === 'number' && config['maxRows'] > 0 ? Math.trunc(config['maxRows']) : 20
  return { ...table, rows: table.rows.slice(0, maxRows) }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const table = defineComponent<TableData>({
  id: 'ui.table',
  kind: 'ui',
  source: 'self',
  name: { zh: '标准数据表格', en: 'Data table' },
  description: {
    zh: '多列数据表格：表头吸顶、斑马纹、可选边框、数值列格式化与右对齐，点击行选中，支持多列与行内对象列展开。',
    en: 'Multi-column data table with sticky header, zebra striping, optional borders, formatted numeric columns and row-click selection.',
  },
  keywords: ['table', 'grid', '表格', '数据表', '明细'],
  version: '1.0.0',
  variants: [
    { zh: '斑马纹', en: 'Striped' },
    { zh: '带边框', en: 'Bordered' },
    { zh: '仅表体', en: 'Headerless' },
  ],
  fields: tableFields,
  propsSchema: {
    type: 'object',
    properties: {
      striped: { type: 'boolean', title: { zh: '斑马纹', en: 'Zebra striping' }, default: true },
      bordered: { type: 'boolean', title: { zh: '单元格边框', en: 'Cell borders' }, default: false },
      maxRows: { type: 'number', title: { zh: '最大行数', en: 'Max rows' }, default: 20, min: 1, max: 500 },
      showHeader: { type: 'boolean', title: { zh: '显示表头', en: 'Show header' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '表头强调色', en: 'Header accent' }, default: THEME.accent },
      headerBg: { type: 'color', title: { zh: '表头背景', en: 'Header background' }, default: '#20262f' },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'click', label: { zh: '点击行', en: 'Row click' }, payload: '{ row }' },
    { type: 'selection', label: { zh: '选中行', en: 'Row selection' }, payload: '{ row }' },
  ],
  sample: () => ({
    rows: [
      { 姓名: '林晓', 部门: '数据平台部', 岗位: '技术总监', 职级: 'P8', 绩效: 4.6, 入职年份: 2013 },
      { 姓名: '陈皓', 部门: '研发一部', 岗位: '前端架构师', 职级: 'P7', 绩效: 4.4, 入职年份: 2016 },
      { 姓名: '王思远', 部门: '研发二部', 岗位: '后端工程师', 职级: 'P6', 绩效: 4.1, 入职年份: 2018 },
      { 姓名: '赵敏', 部门: '质量保障部', 岗位: '测试开发工程师', 职级: 'P6', 绩效: 4.2, 入职年份: 2019 },
      { 姓名: '李娜', 部门: '数据平台部', 岗位: '数据工程师', 职级: 'P7', 绩效: 4.5, 入职年份: 2017 },
      { 姓名: '周子航', 部门: '研发一部', 岗位: '后端工程师', 职级: 'P7', 绩效: 4.7, 入职年份: 2015 },
      { 姓名: '孙悦', 部门: '产品设计部', 岗位: '交互设计师', 职级: 'P6', 绩效: 3.9, 入职年份: 2020 },
      { 姓名: '吴桐', 部门: '研发二部', 岗位: '前端工程师', 职级: 'P5', 绩效: 4.0, 入职年份: 2021 },
    ],
    mapping: { label: '姓名', detail: '部门' },
  }),
  prepare: prepareTable,
  render: ({ data, config, style, emit, filter, clearFilter }) => {
    const striped = config['striped'] !== false
    const bordered = config['bordered'] === true
    const showHeader = config['showHeader'] !== false
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const headerBg = typeof style['headerBg'] === 'string' && style['headerBg'] !== '#20262f' ? style['headerBg'] : THEME.tile
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    if (data.columns.length === 0 || data.rows.length === 0) return emptyState()
    const cellBorder = bordered ? `1px solid ${THEME.grid}` : `1px solid ${THEME.cardBorder}`
    const active = Object.entries(filter).filter(([key]) => !key.startsWith('__'))
    return (
      <div style={{ width: '100%', height: '100%', overflow: 'auto', boxSizing: 'border-box' }}>
        {active.length > 0 && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 5 }}>
            <span role="status" style={{ color: THEME.textDim, fontSize: 11 }}>{data.total} 行</span>
            <button type="button" className="zx-compact-control" onClick={clearFilter} title="清除联动筛选">{active.map(([, value]) => cellText(value)).join(' · ')} ×</button>
          </div>
        )}
        <table style={{ width: '100%', minWidth: data.columns.length * 72, borderCollapse: 'collapse', tableLayout: 'fixed', fontSize }}>
          {showHeader && (
            <thead>
              <tr>
                {data.columns.map(column => (
                  <th
                    key={column.key}
                    title={column.label}
                    style={{
                      position: 'sticky', top: 0, zIndex: 1, background: headerBg, color: THEME.title,
                      fontWeight: 600, textAlign: column.numeric ? 'right' : 'left', padding: '6px 8px',
                      borderBottom: `1px solid ${accent}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    }}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {data.rows.map((row, index) => (
              <tr
                key={row.key}
                data-highlighted={linkedRowHighlight(row.values, filter)}
                style={{
                  background: linkedRowHighlight(row.values, filter)
                    ? 'color-mix(in srgb, var(--zx-blue, #2879ef) 14%, var(--zx-surface, #232324))'
                    : striped && index % 2 === 1 ? 'var(--zx-row-stripe, #29292b)' : 'transparent',
                  cursor: 'pointer',
                }}
                onClick={() => {
                  emit('click', { row: row.values })
                  emit('selection', { row: row.values })
                }}
              >
                {data.columns.map((column, columnIndex) => {
                  const text = cellText(row.values[column.key])
                  return (
                    <td
                      key={column.key}
                      title={text}
                      style={{
                        color: columnIndex === 0 ? THEME.title : THEME.text,
                        textAlign: column.numeric ? 'right' : 'left',
                        padding: '6px 8px', borderBottom: cellBorder,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}
                    >
                      {text}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {data.total > data.rows.length && (
          <div style={{ padding: '6px 8px', color: THEME.textDim, fontSize: 11 }}>
            显示前 {data.rows.length} 行，共 {data.total} 行
          </div>
        )}
      </div>
    )
  },
})
