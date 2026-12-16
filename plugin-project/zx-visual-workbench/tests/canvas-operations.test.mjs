import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  executeCanvasActions, retargetCanvasActions, runCanvasCommand, validateCanvasLink,
} from '../src/shared/canvasOperations.ts'
import { queryBlock } from '../src/shared/datasetQuery.ts'

const rows = JSON.parse(readFileSync(new URL('./selection-rates.json', import.meta.url), 'utf8'))[0].rows
const registry = ['chart.bar', 'chart.line', 'chart.pie', 'ui.table'].map(id => ({
  id, version: '1.0', name: { zh: id },
  fields: id === 'ui.table' ? [] : ['category', 'value'].map(key => ({ key, required: true })),
  styleSchema: { type: 'object', properties: { accent: { type: 'color' } } },
  propsSchema: { type: 'object', properties: id === 'chart.bar' ? {
    orientation: { type: 'enum', options: [{ value: 'horizontal' }, { value: 'vertical' }] },
    colorMode: { type: 'enum', options: [{ value: 'accent' }] },
    highlightTop: { type: 'number', min: 0, max: 200 },
    highlightColor: { type: 'color' },
  } : {} },
  events: [{ type: 'selection', payload: '{ category }' }],
}))

function fixture() {
  const chart = {
    id: 'bar', title: '气泡率', componentId: 'chart.bar',
    binding: { sourceId: 'batch', mapping: { category: '炉号', value: '气泡率' },
      transforms: [{ op: 'ratioOfSums', groupField: '炉号', numerator: '气泡件数', denominator: '烧制件数', as: '气泡率' }] },
    x: 0, y: 0, w: 6, h: 8, style: { accent: '#dee123' }, props: { orientation: 'vertical' },
  }
  const table = { ...chart, componentId: 'ui.table', id: 'table', title: '批次明细', y: 360, height: 325,
    binding: { sourceId: 'batch', mapping: { label: '炉号' }, transforms: [] } }
  const total = { ...chart, componentId: 'ui.metric-card', id: 'total', title: '合计', x: 650 }
  return {
    doc: {
      id: 'doc', pages: [{ id: 'p', layout: 'grid', positioning: 'freeform', blocks: [chart, table, total] }],
      dataSources: [{ id: 'batch', name: '炉次质量', kind: 'inline', rows }], dependencies: {}, interactions: [],
    },
    components: registry, pageId: 'p',
  }
}

test('turns preserve manual height and selection links while sorting numeric ratios independently of highlight', () => {
  const ctx = fixture()
  const first = runCanvasCommand('横过来，按气泡率从高到低', { ...ctx, selectedIds: ['bar'] })
  assert.equal(first.kind, 'edit', first.message)
  assert.equal(first.preview, false)
  const chart = first.doc.pages[0].blocks[0]
  assert.equal(chart.props.orientation, 'horizontal')
  assert.deepEqual(queryBlock(first.doc, chart).rows.map(row => row.炉号), ['4号炉', '2号炉', '1号炉', '3号炉'])
  assert.deepEqual(first.doc.pages[0].blocks.slice(1), ctx.doc.pages[0].blocks.slice(1))
  const second = runCanvasCommand('最高两个标红，其他保留', { ...ctx, doc: first.doc, recentIds: first.targetIds })
  assert.equal(second.kind, 'edit', second.message)
  assert.equal(second.doc.pages[0].blocks[0].props.highlightTop, 2)
  const manual = structuredClone(second.doc)
  manual.pages[0].blocks[1].height += 40
  const explain = runCanvasCommand('为什么 1 号炉是 3%？', { ...ctx, doc: manual })
  assert.equal(explain.kind, 'explain')
  assert.equal(explain.category, '1号炉')
  assert.equal(explain.doc, manual)
  const link = runCanvasCommand('点上面的炉号只筛下面的表，其他别动', { ...ctx, doc: manual })
  assert.equal(link.kind, 'edit', link.message)
  assert.equal(link.preview, true)
  const [rule] = link.doc.interactions
  assert.equal(rule.source, 'bar')
  assert.equal(rule.target, 'table')
  assert.deepEqual(rule.action, { kind: 'filter', field: '炉号', valueFrom: 'category' })
  const asc = runCanvasCommand('上面改成从低到高，其他不动', { ...ctx, doc: link.doc, recentIds: link.targetIds })
  assert.equal(asc.kind, 'edit', asc.message)
  const [sorted, detail] = asc.doc.pages[0].blocks
  assert.deepEqual(queryBlock(asc.doc, sorted).rows.map(row => row.炉号), ['3号炉', '1号炉', '2号炉', '4号炉'])
  assert.equal(sorted.props.highlightTop, 2)
  assert.equal(detail.height, 365)
  assert.deepEqual(asc.doc.interactions, [rule])
  const restore = runCanvasCommand('只把刚才的红色恢复', { ...ctx, doc: asc.doc, recentIds: asc.targetIds })
  assert.equal(restore.kind, 'restoreColor')
  assert.deepEqual(restore.targetIds, ['bar'])
})

