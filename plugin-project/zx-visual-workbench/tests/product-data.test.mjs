import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyTransforms, bindRows } from '../src/shared/transforms.ts'
import { createDatasetTemplates } from '../src/shared/datasetTemplates.ts'
import { sceneRects } from '../src/shared/canvasGeometry.ts'
import { PROJECT_DELIVERY_TEMPLATE } from '../src/shared/galleryTemplates.ts'

test('the project report preserves its three authored rows and reconciles filtered budget steps', () => {
  const doc = createDatasetTemplates().find(template => template.id === PROJECT_DELIVERY_TEMPLATE.id)
  const page = doc.pages[0]
  const rects = sceneRects(page)
  assert.deepEqual([...new Set(rects.map(rect => rect.y))].map(y => rects.filter(rect => rect.y === y).length), [4, 2, 3])
  for (const [index, a] of rects.entries()) {
    assert.ok(rects.slice(index + 1).every(b => a.x + a.width <= b.x || b.x + b.width <= a.x ||
      a.y + a.height <= b.y || b.y + b.height <= a.y))
  }
  const kpis = doc.dataSources.find(source => source.id === 'example-project-kpis')
  assert.deepEqual(['新立项', '延期', '已验收'].map(key => kpis.rows.reduce((sum, row) => sum + row[key], 0)), [22, 6, 17])
  const budget = page.blocks.find(block => block.id === 'budget')
  const source = doc.dataSources.find(source => source.id === budget.binding.sourceId)
  const { rows } = bindRows(source.rows, budget.binding.mapping, budget.binding.transforms, { 项目组合: '平台建设' })
  assert.deepEqual(rows.map(row => [row.步骤, row.金额]), [['期初', 240], ['追加', 34], ['执行支出', -85], ['预算回收', -28], ['期末', 0]])
  validateDatasetDocument(doc)
})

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

import { readFileSync } from 'node:fs'
import { datasetSnapshot, validateDatasetDocument } from '../src/shared/datasetSnapshot.ts'
import { queryBlock } from '../src/shared/datasetQuery.ts'
import { previewDatasetChange } from '../src/shared/datasetBinding.ts'

const rates = JSON.parse(readFileSync(new URL('./selection-rates.json', import.meta.url), 'utf8'))[0].rows
const ratio = { op: 'ratioOfSums', groupField: '炉号', numerator: '气泡件数', denominator: '烧制件数', as: '气泡率' }
function furnaceFixture(rows = rates) {
  const source = { id: 'input', name: '炉次质量', kind: 'inline', rows,
    dataset: { datasetId: 'quality', version: 'v1', keyFields: ['炉号', '批次'], grain: '批次' } }
  const chart = { id: 'bar', componentId: 'chart.bar', title: '炉级气泡率',
    binding: { sourceId: 'input', mapping: { category: '炉号', value: '气泡率' }, transforms: [ratio, { op: 'sort', field: '气泡率', order: 'desc' }] } }
  const table = { id: 'detail', componentId: 'ui.table', title: '批次明细', binding: { sourceId: 'input', mapping: {}, transforms: [] } }
  const doc = { id: 'first', dataSources: [source], pages: [{ id: 'sheet', filters: [], blocks: [chart, table] }], interactions: [] }
  return { chart, source, table, doc }
}

test('D1 draft samples stay isolated, rows in a bound empty dataset never fall back to a sample', () => {
  const { chart, doc, source } = furnaceFixture([])
  chart.draftExample = { rows: rates, mapping: chart.binding.mapping }
  assert.equal(queryBlock(doc, chart).status, 'empty')
  chart.binding.pending = true
  source.classification = 'pending'
  const original = structuredClone(doc)
  const result = queryBlock(doc, chart)
  assert.equal(result.snapshot.status, 'sample')
  assert.equal(result.rows.length, 4)
  assert.notEqual(datasetSnapshot(doc, { ...chart, id: 'other' }).datasetId, result.snapshot.datasetId)
  assert.deepEqual(doc, original)
  assert.equal(queryBlock(doc, { ...chart, draftExample: null }).status, 'pending')
  delete chart.binding.pending
  delete source.classification
  chart.binding.version = 'gone'
  assert.equal(queryBlock(doc, chart).status, 'unavailable')
})

test('D2/Q1 calculate ratios from complete batches before paging and retain legacy share semantics', () => {
  const { doc, chart } = furnaceFixture()
  const result = queryBlock(doc, chart, {}, { category: '1号炉', limit: 1, offset: 1 })
  assert.equal(result.snapshot.version, 'v1')
  assert.deepEqual(result.rows.map(row => [row.炉号, (row.气泡率 * 100).toFixed(2)]),
    [['4号炉', '8.24'], ['2号炉', '6.53'], ['1号炉', '3.00'], ['3号炉', '2.35']])
  assert.equal(result.total, 2)
  assert.equal(result.details[0].批次, 'P240515')
  assert.equal(result.evidence[0].numerator, 30)
  assert.equal(result.evidence[0].denominator, 1000)
  assert.equal(result.evidence[0].count, 2)
  assert.equal(result.evidence[0].value, 0.03)
  assert.equal(queryBlock(doc, chart, { 炉号: '无' }).status, 'empty')
  assert.equal(queryBlock(doc, chart, { 气泡率: { min: 0.05 } }).total, 4)
  const all = applyTransforms(rates, [{ ...ratio, groupField: undefined }])
  assert.equal(all[0].气泡率, 199 / 3950)
  const share = applyTransforms(rates, [{ op: 'aggregate', groupField: '炉号', valueField: '气泡件数', fn: 'sum' }, { op: 'ratio', field: '气泡件数', as: '占比' }])
  assert.equal(share[0].占比, 30 / 199)
})

