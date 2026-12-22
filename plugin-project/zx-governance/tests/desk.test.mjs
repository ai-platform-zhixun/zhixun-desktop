import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorkbench} from '../src/workflow.ts'
import {inspectText,project} from '../src/cleaning.ts'

function batch(t,generate){
 const w=openWorkbench(':memory:',{model:()=>generate?{id:'test',generate}:undefined})
 t.after(()=>w.close())
 let s
 return async(action,data={})=>{
   const output=await w.run({action,revision:s?.revision,mode:s?.mode,task:s?.task,...data},AbortSignal.timeout(3000))
   s=output.state
   return output
 }
}
const a={title:'甲',origin:'办公室',version:'甲1',text:'第一章 夜间值班\n第一条 交接见附件一。'}
const b={title:'乙',origin:'库房',version:'乙1',text:'第一条 仅限夜间借用。\n第二条 详见附件二。'}
test('按员工选定的文件跨件找缺件，跳过演练，保留已登记的补件原因，不切任务或写决定',async t=>{
 const run=batch(t)
 await run('new')
 const left=(await run('collect',{source:a})).state.task
 await run('confirm',{step:0})
 await run('decide',{line:2,choice:{action:'hold',reason:'请补交附件一'}})
 const before=(await run('collect',{source:b})).state
 const ids=[left,before.task]
 const {state,survey}=await run('survey',{ids,request:'哪些文件还需要补材料？'})
 assert.deepEqual(state,before)
 assert.equal(survey.hits.length,2)
 assert.equal(survey.hits[0].note,'请补交附件一')
 assert.equal(survey.hits[1].line,2)
 assert.equal(survey.hits[1].raw,'第二条 详见附件二。')
 assert.equal((await run('survey',{ids,request:'检查适用范围和例外'})).survey.total,2)
 assert.equal((await run('survey',{ids:[left],request:'查找 夜间'})).survey.total,1)
 await assert.rejects(run('survey',{ids:['pilot'],request:'整理补件'}))
 await assert.rejects(run('survey',{ids:[],request:'找附件'}))
 await assert.rejects(run('survey',{ids,request:'自动发布'}),/查找/)
})
test('模型仅收到候选摘录，伪造证据不能绑定原文，失败仍交付完整本机检查',async t=>{
 const calls=[]
 const run=batch(t,async(system,input)=>{
   calls.push(input)
   if(calls.length===2)throw Error('断开')
   return JSON.stringify([{item:1,quote:'交接见附件一',advice:'请提供交接清单'},{item:2,quote:'伪造附件',advice:'错误意见'}])
 })
 await run('new')
 const left=(await run('collect',{source:a})).state.task
 const right=(await run('collect',{source:b})).state.task
 const data={ids:[left,right],request:'整理补件清单'}
 await run('survey',data)
 assert.equal(calls.length,0)
 const {survey}=await run('survey',{...data,ai:true})
 assert.equal(calls.length,1)
 assert.doesNotMatch(calls[0],/夜间|办公室|库房/)
 assert.equal(survey.hits[0].advice,'请提供交接清单')
 assert.equal(survey.hits[1].advice,undefined)
 const again=await run('survey',{...data,ai:true})
 assert.equal(again.survey.hits.length,2)
 assert.ok(again.survey.warning)
})
test('清洗推演保留章节，拒绝忽略待补和重复条号，不修改原报告',()=>{
 const report=inspectText('第一章 夜间\n第一条 需登记。\n第 1 页 共 1 页')
 const snapshot=structuredClone(report)
 assert.deepEqual(project(report),[{ref:'第一条',text:'【第一章 夜间】需登记。'}])
 assert.deepEqual(report,snapshot)
 assert.throws(()=>project(inspectText(a.text)),/待补/)
 assert.throws(()=>project(inspectText('第一条 甲。\n第一条 乙。')),/重复/)
})

