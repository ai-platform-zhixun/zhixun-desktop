import { echartsGLResolver } from '../scripts/echarts-gl-resolver.mjs'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
const store = resolve(root, '../../node_modules/.pnpm')
const esbuild = require(join(store, 'esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const reactPath = join(store, 'react@18.3.1/node_modules/react')
const { createElement } = require(reactPath)
const { renderToStaticMarkup } = require(join(store, 'react-dom@18.3.1_react@18.3.1/node_modules/react-dom/server'))
const work = await mkdtemp(join(tmpdir(), 'zx-draft-composition-'))

let source
try {
  const bundle = join(work, 'draft.mjs')
  await esbuild.build({
    stdin: { contents: `
      export * from './src/shared/draftComponentGuidance.ts'
      export { businessCandidates } from './src/shared/draftBusinessCandidates.ts'
      export * from './src/shared/draftPlans.ts'
      export * from './src/shared/draftStoryboard.ts'
      export * from './src/shared/workbenchScope.ts'
      export { validateDraftExample } from './src/shared/draftExamples.ts'
      export { schemaMerge } from './src/shared/schema.ts'
      export * from './src/host/draft-layout.ts'
      export { evaluateDraftTurn, draftFallbackInput } from './src/host/gallery-draft-intent.ts'
      export { SessionArtifactStore } from './src/host/session-artifacts.ts'
      export { executeVisualWorkbench, prepareProgressiveDocument, progressiveTextReplacement } from './src/host/session-workbench.ts'
      export { storageRootOf } from './src/host/storage.ts'
      export { draftPreviewDocument } from './src/client/app/draftPreview.ts'
      export { positionDraftPreview } from './src/client/app/draftPreviewLayout.ts'
      export { registry } from './src/client/registry/index.ts'
      export { draftComponentVariants, filterGalleryComponents } from './src/client/app/galleryComponentCatalog.ts'
      export { readCatalogSelection } from './src/host/workbench-catalog-views.ts'
      export { draftAdvisorEvidence, draftBatchEvidence } from './src/host/draft-advisor-evidence.ts'
      export { designRects, validDesign } from './src/shared/designFlow.ts'
      export { assembleDesign, prepareDesign } from './src/host/progressive-design.ts'
    `, resolveDir: root },
    outfile: bundle, platform: 'node', format: 'esm', bundle: true, jsx: 'automatic',
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
    alias: { xlsx: join(store, 'xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs') },
    plugins: [echartsGLResolver, { name: 'shared-react', setup(build) {
      build.onResolve({ filter: /^react(?:\/jsx-runtime)?$/ }, args => ({
        path: pathToFileURL(join(reactPath, args.path === 'react' ? 'index.js' : 'jsx-runtime.js')).href, external: true,
      }))
    } }],
  })
  source = await import(pathToFileURL(bundle).href)
} finally {
  await rm(work, { recursive: true, force: true })
}

const { DRAFT_PLANS, draftComponentVariants, filterGalleryComponents, focusTravelDraftSlots, getDraftComponentGuidance, hasDraftComponentGuidance, inferDraftPlanId,
  layoutDraftBlocks, rankDraftComponentChoices, registry, evaluateDraftTurn, SessionArtifactStore, executeVisualWorkbench, storageRootOf,
  draftPreviewDocument, positionDraftPreview, allowsWorkbenchComponent, schemaMerge, validateDraftExample, draftFallbackInput } = source

test('general arrangements keep reading roles and geometry across save and reopen', () => {
  const areas = [
    { id: 'summary', title: '本期总计', role: 'metric', question: '本期总量是多少？' },
    { id: 'lead', title: '核心问题', role: 'main' },
    { id: 'context', title: '补充说明', role: 'support' },
    { id: 'comparison', title: '同类对照', role: 'comparison' },
    { id: 'detail', title: '明细记录', role: 'detail' },
  ]
  for (const layoutId of ['overview', 'focus', 'comparison', 'report']) {
    const { design } = source.prepareDesign({ title: '数图', design: { action: 'plan', layoutId, areas,
      scroll: layoutId === 'report', width: layoutId === 'report' ? 1080 : 1920, height: 1080 } })
    const { rects, height } = source.designRects(design)
    const [summary, lead, context, comparison, detail] = ['summary', 'lead', 'context', 'comparison', 'detail']
      .map(id => rects.find(rect => rect.id === id))
    assert.equal(design.layoutId, layoutId)
    assert.equal(design.areas[0].intent, '本期总量是多少？')
    assert.equal(design.areas[0].question, '')
    assert.ok(source.validDesign(JSON.parse(JSON.stringify(design))))
    assert.equal(detail.width, Math.min(1600, design.width))
    assert.equal(2 * detail.x + detail.width, design.width)
    assert.equal(detail.y + detail.height, height)
    assert.ok(summary.height < lead.height)
    if (layoutId === 'focus') assert.ok(lead.y === context.y && lead.width > context.width)
    if (layoutId === 'overview') assert.ok(lead.width > context.width && context.y === comparison.y)
    if (layoutId === 'comparison') assert.ok(lead.y === context.y && Math.abs(lead.width - context.width) <= 1)
    if (layoutId === 'report') assert.ok(lead.width === context.width && lead.y < context.y && context.y < comparison.y)
  }
})

test('rendering and replacing a patterned area keep other blocks and unfilled areas in place', () => {
  const { design } = source.prepareDesign({ title: '工作概览', design: { action: 'plan', layoutId: 'overview', areas: [
    { id: 'summary', title: '本期总计', role: 'metric' },
    { id: 'lead', title: '核心趋势', role: 'main' },
    { id: 'detail', title: '核对明细', role: 'detail' },
  ] } })
  const block = (id, componentId) => ({ id, componentId, props: {}, title: id })
  const initialRects = source.designRects(design)
  const initial = source.assembleDesign(design, [], new Map([
    ['summary', [block('total', 'ui.metric-card')]], ['lead', [block('trend', 'chart.line')]],
  ]), false, true)
  const edited = source.assembleDesign(design, initial, new Map([
    ['lead', [block('trend', 'chart.bar')]],
  ]), false, true)
  assert.deepEqual(initial[0], edited[0])
  assert.equal(edited[1].componentId, 'chart.bar')
  assert.deepEqual(source.designRects(design), initialRects)
  assert.deepEqual(design.areas.find(area => area.id === 'detail').blockIds, [])
})

test('region advice preflight rejects the invalid summary component and validates a shared-total alternative without a write', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-advisor-preflight-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const store = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 8 })
  const catalog = registry.all()
  const owner = { sessionId: 'advisor', attachments: [], galleryDraft: true, signal: t.signal }
  const saved = await executeVisualWorkbench(store, { kind: 'draft', title: '人员规模', design: {
    action: 'plan', width: 1440, height: 1800, scroll: true, areas: [
      { id: 'ranking', title: '部门人数', intent: '比较各部门人数并排名', columns: 12 }, { id: 'types', title: '人员构成', columns: 12 },
    ],
  } }, owner, undefined, catalog)
  const input = { kind: 'draft', design: { action: 'render', areaId: 'ranking' },
    draftExamples: [{ id: 'headcount', rows: [{ 部门: '研发', 人数: 8 }, { 部门: '运营', 人数: 5 }] }] }
  const summary = { componentId: 'ui.summary-card', title: '当前员工总数（人）', props: { label: '当前员工总数', unit: '人' },
    example: { dataset: 'headcount', aggregate: { method: 'total', value: '人数', output: '总人数' }, mapping: { value: '总人数' } } }
  const ranking = { componentId: 'chart.bar', props: { orientation: 'horizontal' }, title: '各部门人数（人）',
    example: { dataset: 'headcount', mapping: { category: '部门', value: '人数' } } }
  const check = charts => source.prepareProgressiveDocument({ ...input, charts }, owner, catalog, saved.doc, saved.doc.pages[0])
  assert.throws(() => check([summary, ranking]), /组件属性.*label/u)
  assert.throws(() => check([{ ...summary, props: undefined }, ranking]), /total.*ui\.metric-card/u)
  const before = store.list(owner.sessionId)
  assert.deepEqual(check([ranking]).pages[0].blocks.map(block => block.componentId), ['chart.bar'])
  const result = check([{ ...summary, componentId: 'ui.metric-card' }, ranking])
  assert.deepEqual(result.pages[0].draftContext.design.areas.map(area => area.blockIds.length), [2, 0])
  assert.equal(result.pages[0].blocks[0].draftExample.rows[0].总人数, 13)
  const rate = source.prepareProgressiveDocument({ kind: 'draft', design: { action: 'render', areaId: 'ranking' },
    draftExamples: [{ id: 'delivery', rows: [{ 按期: 3, 总任务: 4 }, { 按期: 2, 总任务: 4 }] }],
    views: [{ areaId: 'ranking', componentId: 'ui.metric-card', title: '总体按期率', dataset: 'delivery', measure: '按期',
      calculation: { method: 'ratio', denominator: '总任务', percentage: true } }],
  }, owner, catalog, saved.doc, saved.doc.pages[0])
  assert.deepEqual(rate.pages[0].blocks[0].draftExample.rows, [{ 总体按期率: 62.5 }])
  const summaryViews = source.prepareProgressiveDocument({
    ...input,
    views: [
      { areaId: 'ranking', componentId: 'ui.metric-card', title: '部门数', dataset: 'headcount', calculation: { method: 'count' } },
      { areaId: 'ranking', componentId: 'ui.metric-card', title: '部门平均人数', dataset: 'headcount',
        measure: '人数', calculation: { method: 'average' } },
    ],
  }, owner, catalog, saved.doc, saved.doc.pages[0])
  assert.deepEqual(summaryViews.pages[0].blocks.map(block => block.draftExample.rows), [[{ 部门数: 2 }], [{ 部门平均人数: 6.5 }]])
  const trendInput = {
    kind: 'draft', design: { action: 'render', areaId: 'ranking' },
    draftExamples: [{ id: 'deliveries', rows: [
      { 月份: '2026-11', 交付量: 5 }, { 月份: '2026-09', 交付量: 2 },
      { 月份: '2026-10', 交付量: 3 }, { 月份: '2026-09', 交付量: 4 },
    ] }],
    views: [{ areaId: 'ranking', componentId: 'chart.line', dataset: 'deliveries', dimension: '月份', measure: '交付量' }],
  }
  assert.throws(() => source.prepareProgressiveDocument(trendInput, owner, catalog, saved.doc, saved.doc.pages[0]), /有多个数值/u)
  const trend = source.prepareProgressiveDocument({ ...trendInput,
    views: [{ ...trendInput.views[0], calculation: { method: 'sum', result: '交付量' } }],
  }, owner, catalog, saved.doc, saved.doc.pages[0])
  assert.deepEqual(trend.pages[0].blocks[0].draftExample.rows.map(row => row.交付量), [6, 3, 5])
  const text = '设计区域「部门人数」，换成柱状图'
  const replacement = source.progressiveTextReplacement(text, trend.pages[0], catalog)
  assert.equal(replacement.charts[0].componentId, 'chart.bar')
  assert.deepEqual(replacement.charts[0].example.aggregate, trend.pages[0].draftContext.design.examples['design-ranking-1'].aggregate)
  const replaced = source.prepareProgressiveDocument({ kind: 'draft', ...replacement }, { ...owner, draftRequirements: text },
    catalog, trend, trend.pages[0])
  assert.deepEqual(replaced.pages[0].blocks[0].draftExample, trend.pages[0].blocks[0].draftExample)
  const backToLine = source.progressiveTextReplacement('把部门人数换成折线图', replaced.pages[0], catalog)
  assert.deepEqual(backToLine.charts[0].example.mapping, { category: '月份', value: '交付量' })
  const evidence = source.draftAdvisorEvidence(result.pages[0], '部门人数用什么图', catalog)
  assert.equal(evidence.area.id, 'ranking')
  assert.deepEqual(evidence.samples[0].fields.find(field => field.name === '人数'),
    { name: '人数', types: ['number'], distinct: 2, missing: 0, min: 5, max: 8 })
  assert.ok(evidence.candidates.length > 0 && evidence.candidates.length <= 6)
  assert.equal(JSON.stringify(evidence.samples).includes('研发'), false)
  const completed = source.prepareProgressiveDocument({
    kind: 'draft', design: { action: 'render', areaId: 'types' },
    charts: [{ ...ranking, areaId: 'ranking', variant: 'ignored-out-of-scope' },
      { ...ranking, areaId: 'types', componentId: 'chart.pie', props: {} }],
  }, { ...owner, draftRequirements: '按推荐补齐其余区域' }, catalog, result, result.pages[0])
  assert.deepEqual(completed.pages[0].blocks.slice(0, 2), result.pages[0].blocks)
  const batchOwner = { ...owner, draftRequirements: '按推荐补齐其余区域' }
  assert.throws(() => source.prepareProgressiveDocument({ kind: 'draft',
    charts: [{ componentId: 'not-registered', areaId: 'types' }] }, batchOwner, catalog, result, result.pages[0]),
  { areaId: 'types', code: 'unknown-component' })
  const batch = source.draftBatchEvidence(result.pages[0].draftContext.design, catalog)
  assert.deepEqual(batch.areas.map(item => item.area.id), ['types'])
  assert.ok(batch.areas[0].candidates.every(item => item.minWidth <= batch.areas[0].area.width))
  const swapped = source.prepareProgressiveDocument({
    kind: 'draft', design: { action: 'render', areaId: 'ranking' },
    draftExamples: [{ id: 'headcount', rows: [{ 部门: '示意重复提交', 人数: 100 }] }],
    charts: [{ ...ranking, props: {} }],
  }, { ...owner, draftRequirements: '设计区域「部门人数」，换成柱状图' }, catalog, completed, completed.pages[0])
  assert.deepEqual(swapped.pages[0].blocks[0].draftExample.rows.map(row => row.人数), [8, 5])
  assert.deepEqual(swapped.pages[0].blocks.at(-1), completed.pages[0].blocks.at(-1))
  assert.deepEqual(store.list(owner.sessionId), before)
})