test('invalid or out-of-scope steps discard the full group', () => {
  const ctx = { ...fixture(), selectedIds: ['bar'] }
  const before = structuredClone(ctx.doc)
  for (const step of [
    { type: 'title', id: 'table', title: '误改' },
    { type: 'title', id: 'bar', title: ' ', rows },
    { type: 'prop', id: 'bar', key: '__proto__', value: 42 },
    { type: 'style', id: 'bar', key: 'accent', value: 'url(x)' },
    { type: 'resize', id: 'bar', width: 9000 },
    { type: 'sort', id: 'bar', field: '未知字段', order: 'desc' },
    { type: 'highlight', id: 'bar', count: 2.5, color: '#ff0000' },
    { type: 'switch', id: 'bar', componentId: 'chart.pie' },
    { type: 'run', code: 'bad' },
  ]) {
    const result = executeCanvasActions([{ type: 'direction', id: 'bar', direction: 'horizontal' }, step], ctx)
    assert.equal(result.kind, 'error', JSON.stringify(step))
    assert.equal(result.doc, ctx.doc)
    assert.deepEqual(result.doc, before)
  }
})

test('position resolves identical names, conflicts ask before writing and a correction can re-target prior actions', () => {
  const ctx = fixture()
  const blocks = ctx.doc.pages[0].blocks
  blocks[2] = { ...blocks[0], id: 'right', x: 650 }
  const ambiguous = runCanvasCommand('气泡率横过来', ctx)
  assert.equal(ambiguous.kind, 'ask')
  assert.equal(ambiguous.options.length, 2)
  const select = runCanvasCommand('改右边那张', ctx)
  assert.equal(select.kind, 'select')
  assert.deepEqual(select.targetIds, ['right'])
  const right = runCanvasCommand('横过来', { ...ctx, selectedIds: select.targetIds })
  assert.equal(right.kind, 'edit')
  const last = { ...ctx, doc: right.doc, recentIds: right.targetIds, selectedIds: ['right'] }
  const correction = runCanvasCommand('不，左边的，右边保持原样', last)
  assert.equal(correction.kind, 'correct')
  assert.deepEqual(correction.targetIds, ['bar'])
  assert.deepEqual(retargetCanvasActions(right.actions, 'bar'), [{ type: 'direction', id: 'bar', direction: 'horizontal' }])
  assert.equal(runCanvasCommand('刚才那张图，最高两根标红', { ...last, selectedIds: ['bar'] }).kind, 'ask')
})

test('metric choices, evidence and hold requests stay read-only, title changes preserve query', () => {
  const ctx = { ...fixture(), selectedIds: ['bar'] }
  const question = runCanvasCommand('哪台炉最差', ctx)
  assert.equal(question.kind, 'ask')
  assert.deepEqual(question.options.map(item => item.label), ['气泡率', '气泡件数'])
  assert.match(runCanvasCommand(question.options[0].text, ctx).message, /4号炉.*8.24%/)
  assert.match(runCanvasCommand(question.options[1].text, ctx).message, /4号炉.*84/)
  const { focus } = runCanvasCommand('哪台炉气泡件数最差', ctx)
  assert.equal(focus.metric, '气泡件数')
  assert.match(runCanvasCommand('哪台炉最差', { ...ctx, focus }).message, /4号炉.*84/)
  assert.equal(runCanvasCommand('哪台炉最差', { ...ctx, focus: { ...focus, version: 'old' } }).kind, 'ask')
  const sample = fixture()
  sample.doc.dataSources[0].classification = 'sample'
  const example = runCanvasCommand('为什么1号炉是3%？', sample)
  assert.match(example.message, /效果示意/)
  assert.doesNotMatch(example.message, /3.00%/)
  assert.match(runCanvasCommand('3% 从哪里来', ctx).message, /30 ÷ 1000 = 3.00%.*2 条/)
  assert.match(runCanvasCommand('为什么1号炉是3%？', { ...ctx, filters: { bar: { 炉号: '2号炉' } } }).message, /没有该分组/)
  assert.match(runCanvasCommand('为什么是99%？', ctx).message, /没有匹配/)
  const numeric = fixture()
  numeric.doc.dataSources[0].rows = rows.map(row => ({ ...row, 炉号: parseInt(row.炉号, 10) }))
  assert.match(runCanvasCommand('3% 从哪里来', numeric).message, /30 ÷ 1000 = 3.00%/)
  const filtered = runCanvasCommand('为什么是 3%？', { ...ctx, filters: { bar: { 炉号: '不存在' } } })
  assert.match(filtered.message, /没有记录/)
  for (const text of ['先别改', '还能怎么改，先别操作', '只改标题，数字别动', '横过来，先别改', '请不要删除']) {
    assert.equal(runCanvasCommand(text, ctx).doc, ctx.doc)
  }
  const title = runCanvasCommand('只把标题改成「气泡率对比」，数字别动', ctx)
  assert.equal(runCanvasCommand('把选中卡片拉宽并改名为组织结构', ctx).kind, 'unhandled')
  assert.equal(title.kind, 'edit', title.message)
  assert.deepEqual(title.doc.pages[0].blocks[0], { ...ctx.doc.pages[0].blocks[0], title: '气泡率对比' })
})

