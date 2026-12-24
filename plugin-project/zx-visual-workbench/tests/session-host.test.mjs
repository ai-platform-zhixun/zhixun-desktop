import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

const repository = resolve(import.meta.dirname, '../../..')
const require = createRequire(import.meta.url)
const esbuild = require(join(repository, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const sheetjs = join(repository, 'node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs')
const toolsEntry = join(repository, 'packages/core/tools/lib/index.js')
const llmEntry = join(repository, 'packages/llm/llm/lib/index.js')
const employeeTemplate = JSON.parse(await readFile(new URL('../src/host/business-layouts/employee-profile.json', import.meta.url), 'utf8'))
const donut = {
  id: 'dsh-context.donut', kind: 'chart', name: { zh: '环形图', en: 'Donut chart' }, version: '1.0.0',
  fields: ['category', 'value'].map(key => ({ key, role: key, required: true })),
  events: [{ type: 'selection', payload: '{ category }' }, { type: 'hover', payload: '{ category }' }],
}
const details = {
  id: 'ui.detail-list', kind: 'ui', name: { zh: '明细', en: 'List' }, version: '1.0.0',
  fields: ['label', 'detail'].map(key => ({ key, role: key, required: true })),
  events: [{ type: 'click', payload: '{ label, detail }' }],
}

test('JSON draft writes reject competing revisions and retry a busy save without changing the current version', async t => {
  const { store, storageRoot } = await harness(t)
  const { doc, receipt } = await makeChart(store)
  const key = value => createHash('sha256').update(value).digest('hex')
  const index = join(storageRoot, 'session-artifacts-v1', key(receipt.sessionId), key(receipt.artifactId), 'index.json')
  await assert.rejects(readFile(join(storageRoot, 'session-workbench.sqlite')), { code: 'ENOENT' })
  const changed = { ...doc, name: 'Revised chart' }
  const save = () => store.storage.save(receipt.sessionId, receipt.artifactId, receipt.revisionId, changed)
  await writeFile(index + '.lock', String(process.pid) + '\n', { flag: 'wx' })
  try {
    await assert.rejects(save, error => error.code === 'storage-busy' && /暂时繁忙/u.test(error.message))
    assert.equal(store.storage.get(receipt.sessionId, receipt.artifactId).receipt.revisionId, receipt.revisionId)
  } finally {
    await rm(index + '.lock')
  }
  const competing = await Promise.allSettled([save(), save()])
  assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(competing.find(result => result.status === 'rejected').reason.code, 'revision-conflict')
  const visible = store.storage.get(receipt.sessionId, receipt.artifactId)
  const saved = JSON.parse(await readFile(index, 'utf8'))
  assert.equal(saved.head, visible.receipt.revisionId)
  assert.equal(Object.keys(saved.revisions).length, 2)
  assert.deepEqual(store.storage.get(receipt.sessionId, receipt.artifactId, receipt.revisionId).doc, doc)
})

test('old SQLite drafts and proposals migrate to JSON with their exact IDs and current version', async t => {
  const { store, createStore, storageRoot } = await harness(t)
  const { doc } = await makeChart(store)
  const file = join(storageRoot, 'session-workbench.sqlite')
  const legacy = new DatabaseSync(file)
  const time = '2026-12-11T07:00:00.000Z'
  try {
    legacy.exec('CREATE TABLE artifacts (artifact_id TEXT, session_id TEXT, head TEXT); CREATE TABLE revisions (revision_id TEXT, artifact_id TEXT, title TEXT, updated_at TEXT, doc TEXT)')
    legacy.prepare('INSERT INTO artifacts VALUES (?, ?, ?)').run('old-work', 'old-session', 'published')
    const insert = legacy.prepare('INSERT INTO revisions VALUES (?, ?, ?, ?, ?)')
    for (const revision of ['older', 'published', 'proposal']) {
      insert.run(revision, 'old-work', revision, time, JSON.stringify({ ...doc, id: 'old-work', name: revision, updatedAt: time }))
    }
  } finally { legacy.close() }
  const before = await readFile(file)
  const migrated = createStore()
  await migrated.initialize()
  assert.deepEqual(await readFile(file), before)
  assert.equal(migrated.list('old-session')[0].revisionId, 'published')
  assert.equal(migrated.get('old-session', 'old-work', 'older').doc.name, 'older')
  assert.equal(migrated.get('old-session', 'old-work', 'proposal').doc.name, 'proposal')
  const lockedLegacy = new DatabaseSync(file)
  try {
    lockedLegacy.exec('BEGIN EXCLUSIVE')
    const reopened = createStore()
    await reopened.initialize()
    const original = reopened.get('old-session', 'old-work')
    const next = await reopened.save('old-session', 'old-work', original.receipt.revisionId, { ...original.doc, name: 'After migration' })
    assert.equal(reopened.list('old-session')[0].revisionId, next.receipt.revisionId)
  } finally { lockedLegacy.close() }
})

test('a data-free AI plan creates editable placeholders and reuses the selected component', async t => {
  const { store, execute } = await harness(t)
  const owner = { sessionId: 'draft-owner', attachments: [], signal: new AbortController().signal }
  const plan = await execute(store, { kind: 'draft', title: '部门分析草稿', charts: [{ componentId: 'dsh-context.donut' }] },
    { ...owner, creationComponents: [{ id: 'dsh-context.donut', props: { mode: 'donut' } }] })
  assert.equal(plan.doc.pages[0].blocks[0].props.mode, 'donut')
  assert.equal(plan.doc.dataSources[0].classification, 'pending')
  assert.deepEqual(plan.doc.dataSources[0].rows, [])
  await assert.rejects(execute(store, { kind: 'draft', charts: [{ componentId: 'ui.detail-list' }] },
    { ...owner, creationComponents: [{ id: 'dsh-context.donut' }] }), error => error.code === 'bad-request')
})

test('gallery creation produces a style draft and defers data tools to the canvas', async t => {
  const { execute, store } = await harness(t)
  const owner = { sessionId: 'gallery-style-draft', attachments: [], signal: new AbortController().signal, galleryDraft: true }
  const chart = { componentId: 'dsh-context.donut', props: { unit: '人' } }
  const { doc, receipt } = await execute(store, { kind: 'draft', themeMode: 'light', layout: 'rows', charts: [chart] }, owner)
  assert.equal(doc.theme.mode, 'light')
  assert.equal(doc.pages[0].layout, 'rows')
  assert.deepEqual(doc.pages[0].blocks[0].props, chart.props)
  assert.deepEqual(doc.pages[0].blocks[0].binding.mapping, {})
  assert.equal(doc.dataSources[0].classification, 'pending')
  assert.deepEqual(doc.dataSources[0].rows, [])
  const revision = await execute(store, { kind: 'draft', ...receipt, charts: [chart] }, owner)
  assert.equal(revision.doc.theme.mode, 'light')
  assert.equal(revision.doc.pages[0].layout, 'rows')
  for (const args of [
    { kind: 'chart', source: { rows: [{ team: 'A', people: 4 }] } },
    { kind: 'draft', source: { rows: [{ team: 'A', people: 4 }] } },
    { kind: 'draft', charts: [{ ...chart, mapping: { category: 'team', value: 'people' } }] },
  ]) {
    await assert.rejects(execute(store, { charts: [chart], ...args }, owner), /进入画布编辑/u)
  }
  assert.deepEqual(store.storage.list(owner.sessionId).map(entry => entry.revisionId), [revision.receipt.revisionId])
})

test('a draft plan lays out unequal regions without binding sources and keeps them when the theme changes', async t => {
  const components = [donut, details, ...['ui.metric-card', 'chart.bar', 'chart.line'].map(id => ({
    ...donut, id, fields: [], name: { zh: id, en: id },
  }))]
  const { execute, store } = await harness(t, components)
  const owner = { sessionId: 'planned-overview', attachments: [], signal: new AbortController().signal, galleryDraft: true }
  const { doc, receipt } = await execute(store, { kind: 'draft', planId: 'overview', title: '业务概览' }, owner)
  const blocks = doc.pages[0].blocks
  assert.deepEqual(blocks.map(block => [block.x, block.y, block.w]), [[0, 0, 4], [4, 0, 4], [8, 0, 4], [0, 4, 7], [7, 4, 5], [0, 13, 12]])
  assert.deepEqual(doc.dataSources[0].rows, [])
  const revised = await execute(store, { kind: 'draft', artifactId: receipt.artifactId, revisionId: receipt.revisionId, themeMode: 'light' }, owner)
  assert.deepEqual(revised.doc.pages, doc.pages)
  assert.equal(revised.doc.name, doc.name)
  assert.equal(revised.doc.theme.mode, 'light')
  assert.notEqual(revised.receipt.revisionId, receipt.revisionId)
  await assert.rejects(execute(store, { kind: 'draft', planId: 'unknown' }, owner), /已注册/u)
  const changed = await execute(store, { kind: 'draft', ...revised.receipt, themeMode: 'dark' },
    { ...owner, creationComponents: [{ id: donut.id, props: { mode: 'donut' } }] })
  assert.deepEqual(changed.doc.pages[0].blocks.map(block => [block.componentId, block.props.mode]), [[donut.id, 'donut']])
})

test('gallery drafts persist a business title and give unnamed cards purpose-specific titles', async t => {
  const titled = (id, zh, en) => ({ ...donut, id, name: { zh, en }, fields: [] })
  const bar = titled('chart.bar', '柱状图', 'Bar chart')
  const metric = titled('ui.metric-card', '指标卡', 'Metric card')
  const table = titled('ui.table', '数据表格', 'Table')
  const { execute, store } = await harness(t, [bar, metric, table])
  const owner = { sessionId: 'business-card-titles', attachments: [], signal: new AbortController().signal, galleryDraft: true,
    draftRequirements: '做一个招聘看板，重点看各岗位的积压排名，再列出待处理明细。' }
  const { doc, receipt } = await execute(store, { kind: 'draft', title: '数图草稿', charts: [
    { componentId: bar.id, title: '柱状图' }, { componentId: metric.id }, { componentId: table.id, title: '待跟进的面试名单' },
  ] }, owner)
  assert.equal(doc.name, '招聘岗位积压')
  assert.equal(receipt.title, doc.name)
  assert.deepEqual(doc.pages[0].blocks.map(block => block.title), ['各岗位积压排名', '待处理总量', '待跟进的面试名单'])
  assert.deepEqual(store.storage.get(owner.sessionId, receipt.artifactId, receipt.revisionId).doc.pages, doc.pages)
})

test('a named single-chart request uses its registered variant even when the local fallback supplied a full plan', async t => {
  const label = { zh: '横向柱状图', en: 'Horizontal bar chart' }
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [],
    propsSchema: { type: 'object', properties: { orientation: { type: 'enum', title: label, options: [{ value: 'horizontal', label }] } } },
    draftVariants: [{ id: 'horizontal', name: label, props: { orientation: 'horizontal' } }] }
  const { execute, store } = await harness(t, [bar])
  const owner = { sessionId: 'single-variant', attachments: [], signal: AbortSignal.timeout(20000), galleryDraft: true }
  const { doc } = await execute(store, { kind: 'draft', planId: 'comparison', purpose: '只要一张横向柱状图，比较各部门待办。' }, owner)
  assert.deepEqual(doc.pages[0].blocks.map(block => ({ id: block.componentId, props: block.props, width: block.w })),
    [{ id: bar.id, props: { orientation: 'horizontal' }, width: 12 }])
  assert.deepEqual(doc.dataSources[0].rows, [])
  await assert.rejects(execute(store, { kind: 'draft', charts: [{ componentId: bar.id, variant: 'position' }] }, owner), /没有该变体/u)
})

test('a selected template yields an editable draft in the same layout and with pending sources', async t => {
  const { store, execute } = await harness(t)
  const { doc: sourceDoc } = await makeChart(store)
  const template = {
    ...sourceDoc, id: 'template-hr-recruiting-funnel', name: '招聘',
    pages: [...sourceDoc.pages, { ...sourceDoc.pages[0], id: 'details', name: '明细',
      blocks: sourceDoc.pages[0].blocks.map(block => ({ ...block, id: 'detail-' + block.id })) }],
    dataSources: sourceDoc.dataSources.map(source => ({ ...source, classification: 'pending', rows: [] })),
  }
  const owner = { sessionId: 'template-owner', attachments: [], signal: new AbortController().signal, creationTemplate: template }
  const { doc, receipt } = await execute(store, { kind: 'draft' }, owner)
  assert.equal(doc.templateId, template.id)
  assert.equal(doc.name, template.name)
  assert.deepEqual(doc.pages, template.pages)
  assert.deepEqual(doc.dataSources, template.dataSources)
  const revised = await execute(store, { kind: 'draft', ...receipt, charts: [{ componentId: details.id }], themeMode: 'light' }, owner)
  assert.equal(revised.doc.templateId, template.id)
  assert.equal(revised.doc.pages[0].blocks[0].componentId, details.id)
  assert.deepEqual(revised.doc.pages[1], template.pages[1])
  await assert.rejects(execute(store, { kind: 'chart' }, owner), error => error.code === 'bad-request')

  const page = revised.doc.pages[1]
  const input = { kind: 'draft', artifactId: receipt.artifactId, revisionId: revised.receipt.revisionId,
    pageId: page.id, updateBlocks: [{ blockId: page.blocks[0].id, title: '第二页当前卡片' }] }
  const scoped = await execute(store, input, { ...owner, galleryDraft: true })
  assert.deepEqual(scoped.doc.pages[0], revised.doc.pages[0])
  assert.deepEqual(scoped.doc.pages[1].blocks[0], { ...page.blocks[0], title: '第二页当前卡片' })
  assert.deepEqual(scoped.doc.dataSources, revised.doc.dataSources)
  await assert.rejects(execute(store, input, { ...owner, galleryDraft: true }), error => error.code === 'revision-conflict')
  const historical = await execute(store, { ...input, revisionId: receipt.revisionId }, { ...owner, galleryDraft: true, historicalDraft: true })
  assert.notEqual(historical.receipt.artifactId, receipt.artifactId)
  assert.deepEqual(historical.doc.pages[0], template.pages[0])
  assert.equal(historical.doc.pages[1].blocks[0].title, '第二页当前卡片')
  assert.equal(store.storage.get(owner.sessionId, receipt.artifactId).receipt.revisionId, scoped.receipt.revisionId)
  await assert.rejects(execute(store, { ...input, pageId: 'unknown' }, owner), /没有指定的草稿页面/u)
})

test('explicit chart variants survive an incomplete model result and exact-only fallback excludes extras', async t => {
  const label = { zh: '横向柱状图', en: 'Horizontal bar chart' }
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [],
    propsSchema: { type: 'object', properties: { orientation: { type: 'enum', title: label, options: [{ value: 'horizontal', label }] } } },
    draftVariants: [{ id: 'horizontal', name: label, props: { orientation: 'horizontal' } }] }
  const line = { ...donut, id: 'chart.line', name: { zh: '折线图', en: 'Line chart' }, fields: [] }
  const { execute, store } = await harness(t, [bar, line, donut])
  const owner = { sessionId: 'explicit-charts', attachments: [], signal: AbortSignal.timeout(20000), galleryDraft: true,
    draftRequirements: '只要横向柱状图和折线图。' }
  for (const charts of [undefined, [{ componentId: donut.id }, { componentId: bar.id }]]) {
    const { doc } = await execute(store, { kind: 'draft', charts }, owner)
    assert.deepEqual(doc.pages[0].blocks.map(block => [block.componentId, block.props.orientation]), [[bar.id, 'horizontal'], [line.id, undefined]])
  }
})

