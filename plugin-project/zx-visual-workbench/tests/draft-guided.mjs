import sample from '../docs/superpowers/plans/2026-12-12-travel-example.json' with { type: 'json' }
import assert from 'node:assert/strict'

export async function guided({ open, turn, reopen, source }) {
  const facts = { roster: sample.员工名册, events: sample.出差明细 }
  const { roster, events } = facts
  assert.deepEqual(source.travelFacts(new Date(2026, 11, 12)), facts)
  const all = source.summarizeTravel(facts, 'all')
  const active = source.summarizeTravel(facts, 'active')
  assert.deepEqual(Object.fromEntries(all.byProvince.map(r => [r.省份, r.人次])), sample.预期.各省人次)
  assert.equal(all.byProvince[0].人数, 4)
  assert.deepEqual(all.ranking.map(r => [r.部门, r.人均次数]), [['乙部', 2], ['甲部', 0.75]])
  assert.deepEqual(active.ranking.map(r => [r.部门, r.人均次数]), [['甲部', 3], ['乙部', 2]])
  assert.throws(() => source.summarizeTravel({ roster, events: events.concat(events[0]) }, 'all'), /重复/)
  assert.throws(() => source.summarizeTravel({ roster: [], events }, 'all'), /名册/)
  assert.throws(() => source.summarizeTravel({ roster, events: Array(44).fill(events[0]) }, 'all'), /36/)
  assert.equal(source.summarizeTravel({ roster, events: events.slice(0, 2) }, 'active').ranking[1].人均次数, null)
  const state = await open('逐区制作')
  const first = await turn(state, '做本季度出差分析。先看国内各省出差人次，再比较各部门人均出差次数。我们一步一步来。')
  assert.ok(first.actual, JSON.stringify(first.evidence))
  const page = reopen(state.agent.id, first.actual.receipt).pages[0]
  assert.deepEqual(page.blocks.map(b => b.componentId), ['chart.map'])
  assert.equal(page.draftContext.regions.length, 2)
  assert.deepEqual(page.draftContext.regions[1].blockIds, [])
  assert.equal(page.draftContext.regions[1].question.options.length, 2)
  console.log('首区已保存，部门口径待选')
}