test('switch keeps identity and compatible style, duplicate detail is reused, deleting the source removes its link', () => {
  const ctx = { ...fixture(), selectedIds: ['bar'] }
  const line = runCanvasCommand('把这张图换成折线图', ctx)
  assert.equal(line.kind, 'edit', line.message)
  assert.equal(line.preview, true)
  const converted = line.doc.pages[0].blocks[0]
  assert.equal(converted.id, 'bar')
  assert.equal(converted.componentId, 'chart.line')
  assert.deepEqual(converted.binding, ctx.doc.pages[0].blocks[0].binding)
  assert.equal(converted.style.accent, '#dee123')
  assert.match(runCanvasCommand('换成饼图', ctx).message, /分母/)
  assert.equal(runCanvasCommand('新增明细', ctx).doc, ctx.doc)
  const reuse = runCanvasCommand('补明细并联动', ctx)
  assert.equal(reuse.kind, 'edit', reuse.message)
  assert.equal(reuse.doc.pages[0].blocks.length, 3)
  assert.equal(reuse.doc.interactions.length, 1)
  const remove = runCanvasCommand('删除联动源', { ...ctx, doc: reuse.doc })
  assert.equal(remove.preview, true, remove.message)
  assert.equal(remove.doc.interactions.length, 0)
  assert.deepEqual(remove.doc.pages[0].blocks, ctx.doc.pages[0].blocks.slice(1))
  assert.equal(reuse.doc.interactions.length, 1)
  assert.equal(runCanvasCommand('删除联动源', { ...ctx, doc: reuse.doc, protectedIds: ['table'] }).kind, 'error')
})

test('add and link bind the original eight detail records without cloning or aggregating rows', () => {
  const ctx = fixture()
  ctx.doc.pages[0].blocks.splice(1, 1)
  const result = runCanvasCommand('补明细并联动', ctx)
  assert.equal(result.kind, 'edit', result.message)
  const added = result.doc.pages[0].blocks.at(-1)
  assert.equal(added.componentId, 'ui.table')
  assert.equal(result.doc.interactions[0].target, added.id)
  assert.deepEqual(queryBlock(result.doc, added).rows, rows)
  assert.equal(queryBlock(result.doc, added, { 炉号: '1号炉' }).total, 2)
  assert.equal(result.doc.dataSources, ctx.doc.dataSources)
  assert.deepEqual(runCanvasCommand('补明细并联动', ctx).doc, result.doc)
})

test('layout respects the two protected cards and review never creates another table', () => {
  const ctx = fixture()
  const before = structuredClone(ctx.doc)
  const result = runCanvasCommand('帮我优化布局，上面两张别动', ctx)
  assert.equal(result.preview, true, result.message)
  assert.deepEqual(result.protectedIds, ['bar', 'total'])
  const [chart, detail, total] = result.doc.pages[0].blocks
  assert.deepEqual(chart, ctx.doc.pages[0].blocks[0])
  assert.deepEqual(total, ctx.doc.pages[0].blocks[2])
  assert.ok(detail.y >= 272)
  assert.deepEqual(ctx.doc, before)
  const review = runCanvasCommand('还能怎么改，先别操作', ctx)
  assert.equal(review.kind, 'review')
  assert.doesNotMatch(review.message, /补明细/)
  assert.equal(review.doc, ctx.doc)
})