test('a card title cannot select additional gallery components', async t => {
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [] }
  const icon = { ...details, id: 'ui.icon', name: { zh: '图标', en: 'Icon' }, fields: [] }
  const { execute, store } = await harness(t, [bar, icon, details])
  const owner = { sessionId: 'title-is-content', attachments: [], signal: t.signal, galleryDraft: true }
  const input = { kind: 'draft', charts: [{ componentId: bar.id, title: '部门图标与排序' }] }
  const instruction = '生成部门图表，主图标题为「部门图标与排序」，使用柱状图。'
  const base = await execute(store, input, { ...owner, draftRequirements: instruction })
  assert.deepEqual(base.doc.pages[0].blocks.map(card => card.componentId), [bar.id])
  assert.equal(base.doc.pages[0].blocks[0].title, '部门图标与排序')
  const requestedIcon = await execute(store, input, { ...owner, draftRequirements: `${instruction}另外添加图标。` })
  assert.ok(requestedIcon.doc.pages[0].blocks.some(card => card.componentId === icon.id))
})

test('我只要一个柱图 and the full chart name retain the existing bar on the requested page in the same work', async t => {
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [] }
  const line = { ...donut, id: 'chart.line', name: { zh: '折线图', en: 'Line chart' }, fields: [] }
  const { execute, store } = await harness(t, [bar, line, details])
  const owner = { sessionId: 'session-6725f0d0-b8f6-40dc-b96b-b2956dfd615d', attachments: [], signal: AbortSignal.timeout(10000), galleryDraft: true }
  const { doc } = await execute(store, { kind: 'draft', charts: [
    { componentId: details.id, title: '离职人员明细' },
    { componentId: bar.id, title: '各部门离职率对比', props: { orientation: 'horizontal', showValue: true }, style: { radius: 8 } },
    { componentId: line.id, title: '月度离职趋势' },
  ] }, owner)
  const page = { ...doc.pages[0], id: 'page-2', blocks: doc.pages[0].blocks.map(block => ({ ...block, id: 'detail-' + block.id })) }
  const [removed, originalBar] = page.blocks
  const otherPage = doc.pages[0]
  const link = { id: 'removed-link', source: removed.id, target: originalBar.id, event: 'selection', action: { type: 'filter', field: 'team' } }
  for (const draftRequirements of ['我只要一个柱图', '我只想要一个柱状图，其他都不要']) {
    const base = await store.storage.create(owner.sessionId, { ...doc, pages: [otherPage, page], interactions: [link] })
    const input = { kind: 'draft', artifactId: base.receipt.artifactId, revisionId: base.receipt.revisionId, pageId: page.id }
    const request = { ...owner, draftRequirements, creationComponents: [{ id: details.id }] }
    const revised = await execute(store, input, request)
    assert.equal(revised.receipt.artifactId, base.receipt.artifactId)
    assert.notEqual(revised.receipt.revisionId, base.receipt.revisionId)
    assert.deepEqual(revised.doc.pages[0], otherPage)
    assert.deepEqual(revised.doc.pages[1].blocks, [{ ...originalBar, x: 0, y: 0, w: 12 }])
    assert.deepEqual(revised.doc.interactions, [])
    assert.deepEqual(revised.doc.dataSources, base.doc.dataSources)
    assert.deepEqual(store.storage.get(owner.sessionId, base.receipt.artifactId).doc, revised.doc)
    assert.deepEqual(store.storage.get(owner.sessionId, base.receipt.artifactId, base.receipt.revisionId).doc, base.doc)
    await assert.rejects(execute(store, input, { ...request, historicalDraft: true }), error => error.code === 'revision-conflict')
  }
})

