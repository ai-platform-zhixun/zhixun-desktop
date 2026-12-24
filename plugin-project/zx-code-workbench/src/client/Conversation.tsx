import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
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

const Ask=createContext<(text:string)=>void>(()=>{})
type ChatHook=(selector:(state:{order:unknown[]})=>number)=>number

function Suggestions({useChat}:{useChat:ChatHook}){
  const count=useChat(s=>s.order.length)
  const fill=useContext(Ask)
  if(count)return null
  return <section className="cx-intro">
    <i>🧠</i><strong>可以问我任何问题</strong>
    <small>我可以帮你理解架构、查找函数或解释连接关系。</small>
    <div>{['解释项目架构','这个项目是做什么的？','显示最重要的文件','分析当前函数的修改影响'].map(text=>
      <button key={text} onClick={()=>fill(text)}>{text}</button>)}</div>
  </section>
}

export function ConversationSlot({useSession,useChat,renderFactorySlot}:{
  useChat?:ChatHook
  useSession:(selector:(state:{openState:string})=>string)=>string
  renderFactorySlot:(name:string,props:object,options:object)=>ReactNode
}) {
  const phase = useSession(s=>s.openState) === 'loading' ? 'settling' : 'active'
  return <>{useChat&&phase==='active'&&<Suggestions useChat={useChat}/>}{renderFactorySlot('conversation.content',{variant:'embedded',phase,hero:false},{
    slots:{views:Transcript},fallback:<p>智询会话组件暂不可用。</p>,
  })}</>
}

export function Conversation({native,exchange,projectId,mode,prompt,subject,source}:{
  native:Native;exchange:Exchange;projectId:string;mode:'build'|'use';prompt:string;subject:string;source?:string
}) {
  const [expanded,setExpanded]=useState(false)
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
  function insert(question?:string) {
    const binding=reference && sessions.binding(reference.sessionId)
    const applied=binding && input.requestDraftInitialization(binding,{prompt:question?question+'\n\n'+prompt:prompt,whenDraftExists:'keep'})==='applied'
    if(applied)setExpanded(false)
    setError(applied ? '' : '无法填入，原草稿已保留。请先处理已有内容。')
  }
  return <>
    <div className="ck-binding">
      <div className="ck-target"><Icon name={mode==='build'?'stack':'code'} size={17}/><strong title={subject}>{subject}</strong></div>
      {source && <div className="ck-reference" title={source}>{source}</div>}
      <details className="ck-context" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}>
        <summary>查看将提供给 AI 的依据</summary><p>{prompt}</p>
      </details>
      <div className="ck-chat-actions">
        <button disabled={!prompt} onClick={()=>insert()}><Icon name="plus" size={15}/>把当前依据填入草稿</button>
        <small>确认后再发送</small>
      </div>
    </div>
    {error && <p className="ck-error">{error}</p>}
    <div className="ck-native"><Ask.Provider value={insert}><Provider session={reference}>{render(slot,{})}</Provider></Ask.Provider></div>
  </>
}
