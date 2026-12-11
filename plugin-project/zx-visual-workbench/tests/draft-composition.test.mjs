import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
const store = resolve(root, '../../node_modules/.pnpm')
const esbuild = require(join(store, 'esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const work = await mkdtemp(join(tmpdir(), 'zx-draft-composition-'))

let source
try {
  const bundle = join(work, 'draft.cjs')
  await esbuild.build({
    stdin: { contents: `
      export * from './src/shared/draftComponentGuidance.ts'
      export * from './src/shared/draftPlans.ts'
      export * from './src/host/draft-layout.ts'
      export { registry } from './src/client/registry/index.ts'
      export { draftComponentVariants, filterGalleryComponents } from './src/client/app/galleryComponentCatalog.ts'
    `, resolveDir: root },
    outfile: bundle, platform: 'node', format: 'cjs', bundle: true, jsx: 'automatic',
    alias: { react: join(store, 'react@18.3.1/node_modules/react') },
  })
  source = require(bundle)
} finally {
  await rm(work, { recursive: true, force: true })
}

const { DRAFT_PLANS, draftComponentVariants, filterGalleryComponents, getDraftComponentGuidance, hasDraftComponentGuidance, inferDraftPlanId,
  layoutDraftBlocks, rankDraftComponentChoices, registry } = source

test('the registered component and gallery variant sets have readable selection guidance', () => {
  for (const component of registry.all()) {
    assert.ok(hasDraftComponentGuidance(component.id), component.id)
    const guide = getDraftComponentGuidance(component.id)
    for (const text of [guide.question, guide.conditions, guide.example, guide.limits]) {
      assert.ok(text.zh && text.en, component.id)
    }
    for (const id of guide.alternatives) {
      assert.ok(registry.get(id), `${component.id}: ${id}`)
      assert.notEqual(component.id, id)
    }
    assert.ok(guide.roles.length > 0 && guide.geometry.minColumns <= 12, component.id)
  }
  for (const entry of filterGalleryComponents('charts', 'purpose', '图').flatMap(group => group.components)) {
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

test('space and purpose filter the registered candidate set', () => {
  const definitions = registry.all().map(component => ({ ...component, draftVariants: draftComponentVariants(component.id) }))
  assert.equal(rankDraftComponentChoices({ purpose: 'correlation', role: 'main' }, definitions)[0].componentId, 'chart.scatter')
  assert.equal(rankDraftComponentChoices({ query: '横向柱状图' }, definitions)[0].props.orientation, 'horizontal')
  assert.ok(rankDraftComponentChoices({ purpose: 'details', availableColumns: 5 }, definitions)
    .every(choice => choice.guidance.geometry.minColumns <= 5))
  assert.ok(!rankDraftComponentChoices({ purpose: 'details', availableColumns: 5 }, definitions)
    .some(choice => choice.componentId === 'ui.pivot-table'))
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
