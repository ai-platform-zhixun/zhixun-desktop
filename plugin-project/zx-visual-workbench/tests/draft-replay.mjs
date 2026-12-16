import assert from 'node:assert/strict'
import proposals from './draft-regressions.json' with { type: 'json' }
import { pilotCases } from './draft-pilot-cases.mjs'

// Replay only frozen, synthetic tool arguments. Never inject expected chart IDs into the model context.
export async function replay({ artifacts, executeVisualWorkbench, catalog, source }) {
  assert.equal(source.unverifiedDraftClaim('已核对并修正，已更新草稿。'), true)
  assert.equal(source.unverifiedDraftClaim('请确认要按多少人计算？'), false)
  for (const item of pilotCases.filter(item => item.group === 'hold')) {
    const intent = source.evaluateDraftTurn([], item.prompt, false)
    if (item.goals === 'hold') assert.ok(!intent.draft && !intent.semantic, item.id)
    else assert.ok(intent.needsUserChoice || intent.question, item.id)
  }
  const save = async id => {
    const args = structuredClone(proposals[id])
    const result = await executeVisualWorkbench(artifacts, args, { sessionId: 'replay-' + id, attachments: [], galleryDraft: true,
      semanticDraft: true, draftRequirements: pilotCases.find(item => item.id === id).prompt,
      signal: AbortSignal.timeout(5000) }, undefined, catalog)
    return result.doc.pages[0].blocks.map(block => block.draftExample.rows)
  }
  assert.equal((await save('multi10')).length, 2)
  const [plays, total] = await save('multi04')
  assert.deepEqual(total.map(r => r.场次), [plays.reduce((n,r) => n + r.场次, 0)])
  await assert.rejects(save('single10'), /原始观测/)
  const [funnel, stores] = await save('multi07')
  assert.equal(stores.reduce((sum, r) => sum + r.人数, 0), funnel.find(r => r.环节 === '成交').人数)
  const [map, leaders] = await save('multi08')
  assert.deepEqual(leaders, map.sort((a,b) => b.捐赠册数 - a.捐赠册数).slice(0,5))
  await assert.rejects(save('multi01'), /合计/)
  const sessionId = 'replay-histogram'
  const rows = Array.from({ length: 40 }, (_, i) => ({ 使用寿命: 6000 + i * 300 }))
  const chart = { componentId: 'chart.histogram', title: '灯具寿命', example: { dataset: 'hours', mapping: { value: '使用寿命' } } }
  const { receipt, doc } = await executeVisualWorkbench(artifacts, { kind: 'draft', charts: [chart],
    draftExamples: [{ id:'hours', rows: rows.slice(0, 20) }] }, { sessionId, attachments: [], galleryDraft: true,
    semanticDraft:true, draftRequirements:'画出灯具寿命直方图', signal:AbortSignal.timeout(5000) },undefined,catalog)
  await assert.rejects(executeVisualWorkbench(artifacts, { kind:'draft', pageId:doc.pages[0].id,
    removeBlockIds:[doc.pages[0].blocks[0].id], addBlocks:[chart], draftExamples:[{ id:'hours', rows }],
    artifactId: receipt.artifactId, revisionId: receipt.revisionId }, { sessionId, galleryDraft: true, semanticDraft: true,
    draftRequirements: '校正当前直方图', signal: AbortSignal.timeout(5000), attachments: [] }, undefined, catalog), /36/)
  assert.equal(artifacts.get(sessionId, receipt.artifactId).receipt.revisionId, receipt.revisionId)
  console.log('10 项暂缓与澄清、6 项业务回放通过')
}
