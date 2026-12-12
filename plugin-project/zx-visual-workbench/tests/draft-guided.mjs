import sample from '../docs/superpowers/plans/2026-12-12-travel-example.json' with { type: 'json' }
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

export async function guided({ open, turn, reopen, source }) {
  const stages = [{ 阶段: '咨询', 客户数: 100 }, { 阶段: '成交', 客户数: 15 }]
  const total = title => source.aggregateDraftRows(stages, { method: 'total', value: '客户数' }, title)
  assert.deepEqual(total('成交客户总数'), [{ 客户数: 15 }])
  assert.throws(() => total('客户总数'), /环节/)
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
  const more = source.regionsFor([...page.blocks, { id: 'second', title: page.draftContext.regions[1].title }],
    page.draftContext.regions, '继续', { title: '交通方式', question: '按什么统计？', options: ['次数','里程'] })
  assert.equal(more[1].id, page.draftContext.regions[1].id)
  assert.deepEqual(more[1].dependencies, page.draftContext.regions[1].dependencies)
  assert.notEqual(more[1].id, more[2].id)
  const second = await turn(state, '部门人均出差次数按部门全员计算')
  assert.ok(second.actual, JSON.stringify(second.evidence))
  const before = reopen(state.agent.id, second.actual.receipt).pages[0]
  const third = await turn(state, '改为只算实际出差的人')
  assert.ok(third.actual, JSON.stringify(third.evidence))
  const after = reopen(state.agent.id, third.actual.receipt).pages[0]
  assert.deepEqual(before.blocks[0], page.blocks[0])
  assert.deepEqual(after.blocks[0], page.blocks[0])
  assert.deepEqual(after.blocks[1].draftExample.rows, active.ranking)
  assert.deepEqual(before.blocks[1].draftExample.rows, all.ranking)
  assert.equal(after.blocks[1].id, before.blocks[1].id)
  assert.equal(after.draftContext.regions[1].id, page.draftContext.regions[1].id)
  assert.deepEqual(after.draftContext.travel.facts, page.draftContext.travel.facts)
  assert.equal(third.actual.receipt.artifactId, first.actual.receipt.artifactId)
  assert.equal((await turn(state, '检查一下，只评审不修改')).actual, undefined)
  const dir = resolve(import.meta.dirname, '../../../dist/draft-six-20261212')
  await mkdir(dir, { recursive: true })
  await writeFile(resolve(dir, 'guided.json'), JSON.stringify([first, second, third].map(t => reopen(state.agent.id, t.actual.receipt))))
  console.log('同一作品重开后排名反转，地图、记录和卡片标识保持，评审未写稿')
}
