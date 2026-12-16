/** Session routing for the trusted parent of the Word frame. */
import { useEffect, useState } from 'react'
import type { OfficeView } from './client'

type Store<T>={list:{getSnapshot():T;subscribe(fn:()=>void):()=>void}}
type Workspace={workspaceId:string;title:string;sessionIds:string[]}
export type WordClient = {
  get(service:'workspaces'):Store<{items:Workspace[];archivedSessionIds:string[]}>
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

/** The host owns session routing. A delivery retains its original session. */
export function wordClient(ctx:WordClient,view:OfficeView,show:()=>void){
  const groups=ctx.get('workspaces').list
  let source:(Coordinates&{path:string})|undefined
  let primary=''
  let opening=false
  let generation=0
  let permitted=new Map<string,string>()
  const off=groups.subscribe(()=>{
    const pending=source
    const {items,archivedSessionIds}=groups.getSnapshot()
    // A newly registered workspace may not have reached the client snapshot yet.
    // The host checks live membership on every operation.
    if([...permitted.keys()].some(id=>archivedSessionIds?.includes(id))||
       pending&&!items.some(row=>row.workspaceId===pending.workspace&&row.sessionIds.includes(pending.session))){
      generation++
      source=undefined
      permitted.clear()
      view.notifyWord()
    }
  })
  view.word=async input=>{
    const {op,session,doc,path}=input
    if(op==='workspace'){
      const ticket=++generation
      const workspace=await send<string>({op:'documentWorkspace'})
      if(ticket!==generation)throw Error('当前文档已切换。')
      primary=workspace
      return {workspace}
    }
    if(op==='list'){
      const ticket=generation
      const origin=source?.path===path?source:undefined
      if(origin)await send({...origin,doc,op:'source'})
      const rows=await send<{id:string;workspace:string}[]>({op:'documentSessions',doc})
      if(ticket!==generation)throw Error('当前文档已切换。')
      permitted=new Map(rows.map(row=>[row.id,row.workspace]))
      if(source===origin)source=undefined
      return {rows,source:origin?.session}
    }
    if(!['summary','check','finish','cancel','start','page','bind','progress','saved'].includes(String(op)))throw Error('无效的会话请求。')
    if(op==='start'||op==='page'||op==='summary'){
      const expected=typeof session==='string'&&session?permitted.get(session):primary
      if(!expected||expected!==input.workspace)throw Error('会话已变化，请重新选择。')
    }
    if(op==='start'){
      const result=await send<{session:string;run:string}>(input)
      permitted.set(result.session,String(input.workspace))
      return result
    }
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
  return {Action,close(){off();delete view.word}}
}