test('reject missing or incompatible fields, self links, cycles, and malformed later actions', () => {
  const ctx = fixture()
  const link = { type: 'link', id: 'bar', targetId: 'table' }
  for (const step of [{ targetId: 'bar' }, { targetId: 'missing' }, { field: '批次' }, { targetField: '气泡率' }]) {
    assert.equal(executeCanvasActions([{ ...link, ...step }], ctx).kind, 'error')
  }
  ctx.doc.interactions.push({ id: 'reverse', source: 'table', target: 'bar', enabled: true, event: 'selection', action: { kind: 'refresh' } })
  assert.match(executeCanvasActions([link], ctx).message, /循环/)
})

test('binding previews use a pinned source and metric changes preserve sorting without writing on inquiry', () => {
  const ctx = { ...fixture(), selectedIds: ['bar'] }
  const source = { id: 'copy', name: '复核版', kind: 'inline', rows,
    dataset: { datasetId: 'quality', version: 'v2', keyFields: ['炉号', '批次'],
      metrics: [{ metricId: 'rate', label: '复核气泡率', operation: 'ratioOfSums', numerator: '气泡件数', denominator: '烧制件数' }] } }
  ctx.doc.dataSources.push(source)
  const result = runCanvasCommand('切换数据集到复核版', ctx)
  assert.equal(result.preview, true, result.message)
  const [bar] = result.doc.pages[0].blocks
  assert.equal(bar.binding.datasetId, 'quality')
  assert.equal(bar.binding.version, 'v2')
  assert.equal(ctx.doc.pages[0].blocks[0].binding.sourceId, 'batch')
  const count = runCanvasCommand('指标改为气泡件数，降序', { ...ctx, doc: result.doc })
  assert.equal(count.preview, true, count.message)
  assert.deepEqual(queryBlock(count.doc, count.doc.pages[0].blocks[0]).rows.map(row => row.气泡件数), [84, 62, 30, 23])
  const rate = runCanvasCommand('指标改为复核气泡率', { ...ctx, doc: count.doc })
  assert.equal(rate.preview, true, rate.message)
  const resolved = runCanvasCommand('哪台炉最差', { ...ctx, doc: rate.doc })
  assert.equal(resolved.kind, 'explain')
  assert.match(resolved.message, /4号炉.*8.24%/)
  assert.equal(resolved.doc, rate.doc)
  assert.equal(executeCanvasActions([{ type: 'metric', id: 'bar', metricId: '未知口径' }], ctx).kind, 'error')
})

test('manual validation rejects a non-existent event or field and does not create a cycle on replacement', () => {
  const { doc, components } = fixture()
  const link = { id: 'link1', source: 'bar', target: 'table', enabled: true, event: 'selection',
    action: { kind: 'filter', field: '炉号', valueFrom: 'category' } }
  doc.interactions.push(link)
  assert.equal(validateCanvasLink(doc, link, components), undefined)
  assert.match(validateCanvasLink(doc, { ...link, event: 'refresh' }, components), /不支持/)
  assert.match(validateCanvasLink(doc, { ...link, action: { ...link.action, field: '批次号' } }, components), /字段/)
  assert.match(validateCanvasLink(doc, { ...link, action: { ...link.action, field: '气泡件数' } }, components), /类型/)
  assert.match(validateCanvasLink(doc, { ...link, id: 'reverse', source: 'table', target: 'bar' }, components), /循环/)
  assert.equal(runCanvasCommand('点批次筛下面的表', { doc, pageId: 'p', components }).kind, 'error')
})

test('registered styles and bounded sizes are atomic when included in a larger edit', () => {
  const ctx = { ...fixture(), selectedIds: ['bar'] }
  const styled = runCanvasCommand('换成蓝色', ctx)
  assert.equal(styled.kind, 'edit', styled.message)
  assert.equal(styled.doc.pages[0].blocks[0].style.accent, '#2563eb')
  const detailed = runCanvasCommand('明细表拉高40像素', { ...ctx, selectedIds: ['table'] })
  assert.equal(detailed.kind, 'edit', detailed.message)
  assert.equal(detailed.doc.pages[0].blocks[1].height, 365)
  assert.equal(runCanvasCommand('横过来，标题改成「炉次对比」，按未知字段升序', ctx).doc, ctx.doc)
})
