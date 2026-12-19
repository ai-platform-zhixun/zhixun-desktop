import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorkbench} from '../src/workflow.ts'

const source={title:'值班制度',version:'V1',origin:'合成',text:'第一条 登记。\r\n第 1 页 共 2 页\r\n第二条 主管复核。  '}
function start(t,options={}){
 const w=openWorkbench(':memory:',options)
 t.after(()=>w.close())
 let s
 async function send(action,data={}){
  const out=await w.run({revision:s?.revision,task:s?.task,mode:s?.mode,action,...data},AbortSignal.timeout(3000))
  s=out.state
  return out
 }
 return {send}
}
test('任务按内容查重，保留原始换行和末尾，切换后恢复审核进度并拒绝过期写入',async t=>{
 const {send}=start(t)
 await send('new')
 const {state:a}=await send('collect',{source})
 assert.equal(a.source.text,source.text)
 await assert.rejects(send('collect',{source:{...source,title:'同文'}}),/重复/)
 await send('confirm',{step:0})
 await assert.rejects(send('confirm',{step:1}),/待处理/)
 await send('decide',{line:2,choice:{action:'exclude',reason:'核对页脚'}})
 const {state:b}=await send('collect',{source:{...source,version:'V2',text:'第一条 保管。'}})
 await assert.rejects(send('edit',{task:a.task,source}),/刷新/)
 const loaded=await send('switch',{id:a.task})
 assert.notEqual(a.task,b.task)
 assert.ok(loaded.library.length>=2)
 assert.equal(loaded.state.clean.decisions[2].action,'exclude')
 await send('undo')
 await assert.rejects(send('confirm',{step:1}),/待处理/)
 await send('decide',{line:2,choice:{action:'exclude',reason:'核对页脚'}})
 const {state:ok}=await send('confirm',{step:1})
 assert.equal(ok.clauses.length,2)
 assert.equal(ok.source.text,source.text)
 assert.ok(!ok.clauses[0].text.includes('页'))
 await send('reopen',{step:0})
 await assert.rejects(send('edit',{source:{...source,text:'第一条 修改原件。'}}),/原件/)
 await send('edit',{source:{...source,version:'勘误版'}})
 const {state:again}=await send('confirm',{step:0})
 assert.equal(again.clean.history.length,1)
 assert.equal(again.clean.decisions[2].action,'exclude')
 assert.equal(again.pending,0)
})
test('登记助手只提取有原文依据的文号和日期，不覆盖来源',async t=>{
 const {send}=start(t,{model:()=>({id:'mock',generate:async()=>JSON.stringify({title:'虚构名称',version:'仓发〔2026〕3号',effective:'2026年5月1日',origin:'伪造'})})})
 await send('new')
 await send('edit',{source:{...source,text:'仓发〔2026〕3号，自2026年5月1日起施行。\n第一条 登记。'}})
 const result=await send('extract')
 assert.deepEqual(result.extracted,{version:'仓发〔2026〕3号',effective:'2026年5月1日'})
 assert.equal(result.state.source.title,source.title)
})

test('仅能成组排除完整连续且纯页码的行，一次撤销整组',async t=>{
 const {send}=start(t)
 await send('new')
 await send('collect',{source:{...source,text:source.text+'\n第 2 页 共 2 页'}})
 await send('confirm',{step:0})
 await assert.rejects(send('pages',{lines:[1,2,4]}),/页码/)
 const {state}=await send('pages',{lines:[2,4]})
 assert.equal(state.pending,0)
 assert.equal(state.clean.decisions[4].action,'exclude')
 assert.equal((await send('undo')).state.pending,2)
})

test('50 页合成制度只需一次页码处理，撤销恢复全部 50 行，正文逐字不变',async t=>{
 const {send}=start(t)
 const paragraphs=Array.from({length:50},(_,i)=>'第'+(i+1)+'条 组别 '+(i+1)+' 不得擅自修改数量，紧急情况除外。')
 const text=paragraphs.map((p,i)=>p+'\n第 '+(i+1)+' 页 共 50 页').join('\n')
 await send('new')
 await send('collect',{source:{...source,text}})
 assert.equal((await send('confirm',{step:0})).state.pending,50)
 const lines=paragraphs.map((p,i)=>(i+1)*2)
 await send('pages',{lines})
 assert.equal((await send('undo')).state.pending,50)
 const {state:batch}=await send('pages',{lines})
 const {state:clean}=await send('confirm',{step:1})
 assert.equal(batch.pending,0)
 assert.equal(new Set(batch.clean.history.map(item=>item.batch)).size,1)
 assert.equal(clean.source.text,text)
 assert.deepEqual(clean.clauses.map(c=>c.ref+' '+c.text),paragraphs)
})
test('页码缺失、页序倒置、夹带文字均禁止批量排除',async t=>{
 const {send}=start(t)
 await send('new')
 for(const suffix of ['第 3 页 共 3 页','第 1 页 共 2 页','第 2 页 共 2 页 注意保密']){
  await send('collect',{source:{...source,text:source.text+'\n'+suffix}})
  await send('confirm',{step:0})
  await assert.rejects(send('pages',{lines:[2,4]}),/页码/)
 }
})

test('AI 诊断不会自动签收，不能批量排除未经复核的页脚，待补可续办',async t=>{
 const {send}=start(t,{model:()=>({id:'mock',generate:async()=>JSON.stringify([{line:2,action:'exclude',reason:'识别为页脚'}])})})
 await send('new');await send('collect',{source});await send('confirm',{step:0})
 const ai=await send('diagnose')
 assert.equal(ai.state.clean.suggestions[0].line,2)
 assert.deepEqual(ai.state.clean.decisions,{})
 await assert.rejects(send('confirm',{step:1}),/待处理/)
 await send('decide',{line:2,choice:{action:'hold',reason:'需核原件'}})
 await assert.rejects(send('confirm',{step:1}),/待处理/)
 assert.ok((await send('load')).library.some(item=>item.hold))
})