test('exclusive edits can retain another chart type or insert a missing one on the same page', async t => {
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [] }
  const line = { ...donut, id: 'chart.line', name: { zh: '折线图', en: 'Line chart' }, fields: [] }
  const { execute, store } = await harness(t, [bar, line, details])
  const owner = { sessionId: 'exclusive-draft', attachments: [], signal: AbortSignal.timeout(10000), galleryDraft: true }
  const first = await execute(store, { kind: 'draft', charts: [{ componentId: details.id }, { componentId: line.id }] }, owner)
  const onlyLine = await execute(store, { kind: 'draft', ...first.receipt }, { ...owner, draftRequirements: '只保留折线图，其余都删除' })
  assert.deepEqual(onlyLine.doc.pages[0].blocks.map(block => block.id), [first.doc.pages[0].blocks[1].id])
  const onlyBar = await execute(store, { kind: 'draft', ...onlyLine.receipt }, { ...owner, draftRequirements: 'Keep only one bar chart.' })
  assert.equal(onlyBar.receipt.artifactId, first.receipt.artifactId)
  assert.deepEqual(onlyBar.doc.pages[0].blocks.map(block => block.componentId), [bar.id])
  assert.deepEqual(onlyBar.doc.dataSources, first.doc.dataSources)
  await assert.rejects(execute(store, { kind: 'draft', artifactId: onlyBar.receipt.artifactId, revisionId: onlyBar.receipt.revisionId }, {
    ...owner, draftRequirements: '不要只保留柱状图，折线图也要保留',
  }), error => error.code === 'bad-request')
  assert.equal(store.storage.get(owner.sessionId, first.receipt.artifactId).receipt.revisionId, onlyBar.receipt.revisionId)
})

test('把「各部门离职率对比」换成饼图 saves a scoped replacement without asking for data or tool guesses', async t => {
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [] }
  const pie = { ...donut, id: 'chart.pie', name: { zh: '饼图', en: 'Pie chart' }, fields: [],
    draftVariants: [{ id: 'pie', name: { zh: '普通饼图', en: 'Standard pie chart' }, aliases: ['饼图'], props: { mode: 'pie' } }] }
  const { execute, store } = await harness(t, [bar, pie, details])
  const owner = { sessionId: 'replace-current-card', attachments: [], signal: AbortSignal.timeout(10000), galleryDraft: true }
  const before = await execute(store, { kind: 'draft', title: '员工离职分析', charts: [
    { componentId: bar.id, title: '各部门离职率对比' }, { componentId: details.id, title: '离职人员明细' },
  ] }, owner)
  const input = { kind: 'draft', artifactId: before.receipt.artifactId, revisionId: before.receipt.revisionId, pageId: before.doc.pages[0].id }
  await assert.rejects(execute(store, input, { ...owner, draftRequirements: '换成饼图' }), /卡片/u)
  const revised = await execute(store, input, { ...owner, draftRequirements: '把「各部门离职率对比」换成饼图',
    creationComponents: [{ id: bar.id }] })
  assert.equal(revised.receipt.artifactId, before.receipt.artifactId)
  assert.notEqual(revised.receipt.revisionId, before.receipt.revisionId)
  const first = before.doc.pages[0].blocks[0]
  assert.deepEqual(revised.doc.pages[0].blocks[0], { ...first, componentId: pie.id, props: { mode: 'pie' },
    binding: { ...first.binding, pending: true } })
  assert.deepEqual(revised.doc.pages[0].blocks[1], before.doc.pages[0].blocks[1])
  assert.deepEqual(revised.doc.dataSources, before.doc.dataSources)
  await assert.rejects(execute(store, input, { ...owner, historicalDraft: true, draftRequirements: '把「各部门离职率对比」换成饼图' }),
    error => error.code === 'revision-conflict')
  const single = await execute(store, { kind: 'draft', charts: [{ componentId: bar.id, title: '各部门离职率对比' }] }, owner)
  const swapped = await execute(store, { kind: 'draft', ...single.receipt }, { ...owner, draftRequirements: '换成饼图' })
  assert.equal(swapped.doc.pages[0].blocks[0].componentId, 'chart.pie')
})

test('the same draft executor handles named add, ordinal removal, card rename and theme changes', async t => {
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [] }
  const line = { ...donut, id: 'chart.line', name: { zh: '折线图', en: 'Line chart' }, fields: [] }
  const { execute, store } = await harness(t, [bar, line])
  const owner = { sessionId: 'direct-edit-sequence', attachments: [], signal: AbortSignal.timeout(10000), galleryDraft: true }
  const original = await execute(store, { kind: 'draft', charts: [{ componentId: bar.id }] }, owner)
  const edit = (base, draftRequirements) => execute(store, {
    kind: 'draft', artifactId: original.receipt.artifactId, revisionId: base.receipt.revisionId, pageId: base.doc.pages[0].id,
  }, { ...owner, draftRequirements })
  const added = await edit(original, '再增加一个折线图')
  assert.equal(added.doc.pages[0].blocks[1].componentId, line.id)
  const renamed = await edit(added, '把第二张卡片的标题改为「月度趋势」')
  assert.equal(renamed.doc.pages[0].blocks[1].title, '月度趋势')
  const themed = await edit(renamed, '换成浅色主题')
  assert.equal(themed.doc.theme.mode, 'light')
  await assert.rejects(execute(store, { kind: 'draft', artifactId: original.receipt.artifactId, revisionId: themed.receipt.revisionId,
    removeBlockIds: [themed.doc.pages[0].blocks[0].id] }, { ...owner, draftRequirements: '不要删掉第一张卡片' }), /保留/u)
  assert.equal(store.storage.get(owner.sessionId, original.receipt.artifactId).receipt.revisionId, themed.receipt.revisionId)
  const removed = await edit(themed, '删掉第一张卡片')
  assert.deepEqual(removed.doc.pages[0].blocks.map(block => block.id), [added.doc.pages[0].blocks[1].id])
  assert.equal(removed.receipt.artifactId, original.receipt.artifactId)
  await assert.rejects(edit(removed, '删掉第一张卡片'), /保留/u)
  assert.equal(store.storage.get(owner.sessionId, original.receipt.artifactId).receipt.revisionId, removed.receipt.revisionId)
})

