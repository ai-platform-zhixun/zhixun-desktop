import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as library from '../src/client/app/componentCategories.ts'
import * as recommendations from '../src/client/app/componentRecommendations.ts'

const component = (id, kind, name = id) => ({
  id, kind, name: { zh: name, en: name }, description: { zh: '', en: '' }, keywords: [],
})

test('five product tabs distinguish metrics from information and group data relationships with charts', () => {
  assert.deepEqual(library.COMPONENT_CATEGORIES, ['charts', 'tables', 'metrics', 'information', 'interactive'])
  assert.equal(library.componentCategory(component('ui.metric-card', 'ui')), 'metrics')
  assert.equal(library.componentCategory(component('process.flow-chart', 'process')), 'charts')
  assert.equal(library.componentCategory(component('widget.employee-info', 'widget')), 'information')
})

test('the catalog exposes every chart family while retaining specific and purpose-based search', () => {
  const chartIds = library.FOUNDATION_CHART_GROUPS.flatMap(group => [...group.ids])
  assert.equal(new Set(chartIds).size, 25)
  const foundation = library.curatedComponents(chartIds.map(id => component(id, 'chart')))
  assert.deepEqual(foundation.map(entry => entry.definition.id).sort(), [...chartIds].sort())
  const definitions = [
    component('chart.pie', 'chart', '饼图'), component('dsh-context.donut', 'chart', '环形图'),
    component('chart.bar', 'chart', '柱形图'), component('ui.tag', 'ui', '标签'),
    component('ui.metric-card', 'ui', '指标卡'), component('chart.line', 'chart', '折线图'),
  ]
  const curated = library.curatedComponents(definitions)
  assert.ok(curated.every(entry => entry.definition.id !== 'ui.tag'))
  assert.equal(library.searchLibrary(curated, '饼图')[0].definition.id, 'chart.pie')
  assert.ok(library.searchLibrary(curated, '我想了解不同部门的占比').some(entry => entry.definition.id === 'dsh-context.donut'))
  assert.equal(library.searchLibrary(curated, 'share of total')[0].definition.id, 'dsh-context.donut')
  assert.equal(library.searchLibrary(curated, '按月份看趋势')[0].definition.id, 'chart.line')
  assert.deepEqual(library.searchLibrary(curated, '雪夜未知内容'), [])
})

const role = (key, role, required = true) => ({ key, role, required, label: { zh: key, en: key } })
const dataset = (id, rows) => ({ id, name: id, rows, kind: 'inline' })
const definition = (id, fields, sampleMapping = {}) => ({
  ...component(id, 'chart'), fields, sample: () => ({ rows: [], mapping: sampleMapping }),
})

test('column suggestions infer monetary values and categories, preferring the selected compatible source', () => {
  const bar = definition('chart.bar', [
    role('category', 'category'), role('value', 'value'), role('series', 'series', false),
  ], { category: 'category', value: 'value' })
  const sources = [
    dataset('example', [{ category: 'A', value: 2 }]),
    dataset('sales', [{ 区域: '华东', 销售额: '128.50', 更新时间: '2026-01-01' }]),
  ]
  assert.deepEqual(recommendations.recommendComponentBinding(bar, sources, 'sales'), {
    sourceId: 'sales', mapping: { category: '区域', value: '销售额' },
  })
})

test('data type checks reject missing evidence for a required numeric or relationship role', () => {
  const scatter = definition('chart.scatter', [role('x', 'value'), role('y', 'value')])
  const flow = definition('process.flow-chart', [role('node', 'node'), role('relation', 'relation'), role('label', 'label')])
  const sales = [dataset('sales', [{ name: 'A', total: 5 }])]
  assert.equal(recommendations.recommendComponentBinding(scatter, sales), undefined)
  assert.equal(recommendations.recommendComponentBinding(flow, sales), undefined)
})

test('table recommendations bind ordinary datasets and preserve all column order', () => {
  const table = definition('ui.table', [role('label', 'label', false), { ...role('detail', 'detail', false), multiple: true }])
  assert.deepEqual(recommendations.recommendComponentBinding(table, [dataset('tickets', [{ title: 'A', total: 2, date: '2026-01-01' }])]), {
    sourceId: 'tickets', mapping: { label: 'title', detail: 'total,date' },
  })
})
