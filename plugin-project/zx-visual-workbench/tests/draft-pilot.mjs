import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pilotCases } from './draft-pilot-cases.mjs'

export async function runPilot({ open, turn, usage, root, questions, corrections, artifacts, executeVisualWorkbench, reopen }) {
  const dir = join(root, '../../dist/draft-six-20261212', corrections ? 'corrections' : questions ? 'questions' : 'real')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'run.lock'), new Date().toISOString(), { flag: 'wx' })
  const cases = []
  for (const item of pilotCases) {
    if (questions && !['hold01', 'hold03', 'hold05'].includes(item.id)) continue
    if (corrections && !['single10','multi01','multi04','multi07','multi08','multi10'].includes(item.id)) continue
    const state = await open('独立验证' + item.id)
    const result = { id: item.id, turns: [] }
    if (corrections) {
      const original = JSON.parse(await readFile(join(dir, '../real', item.id + '.json'), 'utf8')).turns[0].doc
      const seed = await artifacts.create(state.agent.id, original, AbortSignal.timeout(5000))
      result.original = seed.receipt.artifactId
      result.seed = reopen(state.agent.id, seed.receipt)
      state.conversation.push({ role:'user', content:item.prompt }, { role:'assistant', content:'已生成样式草稿「' + original.name + '」。' })
    }
    if (item.group === 'edit') {
      const seed = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '馆务概览', themeMode: 'dark',
        draftExamples: [{ id: 'a', scope: '馆藏', rows: [{ 馆名: '东馆', 册数: 20 }, { 馆名: '西馆', 册数: 50 }] },
          { id: 'b', scope: '借阅', rows: [{ 月份: '一月', 册数: 23 }, { 月份: '二月', 册数: 27 }] }],
        charts: [{ componentId: 'chart.bar', title: '馆藏对比', example: { dataset: 'a', mapping: { category: '馆名', value: '册数' } } },
          { componentId: 'chart.line', title: '月度借阅', example: { dataset: 'b', mapping: { category: '月份', value: '册数' } } }] },
        { sessionId: state.agent.id, attachments: [], galleryDraft: true, semanticDraft: true, signal: AbortSignal.timeout(5000) })
      result.seed = seed.doc
      result.original = seed.receipt.artifactId
    }
    cases.push({ state, item, result })
  }
  const save = (name, data) => writeFile(join(dir, name + '.json'), JSON.stringify(data))
  for (let round = corrections ? 2 : 1; round <= 3 && !usage.stopped; round++) {
    const queue = cases.filter(({ item, result }) => round === 1 || (!['edit', 'hold'].includes(item.group)
      && !result.turns.some(t => t.doc || t.error)))
    async function worker() {
      while (queue.length && !usage.stopped) {
        const { state, item, result } = queue.shift()
        const prompt = corrections ? '这份草稿存在漏项或统计错误，请对照原要求逐图核对并在当前作品中修正。请保留正确部分。原要求为“' + item.prompt + '”' : round === 1 ? item.prompt : '继续按原要求完成，使用虚构示意数据，保留原来的全部要求。' + item.prompt
        const t = {}
        try {
          const { actual, evidence } = await turn(state, prompt, undefined, { maxModelCalls: corrections ? 3 : 4 })
          Object.assign(t, evidence)
          if (actual) {
            t.doc = reopen(state.agent.id, actual.receipt)
            t.artifact = actual.receipt.artifactId
          }
        } catch (error) { t.error = error.message.slice(0, 500) }
        result.turns.push(t)
        await save(item.id, result)
        console.log(round, item.id, usage.total, usage.unknown, t.modelCalls, t.elapsedMs, t.error ?? t.doc?.pages[0].blocks.map(b => b.componentId).join(',') ?? 'none')
      }
    }
    await Promise.all(Array.from({ length: corrections ? 2 : 3 }, worker))
    await save('usage', usage)
  }
  await save('usage', { ...usage, finished: true })
  console.log('Finished', usage)
}
