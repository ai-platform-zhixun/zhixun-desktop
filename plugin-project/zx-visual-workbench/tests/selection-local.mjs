import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { checkBusinessDrafts } from './selection-checks.mjs'
import { cases } from './selection-cases.mjs'

const accepted = {
  rank: ['chart.bar', 'ui.rank-list'], trend: ['chart.line', 'chart.combo'],
  share: ['chart.pie', 'dsh-context.donut', 'chart.treemap', 'dsh-context.stacked-bar'],
  table: ['ui.table', 'ui.sortable-table', 'ui.detail-list'], scatter: ['chart.scatter'],
  box: ['chart.boxplot'], hist: ['chart.histogram'], funnel: ['chart.funnel'],
  metric: ['ui.metric-card', 'ui.number-display'], text: ['ui.text-block', 'ui.annotation'],
  flow: ['process.flow-chart'], map: ['chart.map'], org: ['process.org-tree', 'chart.tree'],
  gantt: ['process.gantt'], graph: ['chart.graph', 'process.relation-network', 'process.collaboration-graph'],
  sankey: ['chart.sankey'],
}

function calculate({ expected, values }, source) {
  const [groupBy, value, denominator] = expected.split(' ')
  const method = denominator ? 'ratio' : values[2] ?? 'sum'
  const rows = [0, 1].map(i => ({ [groupBy]: '甲', [value]: values[denominator ? i * 2 : i],
    ...(denominator ? { [denominator]: values[i * 2 + 1] } : {}) }))
  const answer = denominator ? (values[0] + values[2]) / (values[1] + values[3])
    : (values[0] + values[1]) / (method === 'average' ? 2 : 1)
  try {
    const output = source.aggregateDraftRows(rows, { groupBy, value, denominator, method, output: '结果' }, expected)
    return output.length === 1 && output[0].结果 === answer
  } catch (error) {
    if (!Number.isFinite(answer) && /分母/u.test(error.message)) return true
    throw error
  }
}

async function edit(item, { source, catalog, artifacts }) {
  const owner = { galleryDraft: true, sessionId: item.id, attachments: [], signal: AbortSignal.timeout(5000) }
  const run = (args, opts) => source.executeVisualWorkbench(artifacts, { kind: 'draft', ...args }, { ...owner, ...opts }, undefined, catalog)
  const before = await run({ charts: [{ componentId: 'chart.bar' }, { componentId: 'chart.line' }] })
  const page = before.doc.pages[0]
  if (page.blocks[0].x >= page.blocks[1].x) throw Error('Requires side-by-side cards')
  try {
    const result = await run({ ...before.receipt, pageId: page.id }, { draftRequirements: item.prompt })
    const [target, sibling] = result.doc.pages[0].blocks
    return result.receipt.artifactId === before.receipt.artifactId && result.receipt.revisionId !== before.receipt.revisionId
      && isDeepStrictEqual(sibling, page.blocks[1]) && isDeepStrictEqual(target, { ...page.blocks[0], title: item.expected })
  } catch (error) {
    if (error.code !== 'bad-request') throw error
    return false
  }
}

export async function compareLocal(runtime) {
  const { source, catalog } = runtime
  assert.equal(new Set(cases.map(c => c.id)).size, 60)
  const components = catalog.filter(c => source.allowsWorkbenchComponent(c.id))
  for (const query of ['要国内各省放映场次地图和放映场次按月走势', '放映场次按月走势和国内各省放映场次地图']) {
    const first = source.businessCandidates({ query }, components).slice(0, 2)
    assert.deepEqual(first.map(c => c.componentId).sort(), ['chart.line', 'chart.map'])
  }
  const scores = {}
  const controls = []
  for (const item of cases) {
    const { id, prompt, expected, group } = item
    if (expected === 'hold' || group === 'data' || group === 'edit') {
      const intent = source.evaluateDraftTurn([], prompt, false)
      const pass = group === 'data' ? calculate(item, source) : group === 'edit' ? await edit(item, runtime)
        : !intent.force && !intent.local && (!intent.draft || intent.needsUserChoice || !!intent.question)
      controls.push({ id, pass })
      continue
    }
    const input = { query: prompt }
    const goals = expected.split(' ')
    const arms = [source.rankDraftComponentChoices(input, components),
      source.businessCandidates(input, components, false), source.businessCandidates(input, components)]
    for (const [index, options] of arms.entries()) {
      const arm = 'ABC'[index]
      const ids = options.slice(0, 12).map(c => c.componentId)
      const coverage = list => goals.every(goal => accepted[goal].some(id => list.includes(id)))
      const summary = scores[group + '-' + arm] ??= { count: 0, recall: 0, compact: 0, missed: [] }
      summary.count++
      if (coverage(ids)) summary.recall++
      if (coverage(ids.slice(0, goals.length))) summary.compact++
      else summary.missed.push(id)
    }
  }
  await checkBusinessDrafts(runtime)
  assert.ok(Object.values(scores).filter(s => s.count > 0).length === 12)
  console.log(JSON.stringify({ scores, controls: controls.length, failed: controls.filter(c => !c.pass).map(c => c.id) }, null, 1))
  assert.deepEqual(controls.filter(c => !c.pass), [])
}
