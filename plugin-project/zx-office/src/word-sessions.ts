/** Word owns the edit. The host Agent owns the only durable conversation. */
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { StreamChunk } from '../../../packages/llm/llm/src/types.ts'

type Message = {
  id:string; role:string; source?:{kind:string}
  content:readonly {type:string;text?:string}[]
}
type Session = { id:string; deriveMessages():readonly Message[] }
type Agent = {
  status:string; session:Session
  followup(message:Message):void
  cancel(reason:{kind:'user'}):void
}
type Step = {agent:Agent;messages:Message[];turn:number;signal:AbortSignal}
type Decision = {kind:string}
type Summary = {sessionId:string; updatedAt?:number; projections?:{values:{title?:string}}}
export type WordHost = {
  get(name:'workspaceRegistry'):{
    get(id:string):{sessionIds:readonly string[];title:string}|undefined
    archivedSessionIds:readonly string[]
  }
  get(name:'sessionController'):{
    create(input:{sessionId:string;workspaceId:string}):Promise<{sessionId:string}>
    rename(input:{sessionId:string;title:string}):Promise<unknown>
    resolveAgent(id:string):Promise<{agent:Agent}|{error:unknown}>
    list(input:object,signal:AbortSignal):Promise<{items:Summary[]}>
  }
  get(name:'sessions'):{flush(session:Session):Promise<boolean>}
  on(name:'agent/pre-step',fn:(step:Step,next:()=>Promise<Decision>)=>Promise<Decision>):void
  on(name:'llm/stream',fn:(input:{sessionId?:string;signal?:AbortSignal},next:()=>AsyncIterable<StreamChunk>)=>AsyncIterable<StreamChunk>):void
  on(name:'session/event',fn:(session:Session,event:{type:string;data:{turn:number}})=>void):void
}
type Line = {role:'user'|'assistant';text:string}
type Scope = {workspace:string;doc:string;session:string}
type Job = Scope & {
  id:string;agent:Agent;turn?:number;signal?:AbortSignal
  start:PromiseWithResolvers<boolean>;end:PromiseWithResolvers<boolean>
  reply:PromiseWithResolvers<string>
  update:PromiseWithResolvers<void>;preview:string;timer:NodeJS.Timeout
  streaming:boolean;settling:boolean
}
const unavailable = '会话已删除、已归档或不属于当前工作区，请重新选择。'
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i

/** Preserve complete recent exchanges within the editor budget. The host retains the history. */
export function wordContext(lines:Line[],limit=12000) {
  let remaining=limit
  let start=lines.length
  for(let i=lines.length-1;i>=0;i--){
    const line=lines[i]!
    remaining-=line.text.length
    if(remaining<0 || lines.length-i>24)break
    if(line.role==='user')start=i
  }
  return lines.slice(start)
}

function transcript(session:Session):Line[]{
  return session.deriveMessages().flatMap((m):Line[]=>{
    if(m.role!=='assistant' && !(m.role==='user'&&m.source?.kind==='user'))return []
    const text=m.content.filter(p=>p.type==='text').map(p=>p.text).join('\n').trim()
    return text?[{role:m.role,text}]:[]
  })
}

async function* response(job:Job):AsyncIterable<StreamChunk>{
  job.start.resolve(true)
  yield {type:'block-start',index:0,blockType:'text'}
  let sent=''
  let text:string
  while(true){
    const update=job.update
    const final=await Promise.race([job.reply.promise,update.promise])
    job.signal?.throwIfAborted()
    if(typeof final==='string'){
      text=final
      break
    }
    job.update=Promise.withResolvers()
    if(job.preview.startsWith(sent)&&job.preview.length>sent.length){
      yield {type:'text-delta',index:0,text:job.preview.slice(sent.length)}
      sent=job.preview
    }
  }
  // Tool runs can replace a provisional paragraph. The settlement block owns the final text.
  if(text.startsWith(sent)&&text!==sent)yield {type:'text-delta',index:0,text:text.slice(sent.length)}
  yield {type:'block-end',index:0,block:{type:'text',text}}
  yield {type:'finish',reason:{kind:'stop'}}
}

