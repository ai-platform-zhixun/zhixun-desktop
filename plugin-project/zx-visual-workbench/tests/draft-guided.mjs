import assert from 'node:assert/strict'

export async function guided({ open, turn, reopen }) {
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
