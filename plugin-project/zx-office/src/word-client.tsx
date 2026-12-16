/** Session routing for the trusted parent of the Word frame. */
import { useEffect, useState } from 'react'
import type { OfficeView } from './client'

type Store<T>={list:{getSnapshot():T;subscribe(fn:()=>void):()=>void}}
type Workspace={workspaceId:string;title:string;sessionIds:string[]}
export type WordClient = {
  get(service:'workspaces'):Store<{items:Workspace[];archivedSessionIds:string[]}>
  uiWorkspace:{openSession(id:string):void}
}
type Coordinates={workspace:string;session:string;seq:number;index:number}
type Action={actionUrl:string;pending:boolean;available:boolean}

async function send<T>(input:object){
  const result=await fetch('api/zx-office',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({...input,origin:location.origin}),signal:AbortSignal.timeout(35000)})
  const body=await result.json()
  if(!result.ok)throw Error(body.error||'无法连接智询会话。')
  return body.value as T
}

/** File entry uses the automatic workspace. Deliveries explicitly carry their own scope. */
export function wordClient(ctx:WordClient,view:OfficeView,show:(id?:string)=>void){
  const groups=ctx.get('workspaces').list
  let source:(Coordinates&{path:string})|undefined
  let chosen=''
  let personal=''
  let boundPath:string|undefined
  let opening=false
  let generation=0
  const state=()=>{
    const {items}=groups.getSnapshot()
    const item=items.find(row=>row.workspaceId===chosen)
    const title=(row:Workspace)=>row.workspaceId===personal?'个人工作区':row.title||'默认工作区'
    return {workspace:item?.workspaceId??'',title:item?title(item):'',
      choices:items.map(row=>({id:row.workspaceId,title:title(row)}))}
  }
  // Only an explicit source card or a conscious choice overrides the profile default.
  // Never move an open document to the workspace of an unrelated foreground chat.
  const refresh=()=>{
    const {items,archivedSessionIds}=groups.getSnapshot()
    const pending=source
    if((chosen&&!items.some(item=>item.workspaceId===chosen))||
      (pending&&(archivedSessionIds?.includes(pending.session)||!items.some(item=>item.sessionIds.includes(pending.session))))){
      generation++
      chosen=''
      source=undefined
      view.notifyWord()
    }
  }
  const off=[groups.subscribe(refresh)]
  view.word=async input=>{
    const {op,session,doc,path}=input
    if(op==='workspace'){
      const ticket=++generation
      const id=await send<string|null>({op:'personal'})
      if(ticket!==generation)throw Error('当前文档已切换。')
      const {items}=groups.getSnapshot()
      personal=id??''
      const same=path===boundPath||input.firstSave===true
      if(source&&path===source.path)chosen=source.workspace
      else if(typeof input.choose==='string')chosen=input.choose
      else if(!same||!chosen)chosen=items.some(row=>row.workspaceId===personal)?personal:(items.length===1?items[0]!.workspaceId:'')
      boundPath=typeof path==='string'?path:undefined
      return state()
    }
    const current=state().workspace
    if(op!=='cancel'&&(!current||current!==input.workspace))throw Error('工作区已变化，请重新选择。')
    if(op==='open'&&typeof session==='string'){
      await send({...input,op:'read'})
      if(state().workspace!==current)throw Error('工作区已切换。')
      ctx.uiWorkspace.openSession(session)
      show(session)
      return true
    }
    if(op==='list'){
      const origin=source
      if(origin&&origin.workspace===current&&origin.path===path){
        await send({...origin,doc,op:'source'})
        const rows=await send(input)
        if(source===origin)source=undefined
        return {rows,source:origin.session}
      }
      return {rows:await send(input)}
    }
    if(!['summary','check','finish','cancel','start','read','bind','progress','saved'].includes(String(op)))throw Error('无效的会话请求。')
    return send(input)
  }
  function Action({actionUrl,pending,available}:Action){
    const query=new URL(actionUrl,location.href).searchParams
    const session=query.get('sessionId')??''
    const group=groups.getSnapshot().items.find(row=>row.sessionIds.includes(session))
    const workspace=group?.workspaceId
    const [visible,setVisible]=useState(false)
    const [error,report]=useState('')
    const [busy,wait]=useState(false)
    const [choose,showVersions]=useState(false)
    const point={session,workspace:workspace??'',seq:Number(query.get('seq')),index:Number(query.get('index'))}
    useEffect(()=>{
      let live=true
      if(workspace)void send({op:'inspect',...point}).then(value=>{if(live)setVisible(!!value)}).catch(()=>{})
      return ()=>{live=false}
    },[actionUrl,workspace])
    if(!visible||!workspace)return null
    async function open(version?:'original'|'delivery'){
      if(opening)return
      opening=true
      wait(true)
      report('')
      try{
        await view.ensure()
        if(version==='original'&&view.state.dirty)throw Error('请先保存当前文档。')
        const file=await send<{path:string;changed:boolean}>({op:version??'delivery',...point})
        if(!version&&file.changed){showVersions(true);return}
        showVersions(false)
        if(view.state.dirty&&file.path!==view.state.path)throw Error('请先保存当前文档。')
        if(view.state.writing)throw Error('请先停止生成。')
        if(!groups.getSnapshot().items.some(row=>row.workspaceId===point.workspace&&row.sessionIds.includes(session)))throw Error('来源会话不可用。')
        generation++
        source={...point,path:file.path}
        await view.request('delivery',{path:file.path})
        view.hasSession=true
        view.notifyWord()
        show()
      }catch(err){source=undefined;showVersions(false);report(err instanceof Error?err.message:'无法打开工作副本。')}
      finally{opening=false;wait(false)}
    }
    if(choose)return <><button className="zx-word-open" disabled={busy} onClick={()=>void open('delivery')}>继续工作副本</button>
      <button className="zx-word-open" disabled={busy} onClick={()=>void open('original')}>打开交付版</button></>
    return <><button className="zx-word-open" title="在 Word 中编辑工作副本" disabled={!available||pending||busy} onClick={()=>void open()}>
      {busy?'打开中':'用 Word 打开'}</button>{error&&<span role="alert">{error}</span>}</>
  }
  return {Action,close(){off.forEach(fn=>fn());delete view.word}}
}