test('semantic views compile metric bindings, preserve shared data and fit a short table row before saving', () => {
  const areas = ['overview', 'departments', 'changes', 'performance', 'hours', 'achievements', 'experience', 'additional']
    .map((id, index) => ({ id, title: id === 'additional' ? '其他' : id, columns: 12, weight: index === 7 ? 2 : index === 0 ? 4 : 3 }))
  const tableView = { componentId: 'ui.table', dataset: 'counts' }
  const input = { kind: 'draft', title: '组织与人员画像', design: {
    action: 'plan', width: 1080, height: 3200, scroll: true, layoutConfirmed: true, areas,
  }, draftExamples: [{ id: 'counts', rows: [{ 部门: '研发', 人数: 8 }, { 部门: '运营', 人数: 5 }] }],
  views: [
    { areaId: 'overview', componentId: 'ui.metric-card', title: '总人数', dataset: 'counts', measure: '人数',
      unit: '人', calculation: { method: 'total' } },
    { areaId: 'overview', componentId: 'chart.pie', title: '人员构成', dataset: 'counts', dimension: '部门', measure: '人数' },
    ...areas.slice(1).map(area => ({ ...tableView, areaId: area.id })),
  ] }
  const catalog = registry.all()
  const owner = { sessionId: 'fit', attachments: [], galleryDraft: true, signal: new AbortController().signal }
  const page = source.prepareProgressiveDocument(input, owner, catalog).pages[0]
  const design = page.draftContext.design
  const before = source.designRects({ ...design, rowHeights: undefined })
  const after = source.designRects(design)
  assert.equal(before.rects.at(-1).height, 259)
  assert.equal(after.height, 3200)
  assert.ok(after.rects.at(-1).height >= 272)
  assert.ok(source.validDesign(design))
  assert.deepEqual(source.designRects(JSON.parse(JSON.stringify(design))), after)
  assert.deepEqual(page.blocks[0].draftExample.mapping, { value: '总人数' })
  assert.equal(page.blocks[0].draftExample.rows[0].总人数, 13)
  assert.equal(page.blocks[0].props.value, undefined)
  assert.equal(page.blocks[0].props.unit, '人')
  assert.deepEqual(page.blocks[1].draftExample.mapping, { category: '部门', value: '人数' })
  assert.deepEqual(page.blocks.at(-1).draftExample.mapping, {})
  assert.equal(page.blocks.at(-1).height, after.rects.at(-1).height)
  const invalid = { ...input, views: [{ ...input.views[1], areaId: 'additional', calculation: { method: 'ratio' } }] }
  assert.throws(() => source.prepareProgressiveDocument(invalid, owner, catalog), /\[additional\].*分母/u)
  const tiny = { ...input, design: { ...input.design, height: 320, scroll: false, areas: areas.slice(-2) },
    views: areas.slice(-2).map(area => ({ ...tableView, areaId: area.id })) }
  assert.throws(() => source.prepareProgressiveDocument(tiny, owner, catalog), /\[additional\].*至少需要 556 像素/u)
})

test('each built-in quick draft creates its registered layout and illustrative data locally', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-quick-plans-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const store = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  for (const plan of source.QUICK_DRAFT_PLANS) {
    for (const lang of ['zh', 'en']) {
      const prompt = source.quickDraftPrompt(plan, lang)
      const intent = evaluateDraftTurn([], prompt, false)
      assert.equal(intent.local, true, prompt)
      assert.equal(intent.allowQuestion, false, prompt)
      assert.equal(intent.semantic, undefined, prompt)
      const input = draftFallbackInput(intent, false)
      assert.deepEqual(input, { kind: 'draft', planId: plan.id })
      const saved = await executeVisualWorkbench(store, input, { sessionId: 'quick-' + plan.id + '-' + lang,
        attachments: [], galleryDraft: true, draftQuickPlan: intent.quickPlanId, draftRequirements: prompt, signal: t.signal,
      }, undefined, registry.all())
      assert.deepEqual(saved.doc.pages[0].blocks.map(block => block.componentId), plan.slots.map(slot => slot.componentId), prompt)
      assert.ok(saved.doc.pages[0].blocks.every(block => block.draftExample?.rows.length || block.previewSample === 'component'), prompt)
      assert.ok(saved.doc.dataSources.every(source => source.rows.length === 0), prompt)
      assert.equal(draftPreviewDocument(saved.doc, 0, lang).illustrative, true, prompt)
      const retry = evaluateDraftTurn([{ role: 'user', text: prompt }], '重试', false)
      assert.deepEqual(draftFallbackInput(retry, false), input, prompt)
      assert.equal(retry.local, true)
      assert.equal(evaluateDraftTurn([], prompt, false, true).quickPlanId, undefined, prompt)
      assert.equal(evaluateDraftTurn([], prompt, true).quickPlanId, undefined, prompt)
    }
  }
  const prompt = source.quickDraftPrompt(source.QUICK_DRAFT_PLANS[0], 'zh') + '重点比较各港口集装箱的周转时长。'
  assert.equal(evaluateDraftTurn([], prompt, false).quickPlanId, undefined)
})

test('business terms return usable variants and relationship components within the default menu', () => {
  const catalog = registry.all().filter(c => allowsWorkbenchComponent(c.id)).map(c => ({
    ...c, draftVariants: draftComponentVariants(c.id),
  }))
  for (const [query, purpose, id, variant] of [
    ['门店名称很长，给销售总额排名', 'comparison', 'chart.bar', 'horizontal'],
    ['比较各门店相对预算的正负偏差', 'comparison', 'chart.bar', 'signed'],
    ['并排比较各分部运费和仓储费', 'comparison', 'chart.bar', 'grouped'],
    ['各工区内部材料费用的百分比', 'composition', 'chart.bar', 'percent-stacked'],
    ['按工区比较总额和各分项', 'comparison', 'chart.bar', 'stacked'],
    ['想看每个人向谁汇报', 'relationships', 'process.org-tree'],
    ['审批未通过退回修改再重审', 'relationships', 'process.flow-chart'],
    ['哪些前置任务会延误工期', 'relationships', 'process.dependency-graph'],
    ['按阶段展示质检和仓储的交接', 'relationships', 'process.swimlane'],
    ['哪些员工分别参与哪个项目', 'relationships', 'process.collaboration-graph'],
  ]) {
    for (const hint of [undefined, purpose]) {
      const choices = source.businessCandidates({ query, purpose: hint }, catalog).slice(0, 12)
      assert.ok(choices.some(c => c.componentId === id && c.variant === variant), query)
    }
  }
  for (const query of ['门店名称很长的费用排名；国内目的地地图', '国内目的地地图；门店名称很长的费用排名']) {
    const choices = source.businessCandidates({ query }, catalog).slice(0, 4)
    assert.ok(choices.some(choice => choice.componentId === 'chart.map'), query)
    assert.ok(choices.some(choice => choice.componentId === 'chart.bar' && choice.variant === 'horizontal'), query)
  }
  assert.match(getDraftComponentGuidance('chart.bar', { mode: 'percent-stacked' }).limits.zh, /非负.*总量为正.*普通堆叠/u)
})

test('wide measures remain separate and a flow returning to its start has no empty layout column', () => {
  const bar = registry.get('chart.bar')
  const rows = [{ 部门: '甲', 交通: 1, 住宿: 3 }, { 部门: '乙', 交通: 2, 住宿: 2 }]
  const sample = validateDraftExample({ rows, mapping: { category: '部门', value: ['交通', '住宿'] } }, bar.fields, bar.id)
  const data = bar.prepare({ ...sample, fields: Object.keys(rows[0]) }, { mode: 'percent-stacked' })
  assert.equal(data.total, 8)
  assert.deepEqual(data.series.map(s => s.values), [[25, 50], [75, 50]])
  const flow = registry.get('chart.sankey').prepare({
    rows: [{ from: '甲', to: '乙', amount: 10 }, { from: '乙', to: '甲', amount: 5 }],
    fields: ['from', 'to', 'amount'], mapping: { source: 'from', target: 'to', value: 'amount' },
  }, {})
  assert.equal(flow.flows.length, 2)
  assert.ok(flow.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y)))
})

