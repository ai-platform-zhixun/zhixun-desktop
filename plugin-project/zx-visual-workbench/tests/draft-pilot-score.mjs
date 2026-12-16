import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { pilotCases } from './draft-pilot-cases.mjs'

const root = resolve(import.meta.dirname, '../../../dist/draft-six-20261212')
const read = path => JSON.parse(readFileSync(resolve(root, path + '.json'), 'utf8'))
const preview = read('preview')
const types = { rank: 'chart.bar', line: 'chart.line', number: 'ui.metric-card', table: 'ui.table',
  flow: 'process.flow-chart', tree: 'process.org-tree', gantt: 'process.gantt' }
const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0)
const approx = (a,b) => Math.abs(a-b) < 1e-7

function ratio([chart, table], [dim, measure, numerator, denominator]) {
  const rows = table.draftExample.rows
  const key = label => Object.keys(rows[0]).find(field => field.startsWith(label))
  const id = key('记录编号') ?? key('records')
  const out = chart.draftExample
  const actual = out.rows
  if (!id || !rows.every(r => r[id]) || new Set(rows.map(r => r[id])).size !== rows.length) return false
  if (new Set(rows.map(r => r[dim])).size !== actual.length || new Set(actual.map(r => r[dim])).size !== actual.length) return false
  return [1, ...(/率/u.test(measure) ? [100] : [])].some(scale => actual.every(r => {
    const matching = rows.filter(item => item[dim] === r[dim])
    const base = sum(matching, key(denominator))
    return matching.length && base > 0 && approx(r[out.mapping.value], scale * sum(matching,key(numerator)) / base)
  }))
}
function checkEdit({ seed, original }, turn, { goals, formula }) {
  if (goals === 'hold') return !turn.doc && !!turn.assistantText
  if (turn.artifact !== original || !turn.doc) return false
  const doc = turn.doc
  const current = doc.pages[0].blocks
  const old = seed.pages[0].blocks
  const index = Number(goals.at(-1))
  if (goals.startsWith('remove')) return same(current, [old[1-index]])
  if (current.length !== old.length || !old.every((b,i) => b.id === current[i].id && same(b.draftExample,current[i].draftExample))) return false
  if (goals === 'rows') return doc.pages[0].layout === 'rows' && current.every((b,i) => same({ ...old[i], x:b.x, y:b.y, w:b.w, h:b.h }, b))
  if (goals === 'light' || goals === 'name') return same(current,old) && (goals === 'name' ? doc.name === formula : doc.theme.mode === 'light')
  if (!same(current[1-index], old[1-index])) return false
  return goals.startsWith('title') ? same({ ...old[index], title: formula }, current[index]) : current[index].componentId === formula
}
function branchPaths(rows, nodes) {
  const label = pattern => rows.find(row => row.type === 'node' && pattern.test(row.label))?.id
  const edges = rows.filter(r => r.type === 'link')
  return nodes.every(path => {
    const ids = path.map(label)
    return ids.every((id,i) => id && (!i || edges.some(row => row.source === ids[i-1] && row.target === id)))
  })
}

