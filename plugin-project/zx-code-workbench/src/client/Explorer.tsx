import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import type {CodeSymbol} from '../shared/contracts.ts'
import type {Exchange,Explorer,ProjectChoice} from '../shared/workbench.ts'
import {CodeMark,Icon} from './Icon.tsx'

export type Picker=(slot:string,props:object)=>ReactNode

export function RepositoryHome({projects,connect,picker,select,back,exchange,loaded,error,retry}:{
  projects:ProjectChoice[];connect:boolean;picker?:Picker;select:(id:string,choices:ProjectChoice[])=>void
  back:()=>void; exchange:Exchange;loaded:boolean;error:string;retry:()=>void
}){
  const anchor=useRef<HTMLButtonElement>(null)
  const [open,toggle]=useState(false)
  const [choice,pick]=useState('')
  const [items,update]=useState(projects)
  const [message,warn]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{update(projects);pick('')},[projects])
  async function attach(workspaceId:string){
    toggle(false)
    setBusy(true)
    warn('')
    try {
      const value=await exchange<ProjectChoice>({action:'connect',workspaceId})
      const {projects}=await exchange<{projects:ProjectChoice[]}>({action:'projects'})
      update(projects)
      pick(value.id)
    } catch(e){warn(e instanceof Error?e.message:'工作区不可用')}
    finally{setBusy(false)}
  }
  return <div className="cx-home">
    <button className="cx-return" aria-label="返回智询会话" onClick={back}><Icon name="back"/></button>
    <section className="cx-landing">
      <div className="cx-sign"><CodeMark size={18}/>智询 · 代码知识</div>
      <h1>选择仓库</h1>
      <p>选择一个已索引仓库开始探索，或分析一个新仓库。</p>
      {!loaded&&!error&&<p role="status">正在读取项目列表</p>}
      <div className="cx-repos">{items.map(item=>
        <button key={item.id} disabled={busy} onClick={()=>select(item.id,items)}>
          <Icon name="branch" size={17}/><span><strong>{item.name}</strong>
          <small>{item.metrics?'索引于 '+new Date(item.metrics.updated).toLocaleString('zh-CN'):'本地仓库 · 打开后检查索引'}</small>
          {item.metrics&&<span className="cx-metrics"><b><Icon name="file" size={12}/>{item.metrics.files} 个文件</b>
            <b><Icon name="stack" size={12}/>{item.metrics.symbols} 个符号</b><b><Icon name="branch" size={12}/>{item.metrics.calls} 条调用</b></span>}</span>
        </button>)}</div>
      <div className="cx-or">或分析新仓库</div>
      <div className="cx-local"><Icon name="folder"/>本地文件夹</div>
      <label>本地文件夹路径
        <span className="cx-path"><Icon name="folder"/><select disabled={busy} aria-label="选择本地仓库" value={choice} onChange={e=>pick(e.target.value)}>
          <option value="">选择已授权的代码目录</option>
          {items.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select></span>
      </label>
      {connect&&picker&&<>
        <button className="cx-pick" disabled={busy} ref={anchor} onClick={()=>toggle(!open)}><Icon name="open"/>选择文件夹</button>
        {picker('workspace.picker',{open,anchorRef:anchor,onPick:attach,onClose:()=>toggle(false)})}
      </>}
      {(message||error)&&<p role="alert">{message||error} <button onClick={()=>{warn('');retry()}}>重试</button></p>}
      <button className="cx-start" disabled={!choice||busy} onClick={()=>select(choice,items)}><Icon name="ai"/>分析仓库</button>
      <small>{connect?'通过智询授权本地工作区':'仅显示宿主已授权的仓库'} · 本地分析 · 不上传源码</small>
    </section>
  </div>
}