test('batch configuration respects active fields and the exact selected preset', () => {
  const line = registry.get('chart.line')
  const catalog = [{ ...line, draftVariants: draftComponentVariants(line.id), suggestedMapping: line.sample().mapping,
    sampleReferences: [{ variant: 'step', title: { zh: '阶梯折线图', en: 'Step line' }, difference: { zh: '阶梯跳变', en: 'Step changes' } }] }]
  const selection = [undefined, 'interval-band', 'step'].map(variant => ({ componentId: line.id, variant }))
  const { components } = source.readCatalogSelection(catalog, selection, 'configuration')
  assert.deepEqual(components.map(item => item.variant), [undefined, 'interval-band', 'step'])
  assert.equal(components[0].fields.some(field => field.key === 'lower'), false)
  assert.deepEqual(components[1].fields.filter(field => ['lower', 'upper'].includes(field.key)).map(field => field.required), [true, true])
  assert.equal(components[1].props.intervalBand, true)
  assert.equal(components[2].props.step, 'end')
  assert.deepEqual(components.map(item => item.sampleReferences?.[0]?.title.zh), [undefined, undefined, '阶梯折线图'])
})

test('a first layout previews registered variants without asking the model for any rows', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-style-first-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const open = () => new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  const catalog = registry.all().map(c => ({ ...c, draftVariants: draftComponentVariants(c.id) }))
  const owner = { sessionId: 'layout', galleryDraft: true, semanticDraft: true, attachments: [], signal: t.signal,
    draftRequirements: '先看布局，比较各车间返修金额和月度变化，配一张明细表', draftSubject: '返修管理' }
  const input = { kind: 'draft', title: '返修管理', charts: [
    { componentId: 'chart.bar', variant: 'grouped', title: '车间返修金额比较' },
    { componentId: 'chart.line', title: '月度变化' },
    { componentId: 'ui.table', title: '返修明细' },
  ] }
  const { receipt } = await executeVisualWorkbench(open(), input, owner, undefined, catalog)
  const saved = open().get(owner.sessionId, receipt.artifactId, receipt.revisionId).doc
  const snapshot = structuredClone(saved)
  assert.deepEqual(saved.pages[0].blocks.map(b => b.componentId).sort(), input.charts.map(c => c.componentId).sort())
  assert.ok(saved.dataSources.every(s => s.rows.length === 0))
  assert.ok(saved.pages[0].blocks.every(b => b.previewSample === 'component' && !b.draftExample))
  const preview = draftPreviewDocument(saved, 0, 'zh')
  assert.ok(preview.illustrative && !preview.substituted)
  for (const b of preview.doc.pages[0].blocks) {
    const rows = preview.doc.dataSources.find(s => s.id === b.binding.sourceId)?.rows
    assert.ok(rows?.length, b.componentId)
    const data = registry.get(b.componentId).prepare({ rows, fields: Object.keys(rows[0]), mapping: b.binding.mapping }, b.props)
    if (b.componentId === 'chart.bar') {
      assert.equal(b.props.mode, 'grouped')
      assert.ok(data.series.length >= 2)
    }
  }
  assert.deepEqual(saved, snapshot)
  await assert.rejects(executeVisualWorkbench(open(), { ...input, draftExamples: [{ id: 'wrong', rows: [{ x: 1 }] }] },
    owner, undefined, catalog), /缺少可展示/)
})

test('a style request can defer details and still respects a request to ask first', () => {
  const layout = evaluateDraftTurn([], '做部门人均出差费用对比，先看布局', false)
  assert.equal(layout.draft, true)
  assert.equal(layout.allowQuestion, false)
  const ask = evaluateDraftTurn([], '先让我选择部门人均出差费用的分母，选完之后再画布局', false)
  assert.ok(ask.needsUserChoice || ask.question)
})

test('relation drafts render a business chain even when the planner picks the wrong component', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-relations-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  const catalog = registry.all()
  const owner = { sessionId: 'relations', attachments: [], galleryDraft: true, signal: t.signal }
  const cases = [
    ['做一张门店开业项目的任务依赖图，先完成选址再装修，最后验收', 'process.dependency-graph', '装修'],
    ['用流程图画出提交申请、主管审批和财务报销的先后顺序', 'process.flow-chart', '主管审批'],
    ['用一张业务流程图说明供应商入驻。环节叫「资料提交」「合规复核」「建档启用」；提交后复核，复核完成才建档，只保留流程图。',
      'process.flow-chart', '合规复核'],
    ['给运营中心画一张组织架构图，包含客服组和渠道组', 'process.org-tree', '客服组'],
  ]
  for (const [brief, id, label] of cases) {
    assert.equal(evaluateDraftTurn([], brief, false).local, true)
    const result = await executeVisualWorkbench(artifacts, { kind: 'draft', charts: [{ componentId: 'process.gantt' }] },
      { ...owner, draftRequirements: brief }, undefined, catalog)
    const block = result.doc.pages[0].blocks[0]
    assert.equal(block.componentId, id)
    assert.ok(block.draftExample.rows.some(row => Object.values(row).includes(label)), brief)
    const component = registry.get(id)
    const diagram = component.prepare(block.draftExample, {})
    assert.match(JSON.stringify(diagram), new RegExp(label, 'u'))
    assert.ok(id === 'process.org-tree' ? diagram.forest.roots.length : diagram.links.length)
    const markup = renderToStaticMarkup(createElement(component.render, {
      data: diagram, config: {}, style: {}, width: 650, height: 330,
      emit: () => {}, filter: {}, clearFilter: () => {},
    }))
    assert.match(markup, /data-chart-engine="echarts"/u)
  }
  await assert.rejects(executeVisualWorkbench(artifacts, { kind: 'draft', charts: [{ componentId: 'process.flow-chart' }] },
    { ...owner, draftRequirements: '请用业务流程图展示合作伙伴审批路径' }, undefined, catalog), { code: 'invalid-draft-relation' })
  assert.equal(artifacts.list(owner.sessionId).length, cases.length)
})

test('flat relationship rows become renderable edges and dangling links are rejected', () => {
  const id = 'process.flow-chart'
  const fields = registry.get(id).fields
  const mapping = { node: '任务', relation: '下一站', label: '名称' }
  const rows = [{ 任务: 'a', 下一站: 'b', 名称: '填写申请' }, { 任务: 'b', 下一站: '', 名称: '财务审批' }]
  const example = validateDraftExample({ rows, mapping }, fields, id)
  assert.equal(example.rows.filter(row => row.type === 'link').length, 1)
  assert.equal(example.rows.filter(row => row.type === 'node').length, 2)
  assert.equal(validateDraftExample({ rows: [rows[0], { ...rows[1], 任务: 'missing' }], mapping }, fields, id), undefined)
})

test('explicit text boxes preserve the quoted text and the existing draft cards', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-note-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  const owner = { sessionId: 'text', attachments: [], galleryDraft: true, signal: t.signal }
  const catalog = registry.all()
  const create = '生成一个草稿，只放一个文字框，写「试行期间每周五集中复盘。」'
  const intent = evaluateDraftTurn([], create, false)
  assert.equal(intent.local, true)
  const first = await executeVisualWorkbench(artifacts, draftFallbackInput(intent, false), { ...owner, draftRequirements: create }, undefined, catalog)
  assert.deepEqual(first.doc.pages[0].blocks.map(block => [block.componentId, block.props.text]), [['ui.text-block', '试行期间每周五集中复盘。']])
  const append = '保留当前流程图，再加一个文字框，标题叫处理口径，写「审批结束后，由财务在两个工作日内处理。」'
  assert.equal(evaluateDraftTurn([], append, true).local, true)
  const second = await executeVisualWorkbench(artifacts, { kind: 'draft', artifactId: first.receipt.artifactId,
    revisionId: first.receipt.revisionId }, { ...owner, draftRequirements: append }, undefined, catalog)
  assert.equal(second.receipt.artifactId, first.receipt.artifactId)
  assert.notEqual(second.receipt.revisionId, first.receipt.revisionId)
  assert.deepEqual(second.doc.pages[0].blocks[0], first.doc.pages[0].blocks[0])
  assert.equal(second.doc.pages[0].blocks[1].title, '处理口径')
  assert.equal(second.doc.pages[0].blocks[1].props.text, '审批结束后，由财务在两个工作日内处理。')
})

test('preview reflow snaps compact cards to the actual previous edge on wide and narrow panes', () => {
  const metric = id => ({ id, componentId: 'ui.metric-card', title: id, props: {}, style: {}, x: 0, y: 0, w: 4, h: 4,
    binding: { sourceId: 'pending', mapping: {}, transforms: [] } })
  const page = { id: 'draft', name: 'Draft', layout: 'grid', filters: [], blocks: ['a', 'b', 'c'].map(metric) }
  for (const width of [920, 1240, 2406]) {
    const [first, second, third] = positionDraftPreview(page, width, 2, new Map()).blocks
    assert.equal(second.y, first.y)
    assert.equal(second.x, first.x + first.width + 8)
    assert.equal(third.x, 0)
    assert.equal(third.y, first.y + Math.max(first.height, second.height) + 8)
  }
})

test('technical diagrams stay outside the workbench while business structures and reports remain available', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-business-draft-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'scope', attachments: [], galleryDraft: true, signal: t.signal }
  for (const prompt of ['生成一个系统架构图', '画出接入层、服务层、数据层之间的调用依赖', 'Create an application architecture diagram']) {
    const result = evaluateDraftTurn([], prompt, false)
    assert.equal(result.developmentDiagram, true, prompt)
    assert.equal(result.draft, false)
    await assert.rejects(executeVisualWorkbench(artifacts, { kind: 'draft', charts: [{ componentId: 'chart.graph' }] },
      { ...owner, draftRequirements: prompt }, undefined, registry.all()), { code: 'outside-scope' })
  }
  await assert.rejects(executeVisualWorkbench(artifacts, { kind: 'draft', charts: [{ componentId: 'process.data-lineage' }] },
    owner, undefined, registry.all()), { code: 'outside-scope' })
  assert.deepEqual(artifacts.list(owner.sessionId), [])
  for (const prompt of ['制作企业组织架构图', '做一个开发项目排期甘特图', '做系统架构评审通过率统计',
    '不要生成系统架构图，做差旅费用看板', '各类图书的借阅量排名', '哪类图书借阅量最高', '统计各类图片占比']) {
    assert.equal(evaluateDraftTurn([], prompt, false).developmentDiagram, undefined, prompt)
  }
  for (const prompt of ['画订单类图', '不要画系统架构图但要生成 UML 类图']) {
    assert.equal(evaluateDraftTurn([], prompt, false).developmentDiagram, true, prompt)
  }
  const followUp = evaluateDraftTurn([
    { role: 'user', text: '展示各部门的业务数据' },
    { role: 'user', text: '生成一个系统架构图' },
    { role: 'assistant', text: '系统架构图请使用独立的技术制图工具。' },
  ], '做差旅费用看板', false)
  assert.equal(followUp.draft, true)
  assert.doesNotMatch(followUp.constraints, /系统架构图/u)
  await executeVisualWorkbench(artifacts, { kind: 'draft', title: '差旅费用统计', charts: [{ componentId: 'chart.bar' }] },
    { ...owner, draftRequirements: followUp.constraints }, undefined, registry.all())
  assert.equal(inferDraftPlanId('展示组织架构'), 'hierarchy')
})

