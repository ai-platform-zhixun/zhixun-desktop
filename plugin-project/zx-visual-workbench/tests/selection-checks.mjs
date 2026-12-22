import assert from 'node:assert/strict'
import rates from './selection-rates.json' with { type: 'json' }
import { cases } from './selection-cases.mjs'

/** Replay only the synthetic rows and the aggregation. No model response or account details required. */
export async function checkBusinessDrafts({ source, catalog, artifacts }) {
  const run = async (sessionId, draftRequirements, rows, charts) => {
    const result = await source.executeVisualWorkbench(artifacts, {
      kind: 'draft', title: '业务示例', draftExamples: [{ id: 'facts', rows }], charts,
    }, { sessionId, galleryDraft: true, semanticDraft: true, draftRequirements, attachments: [],
      signal: AbortSignal.timeout(5000) }, undefined, catalog)
    const { artifactId, revisionId } = result.receipt
    return artifacts.get(sessionId, artifactId, revisionId).doc.pages[0].blocks
  }
  const prompt = cases.find(item => item.id === 'data01').prompt
  const chart = (aggregate, componentId = 'chart.bar') => ({ componentId, title: '各炉气泡率',
    example: { dataset: 'facts', mapping: { category: '炉号', value: '气泡率' }, aggregate } })
  const detail = { componentId: 'ui.table', title: '明细', example: { dataset: 'facts', mapping: {} } }
  for (const { arm, rows, aggregate } of rates) {
    if (arm === 'C') await assert.rejects(run('missing-batch', prompt, rows, [chart(aggregate), detail]), /批号/u)
    const blocks = await run('rate-' + arm, arm === 'C' ? prompt.split('，列出')[0] : prompt, rows, [chart(aggregate), detail])
    assert.equal(blocks.length, 2)
    const entries = blocks[1].draftExample.rows
    assert.deepEqual(entries, rows)
    const values = blocks[0].draftExample.rows
    assert.equal(values.length, new Set(entries.map(r => r.炉号)).size)
    for (const row of values) {
      const batch = entries.filter(item => item.炉号 === row.炉号)
      const total = column => batch.reduce((sum, item) => sum + item[column], 0)
      const expected = total('气泡件数') / total('烧制件数') * (arm === 'A' || arm === 'B' ? 1 : 100)
      assert.ok(Math.abs(row.气泡率 - expected) < 1e-9)
    }
  }
  const { aggregate, rows } = rates.find(item => item.arm === 'D')
  await assert.rejects(run('wrong-base', prompt, rows, [chart({ ...aggregate, denominator: '气泡件数' })]), /ratio/u)
  await assert.rejects(run('wrong-pie', prompt, rows, [chart(aggregate, 'chart.pie')]), /不能直接相加/u)
  assert.equal(artifacts.list('wrong-base').length + artifacts.list('wrong-pie').length, 0)

  const by = groupBy => ({ componentId: 'chart.bar', title: '烧制件数', example: { dataset: 'facts',
    aggregate: { groupBy, method: 'sum', value: '烧制件数', output: '总件数' }, mapping: { category: groupBy, value: '总件数' } } })
  const cards = await run('coverage', '比较各炉和各批次的烧制件数', rows, [by('炉号'), by('批次'), by('批次')])
  assert.deepEqual(cards.map(b => b.draftExample.mapping.category), ['炉号', '批次'])
  const paired = await run('same-component', '做两张柱状图，分别按炉号和按批次统计烧制件数', rows, [by('炉号'), by('批次')])
  assert.deepEqual(paired.map(b => b.draftExample.mapping.category), ['炉号', '批次'])
  const sum = block => block.draftExample.rows.reduce((s, row) => s + row.总件数, 0)
  assert.equal(sum(cards[0]), sum(cards[1]))

  const positions = { blocks: cards.map((card, index) => ({ ...card, x: 0, y: index * 10, w: 12, h: 8 })) }
  assert.equal(source.draftTargetChoices('左图标题改为“对照”', positions, catalog).options.length, 2)
  assert.equal(source.readDraftEdit('不要把左图标题改为“对照”'), undefined)
  const flow = { componentId: 'process.flow-chart', title: '复查流程', props: { direction: 'TB' },
    example: { dataset: 'facts', mapping: { node: 'id', relation: 'target', label: 'label' } } }
  const records = [{ type: 'node', id: 'n1', label: '接收' }, { type: 'node', id: 'n2', label: '复查' },
    { type: 'link', id: 'edge1', source: 'n1', target: 'n2', label: '送审' }]
  const [result] = await run('edge-id', '画出接收后复查的流程', records, [flow])
  assert.equal(result.props.direction, 'TD')
  assert.equal(result.draftExample.rows.find(row => row.type === 'link').id, 'n1')
  await assert.rejects(run('dangling', '画出接收后复查的流程', [...records.slice(0, 2),
    { ...records[2], source: 'missing' }], [flow]), /示意/u)
}
