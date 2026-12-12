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

test('the public catalog contains only the new starters, isolated from data tools', async t => {
  const { api } = await harness(t)
  const templates = await api.loadBundledTemplates()
  assert.equal(templates.length, 8)
  assert.ok(templates.every(doc => ![PERSONAL, ORGANIZATION, COMPOSITION, 'template-employee-profile', 'template-org-profile', 'template-rd-project', 'template-meeting'].includes(doc.id)))
  assert.deepEqual(api.businessLayouts.map(doc => doc.id), [PERSONAL, ORGANIZATION, COMPOSITION])
  for (const doc of api.businessLayouts) {
    assert.ok(doc.dataSources.every(source => source.rows.length === 0 && source.fields.length > 0))
  }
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
    await rm(temporary, { recursive: true, force: true })
  })
  const output = join(temporary, 'host.mjs')
  await cp(join(root, 'src/assets/templates'), join(temporary, 'assets/templates'), { recursive: true })
  await esbuild.build({ stdin: {
    contents: `export * from './src/host/storage'; export * from './src/host/session-artifacts'; export * from './src/host/session-workbench'; export * from './src/host/templates'; export * from './src/shared/transforms'; export * from './src/shared/draftExamples'; export * from './src/shared/galleryTemplates'; export * from './src/client/runtime/eventBus';`,
    resolveDir: root,
  }, outfile: output, bundle: true, format: 'esm', platform: 'node', alias: { xlsx: sheetjs } })
  const api = await import(pathToFileURL(output))
  store = new api.SessionArtifactStore(api.storageRootOf(join(temporary, 'storage')), { maxDocumentBytes: 128 * 1024, maxRevisions: 10 })
  const owner = { sessionId: 'test-business-templates', attachments: [], signal: new AbortController().signal }
  return { api, store, owner, execute: input => api.executeVisualWorkbench(store, { kind: 'template', ...input }, owner) }
}

test('all starter pages persist as unbound drafts with valid and reusable examples', async t => {
  const { api, store, owner } = await harness(t)
  const catalog = JSON.parse(await readFile(join(root, 'dist/assets/component-catalog.json'), 'utf8'))
  const starters = await api.loadBundledTemplates()
  assert.deepEqual(starters.map(doc => doc.id).sort(), Object.keys(api.starterCategories).sort())
  for (const template of starters) {
    const result = await api.executeVisualWorkbench(store, { kind: 'draft' },
      { ...owner, galleryDraft: true, creationTemplate: template }, undefined, catalog)
    const saved = store.get(owner.sessionId, result.receipt.artifactId, result.receipt.revisionId).doc
    assert.equal(saved.templateId, template.id)
    assert.equal(saved.pages.length, template.pages.length)
    assert.ok(saved.dataSources.every(source => source.rows.length === 0 && source.classification === 'pending'))
    for (const page of saved.pages) {
      for (const block of page.blocks) {
        const def = catalog.find(component => component.id === block.componentId)
        assert.ok(def && block.binding.pending, block.id)
        assert.deepEqual(api.validateDraftExample(block.draftExample, def.fields, def.id), block.draftExample, block.id)
        assert.ok(block.draftExample?.rows.length, block.id)
        assert.deepEqual(block.draftExample, template.pages.find(p => p.id === page.id).blocks.find(b => b.id === block.id).draftExample)
      }
    }
  }
  const blocks = id => starters.find(doc => doc.id === 'template-' + id).pages[0].blocks
  const [start, end, rate, funnel, losses] = blocks('conversion').map(b => b.draftExample.rows.map(r => r.数值))
  assert.equal(start[0], funnel[0])
  assert.equal(end[0], funnel.at(-1))
  assert.equal(rate[0], end[0] * 100 / start[0])
  assert.deepEqual(losses, funnel.slice(1).map((n, i) => funnel[i] - n))
  const [trend, deltas, total] = blocks('trend')
  assert.equal(trend.props.mode, 'multi')
  const values = trend.draftExample.rows
  assert.deepEqual([...new Set(values.map(item => item.系列))], ['今年', '去年'])
  const diff = deltas.draftExample.rows.map(item => item.数值)
  assert.deepEqual(diff, values.filter((_, i) => i % 2 === 0).map((item, i) => item.数量 - values[i * 2 + 1].数量))
  assert.equal(total.draftExample.rows[0].数值, diff.reduce((a, b) => a + b))
})