test('the registered component and gallery variant sets have readable selection guidance', () => {
  for (const component of registry.all()) {
    assert.ok(hasDraftComponentGuidance(component.id), component.id)
    assert.ok(component.description.zh.trim() && component.description.en.trim(), component.id)
    const guide = getDraftComponentGuidance(component.id)
    for (const guidance of [guide, ...draftComponentVariants(component.id).map(variant => variant.guidance)]) {
      for (const text of [guidance.question, guidance.conditions, guidance.example, guidance.limits]) {
        assert.ok(text.zh.trim() && text.en.trim(), component.id)
      }
      assert.ok(guidance.purposes.length > 0 && guidance.roles.length > 0, component.id)
    }
    for (const id of guide.alternatives) {
      assert.ok(registry.get(id), `${component.id}: ${id}`)
      assert.notEqual(component.id, id)
    }
    assert.ok(guide.roles.length > 0 && guide.geometry.minColumns <= 12, component.id)
    for (const { geometry } of [guide, ...draftComponentVariants(component.id).map(variant => variant.guidance)]) {
      assert.ok(geometry.minColumns <= geometry.preferredColumns && geometry.preferredColumns <= geometry.maxColumns, component.id)
      assert.ok(geometry.minRows <= geometry.preferredRows && geometry.preferredRows <= geometry.maxRows, component.id)
    }
  }
  for (const entry of filterGalleryComponents(undefined, '').flatMap(group => group.components)) {
    const guide = getDraftComponentGuidance(entry.id, entry.values)
    assert.ok(guide.example.zh && guide.limits.en, entry.variant ?? entry.id)
  }
  assert.deepEqual(draftComponentVariants('chart.line').find(entry => entry.id === 'gradient').props, { area: true, areaFill: 'gradient' })
  assert.ok(draftComponentVariants('chart.heatmap').find(entry => entry.id === 'calendar').guidance.geometry.minColumns >
    draftComponentVariants('chart.heatmap').find(entry => entry.id === 'matrix').guidance.geometry.minColumns)
  const horizontal = getDraftComponentGuidance('chart.bar', { orientation: 'horizontal' })
  const vertical = getDraftComponentGuidance('chart.bar', { orientation: 'vertical' })
  assert.ok(horizontal.geometry.labelColumns > vertical.geometry.labelColumns)
  assert.notEqual(horizontal.example.zh, vertical.example.zh)
  assert.ok(getDraftComponentGuidance('chart.bar', { mode: 'grouped' }).geometry.legendRows > 0)
  assert.ok(getDraftComponentGuidance('chart.pie', { mode: 'nested-donut' }).geometry.minColumns > 5)
})

test('multi-goal retrieval reserves space for each purpose regardless of word order', () => {
  const definitions = registry.all().map(component => ({ ...component, draftVariants: draftComponentVariants(component.id) }))
  for (const [a, b, x, y] of [
    ['国内出差目的地分布', '部门排名', 'chart.map', 'chart.bar'],
    ['比较各仓的逾期件数', '每月趋势', 'chart.bar', 'chart.line'],
    ['各培训环节转化', '报名渠道构成', 'chart.funnel', 'chart.pie'],
    ['客诉类型占比', '投诉明细', 'chart.pie', 'ui.table'],
    ['车间能耗趋势', '班组排名', 'chart.line', 'chart.bar'],
    ['各省退货量', '退货原因构成', 'chart.map', 'chart.pie'],
    ['订单明细', '门店排名', 'ui.table', 'chart.bar'],
    ['各省网点分布', '每月开店趋势', 'chart.map', 'chart.line'],
    ['文物捐赠渠道份额', '各地市接收情况', 'chart.pie', 'chart.map'],
  ]) {
    for (const query of [a + '，还要' + b, b + '，还要' + a]) {
      const choices = rankDraftComponentChoices({ query }, definitions).slice(0, 12)
      const ids = choices.map(item => item.componentId)
      assert.ok(ids.includes(x) && ids.includes(y), query + ' ' + ids.join(','))
      assert.equal(new Set(choices.map(item => JSON.stringify([item.componentId, item.variant]))).size, choices.length)
    }
  }
})

test('space and purpose filter the registered candidate set', () => {
  const definitions = registry.all().map(component => ({ ...component, draftVariants: draftComponentVariants(component.id) }))
  assert.equal(rankDraftComponentChoices({ purpose: 'correlation', role: 'main' }, definitions)[0].componentId, 'chart.scatter')
  assert.equal(rankDraftComponentChoices({ query: '横向柱状图' }, definitions)[0].props.orientation, 'horizontal')
  assert.ok(rankDraftComponentChoices({ purpose: 'details', availableColumns: 5 }, definitions)
    .every(choice => choice.guidance.geometry.minColumns <= 5))
  assert.ok(!rankDraftComponentChoices({ purpose: 'details', availableColumns: 5 }, definitions)
    .some(choice => choice.componentId === 'ui.pivot-table'))
})

test('catalog selection finds supported travel maps and supplies field guidance', () => {
  const definitions = registry.all().map(component => ({ ...component, draftVariants: draftComponentVariants(component.id) }))
  const map = rankDraftComponentChoices({ query: '出差都去哪儿', role: 'main' }, definitions)[0]
  assert.equal(map.componentId, 'chart.map')
  assert.match(map.guidance.conditions.zh, /省份|城市/u)
  assert.ok(map.fields.some(field => field.key === 'value' && field.required))
  assert.ok(!rankDraftComponentChoices({ query: '全球出差目的地分布', purpose: 'regional' }, definitions)
    .some(option => option.componentId === 'chart.map'))
  assert.equal(rankDraftComponentChoices({ query: '各部门出差费用排名', purpose: 'comparison', role: 'main' }, definitions)[0].componentId, 'chart.bar')
})

test('travel plans cover geography and keep the requested business question first', () => {
  const slots = DRAFT_PLANS.find(plan => plan.id === 'travel').slots
  assert.ok(slots.some(card => card.componentId === 'chart.map'))
  for (const goal of ['我要做出差统计，重点看出差都去哪儿', '做出差统计，按省份展示', '做出差统计，展示出差路线']) {
    assert.equal(focusTravelDraftSlots(slots, goal, false)[0].componentId, 'chart.map', goal)
  }
  const ranking = focusTravelDraftSlots(slots, '做出差统计，按城市比较费用排名', false)
  assert.equal(ranking[0].componentId, 'chart.bar')
  assert.match(ranking[0].title.zh, /目的地/u)
  assert.ok(!focusTravelDraftSlots(slots, '做出差统计，只看各部门费用', false)
    .some(card => card.componentId === 'chart.map'))
})

test('open composition uses the model while a named shortcut can be resolved locally', () => {
  for (const [prompt, plan] of [['我要做一个出差统计概览', 'travel'], ['我想制作一个员工出勤情况的图', 'attendance']]) {
    const intent = evaluateDraftTurn([], prompt, false)
    assert.equal(intent.local, false)
    assert.equal(intent.semantic, true)
    assert.equal(intent.selectionPlan, plan)
  }
  assert.equal(evaluateDraftTurn([], '请使用「出差统计」方案（travel），直接生成一页数图草稿。', false).local, true)
})

test('optional model presentation settings preserve a valid business chart and example', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-suggested-settings-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'parcels', attachments: [], galleryDraft: true, semanticDraft: true,
    draftRequirements: '比较渠道的平均包裹处理时长。只看这一张，先做个草稿。', draftSubject: '包裹处理', signal: t.signal }
  const { doc } = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '渠道包裹处理时长',
    charts: [{ componentId: 'ui.table', title: '处理时长明细', role: 'detail' },
      { componentId: 'chart.bar', title: '各渠道平均处理时长', role: 'main', variant: 'horizontal-single', props: { orientation: 'horizontal', unit: '分钟' },
        example: { dataset: 'parcel-minutes', mapping: { category: '渠道', value: '平均处理时长（分钟）' } } }],
    draftExamples: [{ id: 'parcel-minutes', rows: [
      { 渠道: '直营网点', '平均处理时长（分钟）': 12 }, { 渠道: '服务站', '平均处理时长（分钟）': 17 },
    ] }],
  }, owner, undefined, registry.all())
  assert.equal(doc.pages[0].blocks.length, 1)
  const [main] = doc.pages[0].blocks
  assert.equal(main.props.orientation, 'horizontal')
  assert.equal(main.props.unit, undefined)
  assert.equal(main.draftExample.mapping.value, '平均处理时长（分钟）')
  assert.equal(main.draftExample.rows.length, 2)
})

test('drafts compute a grouped ratio from the same illustrative rows as the detail table', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-shared-examples-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'kilns', attachments: [], galleryDraft: true, semanticDraft: true,
    draftRequirements: '比较各炉的每公斤燃料消耗，下方放工单记录', draftSubject: '窑炉燃料消耗',
    confirmedDraftFocus: '每公斤燃料消耗', signal: t.signal }
  const rows = [
    { 炉号: '甲炉', 燃料升数: 12, 产品公斤: 3 },
    { 炉号: '甲炉', 燃料升数: 12, 产品公斤: 9 },
    { 炉号: '乙炉', 燃料升数: 9, 产品公斤: 3 },
  ]
  const example = { dataset: 'kilns', mapping: { category: '炉号', value: '单位耗油（升/公斤）' }, aggregate: {
    groupBy: '炉号', value: '燃料升数', denominator: '产品公斤', output: '单位耗油（升/公斤）', method: 'ratio', order: 'desc',
  } }
  const input = { kind: 'draft', title: '窑炉燃料消耗', purpose: '比较各炉单位耗油',
    assumptions: ['按单位耗油降序'], draftExamples: [{ id: 'kilns', rows }],
    charts: [{ componentId: 'chart.bar', role: 'main', title: '各炉单位耗油', example },
      { componentId: 'ui.table', role: 'detail', title: '窑炉工单记录', example: { dataset: 'kilns', mapping: {} } },
      { componentId: 'chart.scatter', title: '各工单重量与单位耗油',
        example: { dataset: 'kilns', mapping: { x: '产品公斤', y: '单位耗油（升/公斤）' } } }] }
  await assert.rejects(executeVisualWorkbench(artifacts, { ...input,
    draftExamples: [{ id: 'kilns', rows: rows.map(row => ({ ...row, 产品公斤: 0 })) }] }, owner, undefined, registry.all()), /无法从示意明细计算/u)
  const { receipt, doc } = await executeVisualWorkbench(artifacts, input, owner, undefined, registry.all())
  const [page] = artifacts.get('kilns', receipt.artifactId, receipt.revisionId).doc.pages
  const { regions, ...context } = page.draftContext
  assert.deepEqual(regions.map(r => r.blockIds), page.blocks.map(b => [b.id]))
  assert.deepEqual(context, { goal: '比较各炉单位耗油', confirmedFocus: '每公斤燃料消耗', assumptions: ['按单位耗油降序'] })
  assert.deepEqual(page.blocks[0].draftExample.rows, [
    { 炉号: '乙炉', '单位耗油（升/公斤）': 3 }, { 炉号: '甲炉', '单位耗油（升/公斤）': 2 },
  ])
  assert.deepEqual(page.blocks[1].draftExample.rows, rows)
  assert.deepEqual(page.blocks[2].draftExample.rows, rows.map(row => ({
    ...row, '单位耗油（升/公斤）': row.燃料升数 / row.产品公斤,
  })))
  assert.ok(doc.dataSources.every(source => source.rows.length === 0))
  const revised = await executeVisualWorkbench(artifacts, {
    kind: 'draft', artifactId: receipt.artifactId, revisionId: receipt.revisionId, themeMode: 'light',
  }, { ...owner, confirmedDraftFocus: undefined, draftRequirements: '改成浅色' }, undefined, registry.all())
  assert.equal(revised.receipt.artifactId, receipt.artifactId)
  assert.deepEqual(revised.doc.pages[0].draftContext, page.draftContext)
  assert.deepEqual(revised.doc.pages[0].blocks[0].draftExample, page.blocks[0].draftExample)
})