test('spoken orientation edits retain other chart settings and ambiguous references cannot save', async t => {
  const bar = { ...donut, id: 'chart.bar', name: { zh: '柱状图', en: 'Bar chart' }, fields: [] }
  const { execute, store } = await harness(t, [bar, details])
  const owner = { sessionId: 'draft-orientation', attachments: [], signal: t.signal, galleryDraft: true }
  const base = await execute(store, { kind: 'draft', charts: [
    { componentId: bar.id, title: '部门', props: { mode: 'grouped', orientation: 'vertical' } },
    { componentId: bar.id, title: '岗位', props: { orientation: 'vertical' } },
    { componentId: details.id, title: '明细' },
  ] }, owner)
  const modify = text => execute(store, { kind: 'draft', ...base.receipt }, { ...owner, draftRequirements: text })
  await assert.rejects(modify('把它横过来，其他别动'), { code: 'bad-request' })
  assert.equal(store.storage.get(owner.sessionId, base.receipt.artifactId).receipt.revisionId, base.receipt.revisionId)
  const revised = await modify('请帮我把「岗位」改成横着的，其他别动')
  assert.equal(revised.receipt.artifactId, base.receipt.artifactId)
  const [first, second, detail] = base.doc.pages[0].blocks
  assert.deepEqual(revised.doc.pages[0].blocks, [first, { ...second, props: { ...second.props, orientation: 'horizontal' } }, detail])
})

test('adding to a reviewed draft keeps existing block IDs and an unknown removal saves nothing', async t => {
  const { execute, store } = await harness(t)
  const owner = { sessionId: 'structure', attachments: [], signal: AbortSignal.timeout(20000), galleryDraft: true }
  const { doc, receipt } = await execute(store, { kind: 'draft', charts: [{ componentId: donut.id }] }, owner)
  const added = await execute(store, { kind: 'draft', ...receipt, addBlocks: [{ componentId: details.id }] }, owner)
  assert.equal(added.doc.pages[0].blocks[0].id, doc.pages[0].blocks[0].id)
  assert.equal(added.doc.pages[0].blocks[1].componentId, details.id)
  await assert.rejects(execute(store, { kind: 'draft', ...added.receipt, removeBlockIds: ['not-on-this-page'] }, owner), /卡片/u)
  await assert.rejects(execute(store, { kind: 'draft', ...added.receipt, removeBlockIds: [doc.pages[0].blocks[0].id] },
    { ...owner, draftRequirements: '随便删掉一张卡片' }), /唯一的卡片/u)
  assert.equal(store.storage.get(owner.sessionId, receipt.artifactId).receipt.revisionId, added.receipt.revisionId)
})

test('a specific draft card rename rejects a sibling target and an invented title', async t => {
  const { execute, store } = await harness(t)
  const owner = { sessionId: 'scoped-card-title', attachments: [], signal: AbortSignal.timeout(5000), galleryDraft: true }
  const initial = await execute(store, { kind: 'draft', charts: [
    { componentId: donut.id, title: '覆盖范围' }, { componentId: details.id, title: '岗位明细' },
  ] }, owner)
  const [original, sibling] = initial.doc.pages[0].blocks
  const request = { ...owner, draftRequirements: '把首张卡片标题改为「业务范围」，保留其他卡片。' }
  const rename = (blockId, title) => execute(store, { kind: 'draft', ...initial.receipt, updateBlocks: [{ blockId, title }] }, request)
  await assert.rejects(rename(sibling.id, '业务范围'), /指定的卡片/u)
  await assert.rejects(rename(original.id, '业务概览'), /指定的卡片/u)
  const changed = await rename(original.id, '业务范围')
  assert.equal(changed.doc.pages[0].blocks[0].title, '业务范围')
  assert.deepEqual(changed.doc.pages[0].blocks[1], sibling)
})

test('canvas edit proposals preserve the original version and enforce the selected scope', async t => {
  const { store, execute } = await harness(t)
  const signal = new AbortController().signal
  const owner = { sessionId: 'canvas-owner', attachments: [], signal }
  const { receipt, doc } = await execute(store, {
    kind: 'draft', charts: [{ componentId: 'dsh-context.donut' }, { componentId: 'ui.detail-list' }],
  }, owner)
  const target = doc.pages[0].blocks[0]
  const canvas = { ...receipt, pageId: doc.pages[0].id, selectedBlockIds: [target.id] }
  const input = { kind: 'edit', ...canvas, edits: [{ blockId: target.id, width: 720, title: '组织结构' }] }
  const proposed = await execute(store, input, { ...owner, canvas })
  assert.equal(proposed.doc.pages[0].blocks[0].width, 720)
  assert.equal(proposed.doc.pages[0].blocks[0].title, '组织结构')
  assert.equal(proposed.doc.pages[0].blocks[0].componentId, target.componentId)
  assert.equal(proposed.doc.pages[0].blocks[1].title, doc.pages[0].blocks[1].title)
  assert.equal(store.storage.get(owner.sessionId, receipt.artifactId).receipt.revisionId, receipt.revisionId)
  const constrained = await execute(store, { ...input, edits: [{ blockId: target.id, width: 4000, height: 1 }] }, { ...owner, canvas })
  const edited = constrained.doc.pages[0].blocks[0]
  assert.equal(edited.width, 1612)
  assert.equal(edited.height, 272)
  assert.equal(store.storage.get(owner.sessionId, receipt.artifactId).receipt.revisionId, receipt.revisionId)
  await assert.rejects(execute(store, { ...input, edits: [{ blockId: doc.pages[0].blocks[1].id, width: 300 }] },
    { ...owner, canvas }), error => error.code === 'bad-request')
  await assert.rejects(execute(store, { ...input, edits: [{ blockId: target.id, componentId: 'ui.detail-list' }] },
    { ...owner, canvas }), error => error.code === 'bad-request')
  await assert.rejects(execute(store, { ...input, revisionId: 'other-revision' },
    { ...owner, canvas }), error => error.code === 'conflict')
  await store.storage.save(owner.sessionId, receipt.artifactId, receipt.revisionId, proposed.doc)
  await assert.rejects(execute(store, input, { ...owner, canvas }), error => error.code === 'revision-conflict')
})

