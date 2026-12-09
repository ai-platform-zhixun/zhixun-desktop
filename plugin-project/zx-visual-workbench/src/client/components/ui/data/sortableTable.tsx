/**
 * Sortable data table (`ui.sortable-table`).
 *
 * Header click cycles ascending, descending and unsorted per column with arrow
 * indicators. Sorting uses the deterministic `compareValues` ordering from the
 * shared transform toolkit; `prepare` applies the configured default sort and
 * `render` re-sorts from the interactive sort state held in component state.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { compareValues } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { buildTable, cellText, tableFields } from './table'
import type { TableData, TableRow } from './table'

/** Sort direction cycled by header clicks; `none` restores the prepared order. */
export type SortOrder = 'asc' | 'desc' | 'none'

/** Interactive sort state of one table instance. */
export interface SortState {
  field: string
  order: SortOrder
}

/** Parses `defaultSort` config: `"field"`, `"field:asc"`, `"field:desc"`, or empty for unsorted. */
export function parseDefaultSort(raw: unknown): SortState {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (text === '') return { field: '', order: 'none' }
  const [field = '', order] = text.split(':')
  const name = field.trim()
  if (name === '') return { field: '', order: 'none' }
  return { field: name, order: order === 'desc' ? 'desc' : order === 'none' ? 'none' : 'asc' }
}

function nextOrder(order: SortOrder): SortOrder {
  return order === 'none' ? 'asc' : order === 'asc' ? 'desc' : 'none'
}

/** Deterministic row ordering: `compareValues` with original index as tiebreak. */
export function sortRows(rows: TableRow[], state: SortState): TableRow[] {
  if (state.order === 'none' || state.field === '') return rows
  const direction = state.order === 'asc' ? 1 : -1
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const result = compareValues(left.row.values[state.field], right.row.values[state.field])
      return result !== 0 ? result * direction : left.index - right.index
    })
    .map(entry => entry.row)
}

function prepareSortableTable(bound: BoundData, config: Record<string, unknown>): TableData {
  const table = buildTable(bound)
  return { ...table, rows: sortRows(table.rows, parseDefaultSort(config['defaultSort'])) }
}

function emptyState() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      暂无数据
    </div>
  )
}