test('schedule examples require dates for every task and keep dependency rows', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-schedule-dates-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'schedule', attachments: [], galleryDraft: true, semanticDraft: true,
    draftRequirements: '用甘特图展示设备验收排期', signal: t.signal }
  const rows = [
    { type: 'node', 编号: 'a', 任务: '备料', 开始: '2026-12-13', 结束: '2026-12-14', 团队: '采购' },
    { type: 'node', 编号: 'b', 任务: '验收', 开始: '2026-12-15', 结束: '2026-12-16', 团队: '设备' },
    { type: 'link', 编号: 'a', 前置到: 'b' },
  ]
  const save = detail => executeVisualWorkbench(artifacts, { kind: 'draft', title: '设备验收排期', draftExamples: [{ id: 'schedule', rows }],
    charts: [{ componentId: 'process.gantt', title: '设备任务排期', example: {
      dataset: 'schedule', mapping: { label: '任务', time: '开始', detail, node: '编号', relation: '前置到' },
    } }] }, owner, undefined, registry.all())
  await assert.rejects(save('团队'), /需要任务名、开始日期和结束日期/u)
  const { doc } = await save('结束')
  assert.deepEqual(doc.pages[0].blocks[0].draftExample.rows, rows)
})

test('additive metrics keep their named output and reconcile with detail rows', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-total-output-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'warehouse', attachments: [], galleryDraft: true, semanticDraft: true,
    draftRequirements: '展示订单总量和待处理总量的指标卡，以及各仓订单明细', draftSubject: '仓库订单', signal: t.signal }
  const rows = [{ 仓库: '甲仓', 单量: 8, 待处理: 4 }, { 仓库: '乙仓', 单量: 15, 待处理: 3 }]
  for (const aggregation of [{ method: 'total' }, { method: 'sum', groupBy: '仓库' }]) {
    const { doc } = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '仓库订单',
      draftExamples: [{ id: 'orders', rows }],
      charts: [
        { componentId: 'ui.metric-card', title: '订单总量', example: {
          dataset: 'orders', mapping: { value: '总订单' },
          aggregate: { ...aggregation, value: '单量', output: '总订单' },
        } },
        { componentId: 'ui.metric-card', title: '待处理总量', example: {
          dataset: 'orders', mapping: { value: '总待处理' },
          aggregate: { method: 'total', value: '待处理', output: '总待处理' },
        } },
        { componentId: 'ui.table', title: '各仓订单明细', example: { dataset: 'orders', mapping: {} } },
      ] }, owner, undefined, registry.all())
    const [metric, backlogged, detail] = doc.pages[0].blocks
    assert.deepEqual(metric.draftExample.rows, [{ 总订单: 23 }])
    assert.deepEqual(backlogged.draftExample.rows, [{ 总待处理: 7 }])
    assert.deepEqual(detail.draftExample.rows, rows)
  }
})

test('choice before generation keeps ordinary alternatives and blocks the first write', () => {
  const intent = evaluateDraftTurn([], '我要比较三座仓库的人均分拣件数。分母是全体员工还是只算上岗的？这件事先让我选，确认前不要生成。', false)
  assert.equal(intent.draft, true)
  assert.equal(intent.force, false)
  assert.equal(intent.questionKind, 'user-options')
  assert.deepEqual(intent.questionOptions, ['全体员工', '只算上岗的'])
  const explore = evaluateDraftTurn([], '我们托育中心想做点东西，先给我几个方向选，别画。', false)
  assert.equal(explore.needsUserChoice, true)
  assert.equal(explore.choiceOnly, true)
  assert.equal(explore.force, false)
  assert.equal(evaluateDraftTurn([], '先不要生成，讨论一下统计口径', false).draft, false)
})

test('draft measures reconcile across views, with explicit independent scopes and read-back', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-totals-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  const owner = { sessionId: 'totals', attachments: [], galleryDraft: true, semanticDraft: true,
    draftRequirements: '比较维修故障类型和各周的报修次数', signal: t.signal }
  const run = (draftExamples, charts) => executeVisualWorkbench(artifacts, { kind: 'draft', title: '维修巡查', draftExamples, charts },
    owner, undefined, registry.all())
  const card = (componentId, dataset, category) => ({ componentId, title: category + '报修次数',
    example: { dataset, mapping: { category, value: '报修次数' } } })
  const a = { id: 'a', rows: [{ 故障: '电路', 报修次数: 44 }, { 故障: '液压', 报修次数: 110 }] }
  const b = { id: 'b', rows: [{ 周: '第一周', 报修次数: 300 }, { 周: '第二周', 报修次数: 371 }] }
  const cards = [card('chart.bar', 'a', '故障'), card('chart.line', 'b', '周')]
  await assert.rejects(run([a, b], cards), /154.*671/u)
  const alias = { id: 'b', rows: [{ 周: '第一周', 报修量: 300 }, { 周: '第二周', 报修量: 371 }] }
  const renamed = { ...cards[1], example: { dataset: 'b', mapping: { category: '周', value: '报修量' } } }
  await assert.rejects(run([a, alias], [cards[0], renamed]), /一个数值列/u)
  const mixed = { id: 'mixed', rows: [{ 故障: '电路', 周: '一', 报修量: 2, 报修次数: 4 }, { 故障: '液压', 周: '二', 报修量: 3, 报修次数: 6 }] }
  const mixedCharts = [cards[0], renamed].map(item => ({ ...item, example: { ...item.example, dataset: 'mixed' } }))
  await assert.rejects(run([mixed], mixedCharts), /一个数值列/u)
  const leaders = { id: 'a', differentLeaders: { groupBy: '故障', value: '报修次数', denominator: '台数' },
    rows: a.rows.map(row => ({ ...row, 台数: 200 })) }
  await assert.rejects(run([leaders], [cards[0]]), /不能是同一组/u)
  await assert.rejects(run([a], [cards[0], { componentId: 'ui.metric-card', role: 'metric', title: '最大报修量' }]), /最大报修量/u)
  await assert.rejects(run([a], [cards[0], { componentId: 'chart.line', role: 'support', title: '报修走势',
    example: { dataset: 'a', mapping: { category: '缺失', value: '报修次数' } } }]), /报修走势/u)
  const details = { id: 'rows', rows: [{ 故障: '电路', 周: '第一周', 报修次数: 110 }, { 故障: '液压', 周: '第二周', 报修次数: 44 }] }
  const table = { componentId: 'ui.table', title: '明细', example: { dataset: 'rows', mapping: {} } }
  await assert.rejects(run([a, details], [cards[0], table]), /分组/u)
  await assert.rejects(run([a, { ...a }], [cards[0]]), /重复/u)
  assert.equal(artifacts.list('totals').length, 0)
  await executeVisualWorkbench(artifacts, { kind: 'draft', title: '工厂生产', draftExamples: [
    { id: 'output', rows: [{ 季度: 'Q1', 产量_件: 128000 }, { 季度: 'Q2', 产量_件: 145000 }] },
    { id: 'scrap', rows: [{ 车间: '一车间', 报废件数: 860 }, { 车间: '二车间', 报废件数: 740 }] },
  ], charts: [
    { componentId: 'chart.line', title: '各季度工厂产量', example: { dataset: 'output', mapping: { category: '季度', value: '产量_件' },
      aggregate: { groupBy: '季度', value: '产量_件', output: '产量', method: 'sum' } } },
    { componentId: 'chart.bar', title: '本月各车间报废件数', example: { dataset: 'scrap', mapping: { category: '车间', value: '报废件数' } } },
  ] }, { ...owner, draftRequirements: '按季度看工厂产量，再按车间比较本月报废件数。只要这两项。' }, undefined, registry.all())
  await run([{ ...mixed, independentMeasures: true }], mixedCharts)
  const tickets = { id: 'tickets', rows: [{ 片区: '南', 网点: '小楼', 本月报障单数: 45, 未处理工单数: 8 },
    { 片区: '北', 网点: '中街', 本月报障单数: 90, 未处理工单数: 2 }] }
  const ticketCharts = [['片区', '本月报障单数'], ['网点', '未处理工单数']].map(([category, value]) => ({
    componentId: 'chart.bar', title: category + value, example: { dataset: 'tickets', mapping: { category, value } },
  }))
  const distinct = await run([tickets], [...ticketCharts, { componentId: 'ui.table', title: '核对明细',
    example: { dataset: 'tickets', mapping: { 片区: '片区', 网点: '网点' } } }])
  assert.equal(distinct.doc.pages[0].blocks.length, 3)
  assert.deepEqual(distinct.doc.pages[0].blocks[2].draftExample.rows, tickets.rows)
  await run([{ ...leaders, rows: [{ ...a.rows[0], 台数: 50 }, { ...a.rows[1], 台数: 200 }] }], [cards[0]])
  await run([{ ...a, scope: '未结案' }, { ...b, scope: '全部' }], cards)
  const shared = cards.map(item => ({ ...item, example: { ...item.example, dataset: 'rows',
    aggregate: { method: 'sum', groupBy: item.example.mapping.category, value: '报修次数', output: '报修次数' } } }))
  const saved = await run([details], [...shared, table])
  const grid = { id: 'rows', unpivot: { key: '周', dimension: '故障', value: '报修次数' },
    rows: [{ 周: '第一周', 电路: 44, 液压: 6 }, { 周: '第二周', 电路: 20, 液压: 84 }] }
  const expanded = await run([grid], [...shared, table])
  const blocks = expanded.doc.pages[0].blocks
  assert.deepEqual(blocks[0].draftExample.rows, [{ 故障: '电路', 报修次数: 64 }, { 故障: '液压', 报修次数: 90 }])
  assert.deepEqual(blocks[1].draftExample.rows, [{ 周: '第一周', 报修次数: 50 }, { 周: '第二周', 报修次数: 104 }])
  assert.equal(blocks[2].draftExample.rows.length, 4)
  const inferred = await run([grid], [
    { ...shared[0], example: { ...shared[0].example, aggregate: { ...shared[0].example.aggregate, output: '累计' } } },
    card('chart.line', 'rows', '周'),
  ])
  assert.equal(inferred.doc.pages[0].blocks[0].draftExample.mapping.value, '累计')
  assert.deepEqual(inferred.doc.pages[0].blocks[1].draftExample.rows, blocks[1].draftExample.rows)
  await assert.rejects(run([{ ...grid, rows: [grid.rows[0], { 周: '第二周', 电路: 5 }] }], shared), { code: 'invalid-draft-example' })
  const { doc } = artifacts.get('totals', saved.receipt.artifactId, saved.receipt.revisionId)
  assert.deepEqual(doc.pages[0].blocks.map(b => b.draftExample.rows.reduce((n, row) => n + row.报修次数, 0)), [154, 154, 154])
  assert.ok(doc.dataSources.every(source => !source.rows.length))
})

