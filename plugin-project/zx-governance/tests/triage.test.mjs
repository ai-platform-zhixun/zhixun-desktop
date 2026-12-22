import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorkbench} from '../src/workflow.ts'
import {inspectText} from '../src/cleaning.ts'
import {prioritize,scan,priority} from '../src/triage.ts'

const source={title:'仓库规定',origin:'收件',version:'V1',text:'样发〔2026〕3号\n第一章 值班\n第一条 见附件一。\n第 1 页 共 2 页\n第二条 核实。第三条 登记。\n第 2 页 共 2 页'}
function setup(t,generate){
 const w=openWorkbench(':memory:',{model:()=>generate?{id:'test',generate}:undefined})
 t.after(()=>w.close())
 let s
 return async(action,params={})=>{
   const result=await w.run({action,mode:s?.mode,revision:s?.revision,task:s?.task,...params},AbortSignal.timeout(3000))
   s=result.state
   return result
 }
}
test('先核查缺件与正文边界，已登记待补的项暂时排到末尾，保留原始阅读顺序',()=>{
 const {lines}=inspectText(source.text)
 const review=prioritize(lines)
 assert.equal(review[0].line,3)
 assert.equal(lines[0].line,1)
 assert.ok(review.findIndex(l=>l.line===5)<review.findIndex(l=>l.line===4))
 const next=prioritize(inspectText(source.text,{3:{action:'hold',reason:'等补件'}}).lines)
 assert.notEqual(next[0].line,3)
 assert.equal(next.at(-1).line,3)
 assert.deepEqual(scan(source).pages,[4,6])
})
test('收件即检查，列表只带摘要，待补优先级低于可以继续的事项',async t=>{
 const send=setup(t)
 await send('new')
 const first=await send('collect',{source})
 const item=first.library.find(i=>i.id===first.state.task)
 assert.equal(item.scan.issue,'疑似缺件')
 assert.equal(item.scan.line,3)
 assert.equal(item.scan.pending,6)
 assert.equal(first.state.step,0)
 assert.equal(first.state.clean,undefined)
 assert.ok(!JSON.stringify(item).includes('见附件'))
 await send('confirm',{step:0})
 const out=await send('decide',{line:3,choice:{action:'hold',reason:'等待附件'}})
 const partial=out.library.find(i=>i.id===item.id)
 assert.notEqual(partial.scan.line,3)
 assert.ok(priority(partial)<priority({...partial,scan:{...partial.scan,open:0}}))
})
test('预审逐份保留可核验字段和建议，重开后可以继续，签收仍由员工操作',async t=>{
 const calls=[]
 const send=setup(t,async (system,input)=>{
  calls.push(input)
  return system.startsWith('提取')?'{"version":"样发〔2026〕3号","effective":"虚构"}':'[{"line":3,"action":"hold","reason":"引用了附件"},{"line":999,"action":"exclude","reason":"伪造"}]'
 })
 await send('new')
 const {state:a}=await send('collect',{source})
 assert.equal(calls.length,0)
 await send('prepare')
 await send('create')
 const {state:b}=await send('switch',{id:a.task})
 assert.deepEqual(b.prepared.fields,{version:'样发〔2026〕3号'})
 assert.equal(b.prepared.suggestions.length,1)
 assert.equal(b.source.version,'V1')
 assert.equal(b.step,0)
 assert.equal(b.clean,undefined)
 const {state:c}=await send('confirm',{step:0})
 assert.equal(c.pending,6)
 assert.deepEqual(c.clean.decisions,{})
 assert.equal(c.clean.suggestions[0].line,3)
 await assert.rejects(send('prepare'),/当前步骤/)
})
test('后台预审不占用其他任务，员工修改过的版本拒收迟到结果',async t=>{
 const wait=Promise.withResolvers()
 const started=Promise.withResolvers()
 const w=openWorkbench(':memory:',{model:()=>({id:'test',generate:async system=>{
   started.resolve()
   await wait.promise
   return system.startsWith('提取')?'{"version":"样发〔2026〕3号"}':'[]'
 }})})
 t.after(()=>w.close())
 const send=(action,s,extra={})=>w.run({action,mode:s?.mode,revision:s?.revision,task:s?.task,...extra},AbortSignal.timeout(3000))
 const {state:init}=await send('new')
 const {state:a}=await send('collect',init,{source})
 const {state:b}=await send('collect',a,{source:{...source,text:'第一条 另一份制度。'}})
 const job=send('prepare',a,{background:true})
 await Promise.race([started.promise,job])
 assert.equal((await send('load')).state.task,b.task)
 const current=await send('switch',b,{id:a.task})
 await send('edit',current.state,{source:{...source,version:'V2'}})
 wait.resolve()
 await assert.rejects(job,/刷新/)
 const latest=await send('load')
 assert.equal(latest.state.source.version,'V2')
 assert.equal(latest.state.prepared,undefined)
})
test('重新预审部分失败、按组去页及撤销均保留仍适用的建议',async t=>{
 let partial=false
 const send=setup(t,async system=>system.startsWith('提取')?'{"version":"样发〔2026〕3号"}':
   partial?'[]':'[{"line":3,"action":"hold","reason":"核对附件"},{"line":4,"action":"exclude","reason":"页码"}]')
 await send('new')
 await send('collect',{source})
 await send('prepare')
 partial=true
 const again=await send('prepare')
 assert.equal(again.state.prepared.suggestions.length,2)
 assert.match(again.state.prepared.warning,/沿用/)
 await send('confirm',{step:0})
 const removed=await send('pages',{lines:[4,6]})
 assert.deepEqual(removed.state.clean.suggestions.map(s=>s.line),[3])
 const undone=await send('undo')
 assert.deepEqual(undone.state.clean.suggestions.map(s=>s.line).sort(),[3,4])
})
test('全文退回后改为节选，不把旧的跳号建议带入新范围',async t=>{
 const send=setup(t,async system=>system.startsWith('提取')?'{}':'[{"line":2,"action":"hold","reason":"可能缺少前两条"}]')
 await send('new')
 const excerpt={...source,text:'制度\n第三条 内容。'}
 await send('collect',{source:excerpt})
 await send('prepare')
 assert.equal((await send('confirm',{step:0})).state.clean.suggestions.length,1)
 await send('reopen',{step:0})
 await send('edit',{source:{...excerpt,excerpt:true}})
 const {state}=await send('confirm',{step:0})
 assert.equal(state.prepared,undefined)
 assert.equal(state.clean.suggestions.length,0)
 assert.equal(state.scan.groups.includes('条号跳号'),false)
})
test('没有待办行但缺少有效条款的清洗稿仍需校正',async t=>{
 const send=setup(t)
 await send('new')
 await send('collect',{source:{...source,text:'标题'}})
 await send('confirm',{step:0})
 const r=await send('decide',{line:1,choice:{action:'meta',reason:'版本标题'}})
 assert.equal(r.state.pending,0)
 assert.match(r.state.scan.blocked,/条号/)
 await assert.rejects(send('confirm',{step:1}),/条号/)
})
test('单项模型失败保留其余成果，全部失败不损坏原件',async t=>{
 let down=false
 const send=setup(t,async system=>{
  if(down||system.startsWith('提取'))throw Error('内部细节')
  return '[{"line":3,"action":"hold","reason":"待补"}]'
 })
 await send('new')
 const {state:a}=await send('collect',{source})
 const out=await send('prepare')
 assert.ok(out.state.prepared.warning.includes('登记'))
 assert.ok(!out.state.prepared.warning.includes('内部细节'))
 down=true
 await assert.rejects(send('prepare'),/预审/)
 const {state:b}=await send('load')
 assert.equal(b.original,a.original)
 assert.deepEqual(b.prepared,out.state.prepared)
})
