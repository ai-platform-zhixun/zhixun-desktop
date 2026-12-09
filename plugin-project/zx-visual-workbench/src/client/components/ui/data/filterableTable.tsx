/**
 * Filterable data table (`ui.filterable-table`).
 *
 * Per-column filters (enum dropdown for low-cardinality text columns, free-text
 * input otherwise), a match-count readout, and clear entries for both local
 * filters and routed `filter` state. Local filters live in component state,
 * apply in render on top of the already-bound rows, and mirror to the
 * interaction table via `emit('filter', { field, value })`.
 */

import { useState } from 'react'
import { defineComponent } from '../../../registry/types'
import type { BoundData } from '../../../../shared/transforms'
import { distinctValues } from '../../../../shared/transforms'
import { THEME } from '../../../registry/toolkit'
import { buildTable, cellText, linkedRowHighlight, tableFields } from './table'
import type { TableData } from './table'

export interface FilterableTableData extends TableData {
  /** Distinct values per column for enum dropdowns; empty means free-text input. */
  options: Record<string, string[]>
}

function prepareFilterableTable(bound: BoundData, _config: Record<string, unknown>): FilterableTableData {
  const table = buildTable(bound)
  const options: Record<string, string[]> = {}
  for (const column of table.columns) {
    const values = column.numeric ? [] : distinctValues(table.rows.map(row => row.values), column.key)
    options[column.key] = values.length >= 2 && values.length <= 6 ? values : []
  }
  return { ...table, options }
}

function emptyState(text: string, onClear?: () => void) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', minHeight: 60, color: THEME.textDim, fontSize: 12 }}>
      <span>{text}</span>
      {onClear !== undefined && (
        <button
          onClick={onClear}
          style={{ border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.text, borderRadius: 6, fontSize: 11, padding: '3px 12px', cursor: 'pointer' }}
        >
          清空筛选
        </button>
      )}
    </div>
  )
}