test('a user-owned clarification presents their quoted options before generation', () => {
  const request = '做一页场地周转数图。请先让我在「按预约人数」和「按使用时长」之间点选主图口径，选完再生成。'
  const intent = evaluateDraftTurn([], request, false)
  assert.equal(intent.draft, true)
  assert.equal(intent.force, false)
  assert.equal(intent.needsUserChoice, true)
  assert.equal(intent.questionKind, 'user-options')
  assert.deepEqual(intent.questionOptions, ['按预约人数', '按使用时长'])
  const resolved = evaluateDraftTurn([], `请直接生成数图样式草稿。\n${request}\n重点展示按使用时长。`, false)
  assert.equal(resolved.force, true)
  assert.equal(resolved.needsUserChoice, undefined)
})

test('a model-supplied draft uses its supported choices even when the local template differs', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-model-component-selection-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const { doc } = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '差旅费报表',
    charts: [{ componentId: 'chart.bar', title: '各城市差旅费用排名', role: 'main' },
      { componentId: 'ui.table', title: '按目的地核对差旅费用', role: 'detail' }],
  }, { sessionId: 'model-travel', attachments: [], galleryDraft: true, semanticDraft: true,
    draftRequirements: '做一个出差统计，重点看各城市出差费用排名', signal: t.signal }, undefined, registry.all())
  assert.deepEqual(doc.pages[0].blocks.map(card => card.componentId), ['chart.bar', 'ui.table'])
})

test('travel drafts save real map marks and consistent examples without a separate save step', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-geographic-draft-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const component = registry.get('chart.map')
  for (const [prompt, mark] of [
    ['我要做一个出差统计', 'cities'],
    ['做一个出差统计，按省份展示出差次数', 'provinces'],
    ['做一个出差统计，展示出差路线', 'routes'],
  ]) {
    const owner = { sessionId: prompt, attachments: [], galleryDraft: true, draftRequirements: prompt, signal: t.signal }
    const { receipt } = await executeVisualWorkbench(artifacts, { kind: 'draft' }, owner, undefined, registry.all())
    const { doc } = artifacts.get(owner.sessionId, receipt.artifactId)
    const map = doc.pages[0].blocks.find(block => block.componentId === 'chart.map')
    const { rows, mapping } = map.draftExample
    const config = schemaMerge(component.propsSchema, map.props)
    const data = component.prepare({ rows, fields: Object.keys(rows[0]), mapping }, config)
    const markup = renderToStaticMarkup(createElement(component.render, {
      data, config, style: schemaMerge(component.styleSchema, map.style), width: 768, height: 380,
      emit() {}, clearFilter() {}, filter: {}, lang: 'zh',
    }))
    assert.ok(mark === 'provinces' ? data.provinces.some(province => province.hasValue) : data[mark].length > 0, prompt)
    assert.match(markup, /data-chart-engine="echarts"/u, prompt)
    const table = doc.pages[0].blocks.find(block => block.componentId === 'ui.table')
    const sum = (items, field) => items.reduce((total, row) => total + row[field], 0)
    assert.equal(sum(rows, mapping.value), sum(table.draftExample.rows, mapping.value), prompt)
    const tableColumns = [table.draftExample.mapping.label, ...table.draftExample.mapping.detail.split(',')]
    assert.deepEqual(Object.keys(table.draftExample.rows[0]), tableColumns)
    assert.ok(tableColumns.length <= 7)
    assert.ok(doc.dataSources.every(source => source.rows.length === 0), prompt)
  }
})

test('the live registry drives conversation replacements, saved scope, and draft previews', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-switches-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 5 })
  t.after(async () => {
    await rm(directory, { recursive: true, force: true })
  })
  const catalog = registry.all().filter(component => allowsWorkbenchComponent(component.id))
    .map(component => ({ ...component, draftVariants: draftComponentVariants(component.id) }))
  const owner = { sessionId: 'draft-switches', attachments: [], galleryDraft: true, signal: t.signal }
  const run = (input, constraints) => executeVisualWorkbench(artifacts, { kind: 'draft', ...input },
    { ...owner, draftRequirements: constraints }, undefined, catalog)
  const { doc } = await run({ title: '员工离职分析', charts: [
    { componentId: 'chart.bar', title: '各部门离职率对比' }, { componentId: 'chart.line', title: '月度离职趋势' },
  ] })
  const first = doc.pages[0]
  const page = { ...first, id: 'second', blocks: first.blocks.map(block => ({ ...block, id: `second-${block.id}` })) }
  const [target, sibling] = page.blocks
  const draft = { ...doc, pages: [first, page] }
  const variantNames = variant => [variant.name.zh, variant.name.en, ...(variant.aliases ?? [])]
  const variantsByName = new Map()
  for (const component of catalog) {
    for (const variant of component.draftVariants) {
      for (const name of new Set(variantNames(variant).map(label => label.normalize('NFKC').toLowerCase().trim()))) {
        variantsByName.set(name, (variantsByName.get(name) ?? 0) + 1)
      }
    }
  }
  let checks = 0
  let renders = 0
  const failures = []
  for (const component of catalog) {
    const labels = [{ name: component.id }]
    if (!component.id.startsWith('dsh-context.')) labels.push({ name: component.name.zh }, { name: component.name.en, verb: '改成' })
    for (const variant of component.draftVariants) {
      labels.push({ name: `${component.name.zh}（${variant.name.zh}）`, variant, validateRender: true })
      const seen = new Set()
      for (const name of variantNames(variant)) {
        const key = name.normalize('NFKC').toLowerCase().trim()
        if (variantsByName.get(key) === 1 && !seen.has(key)) labels.push({ name, variant })
        seen.add(key)
      }
    }
    for (const { name, variant, validateRender, verb = '换成' } of labels) {
      try {
        const request = `把「${target.title}」${verb}${name}`
        const intent = evaluateDraftTurn([], request, true)
        assert.ok(intent.local && intent.force && !intent.newArtifact && !intent.question, 'Expected a local edit without another question')
        const base = await artifacts.create(owner.sessionId, draft)
        const input = { artifactId: base.receipt.artifactId, revisionId: base.receipt.revisionId, pageId: page.id }
        const saved = await run(input, intent.latestRequirement)
        const [changed, unchanged] = saved.doc.pages[1].blocks
        assert.equal(saved.receipt.artifactId, input.artifactId)
        assert.notEqual(saved.receipt.revisionId, input.revisionId)
        assert.equal(changed.componentId, component.id)
        assert.equal(changed.id, target.id)
        assert.equal(changed.title, target.title)
        assert.equal(changed.binding.sourceId, target.binding.sourceId)
        assert.equal(changed.binding.pending, true)
        assert.deepEqual(unchanged, sibling)
        assert.deepEqual(saved.doc.pages[0], first)
        assert.deepEqual(saved.doc.dataSources, draft.dataSources)
        for (const [key, value] of Object.entries(variant?.props ?? {})) assert.deepEqual(changed.props[key], value, key)
        const preview = draftPreviewDocument(saved.doc, 1, 'zh')
        assert.equal(preview.substituted, false)
        const prepared = preview.doc.pages[1].blocks[0]
        assert.equal(prepared.componentId, component.id)
        const rows = preview.doc.dataSources.find(entry => entry.id === prepared.binding.sourceId)?.rows ?? []
        if (!component.dataOptional) assert.ok(rows.length, 'Expected a nonempty, local example for a component that requires data')
        assert.deepEqual(artifacts.get(owner.sessionId, input.artifactId).doc, saved.doc)
        assert.deepEqual(artifacts.get(owner.sessionId, input.artifactId, input.revisionId).doc, base.doc)
        checks++
        if (name === component.id || validateRender) {
          // The official-example iframe has its own browser runtime and no data-bound SSR chart.
          if (component.kind === 'chart' && component.id !== 'chart.echarts-example') {
            const config = schemaMerge(component.propsSchema, prepared.props)
            const fields = [...new Set(rows.flatMap(Object.keys))]
            const data = component.prepare({ rows, fields, mapping: prepared.binding.mapping }, config)
            const markup = renderToStaticMarkup(createElement(component.render, {
              data, config, style: schemaMerge(component.styleSchema, prepared.style), width: 768, height: 380,
              emit() {}, clearFilter() {}, filter: {}, lang: 'zh',
            }))
            assert.ok(/<(?:svg|canvas)\b|<(?:div|span)[^>]+(?:title|aria-label)=/u.test(markup), 'Expected rendered chart content')
            assert.ok(!/\b(?:NaN|Infinity)\b|暂无数据/u.test(markup), 'Preview contains invalid values or the empty-data message')
            renders++
          }
          const changedVersion = { ...input, revisionId: saved.receipt.revisionId }
          const restored = await run(changedVersion, `把「${target.title}」换成柱状图`)
          assert.equal(restored.receipt.artifactId, input.artifactId)
          assert.notEqual(restored.receipt.revisionId, saved.receipt.revisionId)
          assert.equal(restored.doc.pages[1].blocks[0].id, target.id)
          assert.equal(restored.doc.pages[1].blocks[0].componentId, 'chart.bar')
          assert.deepEqual(restored.doc.pages[0], first)
          assert.deepEqual(restored.doc.pages[1].blocks[1], sibling)
          assert.deepEqual(restored.doc.dataSources, draft.dataSources)
          checks++
        }
      } catch (error) {
        failures.push(`${component.id} · ${verb}${name}: ${error.message}`)
      }
    }
  }
  const base = await artifacts.create(owner.sessionId, draft)
  const input = { artifactId: base.receipt.artifactId, revisionId: base.receipt.revisionId, pageId: page.id }
  const chartDirections = new Set(['横向', '纵向'])
  const ambiguousNames = [...variantsByName].filter(([name, count]) => count > 1 && !chartDirections.has(name)).map(([name]) => name)
  for (const label of [...ambiguousNames, '无此组件']) {
    await assert.rejects(run(input, `把「${target.title}」换成${label}`), { code: 'unknown-component' })
    assert.equal(artifacts.get(owner.sessionId, input.artifactId).receipt.revisionId, input.revisionId)
  }
  const oriented = await run(input, `把「${target.title}」换成横向`)
  assert.deepEqual(oriented.doc.pages[1].blocks[0], { ...target, props: { ...target.props, orientation: 'horizontal' } })
  const single = await run({ charts: [{ componentId: 'chart.bar' }] })
  const intent = evaluateDraftTurn([], '改成Heatmap', true)
  assert.ok(intent.local && intent.force)
  const changed = await run(single.receipt, intent.latestRequirement)
  assert.equal(changed.doc.pages[0].blocks[0].componentId, 'chart.heatmap')
  assert.deepEqual(failures, [])
  t.diagnostic(`${catalog.length} components, ${catalog.flatMap(component => component.draftVariants).length} variants, ${checks} verified replacements, ${renders} chart renders`)
})