test('D2 invalid grain and invalid denominators never produce numeric zero', () => {
  for (const value of [null, '', undefined, 0]) {
    const { doc, chart } = furnaceFixture(rates.map(row => row.炉号 === '1号炉' ? { ...row, 烧制件数: value } : row))
    const result = queryBlock(doc, chart, {}, { category: '1号炉' })
    assert.equal(result.evidence[0].value, null)
    assert.match(result.diagnostics.join(''), /分母/)
    assert.equal(result.rows.at(-1).气泡率, null)
  }
  const { doc, chart } = furnaceFixture([...rates, rates[0]])
  assert.match(queryBlock(doc, chart).diagnostics.join(''), /重复/)
  assert.equal(queryBlock(doc, chart, { 炉号: '2号炉' }).status, 'ok')
  assert.doesNotThrow(() => validateDatasetDocument(doc))
  chart.binding.transforms = [{ op: 'execute' }]
  assert.throws(() => validateDatasetDocument(doc))
  assert.equal(queryBlock(doc, chart).status, 'error')
})

test('D3 switching a selection reports lost detail, compatible versions preserve existing rules', () => {
  const { doc, source, chart, table } = furnaceFixture()
  const summary = { ...source, id: 'summary', dataset: { datasetId: 'quality', version: 'v2', grain: '炉号', keyFields: ['炉号'] },
    rows: [{ 炉号: '1号炉', 烧制件数: 1000, 气泡件数: 30 }] }
  const next = { ...source, id: 'next', dataset: { ...source.dataset, version: 'v3' } }
  doc.dataSources.push(summary, next)
  const original = structuredClone(doc)
  const preview = previewDatasetChange(doc, [chart, table], summary)
  assert.equal(preview[0].issues.length, 0)
  assert.match(preview[1].issues.join(''), /批次/)
  const compatible = previewDatasetChange(doc, [chart, table], next)
  assert.deepEqual(compatible.map(item => item.issues), [[], []])
  assert.deepEqual(compatible[0].binding.transforms, chart.binding.transforms)
  assert.equal(compatible[0].binding.version, 'v3')
  assert.deepEqual(doc, original)
})

test('named metrics enforce source scope, typed inputs and null handling before grouping', () => {
  const { doc, source, chart } = furnaceFixture([...rates, { 炉号: '1号炉', 批次: 'missing', 烧制件数: null, 气泡件数: 100 }])
  source.dataset.metrics = [{ metricId: 'bubbleRate', label: '气泡率', operation: 'ratioOfSums',
    numerator: '气泡件数', denominator: '烧制件数', nulls: 'exclude', filters: [{ field: '炉号', equals: '1号炉' }] }]
  chart.binding = { sourceId: 'input', mapping: { category: '炉号', value: 'bubbleRate' }, transforms: [] }
  assert.deepEqual(queryBlock(doc, chart).rows, [{ 炉号: '1号炉', bubbleRate: 0.03 }])
  source.dataset.metrics[0].nulls = 'reject'
  assert.equal(queryBlock(doc, chart).status, 'invalid')
  source.dataset.metrics = [{ metricId: 'bubbleCount', operation: 'sum', field: '气泡件数', label: '气泡件数合计' }]
  chart.binding.mapping = { value: 'bubbleCount' }
  assert.deepEqual(queryBlock(doc, chart).rows, [{ bubbleCount: 299 }])
  assert.doesNotThrow(() => validateDatasetDocument(doc))
  source.dataset.metrics[0].operation = 'script'
  assert.throws(() => validateDatasetDocument(doc), /指标/)
})

test('inferred snapshot versions are scoped to each work and change with content', () => {
  const { doc, source, chart } = furnaceFixture(structuredClone(rates))
  delete source.dataset
  const original = datasetSnapshot(doc, chart)
  const other = structuredClone(doc)
  other.id = 'copy'
  assert.notEqual(original.datasetId, datasetSnapshot(other, chart).datasetId)
  other.dataSources[0].rows[0].气泡件数++
  assert.notEqual(original.version, datasetSnapshot(other, chart).version)
  assert.equal(datasetSnapshot(doc, chart).version, original.version)
  assert.equal(queryBlock(doc, chart, {}, { category: '1号炉' }).evidence[0].value, 0.03)
})
