import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const modules = resolve(import.meta.dirname, '../../../node_modules/.pnpm')
const reactPath = resolve(modules, 'react@18.3.1/node_modules/react')
const domPath = resolve(modules, 'react-dom@18.3.1_react@18.3.1/node_modules/react-dom')
const esbuild = require(resolve(modules, 'esbuild@0.28.2/node_modules/esbuild'))
const React = require(reactPath)
const { renderToStaticMarkup } = require(resolve(domPath, 'server'))
const { outputFiles } = await esbuild.build({
  stdin: {
    contents: 'export * from "../src/client/registry/index.ts"; export * from "../src/client/runtime/eventBus.ts"; export * from "../src/client/runtime/WorkbenchPage.tsx"; export * from "../src/client/app/draftPreview.ts";',
    resolveDir: import.meta.dirname,
  },
  plugins: [{ name: 'shared-react', setup(build) {
    build.onResolve({ filter: /^react(?:\/jsx-runtime)?$/ }, args => ({
      path: args.path === 'react' ? reactPath : resolve(reactPath, 'jsx-runtime.js'), external: true,
    }))
  } }],
  bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', write: false,
})
const exportsObject = { exports: {} }
new Function('module', 'exports', 'require', outputFiles[0].text)(exportsObject, exportsObject.exports, require)
const { registry, FilterStore, routeEvent, draftPreviewDocument } = exportsObject.exports

test('draft illustration uses recruitment stages and keeps mixed source bindings and the original pages intact', () => {
  const block = (id, componentId, title, sourceId = 'pending') => ({
    id, componentId, title, x: 0, y: 0, w: 6, h: 8, props: {}, style: {},
    binding: { sourceId, mapping: {}, transforms: [], ...(sourceId === 'pending' ? { pending: true } : {}) },
  })
  const doc = {
    id: 'workbench', name: '统计', description: '', version: '1', updatedAt: '',
    theme: { mode: 'light', accent: '#2879ef', density: 'compact' }, interactions: [], dependencies: {},
    pages: [
      { id: 'other', name: '真实数据', layout: 'grid', filters: [], blocks: [] },
      { id: 'hiring', name: '招聘漏斗', layout: 'grid', filters: [],
        blocks: [block('funnel', 'chart.funnel', '招聘转化'), block('metric', 'ui.metric-card', '入职转化率'),
          block('note', 'ui.text-block', '口径说明'), block('table', 'ui.table', '真实审批单', 'business'),
          block('obsolete', 'chart.removed', '旧组件')] },
    ],
    dataSources: [
      { id: 'pending', name: '待绑定数据', kind: 'inline', classification: 'pending', rows: [] },
      { id: 'business', name: '真实数据', kind: 'inline', rows: [{ name: '真实记录' }] },
    ],
  }
  const original = structuredClone(doc)
  const preview = draftPreviewDocument(doc, 1, 'zh')
  assert.equal(preview.illustrative, true)
  assert.equal(preview.substituted, true)
  assert.deepEqual(doc, original)
  assert.equal(preview.doc.pages[0], doc.pages[0])
  const [funnel, metric, note, table, obsolete] = preview.doc.pages[1].blocks
  assert.deepEqual(preview.doc.dataSources.find(source => source.id === funnel.binding.sourceId).rows.map(row => row.category),
    ['投递', '初筛', '面试', '录用', '入职'])
  assert.equal(preview.doc.dataSources.find(source => source.id === metric.binding.sourceId).rows[0].value, 9)
  assert.match(note.props.text, /面试到入职/u)
  assert.equal(table, doc.pages[1].blocks[3])
  assert.equal(obsolete.componentId, 'ui.text-block')
  assert.match(obsolete.props.text, /chart\.removed/u)
})

