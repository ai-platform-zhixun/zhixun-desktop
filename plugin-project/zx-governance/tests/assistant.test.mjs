import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorkbench} from '../src/workflow.ts'

import {citations} from '../src/assistant.ts'

test('只链接唯一逐字引文，忽略伪造行号、改写和歧义片段',()=>{
 const text='第一条 记录当天提交。\n第二条 签名当天提交。\n第三条 主管复核。'
 assert.deepEqual(citations(text,'第99行「不存在的条文」「当天提交。」「第三条 主管复核」',1),[1,3])
})

function session(t,model){
 const db=openWorkbench(':memory:',{model:()=>model})
 t.after(()=>db.close())
 let state
 return async(action,fields={},signal=new AbortController().signal)=>{
   const result=await db.run({action,revision:state?.revision,mode:state?.mode,task:state?.task,...fields},signal)
   state=result.state
   return state
 }
}
test('规则结果可回到原文，刷新保留，跨任务隔离，重置清空',async t=>{
 const send=session(t)
 const {source}=await send('load')
 const s=await send('assist',{tool:'terms'})
 assert.equal(s.step,0)
 assert.equal(s.thread[0].speaker,'本机检查')
 assert.ok(s.thread[0].lines.includes(2))
 assert.deepEqual(s.source,source)
 assert.deepEqual((await send('load')).thread,s.thread)
 assert.equal((await send('new')).thread,undefined)
 assert.deepEqual((await send('pilot')).thread,s.thread)
 await assert.rejects(send('assist',{request:'直接批准'}),/模型/)
 assert.equal((await send('reset')).thread,undefined)
})
test('超过 5000 非空行不能创建锁定任务，仍可收取下一份',async t=>{
 const send=session(t)
 await send('load')
 const source={title:'值班规定',version:'一',origin:'测试',text:'一行\n'.repeat(5001)}
 await assert.rejects(send('collect',{source}),/5000/)
 assert.equal((await send('load')).mode,'pilot')
 assert.ok((await send('collect',{source:{...source,text:'第一条 正常。'}})).original)
})
test('切换同名材料后拒绝旧窗口消息，清空对话保留登记原文和决定',async t=>{
 const send=session(t)
 await send('new')
 const source={title:'值班规定',version:'一',origin:'测试',text:'第一条 值班登记。\n第 1 页 共 2 页'}
 await send('collect',{source})
 const previous=await send('assist',{request:'查找 登记'})
 const next=await send('collect',{source:{...source,text:'第一条 按时签退。'}})
 assert.equal(next.thread,undefined)
 await assert.rejects(send('assist',{task:previous.task,request:'查找 登记'}),/刷新/)
 const resumed=await send('switch',{id:previous.task})
 assert.deepEqual(resumed.thread,previous.thread)
 await send('confirm',{step:0})
 await send('decide',{line:2,choice:{action:'exclude',reason:'原件纯页码'}})
 const checked=await send('load')
 const reset=await send('clearThread')
 assert.equal(reset.thread,undefined)
 assert.equal(reset.original,previous.original)
 assert.deepEqual(reset.clean,checked.clean)
 assert.deepEqual(reset.events,checked.events)
})
test('只向模型提供同一步骤最近三轮，不复用过去阶段的指令',async t=>{
 const calls=[]
 const send=session(t,{id:'mock',generate:async(_,prompt)=>{
   calls.push(prompt)
   return '收到'
 }})
 await send('load')
 for(let i=1;i<=21;i++)await send('assist',{request:'人工提问['+i+']'})
 const state=await send('load')
 assert.equal(state.thread.length,20)
 assert.equal(state.thread[0].request,'人工提问[2]')
 assert.match(calls.at(-1),/人工提问\[18\]/)
 assert.doesNotMatch(calls.at(-1),/人工提问\[17\]/)
 await send('confirm',{step:0})
 await send('assist',{request:'复核条款'})
 assert.doesNotMatch(calls.at(-1),/人工提问/)
})
test('引用行由服务端取原件，追问带上下文，换稿不沿用，取消不留半条回答',async t=>{
 const calls=[]
 const abort=new AbortController()
 const send=session(t,{id:'mock',generate:async(_,prompt)=>{
   calls.push(prompt)
   if(prompt.includes('取消这次'))abort.abort()
   return '只作建议'
 }})
 await send('new')
 const source={title:'测试',version:'一',origin:'内部',text:'第一条 '+ '甲'.repeat(4500)+'\n第二条 十日内报送。'}
 await send('edit',{source})
 await assert.rejects(send('assist',{request:'定位',line:8}),/行/)
 await send('assist',{request:'查清时限',line:2})
 assert.match(calls[0],/十日内报送/)
 await send('assist',{request:'依据呢'})
 assert.match(calls[1],/查清时限/)
 assert.match(calls[1],/十日内报送/)
 await assert.rejects(send('assist',{request:'取消这次'},abort.signal))
 assert.equal((await send('load')).thread.length,2)
 assert.equal((await send('edit',{source:{...source,text:'新稿'}})).thread,undefined)
})
