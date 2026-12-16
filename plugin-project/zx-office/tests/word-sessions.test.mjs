import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WordSessions, wordContext } from '../src/word-sessions.ts'
import { WordHistory } from '../src/history-store.ts'
import { delivery } from '../src/word-delivery.ts'

function fixture(){
  const hooks={}, groups={finance:{sessionIds:[]},sales:{sessionIds:[]}}
  const agents=new Map(),titles=new Map()
  const services={
    workspaceRegistry:{get:id=>groups[id],archivedSessionIds:[]},
    sessions:{flush:async()=>true},
    sessionController:{
      async create({sessionId:id,workspaceId}){
        const log=[]
        const session={id,deriveMessages:()=>log}
        let abort
        const agent={session,status:'idle',cancel(){abort.abort()},
          async followup(message){
            agent.status='running'
            abort=new AbortController()
            const signal=abort.signal
            await hooks['agent/pre-step']({agent,messages:[message],turn:1,signal},async()=>({kind:'enter'}))
            log.push(message)
            try{
              const stream=hooks['llm/stream']({sessionId:id,signal},()=>assert.fail('duplicate model call'))
              for await(const chunk of stream)if(chunk.type==='block-end')log.push({role:'assistant',content:[chunk.block]})
            }catch(e){if(!signal.aborted)throw e}
            finally{agent.status='idle';hooks['session/event'](session,{type:'turn/end',data:{turn:1}})}
          }}
        agents.set(id,agent)
        groups[workspaceId].sessionIds.push(id)
        return {sessionId:id}
      },
      async rename({sessionId,title}){titles.set(sessionId,title)},
      async resolveAgent(id){return {agent:agents.get(id)}},
      async list(){return {items:[...agents.keys()].map(sessionId=>({sessionId,projections:{values:{title:titles.get(sessionId)}}}))}}
    }
  }
  const words=new WordSessions({get:id=>services[id],on:(name,fn)=>{hooks[name]=fn}},':memory:')
  const doc=randomUUID()
  const send=(op,data={})=>words.request({workspace:'finance',doc,op,name:'月报.docx',text:'复核',...data},AbortSignal.timeout(2000))
  return {words,send,agents,groups,doc,hooks,services}
}
test('open is lazy, first send binds, switching by file and workspace isolates the single host log',async t=>{
  const {words,send,agents,doc,hooks}=fixture()
  t.after(()=>words.close())
  assert.deepEqual(await send('list'),[])
  assert.equal(agents.size,0)
  const first=await send('start')
  assert.equal(hooks['llm/stream']({sessionId:first.session,signal:AbortSignal.timeout(1000)},()=>42),42)
  await assert.rejects(send('start',{session:first.session}),/正在回复/)
  await send('finish',{...first,text:'按环比计算'})
  await assert.rejects(send('finish',first),/已结束/)
  const file=randomUUID()
  assert.deepEqual(await send('list',{doc:file}),[])
  await send('bind',{previous:doc,doc:file,session:first.session})
  const second=await send('start',{doc:file,text:'汇报'})
  assert.deepEqual(second.context,[])
  await send('finish',{...second,doc:file,text:'已复核'})
  assert.equal((await send('list',{doc:file})).length,2)
  assert.equal((await send('read',{session:first.session}))[1].text,'按环比计算')
  assert.deepEqual(await send('list',{workspace:'sales'}),[])
  await assert.rejects(send('read',{workspace:'sales',session:first.session}),/不属于/)
  const next=await send('start',{session:first.session})
  assert.equal(next.context.length,2)
  await send('cancel',next)
  await assert.rejects(send('check',next))
})
test('archive or removal revokes active write checks and history without touching files',async t=>{
  const {send,words,services}=fixture()
  t.after(()=>words.close())
  const run=await send('start')
  services.workspaceRegistry.archivedSessionIds.push(run.session)
  await assert.rejects(send('check',run),/归档/)
  assert.deepEqual(await send('list'),[])
  await assert.rejects(send('finish',run),/已结束/)
})
test('editor context stays bounded without splitting the first exchange or modifying history',()=>{
  const lines=Array.from({length:100},(_,i)=>({role:i%2?'assistant':'user',text:'x'.repeat(8)}))
  assert.equal(wordContext(lines,40).length,4)
  assert.equal(wordContext(lines).length,24)
  assert.equal(lines.length,100)
})
test('file replacement, Save As and a changed hash are not proof of identity',()=>{
  const store=new WordHistory(':memory:',{})
  try{
    const id=store.document('dev-a','hash')
    assert.equal(store.document('dev-a','hash'),id)
    assert.notEqual(store.document('dev-b','hash'),id)
    assert.notEqual(store.document('dev-a','other'),id)
    assert.equal(store.document('new-atomic-id','edited',id),id)
    assert.equal(store.document('new-atomic-id','edited'),id)
  }finally{store.close()}
})
test('the delivery coordinates choose the file, edits leave both the delivery and working version accessible',async()=>{
  const root=await mkdtemp(join(tmpdir(),'zx-session-'))
  try{
    const path=join(root,'报告.docx')
    const original=Buffer.from([80,75,3,4,1])
    await writeFile(path,original)
    const services={sessionQuery:{readEvent:async()=>({target:{type:'deliverables/presented',data:{files:[{path:'报告.docx'}]}},session:{cwd:root}})},
      workspaceFiles:{stat:async(_,file)=>{assert.equal(file,'报告.docx');return {absolutePath:path}}}}
    const open=(op,index=0)=>delivery({get:id=>services[id]},root,{op,session:'s',seq:1,index,path:'bad.docx'},AbortSignal.timeout(3000))
    assert.equal(await open('delivery',1),null)
    await open('capture')
    const copy=await open('delivery')
    await writeFile(copy.path,'edited')
    assert.deepEqual(await readFile(path),original)
    assert.equal((await open('delivery')).changed,true)
    assert.deepEqual(await readFile((await open('original')).path),original)
    assert.equal(await readFile(copy.path,'utf8'),'edited')
  }finally{await rm(root,{recursive:true,force:true,maxRetries:5})}
})