export const sortableTable = defineComponent<TableData>({
  id: 'ui.sortable-table',
  kind: 'ui',
  source: 'self',
  name: { zh: '可排序表格', en: 'Sortable table' },
  description: {
    zh: '可排序数据表格：点击表头在升序、降序、原始顺序之间切换并显示排序箭头，支持默认排序配置与确定性比较。',
    en: 'Sortable data table: header clicks cycle ascending, descending and unsorted with arrow indicators, plus deterministic default sorting.',
  },
  keywords: ['sortable', 'sort', 'table', '排序', '表格'],
  version: '1.0.0',
  variants: [
    { zh: '默认排序', en: 'Default sort' },
    { zh: '表头三态排序', en: 'Tri-state header sort' },
  ],
  fields: tableFields,
  propsSchema: {
    type: 'object',
    properties: {
      defaultSort: {
        type: 'string',
        title: { zh: '默认排序', en: 'Default sort' },
        description: { zh: '列名或 列名:asc / 列名:desc，留空为不排序', en: 'Column or column:asc / column:desc, empty for unsorted' },
        default: '',
      },
      striped: { type: 'boolean', title: { zh: '斑马纹', en: 'Zebra striping' }, default: true },
      maxRows: { type: 'number', title: { zh: '最大行数', en: 'Max rows' }, default: 20, min: 1, max: 500 },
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
    { type: 'update', label: { zh: '排序变更', en: 'Sort change' }, payload: '{ sortField, order }' },
    { type: 'click', label: { zh: '点击行', en: 'Row click' }, payload: '{ row }' },
    { type: 'selection', label: { zh: '选中行', en: 'Row selection' }, payload: '{ row }' },
  ],
  sample: () => ({
    rows: [
      { 团队: '平台架构组', 成员数: 18, 代码提交: 2841, 缺陷数: 12, 单测覆盖率: 86.5, 需求吞吐: 47 },
      { 团队: '数据智能组', 成员数: 22, 代码提交: 3260, 缺陷数: 18, 单测覆盖率: 82.1, 需求吞吐: 52 },
      { 团队: '业务研发一组', 成员数: 26, 代码提交: 3584, 缺陷数: 31, 单测覆盖率: 74.6, 需求吞吐: 61 },
      { 团队: '业务研发二组', 成员数: 24, 代码提交: 3120, 缺陷数: 27, 单测覆盖率: 76.2, 需求吞吐: 58 },
      { 团队: '质量保障组', 成员数: 15, 代码提交: 1960, 缺陷数: 9, 单测覆盖率: 91.3, 需求吞吐: 38 },
      { 团队: '前端体验组', 成员数: 17, 代码提交: 2755, 缺陷数: 21, 单测覆盖率: 79.8, 需求吞吐: 44 },
      { 团队: '基础运维组', 成员数: 11, 代码提交: 1486, 缺陷数: 6, 单测覆盖率: 88.4, 需求吞吐: 29 },
      { 团队: '效能工具组', 成员数: 13, 代码提交: 2213, 缺陷数: 14, 单测覆盖率: 84.7, 需求吞吐: 35 },
    ],
    mapping: { label: '团队', detail: '成员数' },
  }),
  prepare: prepareSortableTable,
  render: ({ data, config, style, emit }) => {
    const [sort, setSort] = useState<SortState>(() => parseDefaultSort(config['defaultSort']))
    const striped = config['striped'] !== false
    const maxRows = typeof config['maxRows'] === 'number' && config['maxRows'] > 0 ? Math.trunc(config['maxRows']) : 20
    const accent = typeof style['accent'] === 'string' ? (style['accent'] as string) : THEME.accent
    const headerBg = typeof style['headerBg'] === 'string' ? (style['headerBg'] as string) : '#20262f'
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    const rows = sortRows(data.rows, sort).slice(0, maxRows)
    const applySort = (field: string): void => {
      const order: SortOrder = sort.field === field ? nextOrder(sort.order) : 'asc'
      setSort({ field, order })
      emit('update', { sortField: field, order })
    }
    if (data.columns.length === 0 || rows.length === 0) return emptyState()
    return (
      <div style={{ width: '100%', height: '100%', overflow: 'auto', boxSizing: 'border-box', padding: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize }}>
          <thead>
            <tr>
              {data.columns.map(column => {
                const active = sort.field === column.key && sort.order !== 'none'
                return (
                  <th
                    key={column.key}
                    title={`按${column.label}排序`}
                    onClick={() => applySort(column.key)}
                    style={{
                      position: 'sticky', top: 0, zIndex: 1, background: headerBg, color: THEME.title,
                      fontWeight: 600, textAlign: column.numeric ? 'right' : 'left', padding: '6px 8px',
                      borderBottom: `2px solid ${active ? accent : THEME.grid}`, cursor: 'pointer',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', userSelect: 'none',
                    }}
                  >
                    {column.label}
                    <span style={{ color: active ? accent : '#3a434e', marginLeft: 4, fontSize: 9 }}>
                      {active ? (sort.order === 'asc' ? '▲' : '▼') : '↕'}
                    </span>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.key}
                style={{ background: striped && index % 2 === 1 ? '#161b23' : 'transparent', cursor: 'pointer' }}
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
                        padding: '6px 8px', borderBottom: `1px solid ${THEME.cardBorder}`,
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
        {data.total > rows.length && (
          <div style={{ padding: '6px 8px', color: THEME.textDim, fontSize: 11 }}>
            显示前 {rows.length} 行，共 {data.total} 行
          </div>
        )}
      </div>
    )
  },
})