test('fallback layouts follow the leading question for the same topic', () => {
  for (const plan of DRAFT_PLANS) {
    assert.equal(plan.slots.filter(slot => slot.role === 'main').length, 1, plan.id)
    for (const slot of plan.slots) assert.ok(registry.get(slot.componentId), `${plan.id}: ${slot.componentId}`)
  }
  const cases = [
    ['招聘看阶段流失', 'hiring', 'chart.funnel'],
    ['招聘漏斗也可以展示，但重点看各岗位积压排名', 'hiring-backlog', 'chart.bar'],
    ['招聘重点看各岗位待处理明细', 'hiring-details', 'ui.table'],
    ['招聘重点看按月变化趋势', 'hiring-trends', 'chart.line'],
    ['分析评分的频数分布', 'distribution', 'chart.histogram'],
    ['工资与司龄相关性', 'correlation', 'chart.scatter'],
    ['各产品占比', 'composition', 'dsh-context.donut'],
    ['订单处理流程', 'relationships', 'process.flow-chart'],
    ['展示组织架构', 'hierarchy', 'process.org-tree'],
    ['项目重点看里程碑的排期', 'project', 'process.gantt'],
  ]
  for (const [prompt, planId, main] of cases) {
    assert.equal(inferDraftPlanId(prompt), planId, prompt)
    assert.equal(DRAFT_PLANS.find(plan => plan.id === planId).slots.find(slot => slot.role === 'main').componentId, main, prompt)
  }
})

test('dense draft cards gain room and move to another row without changing their variants', () => {
  const bar = { id: 'bar', componentId: 'chart.bar', props: { orientation: 'horizontal', mode: 'stacked' },
    title: '各部门工作任务进展和待解决事项详尽情况对比分析', style: {}, binding: { sourceId: 'none', mapping: {}, transforms: [] } }
  const table = { ...bar, id: 'table', componentId: 'ui.pivot-table', props: {}, title: '核对明细' }
  const cards = layoutDraftBlocks([bar, table], [{ columns: 1, rows: 3 }, { columns: 2, rows: 4 }], 'grid')
  assert.deepEqual(cards[0].props, bar.props)
  assert.ok(cards[0].h >= getDraftComponentGuidance(bar.componentId, bar.props).geometry.minRows)
  assert.equal(cards[0].w, 12)
  assert.equal(cards[1].w, 12)
  assert.equal(cards[1].y, cards[0].h)
})

test('draft row fill respects the limits of compact components', () => {
  const icon = { id: 'icon', componentId: 'ui.icon', props: {}, title: '状态' }
  const metric = { id: 'metric', componentId: 'ui.metric-card', props: {}, title: '处理量' }
  const table = { id: 'table', componentId: 'ui.pivot-table', props: {}, title: '核对明细' }
  const [compact, kpi, dense] = layoutDraftBlocks([icon, metric, table], [{ columns: 12, rows: 24 }], 'grid')
  assert.deepEqual([compact.x, compact.y, compact.w, compact.h], [0, 0, 3, 4])
  assert.equal(kpi.y, compact.y)
  assert.ok(kpi.w <= 6)
  assert.equal(dense.w, 12)
  assert.ok(dense.y >= Math.max(kpi.h, compact.h))
  assert.equal(layoutDraftBlocks([icon], [], 'rows')[0].w, 3)
})

test('a travel brief gives selected charts business titles and one consistent example', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-travel-draft-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const components = ['chart.parallel', 'chart.sunburst', 'chart.pie', 'ui.table', 'ui.metric-card']
  const saved = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '出差统计' }, {
    sessionId: 'travel', attachments: [], galleryDraft: true, draftRequirements: '我要做一个出差统计，用这几个插件',
    creationComponents: components.map(id => ({ id })), signal: t.signal,
  }, undefined, registry.all())
  const { doc } = artifacts.get('travel', saved.receipt.artifactId, saved.receipt.revisionId)
  assert.equal(doc.name, '出差统计')
  assert.ok(doc.pages[0].blocks.every(block => /出差|差旅/u.test(block.title)))
  assert.deepEqual(doc.dataSources.map(source => source.rows.length), [0])
  const preview = draftPreviewDocument(doc, 0, 'zh')
  const [parallel, hierarchy, pie, table, metric] = preview.doc.pages[0].blocks.map(block =>
    preview.doc.dataSources.find(source => source.id === block.binding.sourceId).rows)
  assert.deepEqual(doc.pages[0].blocks.map(block => block.draftExample?.rows), [parallel, hierarchy, pie, table, metric])
  assert.ok(Object.hasOwn(parallel[0], '费用（元）'))
  assert.ok(hierarchy.some(row => row['上级标识'] !== ''))
  const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0)
  assert.equal(sum(pie, '费用（元）'), sum(table, '费用（元）'))
  assert.equal(sum(table, '费用（元）'), metric[0]['费用（元）'])
  assert.ok(table.every(row => row['目的地'] && row['出差事由']))

  const count = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '出差次数统计',
    draftExamples: [{ id: 'bad', rows: [{ 地区: '上海', 曝光量: 8000 }] }],
    charts: [
      { componentId: 'chart.pie', title: '出差次数按事由分布', example: { dataset: 'bad', mapping: { category: '地区', value: '曝光量' } } },
      { componentId: 'ui.table', title: '出差次数明细' },
    ] }, { sessionId: 'travel-count', attachments: [], galleryDraft: true, draftRequirements: '统计出差次数，按事由分类',
    creationComponents: ['chart.pie', 'ui.table'].map(id => ({ id })), signal: t.signal }, undefined, registry.all())
  const frequency = draftPreviewDocument(count.doc, 0, 'zh').doc
  const [reasonRows, tripRows] = frequency.pages[0].blocks.map(block => frequency.dataSources.find(source => source.id === block.binding.sourceId).rows)
  assert.ok(reasonRows.every(row => row['出差事由'] && Object.hasOwn(row, '次数') && !Object.hasOwn(row, '曝光量')))
  assert.equal(sum(reasonRows, '次数'), sum(tripRows, '次数'))
  assert.ok(tripRows.every(row => !Object.hasOwn(row, '费用（元）')))
})

test('progressive design reopens a frame and preserves independent areas and example rows', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-progressive-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const owner = { sessionId: 'specimen', attachments: [], galleryDraft: true, semanticDraft: true, signal: t.signal }
  let ref = {}
  async function submit(design, patch = {}, confirmedDraftFocus) {
    const store = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 20 })
    const { doc, receipt } = await executeVisualWorkbench(store, { kind: 'draft', ...ref, design, ...patch },
      { ...owner, confirmedDraftFocus }, undefined, registry.all())
    ref = { artifactId: receipt.artifactId, revisionId: receipt.revisionId, pageId: doc.pages[0].id }
    return doc.pages[0]
  }
  const rows = [{ 样本批次: '试验批 A', 耗时分钟: 32 }, { 样本批次: '试验批 B', 耗时分钟: 48 }]
  const chart = { componentId: 'chart.bar', title: '样本检测耗时', example: { dataset: 'lab', mapping: { category: '样本批次', value: '耗时分钟' } } }
  const detail = { areaId: 'list', componentId: 'ui.table', title: '样本耗时记录', example: { dataset: 'lab', mapping: { rows: '样本批次', detail: ['样本批次', '耗时分钟'] } } }
  assert.equal((await submit({ action: 'frame', width: 1600, height: 900 }, { title: '样本检测耗时' })).blocks.length, 0)
  const plan = await submit({ action: 'plan', areas: [
    { id: 'lab', columns: 7, title: '检测耗时', question: '按什么比较？', options: ['批次','设备'] },
    { id: 'list', columns: 5, title: '记录', suggestion: '逐条核对样本耗时' },
  ] })
  assert.equal(plan.draftContext.design.width, 1600)
  const render = { action: 'render', areaId: 'lab' }
  const input = { draftExamples: [{ id: 'lab', rows }], charts: [chart] }
  await assert.rejects(submit(render, input), /原生选项/)
  const first = await submit(render, input, '批次')
  assert.equal(first.blocks.length, 1)
  await submit({ action: 'defer', areaId: 'list' })
  const fill = { action: 'render', remaining: true }
  await assert.rejects(submit(fill, { charts: [detail] }), /恢复/)
  await submit({ action: 'resume', areaId: 'list' })
  await assert.rejects(submit(fill, { charts: [{ ...chart, areaId: 'lab' }, detail] }), /不得重绘/)
  await assert.rejects(submit(fill, { draftExamples: [{ id: 'lab', rows: rows.slice(1) }], charts: [detail] }), /复用原 ID/)
  await assert.rejects(submit(fill, { draftExamples: [{ id: 'extra', rows: rows.slice(1) }],
    charts: [{ ...detail, example: { ...detail.example, dataset: 'extra' } }] }), /示意|同一|不一致|合计/)
  await assert.rejects(submit({ action: 'plan', areas: [{ id: 'list', title: '记录' }] }), /遗漏已有区域/)
  await assert.rejects(submit({ action: 'review' }), /未完成/)
  const full = await submit(fill, { charts: [detail] })
  assert.deepEqual(full.blocks[0], first.blocks[0])
  const revised = await submit(render, { charts: [{ ...chart, componentId: 'chart.line' }] })
  assert.deepEqual(revised.blocks[1], full.blocks[1])
  assert.equal(revised.blocks[0].componentId, 'chart.line')
  assert.equal((await submit({ action: 'review' })).draftContext.design.checked, true)
  const revisedLayout = await submit({ action: 'plan', layoutConfirmed: true, areas: [
    { id: 'list', title: '记录', columns: 12, weight: 4 },
    { id: 'lab', title: '检测耗时', columns: 12, weight: 7 },
  ] })
  assert.equal(revisedLayout.draftContext.design.checked, false)
  assert.ok(revisedLayout.blocks[1].y >= revisedLayout.blocks[0].height)
  assert.equal(revisedLayout.blocks[1].id, revised.blocks[0].id)
  assert.deepEqual(revisedLayout.blocks[1].draftExample, revised.blocks[0].draftExample)
})

