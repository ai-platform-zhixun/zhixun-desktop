import {useEffect,useRef,useState} from 'react'
import type {OfficeView} from './client'
import {Icon} from './home'

type Book={key:string;name:string;folder:string;recovery:boolean}
function BookList({items,close,pick,slides}:{slides:boolean;items:Book[];close():void;pick(key:string):void}){
  const label=slides?'演示文稿':'工作簿'
  const modal=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const node=modal.current!
    node.showModal()
    return ()=>node.close()
  },[])
  return <dialog className="zx-books" ref={modal} aria-label={'最近'+label} onCancel={close}>
    <div className="zx-history-title">
      <strong>最近{label}</strong><div className="zx-gap"/>
      <button aria-label={'关闭最近'+label} onClick={close}>✕</button>
    </div>
    <div className="zx-docs">
      {items.length===0&&<p className="zx-empty">打开或保存过的 {slides?'PPT 演示文稿':'Excel 工作簿'}会显示在这里。</p>}
      {items.map(item=><div key={item.key}>
        <button className="zx-file" title={item.folder} onClick={()=>pick(item.key)}>
          <i className="zx-grid-icon" aria-hidden="true">{slides?'P':'X'}</i>
          <span><b>{item.name}</b><small>{item.recovery?'可恢复的未命名工作簿':item.folder}</small></span>
        </button>
      </div>)}
    </div>
  </dialog>
}

export function FilePanel({view,back}:{view:OfficeView;back():void}){
  const slides=view.kind==='slides'
  const product=slides?'PPT':'Excel'
  const label=slides?'演示文稿':'工作簿'
  const host=useRef<HTMLDivElement>(null)
  const [,render]=useState(0)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [books,setBooks]=useState<Book[]>()
  const [recoverable,setRecoverable]=useState(false)
  const started=useRef('')
  const {dirty,writing,ready,hasFile,scope,sheet,name}=view.state
  const disabled=!ready||!!view.problem||busy||writing
  async function run(op:string,key?:string){
    setNotice('')
    setBusy(true)
    try{
      if(op==='list'){
        setBooks(await view.request<Book[]>('list'))
        return
      }
      setBooks(undefined)
      const ok=await view.request<boolean>(op,{key})
      if(!ok)setNotice(slides?(op.startsWith('save')?'未保存演示文稿。':'未切换演示文稿。'):op.startsWith('save')?'未保存，请查看表格底部的提示。':'未切换工作簿，请查看表格底部的提示。')
      else{
        if(op.startsWith('save'))setNotice('已保存')
        const items=await view.request<Book[]>('list')
        setRecoverable(items.some(item=>item.recovery))
      }
    }catch(error){setNotice(error instanceof Error?error.message:label+'操作失败。')}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    view.active=host.current!
    view.onChange=()=>render(n=>n+1)
    const observer=new ResizeObserver(view.place)
    observer.observe(view.active)
    window.addEventListener('resize',view.place)
    document.addEventListener('transitionend',view.place)
    if(!view.url&&!view.problem)void view.start()
    view.place()
    return ()=>{
      observer.disconnect()
      window.removeEventListener('resize',view.place)
      document.removeEventListener('transitionend',view.place)
      view.active=undefined
      view.onChange=undefined
      view.frame.hidden=true
    }
  },[view])
  useEffect(()=>{
    if(!ready||view.problem||started.current===view.url)return
    started.current=view.url
    if(slides)return
    if(!hasFile)void run('new')
    else void view.request<Book[]>('list').then(rows=>setRecoverable(rows.some(row=>row.recovery)),()=>{})
  },[ready,view.url,view.problem])
  useEffect(()=>{if(dirty)setNotice(value=>value==='已保存'?'':value)},[dirty])
  return <section className={'zx-office zx-'+view.kind} aria-label={product+' 工作台'}>
    <header>
      <button onClick={back} aria-label="返回智询" title={'返回智询，保留当前'+label}><Icon id="back" size={17}/></button>
      <div className="zx-current zx-book-title">
        <i className="zx-grid-icon" aria-hidden="true">{slides?'P':'X'}</i>
        <strong title={name}>{hasFile?name:product+' 工作台'}</strong>
        {dirty&&<span>未保存</span>}{writing&&<span>智询处理中</span>}
        {scope&&<span className="zx-range" title={slides?'当前页 / 总页数':(writing?'本次发送的选区':'当前选区')+' · '+sheet+'!'+scope}>
          <bdi>{sheet}</bdi><span>{scope}</span>
        </span>}
      </div>
      <div className="zx-gap"/>
      <fieldset disabled={disabled}>
        <button onClick={()=>run('new')}>新建</button>
        <button onClick={()=>run('open')}>打开</button>
        <button onClick={()=>run('list')} aria-label={'最近'+label}>最近{recoverable&&<span className="zx-draft">可恢复</span>}</button>
        <button onClick={()=>run('save')} disabled={!hasFile}>保存</button>
        <button onClick={()=>run('save-as')} disabled={!hasFile}>另存为</button>
      </fieldset>
    </header>
    {books&&<BookList slides={slides} items={books} close={()=>setBooks(undefined)} pick={key=>run('recent',key)}/>}
    {view.problem?<div role="alert">{view.problem}<button onClick={()=>{setNotice('');void view.start()}}>重新连接</button></div>:
      notice&&<div role="status">{notice}<button aria-label="关闭提示" onClick={()=>setNotice('')}>×</button></div>}
    <div className="zx-host" ref={host}>{!ready&&!view.problem&&'正在打开 '+product+'…'}</div>
  </section>
}