/** Stores links only. Never copy prompts, selections or tool payloads into the index. */
export class WordSessions {
  private readonly db:DatabaseSync
  private readonly jobs=new Map<string,Job>()
  private readonly edits=new Map<string,Scope>()
  private readonly host:WordHost
  constructor(host:WordHost,path:string){
    this.host=host
    this.db=new DatabaseSync(path)
    this.db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS links (workspace TEXT, doc TEXT, session TEXT, PRIMARY KEY(workspace,doc,session))')
    host.on('agent/pre-step',async(step,next)=>{
      const job=this.jobs.get(step.agent.session.id)
      if(job && step.agent===job.agent && step.messages.some(m=>m.id===job.id)){
        job.signal=step.signal
        job.turn=step.turn
        step.signal.addEventListener('abort',()=>job.reply.resolve('已停止。'),{once:true})
      }
      return next()
    })
    host.on('llm/stream',(input,next)=>{
      const job=input.sessionId && this.jobs.get(input.sessionId)
      if(!job || !job.signal || job.signal!==input.signal || job.streaming)return next()
      job.streaming=true
      return response(job)
    })
    host.on('session/event',(session,event)=>{
      const job=this.jobs.get(session.id)
      if(job && session===job.agent.session && event.type==='turn/end' && (job.turn===undefined||job.turn===event.data.turn)){
        this.release(job,job.streaming && !job.signal?.aborted)
      }
    })
  }

