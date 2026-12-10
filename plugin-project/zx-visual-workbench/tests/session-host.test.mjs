import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const repository = resolve(import.meta.dirname, '../../..')
const require = createRequire(import.meta.url)
const esbuild = require(join(repository, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const sheetjs = join(repository, 'node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs')
const toolsEntry = join(repository, 'packages/core/tools/lib/index.js')
const llmEntry = join(repository, 'packages/llm/llm/lib/index.js')
const employeeTemplate = JSON.parse(await readFile(new URL('../src/assets/templates/template-employee-profile.json', import.meta.url), 'utf8'))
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

test('a selected template yields an editable draft in the same layout and with pending sources', async t => {
  const { store, execute } = await harness(t)
  const { doc: sourceDoc } = await makeChart(store)
  const template = {
    ...sourceDoc, id: 'template-hr-recruiting-funnel', name: '招聘',
    dataSources: sourceDoc.dataSources.map(source => ({ ...source, classification: 'pending', rows: [] })),
  }
  const owner = { sessionId: 'template-owner', attachments: [], signal: new AbortController().signal, creationTemplate: template }
  const { doc } = await execute(store, { kind: 'draft' }, owner)
  assert.equal(doc.templateId, template.id)
  assert.equal(doc.name, template.name)
  assert.deepEqual(doc.pages, template.pages)
  assert.deepEqual(doc.dataSources, template.dataSources)
  await assert.rejects(execute(store, { kind: 'chart' }, owner), error => error.code === 'bad-request')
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
  await assert.rejects(execute(store, { ...input, edits: [{ blockId: doc.pages[0].blocks[1].id, width: 300 }] },
    { ...owner, canvas }), error => error.code === 'bad-request')
  await assert.rejects(execute(store, { ...input, edits: [{ blockId: target.id, componentId: 'ui.detail-list' }] },
    { ...owner, canvas }), error => error.code === 'bad-request')
  await assert.rejects(execute(store, { ...input, revisionId: 'other-revision' },
    { ...owner, canvas }), error => error.code === 'conflict')
  store.storage.save(owner.sessionId, receipt.artifactId, receipt.revisionId, proposed.doc)
  await assert.rejects(execute(store, input, { ...owner, canvas }), error => error.code === 'revision-conflict')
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
  const { register, store, post } = await harness(t)
  const [{ Context, Service }, { default: SystemPrompt }, { default: Tools, validateJsonSchemaValue }, { Session }] = await Promise.all([
    import(pathToFileURL(join(repository, 'vendor/cordis/lib/index.js'))),
    import(pathToFileURL(join(repository, 'packages/core/system-prompt/lib/index.js'))),
    import(pathToFileURL(toolsEntry)),
    import(pathToFileURL(join(repository, 'packages/core/session/lib/index.js'))),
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
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(Tools)
    await ctx.plugin(Attachments)
    await ctx.plugin({ inject: ['tools'], apply: scope => register(scope, store.storage) })
    const generate = ctx.tools.get('visual_workbench')
    const browse = ctx.tools.get('visual_workbench_catalog')
    assert.ok(generate)
    assert.ok(browse)
    const catalogResult = await browse.execute({ query: 'donut', limit: 1 }, {})
    assert.equal(catalogResult.components[0].id, donut.id)
    assert.deepEqual(validateJsonSchemaValue(browse.output.schema, catalogResult, ''), [])
    const session = Session.create('runtime-owner')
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
  } finally {
    await ctx.fiber.dispose()
  }
})

async function makeChart(store) {
  const input = { kind: 'chart', title: 'One chart', source: { rows: [{ dept: 'Private team', n: 14 }], inputName: 'Prompt data' }, charts: [{ componentId: 'dsh-context.donut', mapping: { category: 'dept', value: 'n' } }] }
  return store.execute(store.storage, input, { sessionId: 'current-session', attachments: [], signal: new AbortController().signal })
}

async function harness(t) {
  const temporary = await mkdtemp(join(tmpdir(), 'visual-workbench-test-'))
  let close
  t.after(async () => {
    close?.()
    await rm(temporary, { recursive: true, force: true })
  })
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
    contents: `export * from './src/host/routes'; export * from './src/host/storage'; export * from './src/host/projects'; export * from './src/host/session-artifacts'; export * from './src/host/session-workbench'; export * from './src/host/session-tools';`,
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
  const { storageRootOf, ProjectStore, SessionArtifactStore, executeVisualWorkbench, mountRoutes, registerVisualWorkbenchTools } = await import(pathToFileURL(bundle))
  const storage = storageRootOf(join(temporary, 'storage'))
  const limits = { maxDocumentBytes: 128 * 1024, maxRevisions: 10 }
  const sessions = new SessionArtifactStore(storage, limits)
  close = () => sessions.close()
  const routes = new Map()
  assert.equal(mountRoutes({ effect: effect => effect() }, { fetch: { register(route) { routes.set(route.path, route.fetch); return () => {} } } }, { store: new ProjectStore(storage, limits), sessions, storage, templates: () => [employeeTemplate], componentIds: async () => new Set([donut.id, details.id]) }), true)
  const execute = (store, input, owner, employee) => executeVisualWorkbench(store, input, owner, employee, [donut, details])
  return {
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
