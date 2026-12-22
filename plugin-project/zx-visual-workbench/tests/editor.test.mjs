import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as editing from '../src/shared/editing.ts'
import * as catalog from '../src/client/app/componentCategories.ts'

const makeDoc = () => ({
  id: 'workbench', name: 'Workbench', description: '', version: '1.0.0', updatedAt: '',
  theme: { mode: 'dark', accent: '#2879ef', density: 'compact' },
  dataSources: [], pages: [{ id: 'p', name: 'Page', layout: 'grid', blocks: [], filters: [] }],
  dependencies: {}, interactions: [],
})
const sample = { mapping: { category: 'region', value: 'total' }, rows: [{ region: 'East', total: 240 }] }
const definition = { id: 'chart.bar', name: { zh: '柱状图', en: 'Bar' }, kind: 'chart', version: '1.0.0' }

const insert = (doc, currentPage = 'p') => editing.insertComponent(doc, currentPage, definition, sample, {
  sampleName: 'Sample', title: 'Bar', props: { rounded: true },
})

test('search keeps categories exclusive and preserves zero matches', () => {
  const entries = [
    ['chart.bar', 'chart'], ['ui.filterable-table', 'ui'], ['widget.employee-profile', 'widget'],
    ['chart.sankey', 'chart'], ['ui.multi-select', 'ui'], ['ui.tabs-container', 'ui'],
  ].map(([id, kind]) => ({ id, kind }))
  assert.deepEqual(entries.map(catalog.componentCategory), ['charts', 'tables', 'information', 'charts', 'interactive', 'layout'])
  assert.deepEqual(catalog.componentsForCategory(entries, 'charts').map(entry => entry.id), ['chart.bar', 'chart.sankey'])
  assert.deepEqual(catalog.componentsForCategory([], 'charts'), [])
  assert.equal(catalog.categoryForKey('charts', 'ArrowLeft'), 'interactive')
  assert.equal(catalog.categoryForKey('tables', 'End'), 'interactive')
})

test('insertion gives a blank canvas rendered sample data without changing existing sources', () => {
  const doc = makeDoc()
  doc.dataSources.push({ id: 'legacy', name: 'Existing', kind: 'inline', rows: [{ unrelated: 11 }] })
  const result = insert(doc)
  assert.equal(doc.pages[0].blocks.length, 0)
  assert.equal(result.doc.pages[0].blocks[0].id, result.block.id)
  assert.equal(result.block.props.rounded, true)
  assert.deepEqual(result.doc.dataSources.find(source => source.id === result.block.binding.sourceId).rows, sample.rows)
  assert.equal(result.doc.dataSources[0], doc.dataSources[0])
})

test('insertion binds compatible existing data and retains a deterministic layout order', () => {
  const doc = makeDoc()
  doc.dataSources.push({ id: 'real', name: 'Real', kind: 'inline', rows: [{ region: 'West', total: 325 }] })
  const first = insert(doc)
  const second = insert(first.doc)
  assert.equal(second.block.binding.sourceId, 'real')
  assert.equal(second.doc.dataSources.length, 1)
  let changed = editing.moveBlock(second.doc, 'p', second.block.id, -1)
  assert.deepEqual(changed.pages[0].blocks.map(block => block.id), [second.block.id, first.block.id])
  const copy = editing.duplicateBlock(changed, 'p', second.block.id)
  assert.notEqual(copy.block.id, second.block.id)
  changed = editing.removeBlock(copy.doc, 'p', second.block.id)
  assert.deepEqual(changed.pages[0].blocks.map(block => block.id), [copy.block.id, first.block.id])
})

test('comma-delimited table columns bind to real data with separate columns or a literal comma key', () => {
  for (const row of [{ department: 'HR', level: 2 }, { 'department,level': 'HR 2' }]) {
    const doc = makeDoc()
    doc.dataSources.push({ id: 'real', name: 'Real', kind: 'inline', rows: [row] })
    const table = { id: 'ui.table', kind: 'ui', version: '1.0.0' }
    const result = editing.insertComponent(doc, 'p', table, { rows: [], mapping: { detail: 'department,level' } },
      { title: 'Table', sampleName: 'Sample', props: {} })
    assert.equal(result.block.binding.sourceId, 'real')
  }
})

test('page templates preserve internal links and bind to compatible target data after import', () => {
  const first = insert(makeDoc())
  const second = insert(first.doc)
  const doc = second.doc
  doc.pages.push({ id: 'q', name: 'Other', layout: 'grid', blocks: [{ ...first.block, id: 'outside' }], filters: [] })
  doc.pages[0].filters = [{ id: 'region-filter', label: 'Region', field: 'region', options: ['East'], defaultValue: 'East' }]
  doc.interactions = [
    { id: 'inside-link', source: first.block.id, target: second.block.id, event: 'selection', action: { kind: 'filter', field: 'region', valueFrom: 'category' }, enabled: true },
    { id: 'outside-link', source: first.block.id, target: 'outside', event: 'selection', action: { kind: 'refresh' }, enabled: true },
  ]
  const group = editing.pageTemplate(doc, 'p')
  assert.deepEqual(group.pages.map(page => page.id), ['p'])
  assert.deepEqual(group.interactions.map(link => link.id), ['inside-link'])
  const target = makeDoc()
  target.dataSources.push({ id: 'sales', name: 'Sales', kind: 'inline', rows: [{ region: 'West', total: 75 }] })
  target.pages[0].blocks.push(first.block)
  const imported = editing.applyTemplate(target, group, 'group', 'p')
  const blocks = imported.pages[0].blocks.slice(1)
  assert.equal(imported.pages[0].blocks.length, 3)
  assert.notEqual(blocks[0].id, first.block.id)
  assert.equal(blocks[0].binding.sourceId, 'sales')
  assert.equal(imported.interactions[0].source, blocks[0].id)
  assert.equal(imported.interactions[0].target, blocks[1].id)
  assert.deepEqual(imported.pages[0].filters[0].options, ['West'])
  assert.equal(imported.pages[0].filters[0].defaultValue, undefined)
})

test('whole workbench templates append fresh pages without overwriting project identity', () => {
  const first = insert(makeDoc())
  const doc = editing.applyTemplate(first.doc, first.doc, 'workbench', 'p')
  assert.equal(doc.id, first.doc.id)
  assert.equal(doc.pages[0], first.doc.pages[0])
  assert.equal(doc.pages.length, 2)
  assert.notEqual(doc.pages[1].id, first.doc.pages[0].id)
  assert.notEqual(doc.pages[1].blocks[0].id, first.block.id)
})

test('data import updates only the chosen source and refreshes filter values', () => {
  const { doc, block } = insert(makeDoc())
  doc.pages[0].filters.push({ id: 'region-filter', label: 'Region', field: 'region', options: ['East'], defaultValue: 'East' })
  assert.throws(() => editing.replaceSourceRows(doc, block.binding.sourceId, '[null, []]'), /rows/i)
  const updated = editing.replaceSourceRows(doc, block.binding.sourceId, '[{"region":"West","total":75}]')
  assert.equal(doc.dataSources[0].rows[0].region, 'East')
  assert.deepEqual(updated.dataSources[0].fields, ['region', 'total'])
  assert.deepEqual(updated.pages[0].filters[0].options, ['West'])
  assert.equal(updated.pages[0].blocks[0], block)
})
