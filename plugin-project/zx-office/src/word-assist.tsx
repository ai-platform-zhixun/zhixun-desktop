import {useEffect,useRef,useState} from 'react'
import type {Editor} from '@tiptap/core'
import {useWordSuggestion} from './word-suggestion.tsx'
import type {useCommittee} from './committee-panel.tsx'
import type {Material} from './word-evidence.ts'
import {readMaterial} from './word-materials.ts'
import {locate,createReport} from './skills/open-source-review/report.ts'
import {materialContext,writingMode} from './word-draft.ts'

type Props={editor:Editor;filePath?:string;only:boolean;busy:boolean;manual:string[];minutes:ReturnType<typeof useCommittee>
  enabled:boolean;draft:string;expandPanel?:()=>void
  workspace:string;session:string;tracking:boolean;commit:(from:number,to:number,value:string,turn:string)=>boolean}
type Source={name:string;digest:string;file?:File;zxTicket?:string;sizeBytes?:number}

export function useWordAssist({enabled,draft,expandPanel,editor,filePath,busy,only,manual,minutes,workspace,session,tracking,commit}:Props){
  const [items,setItems]=useState<Source[]>([])
  const used=useRef(false)
  const reading=useRef(false)
  const revision=useRef(0)
  const previous=useRef<{workspace:string;path:string}>()
  const names=minutes.skills('核对依据',manual)
  const policy=JSON.stringify([filePath,workspace,session,names,minutes.checked,minutes.enabled])
  const {view,clear,tell}=useWordSuggestion({
    editor,enabled,only,busy,tracking,policy,names,commit,
    load:async()=>{
      if(reading.current)throw Error('正在处理附件。')
      return Promise.all(items.map(read))
    }
  })
  useEffect(()=>{revision.current++},[policy,only,busy])
  const request=(op:string,data={})=>window.desktop.zxHistory({op,draft,workspace,file:filePath||null,...data})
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
    const firstSave=previous.current?.workspace===workspace&&!previous.current.path&&filePath
    previous.current={workspace,path:filePath||''}
    let alive=true
    reading.current=true
    if(!firstSave){setItems([]);used.current=false}
    const restore=async()=>{
      if(!filePath||!workspace)return
      if(firstSave)return bind(items)
      const saved:Source[]=await request('sources-list')
      if(alive){setItems(saved);if(saved.length)used.current=true}
    }
    void restore().catch(()=>{if(alive)tell('无法恢复写作附件，请重新添加。')})
      .finally(()=>{if(alive)reading.current=false})
    return ()=>{alive=false;revision.current++}
  },[enabled,filePath,draft,workspace])

  async function prepare(instruction:string,original:typeof editor.state,tracking:boolean,bound?:string){
    if(reading.current)throw Error('正在处理附件，请稍后重试。')
    const mode=writingMode(instruction,minutes.active,!original.selection.empty)
    if(mode!=='answer'&&original.selection.empty&&bound==='open-source-review'){
      const report=locate(original.doc)
      if(!report)throw Error('评估模板已变化')
      // The active run supplies the approved rules exactly once.
      return createReport(original.doc,report,instruction,await Promise.all(items.map(read)),'',tracking)
    }
    if(!items.length)return mode==='answer'||mode==='selection'?{mode,context:''}:undefined
    const materials=await Promise.all(items.map(read))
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
    if(only||busy||reading.current){tell(only?'仅读选区时不使用附件。':'请等当前任务完成后再添加。');return}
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
    }catch(err){tell(err instanceof Error&&err.message.startsWith('材料超出')?err.message:'未添加。请检查原件，每份限 4 MB，最多 12 份 DOCX 或 TXT。')}
    finally{reading.current=false}
  }
  useEffect(()=>{
    if(!enabled)return
    const drop=(e:DragEvent)=>{
      if(!e.dataTransfer?.files.length||!Array.from(e.dataTransfer.files).every(file=>/\.(docx|txt)$/i.test(file.name)))return
      e.preventDefault()
      e.stopImmediatePropagation()
      void add(Array.from(e.dataTransfer.files))
    }
    const over=(e:DragEvent)=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()}
    window.addEventListener('drop',drop,true)
    window.addEventListener('dragover',over,true)
    return ()=>{
      window.removeEventListener('drop',drop,true)
      window.removeEventListener('dragover',over,true)
    }
  })

  const cards=items.map(m=>({name:items.some(n=>n!==m&&n.name===m.name)?m.digest.slice(0,6)+' · '+m.name:m.name,path:keyOf(m),ext:m.name.split('.').pop()?.toLowerCase(),sizeBytes:m.sizeBytes}))
  return {view,cards,enabled,add,remove,prepare,used,reading}
}
