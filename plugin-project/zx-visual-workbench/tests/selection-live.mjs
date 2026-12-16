import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { cases, liveIds } from './selection-cases.mjs'

const guidance = [
  '将用户提出的每个独立问题分开考虑候选，按问题筛选目录，保留指定的表达。无需向用户列出分析过程。',
  '按字段与意图选图。时序看变化，类别看差异，同一观察的成对连续数看相关。构成需非负且同一整体，独立分母不可拼饼。加权有向流动区别于条件分支、隶属、地域；可用本地流程、组织树、地图或表格。共用明细按组汇总，比率用分子之和除以分母之和。',
  '核对整页是否答全每个问题，去掉只更换外观的重复项，主图在前。极简只留必需视图。核对所有视图的范围和明细可复算，避免重复生成相同业务事实。',
]

export async function compareLive({ open, turn, catalog, source, reopen, usage, root }) {
  const parent = join(root, '../../dist/draft-selection')
  await mkdir(parent, { recursive: true })
  const output = await mkdtemp(join(parent, 'selection-'))
  console.log(output)
  const arms = ['A', 'B', 'C', 'D']
  const only = process.env.ZX_SELECTION_CASE
  if (only) assert.ok(liveIds.includes(only), 'Unknown selection case')
  for (const [index, id] of liveIds.entries()) {
    if (only && only !== id) continue
    const { prompt } = cases.find(item => item.id === id)
    for (let offset = 0; offset < arms.length; offset++) {
      const level = (index + offset) % arms.length
      const arm = arms[level]
      const state = await open('业务验证' + id + arm)
      const result = { id, arm, prompt }
      const before = usage.total
      const start = performance.now()
      try {
        const extra = guidance.slice(0, level)
        if (level) {
          const ids = source.businessCandidates({ query: prompt }, catalog, level >= 2)
            .slice(0, 12).map(choice => choice.componentId)
          if (ids.length) extra.push('参考候选，可另选注册组件：' + [...new Set(ids)].join('、'))
        }
        const { actual, evidence } = await turn(state, prompt, undefined, { maxModelCalls: 4, extra })
        result.evidence = evidence
        if (actual) {
          result.doc = reopen(state.agent.id, actual.receipt)
          assert.deepEqual(result.doc, actual.doc)
          result.reopened = true
        }
      } catch (error) {
        result.error = error.message.slice(0, 240)
      }
      result.ms = Math.round(performance.now() - start)
      result.tokens = usage.total - before
      await writeFile(join(output, id + '-' + arm + '.json'), JSON.stringify(result), { flag: 'wx' })
      console.log(id, arm, result.ms, result.tokens, result.error ?? result.doc?.pages[0].blocks.map(b => b.componentId) ?? 'no document')
      if (usage.total >= 380000 || /HTTP (?:40|429)|fetch failed|ENOTFOUND/u.test(result.error ?? '')) throw Error('Live comparison stopped at budget or provider error')
    }
  }
}
