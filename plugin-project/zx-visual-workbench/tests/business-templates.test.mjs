import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const repository = resolve(root, '../..')
const require = createRequire(import.meta.url)
const esbuild = require(join(repository, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const sheetjs = join(repository, 'node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs')

const PERSONAL = 'template-employee-personal-profile'
const ORGANIZATION = 'template-organization-personnel-structure'
const COMPOSITION = 'template-composition-analysis'
const roster = [
  { 编号: '001', 姓名: '同名', 部门: '研发', 学历: '本科' },
  { 编号: '002', 姓名: '同名', 部门: '运营', 学历: '硕士' },
  { 编号: '003', 姓名: '另一人', 部门: '研发', 学历: '硕士' },
]
const rosterFields = { empId: '编号', name: '姓名', dept: '部门', education: '学历' }

test('bundled business templates coexist with legacy templates and keep sample data apart', async t => {
  const { api } = await harness(t)
  const templates = await api.loadBundledTemplates()
  for (const id of ['template-employee-profile', 'template-org-profile', PERSONAL, ORGANIZATION, COMPOSITION]) {
    assert.ok(templates.some(template => template.id === id), id)
  }
  for (const doc of templates.filter(template => [PERSONAL, ORGANIZATION, COMPOSITION].includes(template.id))) {
    assert.ok(doc.dataSources.every(source => source.rows.length === 0 && source.fields.length > 0))
  }
  assert.equal(api.bundledTemplateKind(COMPOSITION), 'group')
  assert.equal(api.bundledTemplateKind(PERSONAL), 'workbench')
})

test('retired standalone HR templates are absent and the two portraits remain available', async t => {
  const { api } = await harness(t)
  const templates = await api.loadBundledTemplates()
  assert.ok(templates.every(doc => !doc.id.startsWith('template-hr-')))
  assert.equal(templates.find(doc => doc.id === ORGANIZATION).name, '组织画像')
  assert.equal(templates.find(doc => doc.id === PERSONAL).name, '人员画像')
})

test('the supplied demo files can be bound explicitly through the business template tool', async t => {
  const { execute } = await harness(t)
  const example = async name => ({ rows: JSON.parse(await readFile(join(root, 'src/assets/templates/examples', `${name}.json`), 'utf8')) })
  const personnel = await example('personnel-roster')
  const { doc: organization } = await execute({ templateId: ORGANIZATION, source: personnel })
  assert.equal(organization.dataSources[0].rows.length, 4)
  const { doc: personal } = await execute({ templateId: PERSONAL, employeeId: 'DEMO-001', source: personnel,
    employeeTables: [
      { sourceId: 'ds-personal-performance', source: await example('personal-performance') },
      { sourceId: 'ds-personal-evidence', source: await example('personal-evidence') },
    ],
  })
  assert.deepEqual(personal.dataSources.map(source => source.rows.length), [1, 3, 2])
  const { doc: composition } = await execute({ templateId: COMPOSITION, source: await example('composition-input') })
  assert.equal(composition.dataSources[0].rows.length, 4)
})

test('personal template binds same-name employees and supplemental panels by unique employee ID', async t => {
  const { api, execute } = await harness(t)
  const input = {
    templateId: PERSONAL, source: { rows: roster }, fields: rosterFields,
    employeeTables: [{ sourceId: 'ds-personal-performance', fields: { empId: '工号' }, source: { rows: [
      { 工号: '001', quarter: '2026Q1', score: 91 }, { 工号: '001', quarter: '2026Q2', score: 93 },
      { 工号: '002', quarter: '2026Q1', score: 67 },
    ] } }],
  }
  await assert.rejects(execute(input), { code: 'invalid-fields' })
  const { doc } = await execute({ ...input, employeeId: '001' })
  assert.equal(doc.templateId, PERSONAL)
  const profile = doc.dataSources.find(source => source.id === 'ds-personal-profile')
  assert.deepEqual(profile.rows.map(row => [row.empId, row.dept]), [['001', '研发']])
  const performance = doc.dataSources.find(source => source.id === 'ds-personal-performance')
  assert.deepEqual(performance.rows.map(row => row.score), [91, 93])
  assert.equal(doc.dataSources.find(source => source.id === 'ds-personal-evidence').rows.length, 0)
  const link = doc.interactions.find(item => item.event === 'selection')
  const result = api.routeEvent({ sourceId: link.source, type: 'selection', payload: { category: '2026Q2' } }, doc.interactions)
  assert.deepEqual(api.bindRows(performance.rows, {}, [], result.filters[link.target]).rows.map(row => row.score), [93])
  await assert.rejects(execute({ ...input, employeeId: 'unknown' }), { code: 'invalid-fields' })
  await assert.rejects(execute({ ...input, employeeId: '001', source: { rows: [roster[0], roster[0]] } }), { code: 'invalid-fields' })
  await assert.rejects(execute({ ...input, employeeId: '001', employeeTables: [{ sourceId: 'ds-personal-performance', source: { rows: [{ name: '同名', quarter: '2026Q1', score: 91 }] } }] }), { code: 'invalid-fields' })
})

test('organization structure aggregates a roster and links both dimensions to the personnel list', async t => {
  const { api, execute } = await harness(t)
  const input = { templateId: ORGANIZATION, source: { rows: roster }, fields: rosterFields }
  const { doc } = await execute(input)
  const source = doc.dataSources[0]
  const blocks = doc.pages[0].blocks
  const department = blocks.find(block => block.binding.mapping.category === 'dept')
  const education = blocks.find(block => block.binding.mapping.category === 'education')
  assert.deepEqual(api.bindRows(source.rows, department.binding.mapping, department.binding.transforms).rows, [{ dept: '研发', empId: 2 }, { dept: '运营', empId: 1 }])
  const link = doc.interactions.find(item => item.event === 'selection' && item.source === education.id)
  const result = api.routeEvent({ sourceId: education.id, type: 'selection', payload: { category: '硕士' } }, doc.interactions)
  assert.deepEqual(api.bindRows(source.rows, {}, [], result.filters[link.target]).rows.map(row => row.empId), ['002', '003'])
  await assert.rejects(execute({ ...input, fields: { ...rosterFields, dept: '不存在' } }), { code: 'invalid-fields' })
})

test('composition can be rebound to real columns and links selection and hover to details', async t => {
  const { api, execute } = await harness(t)
  const input = {
    templateId: COMPOSITION, fields: { category: '分组', value: '数量', label: '明细名' },
    source: { rows: [{ 分组: '一类', 数量: '4.5', 明细名: '首项' }, { 分组: '二类', 数量: 10, 明细名: '次项' }] },
  }
  const { doc } = await execute(input)
  const [donut, details] = doc.pages[0].blocks
  assert.deepEqual([donut.componentId, details.componentId], ['dsh-context.donut', 'ui.detail-list'])
  const rows = doc.dataSources[0].rows
  assert.deepEqual(rows.map(row => [row.category, row.value, row.label, row.detail]), [['一类', 4.5, '首项', 4.5], ['二类', 10, '次项', 10]])
  const result = api.routeEvent({ sourceId: donut.id, type: 'selection', payload: { category: '二类' } }, doc.interactions)
  assert.deepEqual(api.bindRows(rows, details.binding.mapping, [], result.filters[details.id]).rows.map(row => row.label), ['次项'])
  const filterStore = new api.FilterStore()
  filterStore.apply(result)
  filterStore.apply(api.routeEvent({ sourceId: donut.id, type: 'hover', payload: { category: '一类' } }, doc.interactions))
  assert.deepEqual(filterStore.of(details.id), { category: '一类', __hoverSelection: '一类' })
  filterStore.apply(api.routeEvent({ sourceId: donut.id, type: 'hover', payload: { category: null } }, doc.interactions))
  assert.deepEqual(filterStore.of(details.id), { category: '二类' })
  await assert.rejects(execute({ ...input, source: { rows: [{ 分组: '一类', 数量: -2, 明细名: '坏值' }] } }), { code: 'invalid-fields' })
})

async function harness(t) {
  const temporary = await mkdtemp(join(tmpdir(), 'visual-workbench-business-'))
  let store
  t.after(async () => {
    store?.close()
    await rm(temporary, { recursive: true, force: true })
  })
  const output = join(temporary, 'host.mjs')
  await cp(join(root, 'src/assets/templates'), join(temporary, 'assets/templates'), { recursive: true })
  await esbuild.build({ stdin: {
    contents: `export * from './src/host/storage'; export * from './src/host/session-artifacts'; export * from './src/host/session-workbench'; export * from './src/host/templates'; export * from './src/shared/transforms'; export * from './src/client/runtime/eventBus';`,
    resolveDir: root,
  }, outfile: output, bundle: true, format: 'esm', platform: 'node', alias: { xlsx: sheetjs } })
  const api = await import(pathToFileURL(output))
  store = new api.SessionArtifactStore(api.storageRootOf(join(temporary, 'storage')), { maxDocumentBytes: 128 * 1024, maxRevisions: 10 })
  const owner = { sessionId: 'test-business-templates', attachments: [], signal: new AbortController().signal }
  return { api, execute: input => api.executeVisualWorkbench(store, { kind: 'template', ...input }, owner) }
}