export const filterableTable = defineComponent<FilterableTableData>({
  id: 'ui.filterable-table',
  kind: 'ui',
  source: 'self',
  name: { zh: '可筛选表格', en: 'Filterable table' },
  description: {
    zh: '内置列筛选的数据表格：低基数列用下拉枚举、其余列用文本输入，显示匹配行数统计，支持清空本机筛选与联动筛选。',
    en: 'Data table with built-in per-column filters: dropdowns for low-cardinality columns, text inputs otherwise, match counts and clear entries.',
  },
  keywords: ['filter', 'search', 'table', '筛选', '表格', '查询'],
  version: '1.0.0',
  variants: [
    { zh: '枚举下拉筛选', en: 'Enum dropdown filter' },
    { zh: '文本筛选', en: 'Text filter' },
  ],
  fields: tableFields,
  propsSchema: {
    type: 'object',
    properties: {
      filterColumns: { type: 'number', title: { zh: '筛选列数', en: 'Filter columns' }, default: 3, min: 1, max: 10 },
      showCount: { type: 'boolean', title: { zh: '显示行数统计', en: 'Show row count' }, default: true },
    },
  },
  styleSchema: {
    type: 'object',
    properties: {
      accent: { type: 'color', title: { zh: '强调色', en: 'Accent' }, default: THEME.accent },
      inputBg: { type: 'color', title: { zh: '筛选控件背景', en: 'Filter control background' }, default: '#19191a' },
      fontSize: { type: 'number', title: { zh: '字号', en: 'Font size' }, default: 12, min: 10, max: 18 },
    },
  },
  events: [
    { type: 'filter', label: { zh: '列筛选', en: 'Column filter' }, payload: '{ field, value }' },
    { type: 'click', label: { zh: '点击行', en: 'Row click' }, payload: '{ row }' },
    { type: 'selection', label: { zh: '选中行', en: 'Row selection' }, payload: '{ row }' },
  ],
  sample: () => ({
    rows: [
      { 缺陷标题: '登录态刷新后偶发 401', 状态: '处理中', 优先级: 'P1', 负责人: '陈皓', 所属模块: '认证服务', 修复时长: 6.5 },
      { 缺陷标题: '报表导出在大数据量下超时', 状态: '待验证', 优先级: 'P1', 负责人: '赵敏', 所属模块: '报表中心', 修复时长: 12 },
      { 缺陷标题: '组织树展开层级错乱', 状态: '待处理', 优先级: 'P2', 负责人: '孙悦', 所属模块: '组织管理', 修复时长: 0 },
      { 缺陷标题: '移动端筛选面板溢出屏幕', 状态: '处理中', 优先级: 'P2', 负责人: '吴桐', 所属模块: '前端框架', 修复时长: 3.5 },
      { 缺陷标题: '导入任务重复提交产生脏数据', 状态: '已关闭', 优先级: 'P0', 负责人: '周子航', 所属模块: '数据接入', 修复时长: 18 },
      { 缺陷标题: '权限变更未实时生效', 状态: '待验证', 优先级: 'P1', 负责人: '王思远', 所属模块: '权限中心', 修复时长: 8 },
      { 缺陷标题: '看板加载偶发白屏', 状态: '处理中', 优先级: 'P1', 负责人: '李娜', 所属模块: '前端框架', 修复时长: 5 },
      { 缺陷标题: '审计日志查询超时', 状态: '待处理', 优先级: 'P3', 负责人: '郑洋', 所属模块: '审计服务', 修复时长: 0 },
      { 缺陷标题: '消息推送重复发送', 状态: '已关闭', 优先级: 'P2', 负责人: '林晓', 所属模块: '消息中心', 修复时长: 9.5 },
      { 缺陷标题: '灰度发布回滚后配置残留', 状态: '处理中', 优先级: 'P0', 负责人: '周子航', 所属模块: '数据接入', 修复时长: 2.5 },
    ],
    mapping: { label: '缺陷标题', detail: '状态' },
  }),
  prepare: prepareFilterableTable,
  render: ({ data, config, style, emit, filter, clearFilter }) => {
    const [draft, setDraft] = useState<Record<string, string>>({})
    const filterColumns = typeof config['filterColumns'] === 'number' && config['filterColumns'] > 0 ? Math.trunc(config['filterColumns']) : 3
    const showCount = config['showCount'] !== false
    const accent = typeof style['accent'] === 'string' ? style['accent'] : THEME.accent
    const inputBg = typeof style['inputBg'] === 'string' && style['inputBg'] !== '#19191a' ? style['inputBg'] : THEME.bg
    const fontSize = typeof style['fontSize'] === 'number' ? style['fontSize'] : 12
    const controlStyle = {
      width: '100%', boxSizing: 'border-box' as const, background: inputBg, color: THEME.title,
      border: `1px solid ${THEME.cardBorder}`, borderRadius: 6, padding: '3px 6px', fontSize: 11,
    }
    const setFilterValue = (key: string, value: string): void => {
      setDraft(current => ({ ...current, [key]: value }))
      emit('filter', { field: key, value })
    }
    const clearLocal = (): void => {
      for (const [key, value] of Object.entries(draft)) {
        if (value !== '') emit('filter', { field: key, value: '' })
      }
      setDraft({})
    }
    const routed = Object.entries(filter).filter(([key, value]) => !key.startsWith('__') && value !== undefined && value !== null && value !== '')
    const matched = data.rows.filter(row => {
      for (const [key, text] of Object.entries(draft)) {
        if (text === '') continue
        const cell = cellText(row.values[key])
        const options = data.options[key] ?? []
        if (options.length > 0) {
          if (cell !== text) return false
        } else if (!cell.toLowerCase().includes(text.toLowerCase())) {
          return false
        }
      }
      return true
    })
    const localActive = Object.values(draft).some(value => value !== '')
    if (data.columns.length === 0 || data.rows.length === 0) return emptyState('暂无数据')
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', gap: 6, overflow: 'hidden' }}>
        {(showCount || localActive || routed.length > 0) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 'none' }}>
            {showCount && (
              <span role="status" style={{ color: THEME.textDim, fontSize: 11 }}>
                匹配 <b style={{ color: THEME.title }}>{matched.length}</b> / 共 {data.total} 行
              </span>
            )}
            {routed.map(([key, value]) => (
              <button
                key={key}
                type="button"
                onClick={clearFilter}
                title="清除联动筛选"
                className="zx-compact-control"
                style={{ borderColor: accent }}
              >
                {key}: {String(value)} ✕
              </button>
            ))}
            {localActive && (
              <button
                onClick={clearLocal}
                style={{ border: `1px solid ${THEME.cardBorder}`, background: 'transparent', color: THEME.textDim, borderRadius: 10, fontSize: 11, padding: '1px 8px', cursor: 'pointer' }}
              >
                清空筛选 ✕
              </button>
            )}
          </div>
        )}
        {matched.length === 0 ? (
          emptyState('无匹配数据', clearLocal)
        ) : (
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            <table style={{ width: '100%', minWidth: data.columns.length * 72, borderCollapse: 'collapse', tableLayout: 'fixed', fontSize }}>
              <thead>
                <tr>
                  {data.columns.map(column => (
                    <th
                      key={column.key}
                      title={column.label}
                      style={{
                        position: 'sticky', top: 0, zIndex: 1, background: THEME.tile, color: THEME.title, fontWeight: 500,
                        boxSizing: 'border-box', height: 30,
                        textAlign: column.numeric ? 'right' : 'left', padding: '6px 8px',
                        borderBottom: `2px solid ${THEME.grid}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
                <tr>
                  {data.columns.map((column, index) => (
                    <th key={column.key} style={{ position: 'sticky', top: 30, zIndex: 1, background: THEME.card, padding: '4px 6px', borderBottom: `1px solid ${THEME.cardBorder}` }}>
                      {index < filterColumns ? (
                        (data.options[column.key] ?? []).length > 0 ? (
                          <select
                            value={draft[column.key] ?? ''}
                            onChange={event => setFilterValue(column.key, event.target.value)}
                            style={controlStyle}
                          >
                            <option value="">全部</option>
                            {(data.options[column.key] ?? []).map(option => <option key={option} value={option}>{option}</option>)}
                          </select>
                        ) : (
                          <input
                            type="text"
                            placeholder="筛选"
                            value={draft[column.key] ?? ''}
                            onChange={event => setFilterValue(column.key, event.target.value)}
                            style={{ ...controlStyle, color: THEME.text }}
                          />
                        )
                      ) : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matched.map((row, index) => (
                  <tr
                    key={row.key}
                    data-highlighted={linkedRowHighlight(row.values, filter)}
                    style={{
                      background: linkedRowHighlight(row.values, filter)
                        ? 'color-mix(in srgb, var(--zx-blue, #2879ef) 14%, var(--zx-surface, #232324))'
                        : index % 2 === 1 ? 'var(--zx-row-stripe, #29292b)' : 'transparent',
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
          </div>
        )}
      </div>
    )
  },
})
