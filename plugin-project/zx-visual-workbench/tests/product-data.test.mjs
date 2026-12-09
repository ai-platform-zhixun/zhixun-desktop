import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyTransforms, bindRows } from '../src/shared/transforms.ts'

test('person counts deduplicate employee identifiers within each department and omit blank identifiers', () => {
  const rows = [
    { department: '研发', employee: 'E01' }, { department: '研发', employee: 'E01' },
    { department: '研发', employee: 'E02' }, { department: '研发', employee: '' },
    { department: '产品', employee: 'E03' }, { department: '产品', employee: null },
  ]
  assert.deepEqual(applyTransforms(rows, [{ op: 'aggregate', groupField: 'department', valueField: 'employee', fn: 'countDistinct' }]), [
    { department: '研发', employee: 2 }, { department: '产品', employee: 1 },
  ])
})

test('monthly buckets drive a chart without replacing input dates or inventing dates for invalid input', () => {
  const rows = [{ day: '2026-01-31', sales: 12 }, { day: '2026-02-01', sales: 7 }, { day: '2026-02-09', sales: 3 }, { day: 'invalid', sales: 2 }]
  const transforms = [
    { op: 'dateBucket', field: 'day', as: 'month', unit: 'month' },
    { op: 'aggregate', groupField: 'month', valueField: 'sales', fn: 'sum' },
  ]
  const bound = bindRows(rows, { category: 'month', value: 'sales' }, transforms)
  assert.deepEqual(bound.rows, [{ month: '2026-01', sales: 12 }, { month: '2026-02', sales: 10 }, { month: '', sales: 2 }])
  assert.deepEqual(bound.fields, ['month', 'sales'])
  assert.equal(rows[0].day, '2026-01-31')
})

test('range, multiple choices and distinct counts combine on one shared source', () => {
  const rows = [{ team: 'A', score: 20 }, { team: 'B', score: '30' }, { team: 'B', score: '' }, { team: 'C', score: 25 }]
  assert.deepEqual(bindRows(rows, {}, [], { team: ['A', 'B'], score: { min: 21, max: 30 } }).rows, [rows[1]])
  assert.deepEqual(bindRows(rows, {}, [], { team: [], score: null }).rows, rows)
})


test('a cross-tab drilldown filters a derived month before aggregation', () => {
  const rows = [
    { region: 'East', date: '2026-01-01', amount: 80 }, { region: 'East', date: '2026-01-21', amount: -20 },
    { region: 'South', date: '2026-01-10', amount: 50 }, { region: 'East', date: '2026-02-02', amount: 200 },
  ]
  const result = bindRows(rows, {}, [
    { op: 'dateBucket', field: 'date', as: 'month', unit: 'month' },
    { op: 'aggregate', groupField: 'month', valueField: 'amount', fn: 'sum' },
  ], { region: 'East', month: '2026-01' })
  assert.deepEqual(result.rows, [{ month: '2026-01', amount: 60 }])
})