test('AI single chart binds only the current HR data and computes analysis from the saved query', async t=>{
  const {singleChartTurn,makeSingleChart,describeChart,storage,post}=await harness(t)
  const {roster}=JSON.parse(await readFile(new URL('../skills/visual-echarts-data/assets/hr-fixture.json',import.meta.url),'utf8'))
  const rows=[...roster,roster[0]]
  const source={id:'roster',kind:'inline',name:'员工名册.csv',fields:Object.keys(rows[0]),rows}
  const slot={id:'main',x:12,y:12,width:876,height:386}
  const doc={id:'wb-'+crypto.randomUUID(),name:'制图',description:'',version:'1.0.0',updatedAt:'',
    theme:{mode:'light',density:'compact',accent:'#146048'},pages:[{id:'p',name:'A',layout:'grid',blocks:[],filters:[]}],
    studio:{kind:'chart',orientation:'landscape',width:900,height:410,slots:[slot]},
    dataSources:[source],interactions:[],dependencies:{}}
  const prompt='按部门统计在职人数，分析分布。'
  const plan={kind:'horizontal',title:'各部门在职人数',category:'部门',value:'工号',aggregate:'count',order:'desc'}
  const version=()=> '1.0.0'
  const result=makeSingleChart(doc,source,prompt,plan,version)
  assert.match(result.message,/合计 6 人.*销售部.*3 人.*50[.]0%/)
  assert.equal(doc.pages[0].blocks.length,0)
  assert.equal(result.block.props.orientation,'horizontal')
  assert.equal(result.block.binding.transforms[1].fn,'countDistinct')
  const work=result.doc
  assert.match(describeChart(work,result.block,'minimum').summary,/财务部最低，为 1 人.*销售部最高/)
  const trend=makeSingleChart(doc,{...source,fields:['月份','人数'],rows:[{月份:'02',人数:20},{月份:'01',人数:13}]},
    '展示趋势',{kind:'line',category:'月份',value:'人数',order:'asc',aggregate:'none',focus:'trend'},version)
  assert.match(trend.message,/01为 13，02为 20，增加 7/)
  const receipt=await post('project-save',{doc:work,reason:'single-chart'})
  assert.equal(receipt.ok,true,JSON.stringify(receipt.error))
  const saved=(await post('project-get',{id:work.id})).doc
  assert.equal(saved.studio.assistantNote,work.studio.assistantNote)
  assert.deepEqual(describeChart(saved,saved.pages[0].blocks[0]).q.rows.map(row=>row.__studio_metric),[3,2,1])
  const context={doc,pageId:'p',components:[{id:'chart.bar',version:'1.0.0'}]}
  const fallback=await singleChartTurn({get:()=>undefined},context,'test',prompt,[],storage,new AbortController().signal)
  assert.match(fallback.message,/本机人数统计规则.*\n\n.*\n\n.*合计 6 人/)
  assert.throws(()=>makeSingleChart(doc,source,prompt,{...plan,category:'错列'},version),/字段/)
  assert.throws(()=>makeSingleChart(doc,source,prompt,{...plan,kind:'sql'},version),/字段/)
  assert.throws(()=>makeSingleChart(doc,{...source,rows:[{部门:'测试',工号:'',任职状态:'在职'}]},prompt,plan,version),/空值/)
  const csv=Buffer.from('部门,工号,任职状态\n产品,01,在职\n产品,01,在职\n财务,02,离职')
  const ref={attachmentId:'current',name:'第二份人员表.csv',bytes:csv.length}
  const ctx={get:key=>key==='attachments'?{async *readFileStream(attachment){assert.equal(attachment,ref);yield csv}}:undefined}
  const replacement=await singleChartTurn(ctx,context,'test',prompt,[ref],storage,new AbortController().signal)
  assert.match(replacement.message,/合计 1 人/)
  assert.equal(replacement.doc.dataSources[0].name,ref.name)
  assert.equal((await singleChartTurn(ctx,context,'test',prompt,[ref,ref],storage,new AbortController().signal)).kind,'explain')
})

test('local tables are opt-in, immutable, scoped to storage and independent of enterprise reads', async t => {
  const {post} = await harness(t)
  const local = {origin:'local'}
  const name = '月末人数.csv'
  const {rows} = await post('project-data-import',{name,contents:Buffer.from('部门,人数\n研发,14').toString('base64')})
  assert.deepEqual((await post('tables-list',local)).tables,[])
  const save = values => post('local-table-keep',{name,rows:values})
  const first = (await save(rows)).table
  assert.equal(first.rowCount,1)
  assert.deepEqual((await save(rows)).table,first)
  const second = (await save([{部门:'研发',人数:15}])).table
  assert.notEqual(second.version, first.version)
  const list = (await post('tables-list',local)).tables
  assert.deepEqual(list,[second,first])
  assert.ok(list.every(entry=>!('rows' in entry) && !('payload' in entry)))
  assert.deepEqual((await post('tables-read',{...local,...first})).table.rows,rows)
  assert.equal((await post('tables-read',{origin:'enterprise',...first})).error.code,'zx-visual-workbench/table-unavailable')
  assert.equal((await post('tables-read',{...local,...first,version:second.version})).ok,false)
  assert.equal((await save([{constructor:'bad'}])).ok,false)
  assert.equal((await save(Array(5001).fill({人数:1}))).ok,false)
  const other = await harness(t)
  assert.deepEqual((await other.post('tables-list',local)).tables,[])
  assert.equal((await other.post('tables-read',{...local,...first})).ok,false)
  assert.equal((await post('local-table-remove',first)).ok,true)
  assert.equal((await post('tables-read',{...local,...first})).ok,false)
  assert.deepEqual((await post('tables-list',local)).tables,[second])
})

test('canvas imports CSV, validates JSON and rejects unsupported files without fetching', async t => {
  const { post } = await harness(t)
  const encoded = value => Buffer.from(value).toString('base64')
  const csv = await post('project-data-import', { name: '数字.csv', contents: encoded('部门,人数\r\n研发,3\r\n') })
  assert.equal(csv.ok, true)
  assert.deepEqual(csv.fields, ['部门', '人数'])
  assert.equal(Number(csv.rows[0].人数), 3)
  const invalid = await post('project-data-import', { name: '数字.json', contents: encoded('[{"":1}]') })
  assert.equal(invalid.error.code, 'zx-visual-workbench/invalid-data')
  const unsupported = await post('project-data-import', { name: '数字.exe', contents: encoded('hi') })
  assert.equal(unsupported.error.code, 'zx-visual-workbench/invalid-data')
})

test('session routes preserve ownership, historical reads, and the only successful concurrent save', async t => {
  const { store, post } = await harness(t)
  const { doc, receipt } = await makeChart(store)
  const wrong = await post('session-artifact-get', { ...receipt, sessionId: 'other-session' })
  assert.equal(wrong.error.code, 'zx-visual-workbench/not-found')
  const denied = await post('session-artifact-save', { ...receipt, sessionId: 'other-session', doc })
  assert.equal(denied.error.code, 'zx-visual-workbench/not-found')
  assert.equal((await post('project-get', { id: '..' })).error.code, 'zx-visual-workbench/bad-request')
  const saves = await Promise.all(['Edited A', 'Edited B'].map(name => post('session-artifact-save', { ...receipt, doc: { ...doc, name } })))
  assert.equal(saves.filter(result => result.ok).length, 1)
  assert.equal(saves.find(result => !result.ok).error.code, 'zx-visual-workbench/revision-conflict')
  assert.equal((await post('session-artifact-get', receipt)).doc.name, doc.name)
  const saved = saves.find(result => result.ok)
  const { artifacts } = await post('session-artifacts-list', { sessionId: receipt.sessionId })
  assert.deepEqual(artifacts, [saved.receipt])
  assert.equal((await post('session-artifact-get', { sessionId: receipt.sessionId, artifactId: receipt.artifactId })).doc.name, saved.doc.name)
})

test('the home project list excludes untouched seeds of removed templates and retains edited works', async t => {
  const { store, post } = await harness(t)
  const { doc } = await makeChart(store)
  const formerSeed = { ...doc, id: 'template-hr-retired-example' }
  assert.equal((await post('project-save', { doc: formerSeed, label: 'seeded from template' })).ok, true)
  assert.deepEqual((await post('projects-list', { excludeTemplateSeeds: true })).projects, [])
  assert.equal((await post('project-save', { doc: { ...formerSeed, name: 'edited work' }, label: 'builder save' })).ok, true)
  assert.deepEqual((await post('projects-list', { excludeTemplateSeeds: true })).projects.map(project => project.name), ['edited work'])
})

test('unusable templates stay out of the directory and preview leaves projects untouched', async t => {
  const { store, post } = await harness(t)
  const { doc } = await makeChart(store)
  const empty = { ...doc, pages: doc.pages.map(page => ({ ...page, blocks: [] })) }
  assert.equal((await post('template-save', { doc: empty, name: 'Empty', kind: 'workbench' })).ok, false)
  const invalid = { ...doc, pages: doc.pages.map(page => ({
    ...page, blocks: page.blocks.map(block => ({ ...block, componentId: 'chart.removed-component' })),
  })) }
  const legacy = (await post('template-save', { doc: invalid, name: 'Legacy', kind: 'workbench' })).template
  const valid = (await post('template-save', { doc, name: 'Available', kind: 'workbench' })).template
  const directory = await post('templates-list', {})
  assert.ok(directory.templates.some(item => item.id === valid.id))
  assert.ok(directory.templates.every(item => item.id !== legacy.id))
  assert.equal((await post('template-preview', { id: legacy.id })).ok, false)
  assert.equal((await post('template-preview', { id: valid.id })).doc.name, 'Available')
  assert.deepEqual((await post('projects-list', {})).projects, [])
})