test('department attrition examples keep the same categories and values when a bar changes to a pie', () => {
  const block = { id: 'chart', componentId: 'chart.bar', title: '各部门离职率对比', x: 0, y: 0, w: 12, h: 12,
    props: {}, style: {}, binding: { sourceId: 'pending', mapping: {}, transforms: [] } }
  const page = { id: 'page-1', name: '总览', layout: 'grid', filters: [], blocks: [block] }
  const doc = { id: 'example', name: '员工离职分析', pages: [page],
    dataSources: [{ id: 'pending', name: '待绑定', classification: 'pending', kind: 'inline', rows: [] }] }
  const pieDoc = { ...doc, pages: [{ ...page, blocks: [{ ...block, componentId: 'chart.pie', props: { mode: 'pie' } }] }] }
  const sample = preview => preview.doc.dataSources.find(source => source.id === preview.doc.pages[0].blocks[0].binding.sourceId).rows
  const bar = draftPreviewDocument(doc, 0, 'zh')
  const pie = draftPreviewDocument(pieDoc, 0, 'zh')
  assert.deepEqual(sample(bar), sample(pie))
  assert.ok(sample(bar).every(row => row.category.endsWith('部')))
  assert.equal(pie.nonAdditiveShare, true)
  assert.deepEqual(doc.dataSources[0].rows, [])
})

test('the sales trend and its period details show the same illustrative months and totals', () => {
  const card = (id, componentId, title) => ({ id, componentId, title, x: 0, y: 0, w: 12, h: 9, props: {}, style: {},
    binding: { sourceId: 'pending', mapping: {}, transforms: [], pending: true } })
  const doc = { name: '销售额趋势', dataSources: [{ id: 'pending', name: '待绑定', classification: 'pending', rows: [] }],
    pages: [{ id: 'page-1', name: '总览', blocks: [card('trend', 'chart.line', '销售额趋势'), card('details', 'ui.table', '各期销售额明细')] }] }
  const preview = draftPreviewDocument(doc, 0, 'zh')
  const [trend, details] = preview.doc.pages[0].blocks
  const rowsFor = block => preview.doc.dataSources.find(source => source.id === block.binding.sourceId).rows
  assert.deepEqual(rowsFor(trend), rowsFor(details))
  assert.deepEqual(rowsFor(details).map(row => row.月份), ['1月', '2月', '3月', '4月', '5月', '6月'])
  assert.ok(rowsFor(trend).every(row => Number.isFinite(row.销售额)))
  assert.deepEqual(doc.dataSources[0].rows, [])
})

test('report components register and cross tabs total source rows without summing distinct subtotals', () => {
  for (const id of ['ui.text-block', 'ui.image-block', 'ui.annotation', 'ui.filter-status', 'ui.number-range']) {
    assert.ok(registry.get(id), id)
  }
  const data = prepare('ui.pivot-table', [
    { team: 'A', month: 'Jan', employee: 'E01' }, { team: 'A', month: 'Feb', employee: 'E01' },
    { team: 'B', month: 'Jan', employee: 'E02' },
  ], { category: 'team', series: 'month', value: 'employee' }, { aggregation: 'countDistinct' })
  assert.deepEqual(data.rows.map(row => [row.key, row.totals]), [['A', [1]], ['B', [1]]])
  assert.deepEqual(data.totals, [2])
})

function prepare(id, rows, mapping, config = {}) {
  const definition = registry.get(id)
  assert.ok(definition, id)
  return definition.prepare({ rows, mapping, fields: Object.keys(rows[0] ?? {}) }, config)
}

test('a metric card derives actual, target, prior period and recent trend from its bound rows', () => {
  const rows = [
    { month: '2026-01', actual: 80, goal: 65, previous: 40 },
    { month: '2026-01', actual: -20, goal: 15, previous: 10 },
    { month: '2026-02', actual: 50, goal: 60, previous: 50 },
  ]
  const metric = prepare('ui.metric-card', rows, { value: 'actual', target: 'goal', detail: 'previous', time: 'month' },
    { aggregation: 'sum', showTrend: true })
  assert.equal(metric.value, 110)
  assert.equal(metric.target, 140)
  assert.equal(metric.previous, 100)
  assert.deepEqual(metric.trend, [60, 50])
})