type Entry={name:string;path:string;children:Map<string,Entry>}
function tree(files:string[],term:string){
  const root:Entry={name:'',path:'',children:new Map()}
  for(const file of files){
    if(!file.toLowerCase().includes(term))continue
    let at=root
    for(const name of file.split('/')){
      if(!at.children.has(name))at.children.set(name,{name,path:at.path?at.path+'/'+name:name,children:new Map()})
      at=at.children.get(name)!
    }
  }
  return root
}
export function Files({files,active,select}:{files:string[];active?:string;select:(uid:string)=>void}){
  const [query,set]=useState('')
  const term=query.trim().toLowerCase()
  const root=useMemo(()=>tree(files,term),[files,term])
  const [paths,expand]=useState<Set<string>>(new Set())
  const hit=useRef<HTMLButtonElement>(null)
  useEffect(()=>{if(active){
    const parts=active.split('/')
    expand(was=>new Set([...was,...parts.slice(1).map((_,i)=>parts.slice(0,i+1).join('/'))]))
    const frame=requestAnimationFrame(()=>hit.current?.scrollIntoView({block:'nearest'}))
    return ()=>cancelAnimationFrame(frame)
  }},[active,files])
  function rows(parent:Entry,depth=0):ReactNode{
    return [...parent.children.values()].sort((a,b)=>Number(!!b.children.size)-Number(!!a.children.size)||a.name.localeCompare(b.name)).map(entry=>{
      const dir=entry.children.size>0
      const shown=term ? !paths.has('?'+entry.path) : paths.has(entry.path)
      const key=(term?'?':'')+entry.path
      return <div key={entry.path}><button ref={active===entry.path?hit:undefined} title={entry.path} aria-current={active===entry.path}
        aria-expanded={dir?shown:undefined} style={{paddingLeft:12+depth*14}} onClick={()=>{
          if(!dir){select(entry.path+'#'+entry.name);return}
          const next=new Set(paths)
          if(next.has(key))next.delete(key);else next.add(key)
          expand(next)
        }}>
        {dir&&<Icon name="next" size={12}/>}<Icon name={dir?(shown?'open':'folder'):'file'} size={14}/><span>{entry.name}</span>
      </button>{dir&&shown&&rows(entry,depth+1)}</div>
    })
  }
  return <><div className="cx-file-search"><Icon name="search" size={13}/><input type="search" aria-label="搜索文件" placeholder="搜索文件…" value={query} onChange={e=>set(e.target.value)}/></div>
    <div className="cx-files">{rows(root)}{!root.children.size&&<p>{term?'没有匹配的文件':'暂无已索引文件'}</p>}</div></>
}

export function NodeSearch({exchange,projectId,generation,select}:{exchange:Exchange;projectId:string;generation?:string;select:(uid:string)=>void}){
  const field=useRef<HTMLInputElement>(null)
  const [term,set]=useState('')
  const [items,results]=useState<CodeSymbol[]>([])
  const [msg,message]=useState('')
  const [cursor,move]=useState(0)
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&generation){
        e.preventDefault();field.current?.focus()
      }
    }
    document.addEventListener('keydown',shortcut)
    return ()=>document.removeEventListener('keydown',shortcut)
  },[generation])
  useEffect(()=>{
    results([]);move(0);message('')
    if(!term.trim()||!generation)return
    const controller=new AbortController()
    const timer=setTimeout(()=>{
      void exchange<Explorer>({action:'explore',projectId,generation,term},controller.signal).then(r=>{
        if(controller.signal.aborted)return
        results(r.matches.slice(0,10))
        if(!r.matches.length)message('没有匹配的节点')
      }).catch(e=>{if(!controller.signal.aborted)message(e.message)})
    },120)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[projectId,generation,term,exchange])
  function choose(node:CodeSymbol){select(node.uid);set('');field.current?.blur()}
  return <div className="cx-find" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))set('')}}>
    <Icon name="search"/><input ref={field} placeholder="搜索节点…" disabled={!generation} value={term} maxLength={400} aria-label="搜索节点"
      onChange={e=>set(e.target.value)} onKeyDown={e=>{
        if(e.key==='Escape'){set('');field.current?.blur()}
        if(!items.length)return
        if(e.key==='Enter')choose(items[cursor])
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move((cursor+(e.key==='ArrowDown'?1:-1)+items.length)%items.length)}
      }}/><kbd>Ctrl K</kbd>
    {(items.length>0||msg)&&<div className="cx-hits">{msg}{items.map((item,i)=><button key={item.uid} aria-current={cursor===i}
      onMouseDown={e=>e.preventDefault()} onClick={()=>choose(item)}><Icon name="code"/><span>{item.name}<small>{item.relativePath}:{item.startLine}</small></span></button>)}</div>}
  </div>
}
