import React,{useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import type {Editor} from '@tiptap/core'
import type {Transaction} from '@tiptap/pm/state'
import {askOffice} from './skill-request.ts'
import {skillName} from './skills/committee-minutes/scripts/check.ts'
import type {useCommittee} from './committee-panel.tsx'
import {evidenceRequest,resolveFinding,type Finding,type Material} from './word-evidence.ts'
import {readMaterial} from './word-materials.ts'
import {locate,createReport} from './skills/open-source-review/report.ts'
import {materialContext,writingMode} from './word-draft.ts'
import './word-assist.css'

type Props={editor:Editor;filePath?:string;only:boolean;busy:boolean;manual:string[];minutes:ReturnType<typeof useCommittee>
  enabled:boolean;draft:string;expandPanel?:()=>void
  closeHistory:(tr:Transaction)=>Transaction}
type Source={name:string;digest:string;file?:File;zxTicket?:string;sizeBytes?:number}
type Job={start:number;end:number;original:string;abort:AbortController;materials?:Material[];result?:Finding;rules?:string[]}

async function check(original:string,items:Material[],rules:string[],signal:AbortSignal){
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

export function useWordAssist({enabled,draft,expandPanel,editor,filePath,busy,only,manual,minutes,closeHistory}:Props){
  const [items,setItems]=useState<Source[]>([])
  const [notice,tell]=useState('')
  const [job,show]=useState<Job>()
  const active=useRef<Job>()
  const used=useRef(false)
  const reading=useRef(false)
  const revision=useRef(0)
  const previous=useRef<string>()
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

  const request=(op:string,data={})=>window.desktop.zxHistory({op,draft,file:filePath||null,...data})
  async function read(source:Source){
    const file=source.file??new File([Uint8Array.from(atob(await request('sources-read',{id:source.zxTicket})),c=>c.charCodeAt(0))],source.name)
    const m=await readMaterial(file,filePath)
    if(m.digest!==source.digest)throw Error('附件已变化，请重新添加。')
    return m
  }
  async function bind(next:Source[]){
    if(filePath)await request('sources-bind',{ids:next.flatMap(m=>m.zxTicket?[m.zxTicket]:[])})
  }
  useEffect(()=>{
    if(!enabled)return
    const firstSave=previous.current===''&&filePath
    previous.current=filePath||''
    let alive=true
    reading.current=true
    if(!firstSave)setItems([])
    const restore=async()=>{
      if(!filePath)return
      if(firstSave)return bind(items)
      const saved:Source[]=await request('sources-list')
      if(alive){setItems(saved);if(saved.length)used.current=true}
    }
    void restore().catch(()=>{if(alive)tell('无法恢复写作附件，请重新添加。')})
      .finally(()=>{if(alive)reading.current=false})
    return ()=>{alive=false;revision.current++}
  },[enabled,filePath,draft])

  async function prepare(instruction:string,original:typeof editor.state,tracking:boolean,bound?:string){
    if(reading.current)throw Error('正在处理附件，请稍后重试。')
    if(original.selection.empty&&bound==='open-source-review'){
      const report=locate(original.doc)
      if(!report)throw Error('评估模板已变化')
      // The active run supplies the approved rules exactly once.
      return createReport(original.doc,report,instruction,await Promise.all(items.map(read)),'',tracking)
    }
    if(!items.length)return
    const materials=await Promise.all(items.map(read))
    const mode=writingMode(instruction,minutes.active,!original.selection.empty)
    if(mode==='minutes'&&bound!=='committee-minutes')throw Error('纪要写作技能未启用')
    if(mode==='minutes'&&tracking)throw Error('请关闭修订后填写模板，或选中文字进行修订。')
    return {materials,mode,context:materialContext(materials),doc:original.doc,slots:minutes.review.slots}
  }

  const keyOf=(m:Source)=>'word:'+m.digest
  function remove(path:string){
    const item=items.find(m=>keyOf(m)===path)
    if(!item)return false
    if(busy||reading.current)return true
    const next=items.filter(m=>m!==item)
    clear()
    reading.current=true
    const current=revision.current
    void bind(next).then(()=>{
      if(current===revision.current)setItems(next)
      if(!filePath&&item.zxTicket)void request('sources-release',{id:item.zxTicket}).catch(()=>{})
    }).catch(()=>tell('移除失败，请重试。')).finally(()=>{reading.current=false})
    return true
  }
  async function add(files:(File|Source)[]){
    if(!files.length)return
    if(only||busy||reading.current){tell('请结束当前操作并关闭「仅选中内容」后再添加。');return}
    expandPanel?.()
    reading.current=true
    clear('正在读取材料')
    const current=revision.current
    const next=items.slice()
    try{
      for(const file of files){
        const material=file instanceof File?await readMaterial(file,filePath):await read(file)
        if(next.some(m=>m.digest===material.digest))continue
        next.push(file instanceof File?{name:file.name,digest:material.digest,sizeBytes:file.size,file}:file)
      }
      if(next.length>12)throw Error()
      if(current!==revision.current)return
      await bind(next)
      if(current!==revision.current)return
      setItems(next)
      used.current=true
      tell('')
    }catch{tell('未添加。请检查原件，每份限 4 MB，最多 12 份 DOCX 或 TXT。')}
    finally{reading.current=false}
  }
  async function verify(){
    if(only){expandPanel?.();tell('核对需要读取资料，请先关闭「仅选中内容」。');return}
    if(busy||reading.current||active.current||editor.view.composing)return
    if(!items.length){expandPanel?.();tell('请通过输入框添加上会报告或会议记录。');return}
    const {from:start,to:end}=editor.state.selection
    const text=selected(editor,start,end)?.text
    if(!text){tell('请选中同一段内格式一致、没有修订的普通文字。');return}
    const j:Job={start,end,original:text,abort:new AbortController()}
    active.current=j
    mark(j)
    tell('')
    show(j)
    try{
      const materials=await Promise.all(items.map(read))
      if(active.current!==j)return
      const rules=await Promise.all(names.map(name=>askOffice<string>({name})))
      if(active.current!==j)return
      j.rules=rules
      j.materials=materials
      const result=await check(text,materials,rules,j.abort.signal)
      if(active.current===j){j.result=result;show({...j})}
    }catch{if(active.current===j)clear('核对失败，请检查模型和技能后重试。')}
  }
  useEffect(()=>{
    if(!enabled)return
    const request=()=>void verify()
    const drop=(e:DragEvent)=>{
      if(!e.dataTransfer?.files.length||!Array.from(e.dataTransfer.files).every(file=>/\.(docx|txt)$/i.test(file.name)))return
      e.preventDefault()
      e.stopImmediatePropagation()
      void add(Array.from(e.dataTransfer.files))
    }
    const over=(e:DragEvent)=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()}
    const key=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||(!active.current&&!notice))return
      e.preventDefault()
      e.stopPropagation()
      clear()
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
      await Promise.all(items.map(read))
      const rules=await Promise.all(names.map(name=>askOffice<string>({name})))
      if(!j.rules||rules.length!==j.rules.length||rules.some((rule,index)=>rule!==j.rules?.[index]))throw Error()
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
  const cards=items.map(m=>({name:m.name,path:keyOf(m),ext:m.name.split('.').pop()?.toLowerCase(),sizeBytes:m.sizeBytes}))
  const view=enabled&&<>
    {(job||notice)&&createPortal(<aside className="zx-evidence" aria-label="核对依据" onMouseDown={e=>e.preventDefault()}>
      <strong role="status">{notice||job?.result?.reason||'正在核对依据'}</strong>
      {job&&<p>原句　{job.original}</p>}
      {job?.result?.quotes.map(q=>{
        const m=job.materials!.find(i=>i.pieces.includes(q))!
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
  return {view,cards,enabled,add,remove,prepare,used,reading}
}