test('bar, line and combo render reference values outside their original numerical extent', () => {
  for (const id of ['chart.bar', 'chart.line', 'chart.combo']) {
    const definition = registry.get(id)
    const { rows, mapping } = definition.sample()
    const config = { referenceTarget: 2000, referenceLower: -3, referenceUpper: 1000 }
    const data = prepare(id, rows, mapping, config)
    const markup = renderToStaticMarkup(React.createElement(definition.render, {
      data, config, style: {}, width: 330, height: 235, emit() {}, filter: {}, clearFilter() {},
    }))
    assert.match(markup, /data-reference-guides/u, id)
    assert.match(markup, /<title>目标 2000<\/title>/u, id)
  }
})

test('clearing a linked filter removes only that source, field and target scope', () => {
  const store = new FilterStore()
  const links = [
    { id: '1', source: 'pivot', target: 'detail', enabled: true, event: 'selection', action: { kind: 'filter', field: 'department', valueFrom: 'category' } },
    { id: '2', source: 'pivot', target: 'detail', enabled: true, event: 'selection', action: { kind: 'filter', field: 'month', valueFrom: 'series' } },
  ]
  store.apply(routeEvent({ type: 'selection', sourceId: 'pivot', payload: { category: 'A', series: 'Jan' } }, links))
  store.apply({ filters: { unrelated: { department: 'B' } }, refresh: [], drilldowns: {} })
  assert.deepEqual(store.conditions(['detail']).map(item => item.origin), ['pivot', 'pivot'])
  store.clearCondition(['detail'], 'department', 'pivot')
  assert.deepEqual(store.of('detail'), { month: 'Jan' })
  assert.deepEqual(store.of('unrelated'), { department: 'B' })
})

test('waterfall keeps a running balance and draws totals from zero', () => {
  const data = prepare('chart.waterfall', [
    { label: '期初', amount: 100, step: 'start' }, { label: '收入', amount: 35 },
    { label: '成本', amount: -20 }, { label: '期末', step: 'total' },
  ], { category: 'label', value: 'amount', group: 'step' })
  const points = data.series[0].points
  assert.deepEqual(points.map(point => [point.base, point.value, point.raw]), [[0, 100, 100], [100, 135, 35], [135, 115, -20], [0, 115, 115]])
  assert.match(chart('chart.waterfall', 320, 240), /data-chart-mark="bar"/u)
})

test('histogram bins numeric observations once and includes the upper boundary', () => {
  const data = prepare('chart.histogram', [0, 1, 2, 3, 4, 4, null, ''].map(value => ({ value })),
    { value: 'value' }, { binCount: 2 })
  assert.deepEqual(data.series[0].points.map(point => point.value), [2, 4])
  assert.match(chart('chart.histogram', 320, 240), /data-chart-mark="bar"/u)
})

test('combo aligns multiple bar and line measures and keeps their axes and missing observations', () => {
  const data = prepare('chart.combo', [
    { month: '一月', orders: 120, plan: 100, share: 22 }, { month: '二月', orders: 130, plan: 100, share: null },
  ], { category: 'month', value: 'orders,plan', lineValue: 'share' }, { mode: 'dual' })
  assert.deepEqual(data.categories, ['一月', '二月'])
  assert.deepEqual(data.series.map(series => [series.kind, series.axis]), [['bar', 'left'], ['bar', 'left'], ['line', 'right']])
  assert.deepEqual(data.series[2].points.map(point => point?.value ?? null), [22, null])
  const markup = chart('chart.combo', 340, 230)
  assert.match(markup, /data-chart-mark="bar"/u)
  assert.match(markup, /data-chart-mark="line"/u)
})

test('stacked combo adds the bars at a shared position and keeps the line on its own axis', () => {
  const data = prepare('chart.combo', [
    { month: 'Jan', dc: 4, retail: 2, adjustments: -3, rate: 65 },
    { month: 'Feb', dc: 5, retail: 3, adjustments: -2, rate: 70 },
  ], { category: 'month', value: 'dc,retail,adjustments', lineValue: 'rate' }, { composition: 'stacked-line' })
  assert.equal(data.stackBars, true)
  assert.deepEqual(data.series.map(series => series.points[0]), [
    { base: 0, value: 4, raw: 4 }, { base: 4, value: 6, raw: 2 },
    { base: 0, value: -3, raw: -3 }, { value: 65 },
  ])
  assert.equal(data.series[3].axis, 'right')
})