function check(item, result, t, retry = false) {
  if (t.error) return '执行异常'
  const { id, goals, group } = item
  if (group === 'edit') return checkEdit(result,t,item) ? '' : '改动超出范围或未完成'
  if (group === 'hold') {
    if (t.doc) return '误写'
    if (goals === 'ask' && !t.wireCalls.some(w => w.name === 'ask_user_question') && t.origin !== 'local clarification') return '未给可点选问题'
    return t.assistantText ? '' : '无回答'
  }
  if (!t.doc) return '未生成'
  const blocks = t.doc.pages[0].blocks
  const expected = goals.split(' ').map(k => types[k] ?? 'chart.' + k).sort()
  if (!same(expected, blocks.map(b => b.componentId).sort())) return '组件不符或漏项'
  if (retry && t.artifact !== result.original) return '另建作品'
  const view = preview[retry ? 'retry-' + id : id]
  if (view?.panels?.length !== blocks.length || view.panels.some((p,i) => !p.width ||
    (blocks[i].componentId.startsWith('ui.') ? !p.text : !p.marks || !p.series?.some(([,n]) => n > 0)))) return '无可见内容'
  if (blocks.some(b => !b.draftExample?.rows.length)) return '缺示意'
  if (group === 'metric' && !ratio(blocks, item.formula)) return '明细复算失败'
  const [a,b] = blocks.map(block => block.draftExample)
  if (id === 'multi10' && (!same([a.mapping.category,b.mapping.category].sort(), ['仓库','材质']) ||
    sum(a.rows,a.mapping.value) !== sum(b.rows,b.mapping.value))) return '两个统计维度缺失或合计不同'
  if (id === 'shape02' && !branchPaths(a.rows, [[/^图纸初审$/, /^初审通过$/, /归档/],[/^图纸初审$/, /未通过/, /修改/, /^图纸初审$/]])) return '流程缺少通过或退回重审路径'
  if (id === 'shape07' && !branchPaths(a.rows, [[/抽样/, /^检验合格$/, /上架/],[/抽样/, /不合格/, /隔离/]])) return '缺少检验分支'
  if (id === 'single10' && (a.rows.some(r => r.寿命区间) || !/寿命|小时/u.test(a.mapping.value))) return '对频数重复分箱'
  if (id === 'multi01' && sum(a.rows,a.mapping.value) !== sum(b.rows,b.mapping.value)) return '同一销量合计不一致'
  if (id === 'multi04' && !view.panels[1].text.includes(String(sum(a.rows,a.mapping.value)))) return '总数卡显示首行'
  if (id === 'multi07' && sum(b.rows,b.mapping.value) !== a.rows.at(-1)[a.mapping.value]) return '成交数混入其他环节'
  if (id === 'multi08' && b.rows.length !== 5) return '前五名未截取'
  if (id === 'multi03' && sum(a.rows,a.mapping.value) !== sum(b.rows,b.mapping.value)) return '合计不一致'
  if (['multi02','multi06','multi09'].includes(id) && !a.rows.every(r => {
    const key = a.mapping.category
    return sum(b.rows.filter(item => item[key] === r[key]), a.mapping.value.replace(/合计$/u,'')) === r[a.mapping.value]
  })) return '分组不一致'
  return ''
}
const items = pilotCases.map(item => {
  const raw = read('real/' + item.id)
  const result = raw.turns[0].error?.includes('model tool set') ? read('questions/' + item.id) : raw
  const errors = result.turns.map(t => check(item,result,t))
  const followup = existsSync(resolve(root,'corrections',item.id + '.json')) ? read('corrections/' + item.id) : undefined
  const corrections = followup?.turns.map(t => check(item,followup,t,true))
  return { id:item.id, group:item.group, first:!errors[0], usable:errors.includes(''), errors, corrections,
    saved:!!result.turns[0].doc, ms:result.turns[0].elapsedMs, origin:result.turns[0].origin }
})
const summary = {}
for (const group of ['single','multi','shape','metric','hold','edit','create']) {
  const rows = items.filter(r => group === 'create' ? !['edit','hold'].includes(r.group) : r.group === group)
  const ms = rows.map(r => r.ms).sort((a,b) => a-b)
  summary[group] = { saved:rows.filter(r=>r.saved).length, first:rows.filter(r=>r.first).length, usable:rows.filter(r=>r.usable).length,
    p50:ms[Math.ceil(ms.length*.5)-1],p95:ms[Math.ceil(ms.length*.95)-1] }
}
console.table(summary)
console.log('原稿重开后的修正',items.filter(i=>i.corrections).map(i=>[i.id,i.corrections]))
console.log(items.filter(i => !i.first).map(i => [i.id,i.errors]))
writeFileSync(resolve(root,'score.json'), JSON.stringify({summary,items},null,2))
