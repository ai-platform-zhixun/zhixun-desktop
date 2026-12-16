/** Session routing for the trusted parent of the Word frame. */
import { useEffect, useState } from 'react'
import type { OfficeView } from './client'

type Store<T>={list:{getSnapshot():T;subscribe(fn:()=>void):()=>void}}
type Workspace={workspaceId:string;title:string;sessionIds:string[]}
export type WordClient = {
  get(service:'sessions'):Store<{byId:Record<string,{id:string;retainedBy:{mainView?:number}}>}>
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

/** Keep document binding independent of the foreground chat within a workspace. */
export function wordClient(ctx:WordClient,view:OfficeView,show:(id?:string)=>void){
  const sessions=ctx.get('sessions').list
  const groups=ctx.get('workspaces').list
  let source:(Coordinates&{path:string})|undefined
  let chosen=''
  let active=''
  let opening=false
  const workspace=()=>{
    const current=Object.values(sessions.getSnapshot().byId).find(item=>item.retainedBy.mainView)?.id
    const {items}=groups.getSnapshot()
    const selected=items.find(item=>current&&item.sessionIds.includes(current))
    if(selected)chosen=selected.workspaceId
    return selected??items.find(item=>item.workspaceId===chosen)??(items.length===1?items[0]:undefined)
  }
  const state=()=>{
    const item=workspace()
    const {items}=groups.getSnapshot()
    return {workspace:item?.workspaceId??'',title:item?.title||'默认工作区',
      choices:items.map(row=>({id:row.workspaceId,title:row.title||'默认工作区'}))}
  }
  function refresh(){
    const now=state().workspace
    if(active===now)return
    active=now
    source=undefined
    view.notifyWord()
  }
  const off=[sessions.subscribe(refresh),groups.subscribe(refresh)]
  refresh()
  view.word=async input=>{
    const {op,session,doc,path}=input
    if(op==='workspace'){
      if(typeof input.choose==='string'){chosen=input.choose;active=state().workspace}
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
    if(!['check','finish','cancel','start','read','bind','progress','saved'].includes(String(op)))throw Error('无效的会话请求。')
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
        chosen=point.workspace
        if(state().workspace!==point.workspace)throw Error('请先切回来源工作区。')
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
