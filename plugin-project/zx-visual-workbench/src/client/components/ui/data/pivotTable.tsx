import { defineComponent } from '../../../registry/types'
import { aggregateValues, stringify } from '../../../../shared/transforms'
import type { BoundData } from '../../../../shared/transforms'
import type { Aggregation } from '../../../../shared/types'
import { THEME } from '../../../registry/toolkit'

type PivotRow = { key: string; cells: number[][]; totals: number[] }
type Pivot = { columns: string[]; measures: string[]; rows: PivotRow[]; totals: number[]; columnTotals: number[][]; truncated: boolean }

function preparePivot({ rows, mapping, fields }: BoundData, config: Record<string, unknown>): Pivot {
  const measures = fields.includes(mapping.value ?? '') ? [mapping.value!]
    : (mapping.value ?? '').split(/[,，]/u).map(field => field.trim()).filter(field => fields.includes(field))
  const byRow = new Map<string, typeof rows>()
  const byColumn = new Map<string, typeof rows>()
  const byPair = new Map<string, typeof rows>()
  const add = (map: Map<string, typeof rows>, key: string, row: (typeof rows)[number]) => {
    const entries = map.get(key)
    if (entries) entries.push(row)
    else map.set(key, [row])
  }
  for (const row of rows) {
    const category = stringify(row[mapping.category ?? ''])
    const series = stringify(row[mapping.series ?? ''])
    add(byRow, category, row)
    add(byColumn, series, row)
    add(byPair, JSON.stringify([category, series]), row)
  }
  const op = config.aggregation
  const aggregation: Aggregation = op === 'count' || op === 'countDistinct' || op === 'avg' ? op : 'sum'
  const values = (entries: typeof rows): number[] => measures.map(field => aggregateValues(entries.map(entry => entry[field]), aggregation))
  const columns = [...byColumn.keys()].slice(0, 36)
  return { columns, measures, rows: [...byRow].slice(0, 500).map(([key, entries]) => ({ key,
    cells: columns.map(column => values(byPair.get(JSON.stringify([key, column])) ?? [])), totals: values(entries),
  })), totals: values(rows), columnTotals: columns.map(column => values(byColumn.get(column) ?? [])), truncated: byRow.size > 500 || byColumn.size > 36 }
}

export const pivotTable = defineComponent<Pivot>({
  id: 'ui.pivot-table', kind: 'ui', source: 'self', version: '1.0.0',
  name: { zh: '交叉汇总表', en: 'Pivot table' },
  description: { zh: '按行、列维度汇总多个指标，支持小计、总计和单元格联动。', en: 'Aggregates measures by row and column with totals and cell selection.' },
  keywords: ['交叉表', '透视表', '小计', '总计', 'pivot', 'crosstab'], variants: [],
  fields: [
    { key: 'category', role: 'category', required: true, label: { zh: '行维度', en: 'Row dimension' } },
    { key: 'series', role: 'series', required: true, label: { zh: '列维度', en: 'Column dimension' } },
    { key: 'value', role: 'value', required: true, multiple: true, label: { zh: '汇总指标', en: 'Measures' } },
  ],
  propsSchema: { type: 'object', properties: {
    aggregation: { type: 'enum', title: { zh: '聚合方式', en: 'Aggregation' }, default: 'sum', options: [
      { value: 'sum', label: { zh: '求和', en: 'Sum' } }, { value: 'avg', label: { zh: '平均', en: 'Average' } },
      { value: 'count', label: { zh: '行数', en: 'Count' } }, { value: 'countDistinct', label: { zh: '去重计数', en: 'Distinct count' } },
    ] },
  } },
  styleSchema: { type: 'object', properties: {} },
  events: [{ type: 'selection', label: { zh: '选中单元格', en: 'Select cell' }, payload: '{ category, series, measure, value }' }],
  sample: () => ({ rows: [
    { region: '华东', month: '一月', amount: 120 }, { region: '华东', month: '二月', amount: 140 },
    { region: '华南', month: '一月', amount: 86 }, { region: '华南', month: '二月', amount: 109 },
  ], mapping: { category: 'region', series: 'month', value: 'amount' } }),
  prepare: preparePivot,
  render: ({ data, emit }) => {
    const cell = { textAlign: 'right' as const, padding: '5px 8px', borderBottom: `1px solid ${THEME.grid}`, whiteSpace: 'nowrap' as const }
    if (!data.measures.length || !data.rows.length) return <div role="status" style={{ padding: 10 }}>暂无可汇总的数据</div>
    return <div style={{ width: '100%', height: '100%', overflow: 'auto', color: THEME.text }}>
      {data.truncated && <small>表格显示至多 500 行及 36 列维度，合计使用全部数据。</small>}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead style={{ position: 'sticky', top: 0, background: THEME.card }}>
          <tr><th style={cell} aria-label="行维度">维度</th>{[...data.columns, '合计'].map((column, index) =>
            <th key={index} style={cell} colSpan={data.measures.length}>{column || '未填写'}</th>)}</tr>
          <tr><td />{[...data.columns, '合计'].flatMap((_, index) => data.measures.map(measure =>
            <th key={`${index}:${measure}`} style={cell}>{measure}</th>))}</tr>
        </thead>
        <tbody>{data.rows.map(row => <tr key={row.key}>
          <th scope="row" style={cell}>{row.key || '未填写'}</th>
          {row.cells.flatMap((values, col) => values.map((value, measure) => <td key={`${col}:${measure}`} style={cell}>
            <button type="button" style={{ color: 'inherit', background: 'transparent', border: 0, cursor: 'pointer' }}
              onClick={() => emit('selection', { category: row.key, series: data.columns[col], measure: data.measures[measure], value })}>{value}</button>
          </td>))}
          {row.totals.map((value, index) => <td key={`total:${index}`} style={cell}>{value}</td>)}
        </tr>)}</tbody>
        <tfoot><tr><th style={cell}>合计</th>{[...data.columnTotals.flat(), ...data.totals].map((value, index) => <th key={index} style={cell}>{value}</th>)}</tr></tfoot>
      </table>
    </div>
  },
})
