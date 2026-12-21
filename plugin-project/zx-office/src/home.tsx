import {Icon,Doc} from './home-icons'
export {Icon} from './home-icons'
import { useEffect, useRef, useState } from 'react'
import {WordHome,WordPaper} from './word-home'
import {matchesWordTemplate,wordTemplates,type WordTemplate} from './word-templates'
import {WorkbookHome} from './file-home'
import {PresentationHome} from './presentation-home'
import {Stationery,Slide} from './home-art'
import {kinds,pages,titles,templates,type Page} from './home-tasks.ts'

export const labels={docs:'Word 文档',sheets:'Excel 工作簿',slides:'PPT 演示文稿'} as const
export type Kind=keyof typeof labels
export type Recent={key:string;kind:Kind;name:string;folder:string;recovery:boolean;current?:boolean;visitedAt?:number}
export function pathId(file:Recent|string|undefined){
  const path=typeof file==='string'?file:file?file.folder.replace(/[\\/]+$/,'')+'\\'+file.name:''
  return path.replaceAll('/','\\').toLowerCase()
}
type Session={kind:Kind;name:string;dirty:boolean;writing?:boolean;path?:string;progress?:string}
export type HomeProps={
  recent:Recent[]; openingKey?:string; ready:boolean; starting:boolean; busy:boolean; error:string; sessions:Session[]
  enter:(action:'new'|'open'|'resume'|'recent',kind?:Kind,file?:Recent,prompt?:string,template?:WordTemplate)=>void
  page:Page;nav:(page:Page)=>void
  reload():void; back():void
}
const starKey='zx-office.stars.v1'
function identity(f:Recent){return (f.folder+'/'+f.name).toLowerCase()}
function loadStars():string[]{
  try{const a=JSON.parse(localStorage.getItem(starKey)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch{return []}
}
function pinRequest(page:Page,toggle=false){
  const detail={page,toggle,pinned:false}
  const event=new CustomEvent('zx-office:shortcut',{detail,cancelable:true})
  return window.dispatchEvent(event)?undefined:detail.pinned
}
function Pin({page}:{page:Page}){
  const [pinned,set]=useState<boolean>()
  useEffect(()=>{
    const sync=()=>set(pinRequest(page))
    sync()
    window.addEventListener('dsh-worktable:order',sync)
    return ()=>window.removeEventListener('dsh-worktable:order',sync)
  },[page])
  if(page==='home'||pinned===undefined)return null
  return <button className="zx-pin" aria-pressed={pinned} title={pinned?'取消固定':'固定到工作台抽屉'} onClick={()=>set(pinRequest(page,true))}>
    <svg width="15" height="15" viewBox="0 0 20 20" fill={pinned?'currentColor':'none'} stroke="currentColor" strokeWidth="1.5"><path d="M10 3l7 7-2 1-3 1-2 4-6-6 4-2 1-3Z M7 13l-5 5"/></svg>{pinned?'已固定':'固定'}
  </button>
}
function Shelf({pick}:{pick:(kind:'docs'|'slides',index:number)=>void}){
  const [type,setType]=useState<'all'|'docs'|'slides'>('all')
  const [query,search]=useState('')
  const sections=(['docs','slides'] as const).filter(kind=>type==='all'||kind===type).map(kind=>({
    kind,items:templates[kind].map(([title,description],index)=>({title,description,index})).filter(item=>
      kind==='docs'?matchesWordTemplate(wordTemplates[item.index],query):(item.title+item.description).includes(query.trim()))
  })).filter(section=>section.items.length)
  return <section className="zx-shelf">
    <div className="zx-list-head"><h2>模板与起草示例</h2><label><Icon id="search"/><input type="search" aria-label="搜索模板" placeholder="搜索模板或示例" value={query} onChange={e=>search(e.target.value)}/></label></div>
    <div className="zx-modes">{(['all','docs','slides'] as const).map(v=><button key={v} aria-pressed={type===v} onClick={()=>setType(v)}>{v==='all'?'全部':titles[v]}</button>)}</div>
    {sections.map(({kind,items})=><section key={kind}>
      <h3>{kind==='docs'?'Word 文档模板':'PPT 起草示例'}</h3>
      <div className="zx-library">{items.map(({title,description,index})=><button key={title} title={description} onClick={()=>pick(kind,index)}>
        <div className="zx-sample" aria-hidden="true">{kind==='docs'?<WordPaper item={wordTemplates[index]}/>:<Slide title={title} theme={index} sub="起草示例"/>}</div>
        <span><Doc kind={kind}/>{title}</span>
      </button>)}</div>
    </section>)}
    {!sections.length&&<p>没有匹配的模板或示例</p>}
  </section>
}
function OfficeShortcuts({nav,busy}:Pick<HomeProps,'nav'|'busy'>){
  return <section aria-label="选择办公工作台" className="zx-cards">
    {kinds.map((kind,i)=><button key={kind} disabled={busy} className={'zx-card-'+kind} onClick={()=>nav(kind)}>
      <span>{titles[kind]}<Icon id="next" size={16}/></span><small>{['起草与审阅文档','处理与分析数据','制作汇报演示'][i]}</small><Stationery k={i}/>
    </button>)}
  </section>
}
export function Home(p:HomeProps){
  const page=p.page
  const [initialTemplate,setTemplate]=useState<number>()
  useEffect(()=>{if(page!=='templates')setTemplate(undefined)},[page])
  useEffect(()=>{setSection('recent');setFilter('')},[page])
  const matches=(kind:Kind)=>page==='home'||page===kind
  const rows=p.recent.filter(row=>matches(row.kind))
  const [filter,setFilter]=useState('')
  const [section,setSection]=useState('recent')
  const [stars,setStars]=useState(loadStars)
  const [fail,setFail]=useState('')
  const picker=useRef<HTMLDivElement>(null)
  const flagged=(f:Recent)=>stars.includes(identity(f))
  const query=filter.trim().toLowerCase()
  const files=rows.filter(f=>(section==='recent'||(section==='stars'?flagged(f):f.folder===section))&&identity(f).includes(query))
  const folders=Array.from(new Set(rows.map(f=>f.folder)))
  function toggle(f:Recent){
    const key=identity(f)
    const next=flagged(f)?stars.filter(x=>x!==key):[key,...stars]
    try{localStorage.setItem(starKey,JSON.stringify(next));setStars(next);setFail('')}
    catch{setFail('无法保存收藏，请检查本地存储。')}
  }
  const blocked=p.busy||p.starting||!p.ready
  const sessions=p.sessions.filter(item=>matches(item.kind)&&!p.recent.some(f=>f.current&&f.kind===item.kind))
  const professional=page!=='home'&&page!=='templates'
  const navigation=<><div className="zx-brand-row">
    <button title="返回智询" aria-label="返回智询" onClick={p.back} disabled={p.busy}><Icon id="back" size={18}/></button>
    <strong>{professional?<><Doc kind={page}/>{{docs:'Word',sheets:'Excel',slides:'PPT'}[page]} 工作台</>:<><img className="zx-brand" src="/icon.png" alt="" draggable={false}/>智询</>}</strong></div>
    <nav aria-label="文档工作台">{pages.map(v=><button key={v} disabled={p.busy} aria-current={v===page?'page':undefined} onClick={()=>p.nav(v)}>{page==='docs'&&v==='templates'?'全部办公模板':titles[v]}</button>)}</nav>
    <span className="zx-gap">{p.starting&&<span className="zx-loading" role="status">正在加载编辑器</span>}</span>
    <Pin page={page}/></>
  if(professional){
    const EditorHome=page==='docs'?WordHome:page==='sheets'?WorkbookHome:PresentationHome
    return <EditorHome {...p} page={page} recent={rows} navigation={navigation} flagged={flagged} toggle={toggle}
      error={fail||p.error} initialTemplate={initialTemplate} reload={()=>{setFail('');p.reload()}}/>
  }
  return <div className="zx-start">
    <div className="zx-actions">
      {navigation}
        <button className="zx-create" disabled={blocked} aria-label="新建" aria-haspopup="menu"
          onClick={e=>{
            const box=e.currentTarget.getBoundingClientRect()
            const pop=picker.current!
            pop.style.left=Math.max(8,Math.min(box.left,innerWidth-204))+'px'
            pop.style.top=(box.bottom+6)+'px'
            pop.togglePopover()
            if(pop.matches(':popover-open'))pop.querySelector('button')?.focus()
          }}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
          新建
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
        </button>
        <div ref={picker} className="zx-commands zx-create-menu" popover="auto" role="menu" aria-label="新建文件"
          onKeyDown={e=>{
            const items=Array.from(e.currentTarget.querySelectorAll('button'))
            const current=items.indexOf(document.activeElement as HTMLButtonElement)
            if(e.key==='ArrowDown'||e.key==='ArrowUp'){
              e.preventDefault()
              items[(current+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus()
            }
          }}>
          {(Object.keys(labels) as Kind[]).map(kind=><button key={kind} role="menuitem" disabled={blocked} onClick={()=>{picker.current?.hidePopover();p.enter('new',kind)}}>
            <Doc kind={kind}/>{labels[kind]}
          </button>)}
        </div>
        <button className="zx-open" disabled={blocked} aria-label="打开本地文件" title="打开本地 Word、Excel 或 PPT 文件" onClick={()=>p.enter('open')}><Icon id="folder" size={17}/>打开</button>
      </div>
    <div className="zx-scroll"><main>
      {(fail||p.error)&&<div className="zx-warning" role="alert">{fail||p.error}
        <button onClick={()=>{setFail('');p.reload()}}>刷新</button></div>}
      {page==='templates'?<Shelf pick={(kind,i)=>{setTemplate(i);p.nav(kind)}}/>:<>
      <OfficeShortcuts nav={p.nav} busy={p.busy}/>
      {!!sessions.length&&<section className="zx-sessions" aria-label="继续编辑">
        <h2>继续编辑</h2>
        {sessions.map(item=><button className="zx-resume" key={item.kind} data-kind={item.kind} disabled={p.busy||p.starting} onClick={()=>p.enter('resume',item.kind)}>
          <Doc kind={item.kind}/><b>{item.name}</b><small>{item.writing?item.progress||'智询处理中':item.dirty?'未保存':labels[item.kind]}</small>
        </button>)}
      </section>}
      <div className="zx-list-head">
        <aside aria-label="文档导航">
          <button aria-pressed={section==='recent'} onClick={()=>setSection('recent')}>最近打开</button>
          <button aria-pressed={section==='stars'} onClick={()=>setSection('stars')}>收藏</button>
          {!!folders.length&&<select value={folders.includes(section)?section:''} onChange={e=>setSection(e.target.value||'recent')} aria-label="按文件夹筛选">
            <option value="">文件夹</option>{folders.map(path=><option key={path} value={path}>{path}</option>)}</select>}
        </aside>
        <label><Icon id="search" size={16}/><input type="search" placeholder="搜索文件名和路径" aria-label="搜索文档" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      </div>
      <div className="zx-docs" aria-busy={blocked}>
        {files.map(f=><div key={f.key}>
          <button className={'zx-file'+(f.current?' zx-resume':'')} data-kind={f.kind} disabled={blocked}
            onClick={()=>p.enter('recent',f.kind,f)} title={f.folder+'\\'+f.name}>
            <Doc kind={f.kind}/><span><b>{f.name}</b><small>{f.folder}</small></span>
            {p.openingKey===f.key?<small>正在打开</small>:f.recovery?<small>可恢复</small>:f.current&&<small>{p.sessions.find(item=>item.kind===f.kind)?.dirty?'未保存':'正在编辑'}</small>}
          </button>
          {!f.recovery&&<button className="zx-star" aria-label={(flagged(f)?'取消收藏 ':'收藏 ')+f.name} aria-pressed={flagged(f)} onClick={()=>toggle(f)}><Icon id="star"/></button>}
        </div>)}
        {!files.length&&<div className="zx-empty"><Icon id="page" size={38}/>
          {query?'没有匹配的文档':!p.ready?'正在读取最近文件':section==='stars'?'点击文件旁的星标即可收藏':'暂无最近文件'}</div>}
      </div>
      </>}
    </main></div>
  </div>
}