  private release(job:Job,completed:boolean){
    if(this.jobs.get(job.session)!==job)return
    this.jobs.delete(job.session)
    clearTimeout(job.timer)
    job.start.resolve(false)
    job.reply.resolve('编辑器已断开，请检查文档。')
    job.end.resolve(completed)
  }
  private cancel(job:Job){
    if(this.jobs.get(job.session)!==job)return
    job.agent.cancel({kind:'user'})
    this.release(job,false)
  }
  close(){
    for(const job of this.jobs.values())this.cancel(job)
    this.edits.clear()
    this.db.close()
  }
  private members(workspace:string){
    const registry=this.host.get('workspaceRegistry')
    const group=registry.get(workspace)
    if(!group)throw Error('请选择可用的智询工作区。')
    const archived=new Set(registry.archivedSessionIds)
    return new Set(group.sessionIds.filter(id=>!archived.has(id)))
  }
  assertMember(workspace:string,session:string){
    if(!this.members(workspace).has(session))throw Error(unavailable)
  }
  private linked({workspace,doc,session}:Scope){
    this.assertMember(workspace,session)
    if(!this.db.prepare('SELECT 1 FROM links WHERE workspace=? AND doc=? AND session=?').get(workspace,doc,session))throw Error(unavailable)
  }
  link(workspace:string,doc:string,session:string){
    this.assertMember(workspace,session)
    if(!uuid.test(doc))throw Error('无法识别当前文档。')
    this.db.prepare('INSERT OR IGNORE INTO links VALUES(?,?,?)').run(workspace,doc,session)
  }
  private async agent(scope:Scope){
    this.linked(scope)
    const found=await this.host.get('sessionController').resolveAgent(scope.session)
    this.linked(scope)
    if(!('agent' in found))throw Error(unavailable)
    return found.agent
  }
  private async begin(scope:Scope,name:string,text:string){
    const {workspace,doc}=scope
    const controller=this.host.get('sessionController')
    let {session}=scope
    if(!session){
      this.members(workspace)
      session=randomUUID()
      const created=await controller.create({workspaceId:workspace,sessionId:session})
      if(created.sessionId!==session)throw Error('创建会话失败，请重新选择。')
      this.link(workspace,doc,session)
      await controller.rename({sessionId:session,title:text.replace(/\s+/g,' ').slice(0,48)})
    }
    const agent=await this.agent({workspace,doc,session})
    if(agent.status!=='idle'||this.jobs.has(session))throw Error('这条会话正在回复，请稍后再发。')
    const context=wordContext(transcript(agent.session))
    const job:Job={workspace,doc,session,agent,id:randomUUID(),streaming:false,settling:false,
      update:Promise.withResolvers(),preview:'',start:Promise.withResolvers(),end:Promise.withResolvers(),reply:Promise.withResolvers(),
      timer:setTimeout(()=>this.cancel(job),30000)}
    this.jobs.set(session,job)
    try{
      agent.followup(Object.freeze({id:job.id,role:'user',source:Object.freeze({kind:'user'}),
        content:Object.freeze([Object.freeze({type:'text',text:'Word · '+name+'\n'+text})])}))
      if(!await job.start.promise||job.signal?.aborted)throw Error('智询未能启动本轮，请检查模型与会话状态。')
      this.linked(job)
      clearTimeout(job.timer)
      job.timer=setTimeout(()=>this.cancel(job),600000)
      return {session,run:job.id,context}
    }catch(error){this.cancel(job);throw error}
  }
  async request(value:Record<string,unknown>,signal:AbortSignal):Promise<unknown>{
    const {op,workspace,doc,session='',run,text,name}=value
    if(typeof workspace!=='string'||!workspace||typeof doc!=='string'||!uuid.test(doc)||typeof session!=='string')throw Error('请重新打开文档并选择工作区。')
    const scope={workspace,doc,session}
    const controller=this.host.get('sessionController')
    if(op==='list'){
      const ids=this.db.prepare('SELECT session FROM links WHERE workspace=? AND doc=?').all(workspace,doc)
      const members=this.members(workspace)
      const wanted=new Set(ids.map(row=>String(row.session)).filter(id=>members.has(id)))
      if(!wanted.size)return []
      const {items}=await controller.list({},signal)
      const active=this.members(workspace)
      return items.filter(item=>wanted.has(item.sessionId)&&active.has(item.sessionId))
        .sort((a,b)=>(b.updatedAt??0)-(a.updatedAt??0))
        .map(item=>({id:item.sessionId,title:item.projections?.values.title||'未命名会话',updated:item.updatedAt}))
    }
    if(op==='read'){
      const agent=await this.agent(scope)
      return transcript(agent.session).slice(-200)
    }
    if(op==='bind'){
      if(value.firstSave===true && typeof value.previous==='string'&&uuid.test(value.previous)){
        const previous=value.previous
        const active=this.members(workspace)
        for(const row of this.db.prepare('SELECT session FROM links WHERE workspace=? AND doc=?').all(workspace,previous)){
          if(typeof row.session==='string'&&active.has(row.session))this.link(workspace,doc,row.session)
        }
        return true
      }
      const previous=value.previous
      if(typeof previous!=='string'||!uuid.test(previous))throw Error(unavailable)
      this.linked({...scope,doc:previous})
      this.link(workspace,doc,session)
      return true
    }
    if(op==='start'&&typeof text==='string'&&text.trim()&&text.length<=100000&&typeof name==='string'&&name.length<=256){
      return this.begin(scope,name.replace(/[\r\n]/g,' '),text.trim())
    }
    if(op==='saved'&&typeof run==='string'&&typeof name==='string'&&name.length<=256){
      const edit=this.edits.get(run)
      if(!edit||edit.session!==session||edit.workspace!==workspace||edit.doc!==doc)return false
      this.linked(scope)
      this.edits.delete(run)
      const saved=await this.begin(scope,name,'保存文档')
      return this.request({...scope,run:saved.run,op:'finish',text:'已保存。'},signal)
    }
    const job=this.jobs.get(session)
    if(!job||job.workspace!==workspace||job.doc!==doc||run!==job.id||job.settling)throw Error('本轮已结束，请检查文档。')
    if(op==='cancel'){this.cancel(job);return true}
    try{this.linked(job)}catch(error){this.cancel(job);throw error}
    if(op==='check')return true
    if(op==='progress'&&typeof text==='string'&&text.length<=200000){
      job.preview=text
      job.update.resolve()
      return true
    }
    if(op==='finish'&&typeof text==='string'&&text.length<=200000){
      job.settling=true
      job.reply.resolve(text||'未收到回复。')
      if(!await job.end.promise || !await this.host.get('sessions').flush(job.agent.session))throw Error('未能确认会话保存，请在智询中核对。')
      if(value.mutated===true){
        for(const [key,prior] of this.edits)if(prior.doc===doc&&prior.workspace===workspace&&prior.session===session)this.edits.delete(key)
        this.edits.set(job.id,scope)
      }
      return true
    }
    throw Error('不支持的会话操作。')
  }
}