test('同一引文在多份摘录中出现时拒绝把意见挂到任意文件',async t=>{
 const run=batch(t,async()=>JSON.stringify([{item:2,quote:'仅限夜间',advice:'借用时间'}]))
 await run('new')
 const left=(await run('collect',{source:{...a,text:'第一条 仅限夜间退还。'}})).state.task
 const right=(await run('collect',{source:b})).state.task
 const {survey}=await run('survey',{ids:[left,right],request:'检查限制',ai:true})
 assert.equal(survey.analyzed,0)
})
test('导出或跳转前拒绝已过期的原件或复核记录',async t=>{
 const run=batch(t)
 await run('new')
 const left=(await run('collect',{source:a})).state.task
 const right=(await run('collect',{source:b})).state.task
 const {survey}=await run('survey',{ids:[left,right],request:'整理补件清单'})
 await run('verifySurvey',{scope:survey.scope})
 await run('confirm',{step:0})
 await assert.rejects(run('verifySurvey',{scope:survey.scope}),/重新检查/)
 await assert.rejects(run('switch',{id:right,evidenceRevision:0}),/重新检查/)
})
test('预审把原文整句中的单个明确施行日期提取为字段，多日期不猜测',async t=>{
 const generate=async (system,input)=>system.startsWith('提取')?JSON.stringify({title:'管理办法',effective:JSON.parse(input)[0].split('\n')[1]}):'[]'
 const run=batch(t,generate)
 await run('new')
 for(const [sentence,date] of [['本规定自2026年5月1日起施行。','2026年5月1日'],['2026年4月1日印发，2026年5月1日施行。',undefined]]){
   await run('collect',{source:{...a,text:'管理办法\n'+sentence+'\n第一条 登记。'}})
   assert.equal((await run('extract')).extracted.effective,date)
 }
})

test('长行围绕命中位置给模型提供证据',async t=>{
 let excerpt=''
 const run=batch(t,async(_,input)=>{excerpt=JSON.parse(input).evidence[0].text;return '[]'})
 await run('new')
 const id=(await run('collect',{source:{...a,text:'第一条 '+'甲'.repeat(500)+'详见附件二。'}})).state.task
 await run('survey',{ids:[id],request:'整理补件清单',ai:true})
 assert.match(excerpt,/详见附件二/)
 assert.ok(excerpt.length<=380)
})

test('大批检查标出截断范围，模型仅分析前 12 处，最多返回 100 段供查看',async t=>{
 let count=0
 const run=batch(t,async(_,input)=>{
   count=JSON.parse(input).evidence.length
   return '[]'
 })
 await run('new')
 const id=(await run('collect',{source:{...a,text:Array.from({length:105},(_,i)=>'第'+(i+1)+'条 每晚仅限登记。').join('\n')}})).state.task
 const {survey}=await run('survey',{ids:[id],request:'检查例外',ai:true})
 assert.equal(survey.total,105)
 assert.equal(survey.hits.length,100)
 assert.equal(count,12)
 assert.equal(survey.analyzed,0)
 await assert.rejects(run('survey',{ids:Array.from({length:51},(_,i)=>'remote:'+i),request:'检查例外'}),/50/)
})
test('业务问法只接受可回到问题的检索词，不让模型增加其他检索内容',async t=>{
 const run=batch(t,async(system)=>system.startsWith('为制度治理')?'["夜间","附件"]':'[]')
 await run('new')
 const id=(await run('collect',{source:a})).state.task
 const {survey}=await run('survey',{ids:[id],request:'帮我找找夜间作业',ai:true})
 assert.equal(survey.total,1)
 assert.equal(survey.hits[0].line,1)
 assert.doesNotMatch(survey.check,/附件/)
})
test('跨件分析不能访问未锁定草稿',async t=>{
 const run=batch(t)
 await run('new')
 await run('create')
 const s=(await run('edit',{source:a})).state
 await assert.rejects(run('survey',{ids:[s.task],request:'整理补件清单'}),/未锁定/)
})