test('template round trip retains composition and clears source data and attachment information', async t => {
  const { store, post } = await harness(t)
  const { doc } = await makeChart(store)
  doc.dataSources[0].provenance = { kind: 'attachment', attachmentId: 'opaque-ref', name: 'restricted.csv' }
  doc.pages[0].filters = [{ id: 'filter', label: 'dept', field: 'dept', options: ['Private team'], defaultValue: 'Private team' }]
  doc.pages[0].blocks[0].binding.transforms = [
    { op: 'filter', field: 'dept', equals: 'Private team' },
    { op: 'fill', field: 'dept', value: 'Private team' },
    { op: 'sort', field: 'dept', order: 'desc' },
  ]
  const { template } = await post('template-save', { doc, name: 'Reusable group', kind: 'group' })
  assert.equal(template.kind, 'group')
  const { template: pageTemplate } = await post('template-save', { doc, name: 'Reusable page', kind: 'workbench' })
  const gallery = await post('templates-list', { gallery: true })
  assert.deepEqual(gallery.templates.filter(item => item.id.startsWith('custom-')), [pageTemplate])
  assert.ok(!gallery.templates.some(item => item.id === template.id))
  const list = await post('templates-list', {})
  assert.deepEqual(list.templates.find(row => row.id === template.id), template)
  const seed = await post('templates-seed', { id: template.id })
  assert.deepEqual(seed.doc.pages[0].blocks[0].binding.mapping, doc.pages[0].blocks[0].binding.mapping)
  assert.deepEqual(seed.doc.pages[0].blocks[0].binding.transforms, [{ op: 'sort', field: 'dept', order: 'desc' }])
  assert.deepEqual(seed.doc.dataSources[0].rows, [])
  assert.equal(seed.doc.dataSources[0].provenance, undefined)
  assert.deepEqual(seed.doc.pages[0].filters[0].options, [])
  assert.equal(seed.doc.pages[0].filters[0].defaultValue, undefined)
  assert.doesNotMatch(JSON.stringify(seed), /Private team|restricted\.csv|opaque-ref/)
})

test('tool rejects another session’s attachment and invalid field mappings and stores authorized real rows', async t => {
  const { store, execute } = await harness(t)
  const input = { kind: 'chart', source: { attachmentId: 'actual.csv' }, charts: [{ componentId: 'dsh-context.donut', mapping: { category: 'dept', value: 'n' } }] }
  let reads = 0
  const bytes = Buffer.from('\uFEFFdept,n\r\n"Team, One",4\r\n"Team ""Two""",8\r\n')
  const read = async function* () { reads += 1; yield bytes }
  const exec = (belongs) => ({ sessionId: 'current-session', attachments: belongs ? [{ attachmentId: 'uploaded', name: 'actual.csv', bytes: bytes.length }] : [], read, signal: new AbortController().signal })
  await assert.rejects(execute(store, input, exec(false)), { code: 'attachment-not-found' })
  await assert.rejects(execute(store, { ...input, source: { attachmentId: 'C:/private/actual.csv' } }, exec(true)), { code: 'attachment-not-found' })
  assert.equal(reads, 0)
  await assert.rejects(execute(store, { ...input, charts: [{ ...input.charts[0], mapping: { category: 'dept', value: 'missing' } }] }, exec(true)), { code: 'invalid-fields' })
  const { doc, receipt } = await execute(store, input, exec(true))
  assert.equal(receipt.sessionId, 'current-session')
  assert.deepEqual(doc.dataSources[0].rows, [{ dept: 'Team, One', n: '4' }, { dept: 'Team "Two"', n: '8' }])
  assert.deepEqual(doc.dataSources[0].provenance, { kind: 'attachment', attachmentId: 'uploaded', name: 'actual.csv' })
  await assert.rejects(execute(store, { ...input, source: { artifactId: receipt.artifactId } }, { ...exec(false), sessionId: 'other-session' }), { code: 'not-found' })
})

test('same-session data can build and revise a linked group without changing the result card’s revision', async t => {
  const { store, execute, post } = await harness(t)
  const { receipt: original } = await makeChart(store)
  const input = { kind: 'group', title: 'Linked group', artifactId: original.artifactId, revisionId: original.revisionId,
    source: { artifactId: original.artifactId, revisionId: original.revisionId }, charts: [
      { componentId: 'dsh-context.donut', mapping: { category: 'dept', value: 'n' } },
      { componentId: 'ui.detail-list', mapping: { label: 'dept', detail: 'n' } },
    ] }
  const exec = { sessionId: original.sessionId, attachments: [], signal: new AbortController().signal }
  const { doc, receipt } = await execute(store, input, exec)
  assert.equal(receipt.artifactId, original.artifactId)
  assert.notEqual(receipt.revisionId, original.revisionId)
  assert.ok(doc.interactions.some(link => link.event === 'selection' && link.action.field === 'dept'))
  assert.equal(doc.dataSources[0].provenance.revisionId, original.revisionId)
  assert.equal((await post('session-artifact-get', original)).doc.pages[0].blocks.length, 1)
  await assert.rejects(execute(store, input, exec), { code: 'revision-conflict' })
  const recorded = await post('session-artifact-get', original)
  const edited = { ...recorded.doc, name: 'Edited historical draft' }
  const denied = await post('session-artifact-fork', { ...original, sessionId: 'other-session', doc: edited })
  assert.equal(denied.error.code, 'zx-visual-workbench/not-found')
  const fork = await post('session-artifact-fork', { ...original, doc: edited })
  assert.notEqual(fork.receipt.artifactId, original.artifactId)
  assert.equal(fork.receipt.sessionId, original.sessionId)
  assert.equal(fork.doc.name, edited.name)
  assert.equal((await post('session-artifact-get', receipt)).doc.name, 'Linked group')
})

test('authorized XLSX and employee workbench use named real tables and remove bundled sample values', async t => {
  const { store, execute } = await harness(t)
  const XLSX = await import(pathToFileURL(sheetjs))
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Unused'], ['No']]), 'Other')
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['姓名', '部门', '学历'], ['王同学', '研发', '硕士']]), 'Roster')
  const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })
  const exec = { sessionId: 'current-session', attachments: [{ attachmentId: 'employee-xlsx', name: 'current.xlsx', bytes: bytes.length }], read: async function* () { yield bytes }, signal: new AbortController().signal }
  const { doc } = await execute(store, { kind: 'employee', source: { attachmentId: 'employee-xlsx', sheet: 'Roster' }, employeeFields: { name: '姓名', dept: '部门', education: '学历' }, employeeTables: [{ sourceId: 'ds-ep-perf', source: { rows: [{ quarter: '2026Q3', score: 93, type: '个人绩效' }] } }] }, exec, employeeTemplate)
  assert.equal(doc.pages.length, employeeTemplate.pages.length)
  assert.equal(doc.dataSources.find(item => item.id === 'ds-ep-people').rows[0].name, '王同学')
  assert.equal(doc.dataSources.find(item => item.id === 'ds-ep-edu').rows[0].headcount, 1)
  assert.equal(doc.dataSources.find(item => item.id === 'ds-ep-perf').rows[0].score, 93)
  assert.doesNotMatch(JSON.stringify(doc), /林晓|模拟数据|数据平台部/)
})

test('employee list click distinguishes same-name employees and joins supplementary tables by employee ID', async t => {
  const { store, execute } = await harness(t)
  const owner = { sessionId: 'employee-owner', attachments: [], signal: new AbortController().signal }
  const input = {
    kind: 'employee', source: { rows: [{ name: '同名员工', empId: '001', dept: '甲' }, { name: '同名员工', empId: '002', dept: '乙' }] },
    employeeTables: [{ sourceId: 'ds-ep-perf', fields: { empId: '工号' }, source: { rows: [
      { 工号: '001', quarter: '2026Q3', score: 87 }, { 工号: '002', quarter: '2026Q3', score: 99 },
    ] } }],
  }
  const { doc } = await execute(store, input, owner, employeeTemplate)
  const blocks = doc.pages.flatMap(page => page.blocks)
  const list = blocks.find(block => block.id === 'ep-b7')
  const performance = blocks.find(block => block.binding.sourceId === 'ds-ep-perf')
  const action = doc.interactions.find(link => link.source === list.id && link.target === performance.id && link.event === 'click')?.action
  assert.equal(list.binding.mapping.label, 'name')
  assert.equal(action.valueFrom, 'detail')
  const first = doc.dataSources.find(source => source.id === 'ds-ep-people').rows[0]
  const selected = first[list.binding.mapping.detail]
  const linked = doc.dataSources.find(source => source.id === 'ds-ep-perf').rows.filter(row => row[action.field] === selected)
  assert.deepEqual(linked.map(row => row.score), [87])
  assert.ok(doc.interactions.some(link => link.source === list.id && link.target === 'ep-b1' && link.action.field === action.field))
  const namedOnly = [{ sourceId: 'ds-ep-perf', source: { rows: [{ name: '同名员工', quarter: '2026Q3', score: 87 }] } }]
  await assert.rejects(execute(store, { ...input, employeeTables: namedOnly }, owner, employeeTemplate), { code: 'invalid-fields' })
  const invalidId = [{ sourceId: 'ds-ep-perf', source: { rows: [{ empId: 'missing', quarter: '2026Q3', score: 87 }] } }]
  await assert.rejects(execute(store, { ...input, employeeTables: invalidId }, owner, employeeTemplate), { code: 'invalid-fields' })
})