test('Pareto sorts category totals and computes their cumulative percentage from one measure', () => {
  const rows = [{ team: 'B', count: 2 }, { team: 'A', count: 3 }, { team: 'C', count: 1 }, { team: 'A', count: 4 }]
  const mapping = { category: 'team', value: 'count' }
  const data = prepare('chart.combo', rows, mapping, { composition: 'pareto', mode: 'shared' })
  assert.deepEqual(data.categories, ['A', 'B', 'C'])
  assert.equal(data.rightPercent, true)
  assert.deepEqual(data.series[0].points.map(point => point.value), [7, 2, 1])
  assert.deepEqual(data.series[1].points.map(point => Math.round(point.value)), [70, 90, 100])
  assert.equal(data.series[1].axis, 'right')
  assert.equal(prepare('chart.combo', [{ team: 'A', count: -1 }], mapping, { composition: 'pareto' }).series.length, 0)
})

test('combo renders filled areas and scatter points from the custom preview series', () => {
  const definition = registry.get('chart.combo')
  const rows = [{ month: 'Jan', orders: 18, plan: 15, observations: 20 },
    { month: 'Feb', orders: 26, plan: 21, observations: 27 }]
  const config = { composition: 'custom', comboPreviewSeries: [
    { name: 'orders', kind: 'area', axis: 'left' },
    { name: 'plan', kind: 'bar', axis: 'left' },
    { name: 'observations', kind: 'scatter', axis: 'right' },
  ] }
  const data = prepare('chart.combo', rows, { category: 'month', value: 'orders,plan,observations' }, config)
  assert.deepEqual(data.series.map(({ kind, axis }) => [kind, axis]), [
    ['area', 'left'], ['bar', 'left'], ['scatter', 'right'],
  ])
  const markup = renderToStaticMarkup(React.createElement(definition.render, {
    data, width: 340, height: 230, config, style: {}, filter: {}, emit() {}, clearFilter() {},
  }))
  assert.match(markup, /data-chart-mark="area"/u)
  assert.match(markup, /data-chart-mark="scatter"/u)
})

test('percentage bars normalize each category independently and keep the original amounts', () => {
  const data = prepare('chart.bar', [
    { team: '甲', group: 'P', amount: 1 }, { team: '甲', group: 'Q', amount: 3 },
    { team: '乙', group: 'P', amount: 10 }, { team: '乙', group: 'Q', amount: 10 },
    { team: '丙', group: 'P', amount: 0 }, { team: '丙', group: 'Q', amount: 0 },
  ], { category: 'team', series: 'group', value: 'amount' }, { mode: 'percent-stacked' })
  assert.deepEqual(data.series.map(series => series.values), [[25, 50, 0], [75, 50, 0]])
  assert.deepEqual(data.series.map(series => series.rawValues), [[1, 10, 0], [3, 10, 0]])
})

function chart(id, width, height) {
  const definition = registry.get(id)
  const { rows, mapping } = definition.sample()
  const data = definition.prepare({ rows, mapping, fields: Object.keys(rows[0]) }, {})
  return renderToStaticMarkup(React.createElement(definition.render, {
    data, width, height, config: {}, style: {}, filter: {}, emit() {}, clearFilter() {},
  }))
}

test('a narrow donut has an operable native legend with an accessible selected state', () => {
  const markup = chart('dsh-context.donut', 185, 190)
  assert.match(markup, /<button[^>]*aria-pressed="false"[^>]*>/u)
  assert.match(markup, />正式员工</u)
})

