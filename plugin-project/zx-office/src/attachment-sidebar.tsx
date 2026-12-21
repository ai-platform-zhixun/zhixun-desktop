import {useLayoutEffect,useState} from 'react'
import {createPortal} from 'react-dom'
import type {OfficeView} from './client'
import type {PreviewContent} from './attachment-preview'

export type SidebarLayout={openRightbar?(track:boolean,fullscreen:boolean):void;closeRightbar?():void}
type Request={name:string;port:MessagePort}
type Result=PreviewContent|{error:true}

function content(value:unknown):Result{
  if(value&&typeof value==='object'){
    if('text' in value&&typeof value.text==='string'&&value.text.length<=120000)
      return {text:value.text,truncated:'truncated' in value&&value.truncated===true}
    if('image' in value&&typeof value.image==='string'&&value.image.length<=7_000_000&&
       /^data:image\/(?:png|jpeg|gif|webp);base64,/.test(value.image))return {image:value.image}
  }
  return {error:true}
}

export function AttachmentSidebar({view,layout}:{view:OfficeView;layout:SidebarLayout}){
  const [request,setRequest]=useState<Request>()
  const [body,setBody]=useState<Result>()
  const [zoom,setZoom]=useState(100)
  const column=layout.openRightbar&&layout.closeRightbar?document.querySelector('[data-rightbar-col]'):null
  useLayoutEffect(()=>{
    view.onPreview=(name,port)=>{
      setBody(undefined)
      setZoom(100)
      setRequest({name,port})
    }
    return ()=>{view.onPreview=undefined}
  },[view])
  const docked=!!column&&!!request
  useLayoutEffect(()=>{
    if(!docked)return
    layout.openRightbar!(true,false)
    return ()=>layout.closeRightbar!()
  },[docked,layout])
  useLayoutEffect(()=>{
    if(!request)return
    const {port}=request
    const timer=setTimeout(()=>setBody({error:true}),15000)
    port.onmessage=({data})=>{
      clearTimeout(timer)
      if(data===null)setRequest(undefined)
      else setBody(content(data))
    }
    return ()=>{clearTimeout(timer);port.onmessage=null;port.close()}
  },[request])
  if(!request)return null
  const close=()=>setRequest(undefined)
  const canZoom=body&&!('error' in body)
  const pane=<aside className={'zx-office zx-attachment-preview'+(column?'':' zx-floating')} aria-label="附件预览"
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <header>
      <div><strong title={request.name}>{request.name}</strong>
        <small>{body&&'image' in body?'图片':'正文'}预览 · 只读{body&&'text' in body&&body.truncated?' · 仅显示前 4.8 万字':''}</small>
      </div>
      <button aria-label="关闭附件预览" onClick={close}>×</button>
    </header>
    {!body?<div role="status">正在读取附件…</div>:'error' in body?
      <div role="alert">无法预览此附件。请检查原件是否可读，或重新添加。</div>:
      <article style={{fontSize:15*zoom/100}}>{'image' in body?
        <img src={body.image} alt={request.name} style={{width:zoom+'%'}}/>:body.text}</article>}
    {canZoom&&<footer>
      <button aria-label="缩小预览" disabled={zoom<=60} onClick={()=>setZoom(zoom-20)}>−</button>
      <button aria-label="重置预览比例" onClick={()=>setZoom(100)}>{zoom}%</button>
      <button aria-label="放大预览" disabled={zoom>=200} onClick={()=>setZoom(zoom+20)}>+</button>
    </footer>}
  </aside>
  return createPortal(pane,column??document.body)
}