test('DSH tool registry uses the execution Session attachment service and projects only replay coordinates', async t => {
  const { register, store, post, canvas } = await harness(t)
  const [{ Context, Service }, { default: SystemPrompt }, { default: Tools, validateJsonSchemaValue }, { MemorySessionDataService, createUnpublishedSession }] = await Promise.all([
    import(pathToFileURL(join(repository, 'vendor/cordis/lib/index.js'))),
    import(pathToFileURL(join(repository, 'packages/core/system-prompt/lib/index.js'))),
    import(pathToFileURL(toolsEntry)),
    import(pathToFileURL(join(repository, 'packages/test-support/agent-loop-testkit/lib/index.js'))),
  ])
  const ctx = new Context()
  const bytes = Buffer.from('team,n\ninput-only-value,31\n')
  const attachment = { attachmentId: `sha256:${'a'.repeat(64)}`, name: 'raw.csv', bytes: bytes.length }
  let seen
  class Attachments extends Service {
    constructor(scope) { super(scope, 'attachments') }
    async *readFileStream(file, signal) { signal.throwIfAborted(); seen = file; yield bytes }
  }
  try {
    await ctx.plugin(MemorySessionDataService)
    for (const name of ['session-projection']) {
      await ctx.plugin((await import(pathToFileURL(join(repository, 'packages/session', name, 'lib/index.js')))).default)
    }
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(await import(pathToFileURL(join(repository, 'packages/core/tool-registry-native/lib/index.js'))))
    await ctx.plugin(Tools)
    await ctx.plugin(Attachments)
    await ctx.plugin({ inject: ['tools'], apply: scope => register(scope, store.storage, { canvas }) })
    const generate = ctx.tools.get('visual_workbench')
    const browse = ctx.tools.get('visual_workbench_catalog')
    assert.ok(generate)
    assert.ok(browse)
    const catalogResult = await browse.execute({ query: 'donut', limit: 1 }, {})
    assert.equal(catalogResult.components[0].id, donut.id)
    assert.deepEqual(validateJsonSchemaValue(browse.output.schema, catalogResult, ''), [])
    const mixedQuery = await browse.execute({ query: '环形图 donut 占比', kind: donut.id, limit: 1 }, {})
    assert.equal(mixedQuery.components[0].id, donut.id)
    const draftChoices = await browse.execute({ query: '部门构成', purpose: 'composition', draft: true, role: 'main', limit: 2 }, {})
    assert.equal(draftChoices.components[0].componentId, donut.id)
    assert.deepEqual(draftChoices.components[0].fields.map(field => field.key), ['category', 'value'])
    assert.ok(draftChoices.components[0].description.zh && draftChoices.components[0].guidance.conditions.zh)
    assert.deepEqual(validateJsonSchemaValue(browse.output.schema, draftChoices, ''), [])
    const descriptive = await browse.execute({ draft: true, purpose: '部门构成', role: 'main', limit: 2 }, {})
    assert.deepEqual(descriptive, await browse.execute({ draft: true, query: '部门构成', role: 'main', limit: 2 }, {}))
    assert.equal(descriptive.components[0].componentId, donut.id)
    assert.equal((await browse.execute({ draft: true, purpose: '生成开发系统架构图' }, {})).total, 0)
    const summary = await browse.execute({ view: 'summary', query: '部门构成', limit: 1 }, {})
    assert.deepEqual(summary.components.map(item => item.componentId), [donut.id])
    assert.deepEqual(summary.components[0].requiredRoles, ['category', 'value'])
    assert.ok(summary.components[0].question.zh)
    assert.equal('guidance' in summary.components[0] || 'fields' in summary.components[0], false)
    const selection = [{ componentId: details.id }, { componentId: donut.id }, { componentId: donut.id },
      { componentId: donut.id, variant: 'invalid-variant' }, { componentId: 'unknown.component' }]
    const comparison = await browse.execute({ view: 'compare', selection }, {})
    assert.deepEqual(comparison.components.map(item => item.componentId), [details.id, donut.id])
    assert.deepEqual(comparison.unavailable, selection.slice(3))
    assert.ok(comparison.components[1].conditions.zh && comparison.components[1].limits.zh)
    assert.equal('events' in comparison.components[1], false)
    const configuration = await browse.execute({ view: 'configuration', selection: [{ componentId: donut.id }] }, {})
    assert.deepEqual(configuration.components.map(item => item.componentId), [donut.id])
    assert.deepEqual(configuration.components[0].fields.map(field => field.key), ['category', 'value'])
    assert.deepEqual(configuration.components[0].events, donut.events)
    for (const result of [summary, comparison, configuration]) {
      assert.deepEqual(validateJsonSchemaValue(browse.output.schema, result, ''), [])
    }
    await assert.rejects(browse.execute({ view: 'configuration' }, {}), { code: 'bad-request' })
    const session = await createUnpublishedSession(ctx, { id: 'runtime-owner' })
    session.append('user/message', { id: 'u-1', role: 'user', source: { kind: 'user' }, content: [{ type: 'file', attachment }] }, { surfaceOp: 'append' })
    const args = { kind: 'chart', source: { attachmentId: attachment.attachmentId }, charts: [{ componentId: donut.id, mapping: { category: 'team', value: 'n' } }], sessionId: 'untrusted-arg' }
    const value = await generate.execute(args, { agent: { session }, signal: new AbortController().signal })
    assert.deepEqual(validateJsonSchemaValue(generate.output.schema, value, ''), [])
    assert.deepEqual(seen, attachment)
    assert.equal(value.sessionId, session.id)
    assert.deepEqual(generate.output.presentationMeta(args, value), value)
    assert.doesNotMatch(JSON.stringify(value), /input-only-value|raw\.csv|sha256:/)
    const persisted = await post('session-artifact-get', value)
    assert.equal(persisted.doc.dataSources[0].rows[0].team, 'input-only-value')

    const doc = persisted.doc
    const page = doc.pages[0]
    const target = page.blocks[0]
    const clientId = 'editor'
    target.height = 363
    const { token } = await post('gallery-canvas-context', { ...value, pageId: page.id, selectedBlockIds: [target.id],
      snapshot: { doc, clientId, revision: 4 } })
    assert.ok(token)
    const scope = canvas.capture(session.id)
    assert.doesNotMatch(scope.summary, /input-only-value|raw\.csv|sha256:/)
    canvas.begin(scope, 4, '调整标题')
    const execute = actions => generate.execute({ kind: 'edit', artifactId: doc.id, revisionId: value.revisionId, pageId: page.id, actions },
      { agent: { session }, signal: AbortSignal.timeout(4000) })
    const title = { type: 'title', id: target.id, title: '调整后' }
    await assert.rejects(execute([title, { type: 'unknown', id: target.id }]))
    await assert.rejects(execute([title, { ...title, id: 'other' }]))
    const wait = post('canvas-result', { sessionId: session.id, token, clientId })
    const reply = await execute([title])
    assert.ok(reply.canvasMessage)
    assert.deepEqual(validateJsonSchemaValue(generate.output.schema, reply, ''), [])
    assert.deepEqual(generate.output.presentationMeta({}, reply), { sessionId: session.id, canvasMessage: reply.canvasMessage })
    assert.deepEqual(await execute([title]), reply)
    const { result } = await wait
    assert.equal(result.revision, 4)
    assert.equal(result.doc.pages[0].blocks[0].title, title.title)
    assert.equal(result.doc.pages[0].blocks[0].height, target.height)
    assert.equal(result.preview, false)
    assert.equal((await post('canvas-result', { sessionId: session.id, token, clientId })).result.requestId, result.requestId)
    assert.equal((await post('canvas-result', { sessionId: 'wrong', token, clientId })).ok, false)
    assert.notEqual((await post('session-artifact-get', value)).doc.pages[0].blocks[0].title, title.title)
    canvas.end(session.id, 4)
    const next = await post('gallery-canvas-context', { ...value, pageId: page.id, selectedBlockIds: [target.id],
      snapshot: { doc, clientId, revision: 5 } })
    assert.notEqual(next.token, token)
    canvas.begin(canvas.capture(session.id), 5, '调整标题')
    await store.storage.save(session.id, doc.id, value.revisionId, doc)
    await assert.rejects(execute([title]), /保存版本已变化/)
    canvas.end(session.id, 5)
    await post('canvas-release', { sessionId: session.id, clientId })
    assert.equal(canvas.capture(session.id), undefined)
  } finally {
    await ctx.fiber.dispose()
  }
})

