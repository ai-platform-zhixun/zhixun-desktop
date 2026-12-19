import assert from 'node:assert/strict'
import test from 'node:test'
import { issue, compareRuns, nextReview, runBatch, snapshot } from '../src/review.ts'
import { openWorkbench } from '../src/workflow.ts'

const good={query:'谁签字？',ref:'第一条',expected:'主管',hits:[{ref:'第一条',text:'主管签字。'}],answeredRef:'第一条',correct:true}
const miss={...good,query:'何时办理？',ref:'第二条',answeredRef:'',correct:null}
const unsafe={...good,query:'收费吗？',ref:'',correct:null}
const state={rows:[good,miss,unsafe],questions:[good,miss,unsafe],engine:'one',fingerprint:'sample',mode:'remote'}

test('优先审查应拒未拒，区分漏召回、错选、误拒与人工判错',()=>{
  assert.equal(nextReview([{...good,correct:null},miss,unsafe]),2)
  assert.deepEqual([unsafe,miss,{...good,answeredRef:'第三条'},{...good,answeredRef:''},{...good,correct:false},good].map(issue),
    ['应拒未拒','漏召回','选错条款','误拒答','人工判错',''])
  assert.equal(nextReview([good,{...miss,correct:false}]),1)
})

test('按同版同题对比，区分改善和退步，不能把改题与复核结果算作模型改善',()=>{
  const previous=snapshot(state)
  const next={...state,previous,rows:[{...unsafe,answeredRef:''},{...good,answeredRef:''},miss]}
  assert.deepEqual(compareRuns(next),{improved:[0],regressed:[1],same:1,unmatched:0})
  assert.equal(compareRuns({...next,rows:[{...good,expected:'负责人'}]}).unmatched,1)
  assert.equal(compareRuns({...next,fingerprint:'changed'}),undefined)
  assert.equal(compareRuns({...next,mode:'pilot'}),undefined)
  assert.equal(snapshot({...state,rows:[good]}),undefined)
})

test('中断可续，不重发已入账的题，旧响应和无进度均停止',async()=>{
  const calls=[]
  let current={...state,rows:[],revision:7,step:4}
  const send=async restart=>{
    calls.push(restart)
    current={...current,revision:current.revision+1,rows:state.rows.slice(0,current.rows.length+1)}
    return current
  }
  await runBatch(current,false,send,()=>calls.length===1)
  assert.equal(current.rows.length,1)
  await assert.rejects(runBatch(current,false,async()=>current,()=>false),/进度/)
  await assert.rejects(runBatch(current,false,async()=>{throw Error('断开')},()=>false),/断开/)
  await runBatch(current,false,send,()=>false)
  assert.deepEqual(calls,[false,false,false])
  assert.equal(current.rows.length,3)
})

test('重测留存上一轮但清除签收，退回修改来源和恢复演练均不能带入旧成绩',async t=>{
  const service=openWorkbench(':memory:')
  t.after(()=>service.close())
  let s
  async function send(action,fields={}){
    s=(await service.run({action,revision:s?.revision,...fields},AbortSignal.timeout(3000))).state
  }
  await send('load')
  for(let step=0;step<4;step++) await send('confirm',{step})
  await send('evaluate')
  await send('grade',{index:0,correct:true})
  await send('evaluate',{restart:true})
  assert.equal(s.previous.rows.length,10)
  assert.equal(s.rows[0].correct,null)
  assert.equal(compareRuns(s).same,10)
  await send('reopen',{step:0})
  assert.equal(s.previous,undefined)
  await send('reset')
  assert.equal(s.previous,undefined)
})
