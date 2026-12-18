// Fixed synthetic checks only. No employee data, WeKnora, or pilot documents enter this process.
import { hostModel, selectEvidence } from '../src/model.ts'
import { retrieve } from '../src/corpus.ts'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const clauses = [
  {ref:'第一条', text:'仪器室收到完整的仪器预约申请后，应在三个工作日内答复。'},
  {ref:'第二条', text:'收到仪器预约批准通知后，申请人应在五个工作日内缴纳仪器使用费。'},
  {ref:'第三条', text:'仪器预约被管理方取消时，已缴仪器使用费应全额退还。'},
  {ref:'第四条', text:'设备检修期间，仪器室暂停受理仪器预约申请。'},
  {ref:'第五条', text:'每台仪器最多允许两名操作员同时操作，特殊情况须取得主管批准。'},
  {ref:'第六条', text:'仪器操作员负责保管访问口令，因口令泄露产生的后果由本人承担。'},
]
const cases = [
  ['仪器室收到仪器预约申请后要多久答复？','第一条'],
  ['收到预约批准通知后何时缴纳仪器使用费？','第二条'],
  ['管理方取消预约，已缴仪器使用费怎么办？','第三条'],
  ['设备检修期间受理仪器预约申请吗？','第四条'],
  ['每台仪器允许几名操作员同时操作？','第五条'],
  ['仪器访问口令泄露的后果由谁承担？','第六条'],
  ['仪器使用费能否分期缴纳？',''],
  ['仪器预约申请要提交哪些材料？',''],
  ['仪器室取消预约，仪器使用费几天到账？',''],
  ['设备检修期间仪器室联系电话是多少？',''],
  ['每台仪器操作员的年龄上限是多少？',''],
  ['访问口令需要多少位字符？',''],
]
const cli=createRequire(new URL('../../../apps/cli/package.json',import.meta.url))
const {load}=cli('js-yaml')
const {Context}=await import(pathToFileURL(cli.resolve('@deepseek-ai/cordis')))
const {default:runtime}=await import(pathToFileURL(cli.resolve('@deepseek-ai/dsh-llm')))
const adapter=await import(pathToFileURL(cli.resolve('@deepseek-ai/dsh-llm-pi-ai')))
const patch=load(await readFile(new URL('../../../apps/desktop/resources/desktop-pilot.patch.yml',import.meta.url),'utf8'))
const provider='mimo-token-plan'
const profile=patch.find(p=>p.id==='llm-pi-ai').config.providers[provider]
assert.equal(profile.baseURL,'https://token-plan-cn.xiaomimimo.com/v1')
assert.ok(process.env[profile.apiKeyEnv],'Missing development key')
const ctx = new Context()
try {
  await ctx.plugin(runtime)
  await ctx.plugin(adapter,{providers:{[provider]:profile}})
  const model=hostModel({get:key=>key==='llm'?ctx.llm:{currentSelection:()=>({provider,model:'mimo-v2.6-flash'})}})
  const rows=[]
  for (const [query,ref] of cases) {
    const hits=retrieve(query,clauses)
    const first=hits[0]?.ref??''
    const start=Date.now()
    const selected=await selectEvidence(model.generate,query,hits,AbortSignal.timeout(60000))
    rows.push({query,ref,hits:hits.map(c=>c.ref),first,selected,elapsedMs:Date.now()-start})
    console.log(JSON.stringify(rows.at(-1)))
  }
  for (const key of ['first','selected']) {
    console.log(key,JSON.stringify({
      matched:rows.filter(r=>r.ref&&r.ref===r[key]).length,
      refused:rows.filter(r=>!r.ref&&!r[key]).length,
      requests:rows.filter(r=>r.hits.length>0).length,
    }))
  }
} finally {await ctx.fiber.dispose()}
