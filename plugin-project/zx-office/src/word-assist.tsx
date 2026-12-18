import React,{useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import type {Editor} from '@tiptap/core'
import type {Transaction} from '@tiptap/pm/state'
import {askOffice} from './skill-request.ts'
import {skillName} from './skills/committee-minutes/scripts/check.ts'
import type {useCommittee} from './committee-panel.tsx'
import {evidenceRequest,resolveFinding,type Finding,type Material,type Purpose} from './word-evidence.ts'
import {readMaterial} from './word-materials.ts'
import './word-assist.css'

type Props={editor:Editor;filePath?:string;only:boolean;busy:boolean;manual:string[];minutes:ReturnType<typeof useCommittee>
  enabled:boolean;expanded:boolean;expandPanel?:()=>void
  closeHistory:(tr:Transaction)=>Transaction}
type Source=Material&{file:File}
type Job={start:number;end:number;original:string;abort:AbortController;result?:Finding}

async function check(original:string,items:Source[],rules:string[],signal:AbortSignal){
  const {system,user}=evidenceRequest(original,items,rules)
  const api=window.desktop
  const settings=await api.getAiSettings()
  signal.throwIfAborted()
  const requestId=crypto.randomUUID()
  return new Promise<Finding>((resolve,reject)=>{
    let raw=''
    const finish=()=>{
      off()
      clearTimeout(timer)
      signal.removeEventListener('abort',cancel)
    }
    const cancel=()=>{
      finish()
      void api.aiStreamCancel(requestId).catch(()=>{})
      reject(Error('核对中断'))
    }
    const timer=setTimeout(cancel,90000)
    const off=api.onAiStream(chunk=>{
      if(chunk.requestId!==requestId)return
      if(chunk.type==='delta')raw+=chunk.text
      else if(chunk.type==='done'&&chunk.stopReason==='stop'){
        finish()
        resolve(resolveFinding(raw,items,original))
      }else if(chunk.type!=='reasoning'&&chunk.type!=='ping')cancel()
    })
    signal.addEventListener('abort',cancel,{once:true})
    void api.aiStream({requestId,settings,system,messages:[{role:'user',text:user}],tools:[]}).catch(cancel)
  })
}

function selected(editor:Editor,from:number,to:number){
  const doc=editor.state.doc
  const a=doc.resolve(from),b=doc.resolve(to)
  if(!a.sameParent(b)||a.depth!==1||!a.parent.isTextblock||from===to||to-from>500)return
  const fragment=doc.slice(from,to).content
  const node=fragment.firstChild
  if(fragment.childCount!==1||!node?.isText||node.marks.some(m=>m.type.name!=='docTextStyle'))return
  return node
}

export function useWordAssist({enabled,expanded,expandPanel,editor,filePath,busy,only,manual,minutes,closeHistory}:Props){
  const [items,setItems]=useState<Source[]>([])
  const [notice,tell]=useState('')
  const [open,expand]=useState(false)
  const [job,show]=useState<Job>()
  const active=useRef<Job>()
  const picker=useRef<HTMLInputElement>(null)
  const reading=useRef(false)
  const revision=useRef(0)
  const previous=useRef(filePath)
  const names=Array.from(new Set(minutes.skills('核对依据',manual))).filter(n=>n!==skillName||minutes.active&&minutes.checked&&minutes.enabled)
  const policy=JSON.stringify([filePath,only,busy,names,minutes.enabled,minutes.checked])
  function clear(message=''){
    active.current?.abort.abort()
    active.current=undefined
    CSS.highlights.delete('zx-evidence')
    show(undefined)
    tell(message)
  }
  function mark(j:Job){
    const a=editor.view.domAtPos(j.start),b=editor.view.domAtPos(j.end)
    const range=document.createRange()
    range.setStart(a.node,a.offset)
    range.setEnd(b.node,b.offset)
    CSS.highlights.set('zx-evidence',new Highlight(range))
  }
  useEffect(()=>{
    revision.current++
    if(previous.current&&previous.current!==filePath){setItems([]);expand(false)}
    previous.current=filePath
    if(active.current)clear('文档或核对设置已变化，请重新核对。')
  },[policy])
  useEffect(()=>{
    if(!enabled)return
    const invalidate=()=>clear()
    const moved=({transaction:tr}:{transaction:Transaction})=>{
      const j=active.current
      if(!j||!tr.docChanged)return
      let touched=false
      for(const map of tr.mapping.maps){
        map.forEach((from,to)=>{if(from<j.end&&to>j.start)touched=true})
        j.start=map.map(j.start,1)
        j.end=map.map(j.end,-1)
      }
      if(touched||j.start<0||j.end>editor.state.doc.content.size||j.start>=j.end||selected(editor,j.start,j.end)?.text!==j.original)clear('原句已变化，请重新选中核对。')
      else mark(j)
    }
    editor.on('transaction',moved)
    window.addEventListener('zx-office-skills-changed',invalidate)
    return ()=>{
      editor.off('transaction',moved)
      window.removeEventListener('zx-office-skills-changed',invalidate)
      active.current?.abort.abort()
      active.current=undefined
      CSS.highlights.delete('zx-evidence')
    }
  },[editor,enabled])

  async function add(files:File[]){
    if(reading.current||!files.length)return
    if(only){tell('请先关闭「仅选中内容」再添加参考资料。');return}
    if(files.length+items.length>6){tell('本次最多添加 6 份资料。');return}
    expandPanel?.()
    reading.current=true
    clear('正在读取材料')
    const current=revision.current
    const next=items.slice()
    const warnings:string[]=[]
    try{
      for(const file of files){
        try{
          const m=await readMaterial(file,filePath)
          if(!next.some(x=>x.digest===m.digest))next.push({...m,file})
        }catch{warnings.push(file.name+' 无法添加，请检查文件类型、大小及内容。')}
      }
      if(current!==revision.current){tell('文档或设置已变化，请重新添加。');return}
      setItems(next)
      expand(true)
      tell(warnings.join(' '))
    }finally{reading.current=false}
  }
  async function verify(){
    if(only){expandPanel?.();tell('核对需要读取资料，请先关闭「仅选中内容」。');return}
    if(busy||reading.current||active.current||editor.view.composing)return
    if(!items.some(i=>i.purpose==='申请'||i.purpose==='会议记录')){
      expandPanel?.();expand(true);tell('请添加申请或会议记录，并确认用途。');return
    }
    if(items.some(i=>i.purpose==='待确认')){expandPanel?.();expand(true);tell('请先确认参考资料的用途。');return}
    const {from:start,to:end}=editor.state.selection
    const text=selected(editor,start,end)?.text
    if(!text){tell('请选中同一段内格式一致、没有修订的普通文字。');return}
    const j:Job={start,end,original:text,abort:new AbortController()}
    active.current=j
    mark(j)
    expand(false)
    tell('')
    show(j)
    try{
      for(const m of items){
        if(active.current!==j)return
        if(m.purpose!=='范例'&&(await readMaterial(m.file,filePath)).digest!==m.digest)throw Error()
      }
      if(active.current!==j)return
      const rules=await Promise.all(names.map(name=>askOffice<string>({name})))
      if(active.current!==j)return
      const result=await check(text,items,rules,j.abort.signal)
      if(active.current===j){j.result=result;show({...j})}
    }catch{if(active.current===j)clear('核对失败，请检查模型和技能后重试。')}
  }
  useEffect(()=>{
    if(!enabled)return
    const request=()=>void verify()
    const drop=(e:DragEvent)=>{
      if(!e.dataTransfer?.files.length)return
      e.preventDefault()
      e.stopImmediatePropagation()
      void add(Array.from(e.dataTransfer.files))
    }
    const over=(e:DragEvent)=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()}
    const key=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||(!active.current&&!open&&!notice))return
      e.preventDefault()
      e.stopPropagation()
      if(active.current||notice)clear()
      else expand(false)
      editor.view.focus()
    }
    window.addEventListener('zx-check-evidence',request)
    window.addEventListener('drop',drop,true)
    window.addEventListener('dragover',over,true)
    window.addEventListener('keydown',key,true)
    return ()=>{
      window.removeEventListener('zx-check-evidence',request)
      window.removeEventListener('drop',drop,true)
      window.removeEventListener('dragover',over,true)
      window.removeEventListener('keydown',key,true)
    }
  })

  const applying=useRef(false)
  async function apply(){
    const j=active.current
    const text=j?.result?.replacement
    if(!j||!text||applying.current)return
    applying.current=true
    try{
      for(const m of items){
        if(active.current!==j)return
        if(m.purpose!=='范例'&&(await readMaterial(m.file,filePath)).digest!==m.digest)throw Error()
      }
      if(j!==active.current)return
      const node=selected(editor,j.start,j.end)
      if(!node||node.text!==j.original||!editor.isEditable||!window.zxEvidenceReady?.()||busy||only)throw Error()
      const tr=closeHistory(editor.state.tr).replaceWith(j.start,j.end,editor.schema.text(text,node.marks))
      if(tr.steps.length!==1||tr.mapping.maps.length!==1)throw Error()
      clear()
      editor.view.dispatch(tr)
      editor.view.dispatch(closeHistory(editor.state.tr))
      editor.view.focus()
    }catch{if(active.current===j)clear('正文或材料不可用，请重新核对。')}
    finally{applying.current=false}
  }
  if(!enabled)return null
  return <>
    {expanded&&<section className="zx-materials">
      <button onClick={()=>expand(!open)} aria-expanded={open}>参考资料 {items.length}</button>
      <button onClick={()=>picker.current?.click()} disabled={only}>添加资料</button>
      <input hidden type="file" multiple accept=".docx,.txt" ref={picker} onChange={e=>{
        void add(Array.from(e.target.files??[]));e.target.value=''
      }}/>
      <button onMouseDown={e=>e.preventDefault()} onClick={verify} disabled={busy||!!job}>核对依据</button>
      {open&&<div>只读 · 仅本次打开有效 · DOCX / TXT
        {items.map(m=><div key={m.digest} className="zx-material">
          <span>{m.name}{items.some(n=>n!==m&&n.name===m.name)?' · '+m.digest.slice(0,6):''}</span>
          <select aria-label={m.name+' 用途'} value={m.purpose} onChange={e=>{
            clear();setItems(items.map(n=>n===m?{...m,purpose:e.target.value as Purpose}:n))
          }}>{['申请','会议记录','范例','待确认'].map(p=><option key={p}>{p}</option>)}</select>
          <button aria-label={'移除 '+m.name} onClick={()=>{clear();setItems(items.filter(n=>n!==m))}}>移除</button>
        </div>)}
      </div>}
    </section>}
    {(job||notice)&&createPortal(<aside className="zx-evidence" aria-label="核对依据" onMouseDown={e=>e.preventDefault()}>
      <strong role="status">{notice||job?.result?.reason||'正在核对依据'}</strong>
      {job&&<p>原句　{job.original}</p>}
      {job?.result?.quotes.map(q=>{
        const m=items.find(i=>i.pieces.includes(q))!
        const index=m.pieces.indexOf(q)
        return <details key={q.id}><summary>{m.name} · {q.location}</summary>
          {m.pieces.slice(Math.max(0,index-1),index+2).map(p=><p key={p.id}>{p===q?<mark>{p.text}</mark>:p.text}</p>)}
        </details>
      })}
      {job?.result?.replacement&&<p><b>建议　</b>{job.result.replacement}</p>}
      <footer><button onClick={()=>{clear();editor.view.focus()}}>{job?(job.result?'忽略':'停止'):'关闭'}</button>
        {job?.result?.replacement&&<button className="zx-adopt" onClick={apply}>采用</button>}
      </footer>
    </aside>,document.body)}
  </>
}
