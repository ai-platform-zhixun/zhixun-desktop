import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pilotCases } from './draft-pilot-cases.mjs'

// Replay only frozen, synthetic tool arguments. Never inject expected chart IDs into the model context.
export async function replay({ artifacts, executeVisualWorkbench, catalog, source }) {
  for (const item of pilotCases.filter(item => item.group === 'hold')) {
    const intent = source.evaluateDraftTurn([], item.prompt, false)
    if (item.goals === 'hold') assert.ok(!intent.draft && !intent.semantic, item.id)
    else assert.ok(intent.needsUserChoice || intent.question, item.id)
  }
  const save = async id => {
    const file = resolve(import.meta.dirname, '../../../dist/draft-six-20261212/real', id + '.json')
    const args = JSON.parse(await readFile(file, 'utf8')).turns[0].wireCalls.at(-1).args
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
  console.log('10 项暂缓与澄清、6 项业务回放通过')
}