test('compact K-line ticks retain distinguishing month and day labels', () => {
  const markup = chart('chart.candlestick', 225, 160)
  const labels = [...markup.matchAll(/>(\d{2}-\d{2})<\/text>/gu)].map(match => match[1])
  assert.ok(labels.length >= 3, `Only ${labels.length} readable dates`)
  assert.equal(new Set(labels).size, labels.length)
})

test('bar legends allocate a full readable label at narrow width', () => {
  const markup = chart('chart.bar', 215, 180)
  const definition = registry.get('chart.bar')
  const { rows, mapping } = definition.sample()
  const firstCategory = String(rows[0][mapping.category])
  assert.ok(markup.includes(`>${firstCategory}</`), `Missing full label ${firstCategory}`)
})

test('signed bars render on either side of zero and stack by sign', () => {
  const bar = registry.get('chart.bar')
  const rows = [{ group: 'A', series: 'a', value: 12 }, { group: 'A', series: 'b', value: -8 },
    { group: 'A', series: 'c', value: 6 }, { group: 'A', series: 'd', value: -4 }]
  const render = config => renderToStaticMarkup(React.createElement(bar.render, {
    data: bar.prepare({ rows, mapping: { category: 'group', series: 'series', value: 'value' }, fields: Object.keys(rows[0]) }, config),
    width: 490, height: 250, config, style: {}, filter: {}, emit() {}, clearFilter() {},
  }))
  const boxes = markup => [...markup.matchAll(/<rect class="zx-item" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/gu)]
    .map(match => match.slice(1).map(Number))
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} should equal ${b}`)
  const [left, right, moreLeft, moreRight] = boxes(render({ orientation: 'horizontal', mode: 'stacked' }))
  assert.ok([left, right, moreLeft, moreRight].every(box => box[2] > 0))
  near(left[0], right[0] + right[2])
  near(moreLeft[0], left[0] + left[2])
  near(moreRight[0] + moreRight[2], right[0])
  const [above, below] = boxes(render({ orientation: 'vertical', mode: 'grouped' }))
  assert.ok(above[3] > 0 && below[3] > 0)
  near(above[1] + above[3], below[1])
})

test('base line and pie components render the legacy visual variants', () => {
  const sample = (id, config) => {
    const definition = registry.get(id)
    const { rows, mapping } = definition.sample()
    return renderToStaticMarkup(React.createElement(definition.render, {
      data: definition.prepare({ rows, mapping, fields: Object.keys(rows[0]) }, config),
      width: 450, height: 300, config, style: {}, filter: {}, emit() {}, clearFilter() {},
    }))
  }
  const gradient = sample('chart.line', { area: true, areaFill: 'gradient' })
  assert.match(gradient, /<linearGradient[^>]*>/u)
  assert.match(gradient, /fill="url\(#/u)
  const rose = sample('chart.pie', { mode: 'rose' })
  const radii = [...rose.matchAll(/<path d="M [^"]*? A ([\d.]+) /gu)].map(match => match[1])
  assert.ok(new Set(radii).size > 2, 'Rose slices have value-dependent radii')
  assert.match(sample('chart.pie', { mode: 'rounded-donut' }), /<path d="M [^"]* Q /u)
  const half = sample('chart.pie', { mode: 'half-donut' })
  assert.match(half, /总计/u)
  assert.notEqual(half, sample('chart.pie', { mode: 'donut' }))
})

test('detail lists highlight the category received from a linked chart hover', () => {
  const definition = registry.get('ui.detail-list')
  const rows = [{ label: 'First row', detail: '1', category: 'A' }, { label: 'Second row', detail: '2', category: 'B' }]
  const data = definition.prepare({ rows, mapping: { label: 'label', detail: 'detail', group: 'category' }, fields: Object.keys(rows[0]) }, {})
  const render = filter => renderToStaticMarkup(React.createElement(definition.render, {
    data, width: 300, height: 180, config: {}, style: {}, filter, emit() {}, clearFilter() {},
  }))
  const highlighted = render({ __hoverSelection: 'B' }).match(/<div data-linked-highlight="true"[^>]*>(.*?)<\/div>/u)?.[1]
  assert.match(highlighted ?? '', />Second row</u)
  assert.doesNotMatch(highlighted ?? '', />First row</u)
  assert.doesNotMatch(render({}), /data-linked-highlight/u)
})

test('wildcard updates reach subscribed blocks and preserve an explicit block filter', () => {
  const store = new FilterStore()
  assert.deepEqual(store.of('first'), {})
  let notified = 0
  store.subscribe(() => { notified++ })
  store.apply({ filters: { '*': { team: 'A' } }, refresh: [], drilldowns: {} })
  assert.ok(notified > 0)
  assert.deepEqual(store.of('first'), { team: 'A' })
  store.apply({ filters: { first: { team: 'B' } }, refresh: [], drilldowns: {} })
  store.apply({ filters: { '*': { team: 'C' } }, refresh: [], drilldowns: {} })
  assert.deepEqual(store.of('first'), { team: 'B' })
  assert.deepEqual(store.of('second'), { team: 'C' })
})

test('drilldown back restores the original selection', () => {
  const store = new FilterStore()
  const apply = (type, payload, link) => store.apply(routeEvent({ type, payload, sourceId: 'source' }, [{
    id: type, event: type, source: 'source', target: 'detail', enabled: true, action: link,
  }]))
  apply('selection', { category: 'B' }, { kind: 'selection', valueFrom: 'category' })
  const drill = { kind: 'drilldown', dimensionFrom: 'category' }
  apply('drilldown', { category: '2025Q1' }, drill)
  apply('drilldown', { category: '2025Q2' }, drill)
  assert.deepEqual(store.of('detail'), { __selection: 'B', __drilldown: ['2025Q1', '2025Q2'] })
  store.back('detail')
  assert.deepEqual(store.of('detail'), { __selection: 'B', __drilldown: ['2025Q1'] })
  store.back('detail')
  assert.deepEqual(store.of('detail'), { __selection: 'B' })
})

test('hover preview and selection remain independent on a linked block', () => {
  const store = new FilterStore()
  const links = ['selection', 'hover'].map(event => ({
    id: event, event, source: 'donut', target: 'table', enabled: true,
    action: { kind: 'selection', valueFrom: 'category' },
  }))
  const emit = (type, category) => store.apply(routeEvent({ type, sourceId: 'donut', payload: { category } }, links))
  emit('selection', 'A')
  emit('hover', 'B')
  assert.deepEqual(store.of('table'), { __selection: 'A', __hoverSelection: 'B' })
  emit('hover', null)
  assert.deepEqual(store.of('table'), { __selection: 'A' })
})

test('an explicit hover filter restores the durable filter when the pointer leaves', () => {
  const store = new FilterStore()
  const links = ['selection', 'hover'].map(event => ({
    id: event, event, source: 'donut', target: 'table', enabled: true,
    action: { kind: 'filter', field: 'team', valueFrom: 'category' },
  }))
  const emit = (type, category) => store.apply(routeEvent({ type, sourceId: 'donut', payload: { category } }, links))
  emit('selection', 'A')
  emit('hover', 'B')
  assert.deepEqual(store.of('table'), { team: 'B' })
  emit('hover', null)
  assert.deepEqual(store.of('table'), { team: 'A' })
})

const executablePath = process.env.DSH_TEST_CHROMIUM ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)

test('keyboard and arcs update a linked table, and selection survives drilldown and page changes', { skip: !executablePath }, async () => {
  const requireWeb = createRequire(resolve(import.meta.dirname, '../../../apps/web/package.json'))
  const { chromium } = requireWeb('playwright')
  const { outputFiles: bundle } = await esbuild.build({
    stdin: {
      loader: 'tsx', resolveDir: import.meta.dirname,
      contents: `
        import { useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import { WorkbenchPage } from '../src/client/runtime/WorkbenchPage';
        import { FilterStore } from '../src/client/runtime/eventBus';
        const rows = [
          { team: 'Alpha', phase: 'A', effort: 3 },
          { team: 'Beta', phase: 'B', effort: 5 },
        ];
        const makeBlock = (id, componentId, title, mapping, w) => ({
          id, componentId, title, w, h: 8, props: {}, style: {}, binding: { sourceId: 'data', mapping, transforms: [] },
        });
        const blocks = [
          makeBlock('ring', 'dsh-context.donut', 'Team donut', { category: 'team', value: 'effort' }, 6),
          makeBlock('table', 'ui.filterable-table', 'Linked details', { label: 'team', detail: 'phase,effort', time: 'phase' }, 6),
          makeBlock('phase', 'dsh-context.donut', 'Phase donut', { category: 'phase', value: 'effort' }, 6),
        ];
        const pages = [{ id: 'main', layout: 'grid', blocks, filters: [] }, { id: 'second', layout: 'rows', blocks: [], filters: [] }];
        const links = [
          ['ring', 'hover', { kind: 'selection', valueFrom: 'category' }],
          ['ring', 'selection', { kind: 'filter', field: 'team', valueFrom: 'category' }],
          ['phase', 'selection', { kind: 'drilldown', dimensionFrom: 'category' }],
        ].map(([source, event, action]) => ({ id: source + event, source, event, action, target: 'table', enabled: true }));
        const store = new FilterStore();
        function Demo() {
          const [page, setPage] = useState(0);
          const [mode, setMode] = useState('dark');
          const doc = { theme: { mode }, pages, dataSources: [{ id: 'data', rows }], interactions: links };
          return <><button onClick={() => setPage(page ? 0 : 1)}>Switch page</button><button onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>Switch theme</button><WorkbenchPage key={page} doc={doc} page={pages[page]} filterStore={store}/></>;
        }
        createRoot(document.getElementById('root')).render(<Demo/>);
      `,
    },
    alias: { react: reactPath, 'react-dom': domPath },
    define: { 'process.env.NODE_ENV': '"production"' },
    bundle: true, jsx: 'automatic', write: false,
  })
  const browser = await chromium.launch({ executablePath, args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 960 } })
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: bundle[0].text })
    const ring = page.getByRole('region', { name: 'Team donut' })
    const details = page.getByRole('region', { name: 'Linked details' })
    const rows = details.locator('tbody tr')
    await rows.nth(1).waitFor()
    const alpha = ring.getByRole('button', { name: /Alpha/ })
    await alpha.focus()
    assert.equal(await rows.count(), 2)
    assert.equal(await rows.first().getAttribute('data-highlighted'), 'true')
    await page.keyboard.press('Space')
    await rows.nth(1).waitFor({ state: 'detached' })
    assert.match(await rows.first().innerText(), /Alpha/u)
    assert.equal(await alpha.getAttribute('aria-pressed'), 'true')
    await page.getByRole('region', { name: 'Phase donut' }).getByRole('button', { name: /B/ }).click()
    const back = details.getByRole('button', { name: '返回上层' })
    await back.click()
    await rows.first().waitFor()
    assert.match(await rows.first().innerText(), /Alpha/u)
    const swap = page.getByRole('button', { name: 'Switch page' })
    await swap.click()
    await ring.waitFor({ state: 'detached' })
    await swap.click()
    await alpha.waitFor()
    assert.equal(await alpha.getAttribute('aria-pressed'), 'true')
    await details.getByTitle('清除联动筛选').click()
    await rows.nth(1).waitFor()
    assert.equal(await alpha.getAttribute('aria-pressed'), 'false')
    const dark = await ring.evaluate(node => getComputedStyle(node).backgroundColor)
    await page.getByRole('button', { name: 'Switch theme' }).click()
    const light = await ring.evaluate(node => getComputedStyle(node).backgroundColor)
    assert.deepEqual([dark, light], ['rgb(35, 35, 36)', 'rgb(255, 255, 255)'])
    await ring.locator('[data-category="Alpha"]').dispatchEvent('click')
    await rows.nth(1).waitFor({ state: 'detached' })
    await alpha.press('Escape')
    await rows.nth(1).waitFor()
  } finally {
    await browser.close()
  }
})
