import test from 'node:test'
import assert from 'node:assert/strict'
import { openWorkbench } from '../src/workflow.ts'
import { selectEvidence, hostModel } from '../src/model.ts'

function setup(t, options = {}) {
  const service = openWorkbench(':memory:', options)
  t.after(() => service.close())
  let current
  async function send(action, fields = {}) {
    const output = await service.run({ action, revision: current?.revision, ...fields }, AbortSignal.timeout(3000))
    current = output.state
    return output
  }
  const next = () => send('confirm', { step: current.step })
  return { send, next, state: () => current }
}

test('禁止跳步、旧窗口覆盖、未验收问答和伪造成绩', async t => {
  const {send, next, state} = setup(t)
  await send('load')
  await assert.rejects(send('confirm', {step: 2}), /步骤/)
  await assert.rejects(send('ask', {query:'制度'}), /开通/)
  await next()
  await assert.rejects(send('confirm', {step: 1, revision: 0}), /刷新/)
  await next()
  await next()
  await next()
  assert.equal(state().step,4)
  await assert.rejects(send('confirm', {step:4, rows:[{correct:true}]}), /评测/)
  await send('evaluate')
  await assert.rejects(next(), /复核/)
  for (let i=0; i<state().rows.length; i++) await send('grade', {index:i,correct:i!==0})
  await assert.rejects(next(), /达标/)
  await send('grade',{index:0,correct:true})
  await next()
  await next()
  assert.equal(state().step,6)
  const {answer} = await send('ask',{query:state().questions[0].query})
  assert.equal(answer.answeredRef,state().questions[0].ref)
  await send('reopen',{step:1})
  assert.equal(state().rows.length,0)
  assert.equal(state().step,1)
  await assert.rejects(send('ask',{query:'问题'}), /开通/)
})

test('来源回退保留历史，禁止演练写入，无法使用未配置的实库', async t=>{
  const {send,next,state}=setup(t)
  await send('load')
  await send('edit',{source:{...state().source, text:''}})
  await assert.rejects(next(),/正文/)
  await send('reset')
  await next()
  await next()
  await next()
  await assert.rejects(send('ingest'), /演练/)
  assert.ok(state().events.length)
  await send('new')
  assert.equal(state().mode,'remote')
  await assert.rejects(send('list'),/配置/)
})

test('模型仅能选择候选条款，不接受自创引用、截断答复或泄漏标准答案', async ()=>{
  const hits=[{ref:'第七条',text:'材料交档'}]
  let sent=''
  assert.equal(await selectEvidence(async (_,prompt)=>{sent=prompt;return '1'},'如何归档',hits,new AbortController().signal),'第七条')
  assert.match(sent,/材料交档/)
  await assert.rejects(selectEvidence(async ()=>'2','问题',hits,new AbortController().signal),/证据/)
  const model=hostModel({get:name=>name==='llm'?{async *stream(){
    yield {type:'text-delta',text:'1',index:0}
    yield {type:'finish',reason:{kind:'error'}}
  }}:{currentSelection:()=>({model:'demo',provider:'local'})}})
  await assert.rejects(model.generate('system','user',new AbortController().signal),/模型/)
})
