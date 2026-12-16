import {useEffect, useRef, useState} from 'react'

type Entry = {id:string; name:string; created:number; kind:'draft'|'manual'|'before'; active:number; selected:number}
type Preview = {text:string; current:string}
type Options = {
  request<T>(op:string,args?:object):Promise<T>
  close():void
  open():void
  dirty:boolean
  current:boolean
  writing:boolean
}
const labels = {draft:'恢复草稿',before:'智询修改前',manual:'手动保留'}
const date = new Intl.DateTimeFormat('zh-CN',{dateStyle:'short',timeStyle:'medium',hour12:false})

// A single changed range keeps comparison linear even for very long paragraphs.
function Compare({text,current}:Preview) {
  if(text===current)return <><small>预览范围内正文一致</small><p>{text}</p></>
  const left=Array.from(text), right=Array.from(current)
  const limit=Math.min(left.length,right.length)
  let start=0, end=0
  while(start<limit && left[start]===right[start])start++
  while(end<limit-start && left[left.length-end-1]===right[right.length-end-1])end++
  return <>
    <small>从首处到末处差异的正文</small>
    <h4>此版本</h4><p>{left.slice(0,start).join('')}<mark>{left.slice(start,left.length-end).join('') || '（空）'}</mark>{left.slice(left.length-end).join('')}</p>
    <h4>当前文档</h4><p>{right.slice(0,start).join('')}<mark className="zx-after">{right.slice(start,right.length-end).join('') || '（空）'}</mark>{right.slice(right.length-end).join('')}</p>
  </>
}

export function VersionHistory({request,close,open,dirty,current,writing}:Options) {
  const ref=useRef<HTMLDialogElement>(null)
  const [rows,setRows]=useState<Entry[]>([])
  const [id,select]=useState('')
  const [preview,setPreview]=useState<Preview>()
  const [busy,setBusy]=useState(true)
  const [error,setError]=useState('')
  const [confirm,ask]=useState(false)
  const selected=rows.find(v=>v.id===id)
  const serial=useRef(0)
  async function show(key:string) {
    const ticket=++serial.current
    ask(false)
    setError('')
    setPreview(undefined)
    select(key)
    if(!key)return
    try {
      const body=await request<Preview>('preview-version',{key})
      if(serial.current===ticket)setPreview(body)
    } catch { if(serial.current===ticket)setError('版本已更新或无法解密，请刷新列表。') }
  }
  async function run(op:string) {
    setBusy(true)
    setError('')
    ask(false)
    serial.current++
    try {
      if(op==='restore-version'){
        await request(op,{key:id})
        open()
        return
      }
      const items=await request<Entry[]>(op,{key:id})
      setRows(items)
      const first=op==='checkpoint'?items.find(v=>v.active&&v.kind==='manual'):
        items.find(v=>v.kind==='draft'&&!v.active)??items.find(v=>v.selected&&v.kind==='before')
      await show((first??items[0])?.id??'')
    }catch(e){setError(e instanceof Error?e.message:'操作失败，请重试。')}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    void run('history')
    return ()=>{serial.current++;dialog.close()}
  },[])
  const locked=busy||writing
  return <dialog ref={ref} className="zx-history" aria-label="版本历史" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="zx-history-title">
      <strong>版本历史</strong>
      <div className="zx-gap"/>
      {current&&<button disabled={locked} onClick={()=>run('checkpoint')}>保留当前版本</button>}
      <button disabled={busy} onClick={()=>run('history')}>刷新</button>
      <button disabled={busy} aria-label="关闭版本历史" onClick={close}>✕</button>
    </div>
    <div className="zx-version-body">
      <nav aria-label="本机版本">
        {rows.map(v=><button key={v.id} disabled={busy} aria-pressed={v.id===id} onClick={()=>show(v.id)}>
          <b title={v.name}>{v.name}</b>
          <span>{labels[v.kind]}{v.selected?' · 当前文档':''}</span>
          <small>{date.format(v.created)}</small>
        </button>)}
      </nav>
      <article tabIndex={0} key={id}>
        {!selected?<div className="zx-no-version">{busy?'正在读取…':'暂无版本。开始编辑后，未保存的内容会自动保留在本机。'}</div>:
          <><strong>{selected.name}</strong>
            <small>正文预览 · 最多 10 万字符，排版以副本为准</small>
            {preview?(selected.selected?<Compare {...preview}/>:<p>{preview.text||'（无文字）'}</p>):!error&&'正在读取…'}
          </>}
      </article>
    </div>
    {error&&<div role="alert">{error}</div>}
    <div className="zx-version-actions">
      {selected&&!(selected.kind==='draft'&&selected.active)&&
        <button disabled={locked} className="zx-remove" onClick={()=>confirm?run('remove-version'):ask(true)}>{confirm?'确认删除此版本':'删除'}</button>}
      {confirm&&<button onClick={()=>ask(false)}>取消</button>}
      <div className="zx-gap"/>
      <small>{writing?'请等待写作结束':dirty?'先保留当前修改，再打开副本。':'副本需另存，不会覆盖原件。'}</small>
      <button className="zx-restore" disabled={locked||!preview} onClick={()=>run('restore-version')}>打开为副本</button>
    </div>
  </dialog>
}