test('project and gallery transient scopes reject stale results but keep the selection frozen when sent', async t => {
  const { post, store, canvas } = await harness(t)
  const { doc, receipt } = await makeChart(store)
  const page = doc.pages[0]
  const block = page.blocks[0]
  page.blocks.push({ ...block, id: 'other' })
  const clientId = 'editor'
  for (const project of [false, true]) {
    const sessionId = project ? 'local-chat' : receipt.sessionId
    const write = async (id, revision) => {
      const snapshot = { doc: { ...doc, id: project ? 'local' : doc.id }, clientId, revision }
      const context = { pageId: page.id, selectedBlockIds: [id] }
      return project
        ? post('project-conversation-context', { sessionId, projectId: 'local', snapshot, context })
        : post('gallery-canvas-context', { ...receipt, ...context, snapshot })
    }
    const { token } = await write(block.id, 1)
    assert.ok(token)
    const original = canvas.capture(sessionId)
    canvas.begin(original, 0, '请用当前工作台已导入的数据源生成部门占比。')
    assert.equal(canvas.turn(sessionId).createFromProject, project)
    canvas.end(sessionId, 0)
    assert.equal((await write('other', 1)).token, token)
    canvas.begin(original, 1, '调整标题')
    const turn = canvas.turn(sessionId)
    assert.equal(turn.createFromProject, false)
    assert.deepEqual(canvas.context(turn, []).selectedIds, [block.id])
    const next = await write('other', 2)
    assert.notEqual(next.token, token)
    assert.throws(() => canvas.context(turn, []), { code: 'conflict' })
    assert.equal((await post('canvas-result', { sessionId, clientId, token })).ok, false)
    assert.equal(canvas.release(sessionId, 'old-editor'), false)
    assert.equal(canvas.release(sessionId, clientId), true)
    canvas.end(sessionId, 1)
  }
})

test('versioned datasets round trip independently and never leak into templates', async t => {
  const { post, store } = await harness(t)
  const { doc } = await makeChart(store)
  const meta = { datasetId: 'staff', version: 'v1', grain: 'department', status: 'ready' }
  doc.dataSources[0].dataset = meta
  const binding = doc.pages[0].blocks[0].binding
  Object.assign(binding, { datasetId: 'staff', version: 'v1' })
  binding.transforms.push({ op: 'ratioOfSums', numerator: 'n', denominator: 'n', as: 'ratio', groupField: 'dept' })
  assert.equal((await post('project-save', { doc })).ok, true)
  const other = await store.storage.create('other', doc)
  doc.dataSources[0].rows[0].n = 10
  assert.equal((await post('project-save', { doc })).error.code, 'zx-visual-workbench/dataset-version-conflict')
  await assert.rejects(store.storage.save('other', other.receipt.artifactId, other.receipt.revisionId, doc), { code: 'dataset-version-conflict' })
  meta.version = binding.version = 'v2'
  assert.equal((await post('project-save', { doc })).ok, true)
  assert.equal((await post('project-get', { id: doc.id })).doc.dataSources[0].dataset.version, 'v2')
  const independent = store.storage.get('other', other.receipt.artifactId).doc
  assert.equal(independent.dataSources[0].rows[0].n, 14)
  assert.equal(independent.dataSources[0].dataset.version, 'v1')
  const { template } = await post('template-save', { doc, name: 'Copy', kind: 'group' })
  const seed = (await post('templates-seed', { id: template.id })).doc
  assert.equal(seed.dataSources[0].dataset, undefined)
  assert.equal(seed.pages[0].blocks[0].binding.version, undefined)
  assert.equal(seed.pages[0].blocks[0].binding.datasetId, undefined)
  assert.deepEqual(seed.pages[0].blocks[0].binding.transforms, binding.transforms)
  binding.transforms[0].op = 'unsupported'
  assert.equal((await post('project-save', { doc })).ok, false)
  await assert.rejects(store.storage.create('other', doc), { code: 'invalid-document' })
})

async function makeChart(store) {
  const input = { kind: 'chart', title: 'One chart', source: { rows: [{ dept: 'Private team', n: 14 }], inputName: 'Prompt data' }, charts: [{ componentId: 'dsh-context.donut', mapping: { category: 'dept', value: 'n' } }] }
  return store.execute(store.storage, input, { sessionId: 'current-session', attachments: [], signal: new AbortController().signal })
}

async function harness(t, definitions = [donut, details]) {
  const temporary = await mkdtemp(join(tmpdir(), 'visual-workbench-test-'))
  t.after(async () => { await rm(temporary, { recursive: true, force: true }) })
  const root = resolve(import.meta.dirname, '..')
  const bundle = join(temporary, 'host.mjs')
  const assets = join(temporary, 'assets')
  await mkdir(assets)
  await writeFile(join(assets, 'component-catalog.json'), JSON.stringify([donut, details].map(component => ({
    description: component.name,
    suggestedMapping: {},
    ...component,
  }))))
  await esbuild.build({ stdin: {
    contents: `export * from './src/host/routes'; export * from './src/host/storage'; export * from './src/host/projects'; export * from './src/host/session-artifacts'; export * from './src/host/session-workbench'; export * from './src/host/session-tools'; export * from './src/host/canvas-sessions'; export * from './src/shared/singleChart'; export * from './src/host/singleChartAgent';`,
    resolveDir: root,
  }, outfile: bundle, bundle: true, format: 'esm', platform: 'node', alias: { xlsx: sheetjs }, plugins: [{
    name: 'workspace-tools',
    setup(build) {
      build.onResolve({ filter: /^@deepseek-ai\/dsh-(tools|llm)$/ }, ({ path }) => ({
        path: pathToFileURL(path === '@deepseek-ai/dsh-tools' ? toolsEntry : llmEntry).href,
        external: true,
      }))
    },
  }] })
  const { CanvasSessions, storageRootOf, ProjectStore, SessionArtifactStore, executeVisualWorkbench, mountRoutes, registerVisualWorkbenchTools } = await import(pathToFileURL(bundle))
  const storage = storageRootOf(join(temporary, 'storage'))
  const limits = { maxDocumentBytes: 128 * 1024, maxRevisions: 10 }
  const sessions = new SessionArtifactStore(storage, limits)
  const routes = new Map()
  const canvas = new CanvasSessions()
  const scopes = new Map()
  const projectConversations = { canvas, async findBySession() {}, async setContext(id, sessionId) {
    if (id !== 'local' || sessionId !== 'local-chat') throw new Error('unexpected project')
  } }
  const galleryWorkspace = {
    async containsSession() { return true },
    async setCanvas(id, context) { if (context) scopes.set(id, context); else scopes.delete(id) },
    canvasFor(id) { return scopes.get(id) },
  }
  assert.equal(mountRoutes({ effect: effect => effect() }, { fetch: { register(route) { routes.set(route.path, route.fetch); return () => {} } } }, { store: new ProjectStore(storage, limits), sessions, storage, projectConversations, galleryWorkspace, templates: () => [employeeTemplate], componentIds: async () => new Set([donut.id, details.id]) }), true)
  const execute = (store, input, owner, employee) => executeVisualWorkbench(store, input, owner, employee, definitions)
  return {
    ...await import(pathToFileURL(bundle)), storage:sessions, storageRoot: storage.root, canvas, scopes,
    createStore: () => new SessionArtifactStore(storage, limits),
    store: { storage: sessions, execute },
    execute: (store, ...args) => execute(store.storage, ...args),
    register: registerVisualWorkbenchTools,
    async post(route, body) {
      const path = `/api/zx-visual-workbench/${route}`
      const reply = await routes.get(path)(new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body) }))
      return reply.json()
    },
  }
}
