import { useEffect, useState, type ReactNode } from 'react'
import type { Exchange } from '../shared/workbench.ts'

export const slot = 'zx-code-workbench.conversation'
type Render = (name:string, props:object)=>ReactNode
interface Reference { sessionId:string; ready:Promise<unknown>; release():void }
export interface Native {
  Provider:(props:{session:Reference;children:ReactNode})=>ReactNode
  render:Render
  sessions:{
    retain(id:string,options:{source:'workbenchProject';signal:AbortSignal}):Reference
    binding(id:string):unknown
  }
  input:{
    requestDraftInitialization(binding:unknown,options:{prompt:string;whenDraftExists:'keep'}):string
  }
}

function Transcript({renderSlot}:{renderSlot:Render}) {
  return <>{renderSlot('conversation.session',{view:'chat'})}</>
}

export function ConversationSlot({useSession,renderFactorySlot}:{
  useSession:(selector:(state:{openState:string})=>string)=>string
  renderFactorySlot:(name:string,props:object,options:object)=>ReactNode
}) {
  const phase = useSession(s=>s.openState) === 'loading' ? 'settling' : 'active'
  return <>{renderFactorySlot('conversation.content',{variant:'embedded',phase,hero:false},{
    slots:{views:Transcript},fallback:<p>智询会话组件暂不可用。</p>,
  })}</>
}

export function Conversation({native,exchange,projectId,mode,prompt}:{
  native:Native;exchange:Exchange;projectId:string;mode:'build'|'use';prompt:string
}) {
  const [reference,setReference]=useState<Reference>()
  const [error,setError]=useState('')
  const [attempt,retry]=useState(0)
  const {Provider,sessions,render,input}=native
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    let owned:Reference|undefined
    setError('')
    setReference(undefined)
    void (async()=>{
      const {sessionId}=await exchange<{sessionId:string}>({action:'conversation',mode,projectId},signal)
      signal.throwIfAborted()
      owned=sessions.retain(sessionId,{source:'workbenchProject',signal})
      await owned.ready
      if (!signal.aborted) setReference(owned)
    })().catch(reason=>{
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : '会话不可用。')
    })
    return ()=>{controller.abort();owned?.release()}
  },[exchange,projectId,mode,sessions,attempt])
  if (!reference) return error ? <p>{error} <button onClick={()=>retry(attempt+1)}>重试</button></p> : <p>正在打开智询会话</p>
  function insert() {
    const binding=reference && sessions.binding(reference.sessionId)
    const applied=binding && input.requestDraftInitialization(binding,{prompt,whenDraftExists:'keep'})==='applied'
    setError(applied ? '' : '无法填入，原草稿已保留。请先处理已有内容。')
  }
  return <>
    <div className="ck-chat-actions">
      <button disabled={!prompt} onClick={insert}>把当前依据填入草稿</button>
      <small>确认后再发送</small>
    </div>
    {error && <p className="ck-error">{error}</p>}
    <div className="ck-native"><Provider session={reference}>{render(slot,{})}</Provider></div>
  </>
}