test('a model can supply one business example for multiple charts without creating business data', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-shared-draft-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'specimen', attachments: [], galleryDraft: true, draftRequirements: '把样本检测耗时画出来并提供明细', signal: t.signal }
  const rows = [{ 样本批次: '试验批 A', 耗时分钟: 32 }, { 样本批次: '试验批 B', 耗时分钟: 48 }]
  const saved = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '样本检测耗时',
    draftExamples: [{ id: 'lab', rows }], charts: [
      { componentId: 'chart.bar', title: '各批次样本检测耗时', example: { dataset: 'lab', mapping: { category: '样本批次', value: '耗时分钟' } } },
      { componentId: 'ui.table', title: '样本耗时记录', example: { dataset: 'lab', mapping: { rows: '样本批次', detail: ['样本批次', '耗时分钟'] } } },
    ] }, owner, undefined, registry.all())
  const { doc, receipt } = artifacts.get(owner.sessionId, saved.receipt.artifactId, saved.receipt.revisionId)
  assert.equal(doc.pages[0].blocks[1].draftExample.mapping.detail, '样本批次,耗时分钟')
  assert.ok(doc.dataSources.every(source => source.rows.length === 0))
  const visible = draftPreviewDocument(doc, 0, 'zh').doc
  for (const block of visible.pages[0].blocks) assert.deepEqual(visible.dataSources.find(item => item.id === block.binding.sourceId).rows, rows)
  const changed = await executeVisualWorkbench(artifacts, { kind: 'draft', ...receipt, pageId: doc.pages[0].id },
    { ...owner, draftRequirements: '把「各批次样本检测耗时」换成饼图' }, undefined, registry.all())
  const preview = draftPreviewDocument(changed.doc, 0, 'zh').doc
  const pie = preview.pages[0].blocks.find(block => block.title === '各批次样本检测耗时')
  assert.equal(pie.componentId, 'chart.pie')
  assert.deepEqual(preview.dataSources.find(item => item.id === pie.binding.sourceId).rows, rows)
})

test('a goal-specific draft without a valid example does not show unrelated placeholder rows', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-missing-draft-example-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const { doc } = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '样本检测耗时',
    draftExamples: [{ id: 'lab', rows: [{ 批次: '试验批 A', 耗时: '无效' }] }],
    charts: [{ componentId: 'chart.bar', title: '各批次样本检测耗时', example: { dataset: 'lab', mapping: { category: '批次', value: '耗时' } } }],
  }, { sessionId: 'missing-example', attachments: [], galleryDraft: true, draftSubject: '样本检测耗时',
    draftRequirements: '把样本检测耗时画出来', signal: t.signal }, undefined, registry.all())
  const presentation = draftPreviewDocument(doc, 0, 'zh')
  assert.equal(presentation.illustrative, false)
  assert.equal(presentation.doc.pages[0].blocks[0].binding.sourceId, 'session-source')
  assert.ok(presentation.doc.dataSources.every(source => source.rows.length === 0))
})

test('a department rate comparison keeps its example and warning after a compatible chart change', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-attrition-draft-example-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'department-rates', attachments: [], galleryDraft: true, draftSubject: '员工离职看板',
    draftRequirements: '做一份员工离职看板，主图展示各部门离职率对比，辅助展示月度离职趋势。', signal: t.signal }
  const { doc, receipt } = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '员工离职分析',
    charts: [{ componentId: 'chart.bar', title: '各部门离职率对比' }, { componentId: 'chart.line', title: '月度离职趋势' }],
  }, owner, undefined, registry.all())
  const rates = doc.pages[0].blocks[0].draftExample
  assert.ok(rates?.rows.some(row => row.category === '研发部' && row.value === 7.2))
  const { doc: changed } = await executeVisualWorkbench(artifacts, { kind: 'draft', ...receipt },
    { ...owner, draftRequirements: '把「各部门离职率对比」换成饼图' }, undefined, registry.all())
  assert.deepEqual(changed.pages[0].blocks[0].draftExample, rates)
  assert.equal(draftPreviewDocument(changed, 0, 'zh').nonAdditiveShare, true)
})

test('recomposing the current draft saves the new scope’s example in a new revision of the same work', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-draft-scope-change-'))
  const artifacts = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  t.after(async () => { await rm(directory, { recursive: true, force: true }) })
  const owner = { sessionId: 'staff-scope', attachments: [], galleryDraft: true, draftSubject: '人员基本信息', signal: t.signal }
  const initial = await executeVisualWorkbench(artifacts, { kind: 'draft', planId: 'organization', themeMode: 'light' },
    { ...owner, draftRequirements: '请按推荐直接生成一页组织人员结构草稿，浅色主题。' }, undefined, registry.all())
  const untouched = { id: 'other-page', name: '备注', blocks: [], filters: [], layout: 'grid' }
  const withOtherPage = await artifacts.save(owner.sessionId, initial.receipt.artifactId, initial.receipt.revisionId,
    { ...initial.doc, pages: [...initial.doc.pages, untouched] }, t.signal)
  const correction = '现在的是组织的人员信息，我要的是个人的基本信息'
  const intent = evaluateDraftTurn([], correction, true)
  const updated = await executeVisualWorkbench(artifacts,
    { ...withOtherPage.receipt, ...draftFallbackInput(intent, true), pageId: initial.doc.pages[0].id },
    { ...owner, draftRequirements: correction }, undefined, registry.all())
  assert.equal(updated.receipt.artifactId, initial.receipt.artifactId)
  assert.notEqual(updated.receipt.revisionId, withOtherPage.receipt.revisionId)
  assert.equal(updated.doc.theme.mode, 'light')
  assert.equal(updated.doc.name, '个人基本信息')
  assert.deepEqual(updated.doc.pages[1], untouched)
  const [card] = updated.doc.pages[0].blocks
  assert.equal(card.componentId, 'widget.employee-basic')
  assert.equal(card.draftExample.rows[0][card.draftExample.mapping.label], '示例员工')
  assert.ok(updated.doc.dataSources.every(source => source.rows.length === 0))
})

test('a meeting brief yields a comparable pair and a reconciled detail table without binding a source', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-board-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const open = () => new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  for (const [dimension, amount] of [['车间', '返修费用'], ['实验室', '耗电量']]) {
    const prompt = '会议投屏，比较各' + dimension + amount + '和月度变化，下面放明细'
    const intent = evaluateDraftTurn([], prompt, false)
    assert.equal(intent.local, true)
    const owner = { sessionId: 'story-' + amount, galleryDraft: true, attachments: [], draftRequirements: prompt, signal: t.signal }
    const { receipt } = await executeVisualWorkbench(open(), draftFallbackInput(intent, false), owner, undefined, registry.all())
    const doc = open().get(owner.sessionId, receipt.artifactId, receipt.revisionId).doc
    const blocks = doc.pages[0].blocks
    assert.deepEqual(blocks.map(b => [b.componentId, b.w]), [['chart.bar', 6], ['chart.line', 6], ['ui.table', 12]])
    assert.equal(blocks[0].props.orientation, 'horizontal')
    assert.equal(blocks[0].y, blocks[1].y)
    assert.ok(doc.dataSources.every(source => !source.rows.length))
    const [bar, trend, details] = blocks.map(b => b.draftExample)
    assert.equal(bar.mapping.category, dimension)
    assert.ok(bar.mapping.value.startsWith(amount))
    assert.equal(details.rows.length, 5)
    assert.deepEqual(bar.rows.map(r => r[bar.mapping.value]), details.rows.map(r => r.合计))
    for (const month of trend.rows) assert.equal(month[trend.mapping.value], details.rows.reduce((n, row) => n + row[month.月份], 0))
    assert.equal(draftPreviewDocument(doc, 0, 'zh').illustrative, true)
    assert.equal(evaluateDraftTurn([], '仅讨论布局，不生成草稿。' + prompt, false).draft, false)
  }
})

test('the storyboard retains the confirmed order, expressions and all examples for a custom dimension', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-brief-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const store = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  const plan = '按设计大纲生成数图草稿\n标题：展厅用电分析\n画幅：会议投屏\n比较对象：展厅\n汇总指标：用电量\n单位：千瓦时\n依次展示：月度趋势、构成占比、明细表'
  const intent = evaluateDraftTurn([], plan, false)
  assert.equal(intent.local, true)
  const result = await executeVisualWorkbench(store, draftFallbackInput(intent, false), {
    sessionId: 'brief', attachments: [], galleryDraft: true, draftRequirements: intent.requirements, signal: t.signal,
  }, undefined, registry.all())
  assert.equal(result.doc.name, '展厅用电分析')
  const blocks = result.doc.pages[0].blocks
  assert.deepEqual(blocks.map(b => b.componentId), ['chart.line', 'dsh-context.donut', 'ui.table'])
  assert.ok(blocks.every(b => b.draftExample?.rows.length))
  assert.deepEqual(blocks.map(b => b.w), [6, 6, 12])
})

test('storyboard round trips valid view sequences, keeps a single meaning for each chart and respects locked choices', async t => {
  const { viewIds, views, validStoryboard, readStoryboard, storyPrompt } = source
  const directory = await mkdtemp(join(tmpdir(), 'zx-story-orders-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const store = new SessionArtifactStore(storageRootOf(directory), { maxDocumentBytes: 1024 ** 2, maxRevisions: 4 })
  const base = { title: '维修开支', measure: '返修费用', dimension: '车间', unit: '万元' }
  const arrangements = []
  function visit(sections) {
    for (const format of ['会议投屏', '纵向阅读']) {
      const plan = { ...base, sections, format }
      if (validStoryboard(plan)) arrangements.push(plan)
    }
    if (sections.length < 4) for (const id of viewIds) if (!sections.includes(id)) visit([...sections, id])
  }
  visit([])
  assert.ok(arrangements.length > 100)
  const catalog = registry.all().map(c => ({ ...c, draftVariants: draftComponentVariants(c.id) }))
  for (const [i, plan] of arrangements.entries()) {
    const brief = storyPrompt(plan)
    assert.deepEqual(readStoryboard(brief), plan)
    const intent = evaluateDraftTurn([], brief, false)
    assert.ok(intent.local, brief)
    const { doc } = await executeVisualWorkbench(store, draftFallbackInput(intent, false), {
      sessionId: 'order-' + i, attachments: [], galleryDraft: true, draftRequirements: intent.constraints,
      draftSubject: intent.goal.subject, signal: t.signal,
    }, undefined, catalog)
    const blocks = doc.pages[0].blocks
    assert.deepEqual(blocks.map(b => b.componentId), plan.sections.map(id => views[id].componentId), brief)
    assert.ok(blocks.every(b => b.draftExample?.rows.length && b.title.includes(plan.measure)), brief)
    assert.equal(doc.dataSources.some(source => source.rows.length), false)
    if (plan.format === '纵向阅读') assert.ok(blocks.every(b => b.w === 12), brief)
  }
  t.diagnostic('Verified ' + arrangements.length + ' submitted layouts')
  assert.equal(validStoryboard({ ...arrangements[0], measure: '人均费用' }), false)
  assert.equal(validStoryboard({ ...arrangements[0], dimension: '__proto__' }), false)
  assert.equal(readStoryboard('比较各车间返修费用和月度趋势，下面放明细，另外加地图'), undefined)
  assert.equal(readStoryboard('比较各部门人均费用和月度趋势，下面放明细'), undefined)
  assert.equal(readStoryboard('比较各车间返修费用和月度趋势，不要明细'), undefined)
})
