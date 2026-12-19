import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {openWorkbench} from '../src/workflow.ts'
import {apply} from '../src/index.ts'
import {runBatch,compareRuns} from '../src/review.ts'
import {pilot} from '../src/pilot.ts'

const source={title:'合成样品管理',version:'1',origin:'授权测试',text:'第一条 仓管员负责保管。\n第二条 销毁需要两人签字。'}
const questions=Array.from({length:25},(_,i)=>({
  query:(i>=20?'费用':i%2?'销毁':'保管')+i,ref:i>=20?'':i%2?'第二条':'第一条',expected:'保密标准'+i,
}))
function fixture(t){
  let text='',writes=0,ready=true,revision=0
  const gateway={
    list:async()=>[{id:'kb',name:'候选'}],
    ingest:async(kb,title,content)=>{text=content;writes++;throw Error('中断')},
    read:async()=>text,
    status:async()=>ready?'ready':'pending',
    search:async()=>[{knowledgeId:'doc',content:text,score:1}],
  }
  const model={id:'mock',generate:async(system,input)=>{
    assert.ok(!input.includes('保密标准'))
    const {query}=JSON.parse(input)
    return query.startsWith('费用')?'0':query.startsWith('销毁')?'2':'1'
  }}
  const service=openWorkbench(':memory:',{gateway,model:()=>model})
  t.after(()=>service.close())
  async function send(action,fields={}){
    const result=await service.run({action,revision,mode:'remote',...fields},AbortSignal.timeout(2000))
    revision=result.state.revision
    return result
  }
  return {send,model,writes:()=>writes,disable:()=>{ready=false},swap:()=>{text='第一条 已修改。'}}
}

test('实库写入回执丢失时防重，人工关联后按原文验收和查询，远端变化撤回',async t=>{
  const {send,writes,swap}=fixture(t)
  await send('new')
  await send('edit',{source})
  const confirm=step=>send('confirm',{step})
  await confirm(0);await confirm(1)
  await send('questions',{questions:questions.slice(-6)})
  await assert.rejects(confirm(2))
  await send('questions',{questions})
  await confirm(2)
  await assert.rejects(send('ingest',{kb:'kb'}),/中断/)
  await send('load')
  await assert.rejects(send('ingest',{kb:'kb'}),/重复/)
  assert.equal(writes(),1)
  await send('reconcile',{doc:'doc'})
  await send('status');await confirm(3)
  for(let index=0;index<25;index++){
    await send('evaluate')
    await send('grade',{index,correct:true})
  }
  await confirm(4);await confirm(5)
  assert.equal((await send('ask',{query:'销毁'})).answer.answeredRef,'第二条')
  swap()
  await assert.rejects(send('ask',{query:'销毁'}),/撤回/)
  assert.equal((await send('load')).state.step,3)
})

test('批量评测中断后读取已完成进度，重测显示退步且不沿用旧评分',async t=>{
  const {send,model}=fixture(t)
  await send('new')
  await send('edit',{source})
  for(const step of [0,1])await send('confirm',{step})
  await send('questions',{questions})
  await send('confirm',{step:2})
  await assert.rejects(send('ingest',{kb:'kb'}),/中断/)
  await send('load')
  await send('reconcile',{doc:'doc'})
  await send('status')
  const {state:start}=await send('confirm',{step:3})
  const evaluate=async restart=>(await send('evaluate',{restart})).state
  let n=0
  const partial=await runBatch(start,false,evaluate,()=>n++===3)
  assert.equal(partial.rows.length,3)
  const {state:resume}=await send('load')
  assert.equal(resume.rows.length,3)
  const completed=await runBatch(resume,false,evaluate,()=>false)
  assert.deepEqual(completed.rows.map(r=>r.query),questions.map(q=>q.query))
  const {state:graded}=await send('grade',{index:0,correct:true})
  model.generate=async()=> '1'
  const rerun=await runBatch(graded,true,evaluate,()=>false)
  assert.equal(compareRuns(rerun).regressed.length,15)
  assert.ok(rerun.rows.every(r=>r.correct===null))
  await assert.rejects(send('confirm',{step:4}),/复核/)
})

test('远端状态倒退后禁止继续签收',async t=>{
  const {send,disable}=fixture(t)
  await send('new')
  await send('edit',{source})
  for(const step of [0,1]) await send('confirm',{step})
  await send('questions',{questions});await send('confirm',{step:2})
  await assert.rejects(send('ingest',{kb:'kb'}));await send('load')
  await send('reconcile',{doc:'doc'});await send('status')
  disable()
  await assert.rejects(send('confirm',{step:3}),/解析/)
})

test('换行变化不能把演练材料变成实库版本',async t=>{
  const {send}=fixture(t)
  await send('new')
  await send('edit',{source:{...pilot,text:pilot.text.replaceAll('\n','\r\n')}})
  await assert.rejects(send('confirm',{step:0}),/演练/)
})

test('200 条可覆盖全部条号并添加 5 道拒答',async t=>{
  const {send}=fixture(t)
  await send('new')
  const clauses=Array.from({length:200},(_,i)=>'第'+(i+1)+'条')
  await send('edit',{source:{...source,text:clauses.map(c=>c+' 测试。').join('\n')}})
  for(const step of [0,1])await send('confirm',{step})
  await send('questions',{questions:[...clauses.map(ref=>({query:ref+'要求',ref,expected:'测试'})),...questions.slice(-5)]})
  assert.equal((await send('confirm',{step:2})).state.step,3)
})

test('员工配置隔离，重开仅取回本人流程',async()=>{
  const home=mkdtempSync(join(tmpdir(),'zx-governance-profile-'))
  const old=process.env.DSH_HOME
  process.env.DSH_HOME=home
  try{
    for(const [profile,expected] of [['a',0],['b',0],['a',1]]){
      let dispose,route
      apply({get:key=>key==='profileContext'?{dir:join(home,profile)}:key==='connection'?{
        fetch:{register:options=>{route=options;return async()=>{}}}
      }:undefined,effect:f=>{dispose=f()}})
      async function call(action){
        const response=await route.fetch(new Request('http://localhost/',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action,revision:0,step:0,mode:'pilot'})}))
        return (await response.json()).state
      }
      try{
        assert.equal((await call('load')).step,expected)
        if(profile==='a'&&!expected)assert.equal((await call('confirm')).step,1)
      }finally{await dispose()}
    }
  }finally{
    if(old===undefined)delete process.env.DSH_HOME
    else process.env.DSH_HOME=old
    if(home.startsWith(join(tmpdir(),'zx-governance-profile-')))rmSync(home,{recursive:true,force:true})
  }
})
