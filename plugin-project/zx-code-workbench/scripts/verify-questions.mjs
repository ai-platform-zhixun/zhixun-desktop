import assert from 'node:assert/strict'
import { verifyDefinitions } from './verify-definitions.mjs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'

const [sandbox, desktop, server] = process.argv.slice(2)
assert.equal(sandbox, process.cwd())
const {apply} = await import(pathToFileURL(resolve(sandbox,'dist/index.js')))
let handle, cleanup
apply({
  get: () => ({fetch:{register(route){handle=route.fetch; return async()=>{} }}}),
  logger:{warn:console.warn},
  effect(start){cleanup=start()},
},{projects:[desktop,server],storageDir:resolve(sandbox,'knowledge')})
async function send(body) {
  const response=await handle(new Request('http://localhost/',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
  }))
  const data=await response.json()
  assert.equal(response.status,200,data.error)
  return data
}
const cases = [
  [
    ['从对话历史找回以前做的图，在哪里校验修订号？','visual-history','loadSessionWorkbench'],
    ['Word 长对话如何保留上下文？','word-history','editorHistory'],
    ['工作台抽屉怎么固定入口？','drawer','pin'],
    ['桌面端强制更新策略','desktop-policy','resolveDesktopPolicyConfig'],
    ['会话状态与未读提醒','session-status','publishStatus'],
  ],
  [
    ['员工配置怎么回退？','configuration','applyRollback'],
    ['插件审批确认走哪段代码？','market','createMarketApprovals'],
    ['MCP 目录从哪里读取？','resource','resourceCatalog'],
    ['客户端版本与更新','updates','softwareClient'],
  ],
]
try {
  const {projects}=await send({action:'projects'})
  assert.equal(projects.length,2)
  for (const [i,{id:projectId,name}] of projects.entries()) {
    const start=Date.now()
    const info=await send({action:'project',projectId})
    assert.equal(info.engine.name,'CodeGraph')
    assert(info.engine.files>0 && info.engine.matched>0)
    console.log('Engine',info.engine)
    console.log(name,info.files,info.symbols,info.calls,info.modules.length,'modules',Date.now()-start,'ms')
    for (const [question,key,symbol] of cases[i]) {
      const result=await send({action:'search',question,projectId})
      assert.equal(result.topic?.id,key,question)
      assert.equal(result.candidates[0].name,symbol)
      const {uid,relativePath,startLine,endLine}=result.candidates[0]
      const inspected=await send({action:'inspect',uid,projectId,generation:info.generation,depth:1,direction:'both'})
      const code=await readFile(resolve(i===0?desktop:server,relativePath),'utf8')
      assert.equal(inspected.source.text,code.split(/\r?\n/).slice(startLine-1,Math.min(endLine,startLine+45)).join('\n'))
      const cli=JSON.parse(execFileSync(process.execPath,['scripts/query.mjs',info.knowledgeDir,uid],{encoding:'utf8'}))
      assert.equal(cli.generation,info.generation)
      assert.equal(cli.results[0].symbol.uid,uid)
      const impact=await send({action:'impact',projectId,uid,generation:info.generation})
      assert.equal(impact.callers.length,cli.results[0].totalUpstream)
      assert.equal(impact.review.length,cli.results[0].totalReview)
      if(key==='configuration') assert(impact.review.some(s=>s.relativePath==='src/market-approvals.ts'))
      if(key==='visual-history') assert(impact.direct>=4 && impact.callers.length>impact.direct)
      assert(inspected.background.nodes.length<=520)
      console.log('PASS',key,relativePath,startLine,endLine)
    }
    await verifyDefinitions(i, i===0 ? desktop : server, (question,module)=>send({action:'search',question,projectId,module}))
    if (i===0) {
      for (const question of ['工作台抽屉的背景色是什么？','对话历史怎么找回之前编辑的文档？']) {
        const result=await send({action:'search',projectId,question})
        assert.equal(result.topic,undefined)
      }
      const scoped=await send({action:'search',projectId,question:'loadSessionWorkbench',module:'plugin-project/zx-visual-workbench'})
      assert.equal(scoped.candidates[0].name,'loadSessionWorkbench')
      assert.ok(scoped.candidates.every(s=>s.relativePath.startsWith('plugin-project/zx-visual-workbench/src/')))
    }
  }
} finally {await cleanup()}
