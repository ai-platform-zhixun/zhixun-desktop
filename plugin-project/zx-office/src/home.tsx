import { useRef, useState } from 'react'

export const labels={docs:'Word 文档',sheets:'Excel 工作簿',slides:'PPT 演示文稿'} as const
export type Kind=keyof typeof labels
export type Recent={key:string;kind:Kind;name:string;folder:string;recovery:boolean;current?:boolean}
export function pathId(file:Recent|string|undefined){
  const path=typeof file==='string'?file:file?file.folder.replace(/[\\/]+$/,'')+'\\'+file.name:''
  return path.replaceAll('/','\\').toLowerCase()
}
type Session={kind:Kind;name:string;dirty:boolean;writing?:boolean;path?:string}
type HomeProps={
  recent:Recent[]; ready:boolean; busy:boolean; error:string; sessions:Session[]
  enter:(action:'new'|'open'|'resume'|'recent'|'ask',kind?:Kind,file?:Recent)=>void
  reload():void; back():void
}
const icons = {
  home:'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10',
  star:'M12 3 15 9l6.5 1-4.8 4.7 1.1 6.3L12 18l-5.8 3 1.1-6.3L2.5 10 9 9Z',
  chat:'M4 4h16v13H9l-5 4ZM8 9h8m-8 4h4',
  back:'M20 12H4m7-7-7 7 7 7', next:'m9 6 6 6-6 6', send:'M12 20V4m-7 7 7-7 7 7',
  search:'M20.5 20.5 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  page:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 0v6h6M9 14h6m-3-3v6',
  folder:'M3 18 5 10h17l-2.6 9a2 2 0 0 1-2 1H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2.5 3H19v3',
  clock:'M3 10a9 9 0 1 1 1.2 7M3 5v5h5m4-3v6l3 2',
  sparkle:'M10 4c1.3 5.4 2.4 6.5 8 8-5.6 1.4-6.7 2.6-8 8-1.4-5.4-2.5-6.6-8-8 5.5-1.5 6.6-2.6 8-8ZM19 2v5m-2.5-2.5h5'
}
export function Icon({id,size=18}:{id:keyof typeof icons;size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[id]}/></svg>
}
function Doc({kind}:{kind:Kind}){
  return <svg className={'zx-doc-icon '+kind} width="28" height="32" viewBox="0 0 28 32" aria-hidden="true">
    <path fill="currentColor" d="M4 1h14l8 8v20q0 2-2 2H4q-2 0-2-2V3q0-2 2-2"/>
    <path fill="#fff" fillOpacity=".48" d="M18 1v6q0 2 2 2h6"/>
    <text x="14" y="24" fill="white" fontFamily="Arial" fontSize="15" fontWeight="700" textAnchor="middle">{kind==='docs'?'W':kind==='sheets'?'X':'P'}</text>
  </svg>
}
const starKey='zx-office.stars.v1'
function identity(f:Recent){return (f.folder+'/'+f.name).toLowerCase()}
function loadStars():string[]{
  try{const a=JSON.parse(localStorage.getItem(starKey)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch{return []}
}
export function Home(p:HomeProps){
  const [filter,setFilter]=useState('')
  const [section,setSection]=useState('recent')
  const [stars,setStars]=useState(loadStars)
  const [fail,setFail]=useState('')
  const picker=useRef<HTMLDivElement>(null)
  const flagged=(f:Recent)=>stars.includes(identity(f))
  const query=filter.trim().toLowerCase()
  const files=p.recent.filter(f=>(section==='recent'||(section==='stars'?flagged(f):f.folder===section))&&identity(f).includes(query))
  const folders=Array.from(new Set(p.recent.map(f=>f.folder)))
  function toggle(f:Recent){
    const key=identity(f)
    const next=flagged(f)?stars.filter(x=>x!==key):[key,...stars]
    try{localStorage.setItem(starKey,JSON.stringify(next));setStars(next);setFail('')}
    catch{setFail('无法保存收藏，请检查本地存储。')}
  }
  const blocked=p.busy||!p.ready
  const sessions=p.sessions.filter(item=>!p.recent.some(f=>f.current&&f.kind===item.kind))
  return <div className="zx-start">
    <aside aria-label="文档导航">
      <div className="zx-brand-row">
        <button title="返回智询" aria-label="返回智询" onClick={p.back} disabled={p.busy}><Icon id="back" size={18}/></button>
        <strong><img className="zx-brand" src="/icon.png" alt="" draggable={false}/>智询</strong>
      </div>
      <button aria-pressed={section==='recent'} onClick={()=>setSection('recent')}><Icon id="clock" size={16}/>最近<small>{p.recent.length}</small></button>
      <button aria-pressed={section==='stars'} onClick={()=>setSection('stars')}><Icon id="star" size={16}/>收藏<small>{p.recent.filter(flagged).length}</small></button>
      <button disabled={blocked} onClick={()=>p.enter('ask')} title="在 Word 中提问"><Icon id="chat" size={16}/>AI 问答</button>
      {folders.length>0&&<h3>文件夹</h3>}
      {folders.map(path=><button key={path} title={path} aria-pressed={section===path} onClick={()=>setSection(path)}>
        <Icon id="folder" size={16}/><span>{path.split('\\').pop()||path}</span></button>)}
    </aside>
    <div className="zx-scroll"><main>
      <div className="zx-actions">
        <h1>文档工作台</h1>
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
          {(Object.keys(labels) as Kind[]).map(kind=><button key={kind} role="menuitem" onClick={()=>{picker.current?.hidePopover();p.enter('new',kind)}}>
            <Doc kind={kind}/>{labels[kind]}
          </button>)}
        </div>
        <button className="zx-open" disabled={blocked} aria-label="打开本地文件" title="打开本地 Word、Excel 或 PPT 文件" onClick={()=>p.enter('open')}><Icon id="folder" size={17}/>打开</button>
      </div>
      {(fail||p.error)&&<div className="zx-warning" role="alert">{fail||p.error}
        <button onClick={()=>{setFail('');p.reload()}}>刷新</button></div>}
      {!!sessions.length&&<section className="zx-sessions" aria-label="继续编辑">
        <h2>继续编辑</h2>
        {sessions.map(item=><button className="zx-resume" key={item.kind} data-kind={item.kind} disabled={p.busy} onClick={()=>p.enter('resume',item.kind)}>
          <Doc kind={item.kind}/><b>{item.name}</b><small>{item.writing?'智询处理中':item.dirty?'未保存':labels[item.kind]}</small>
        </button>)}
      </section>}
      <div className="zx-list-head">
        <h2>{section==='recent'?'最近打开':section==='stars'?'收藏':section.split('\\').pop()}</h2>
        <label><Icon id="search" size={16}/><input type="search" placeholder="搜索文件名和路径" aria-label="搜索文档" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      </div>
      <div className="zx-docs" aria-busy={!p.ready||p.busy}>
        {files.map(f=><div key={f.key}>
          <button className={'zx-file'+(f.current?' zx-resume':'')} data-kind={f.kind} disabled={blocked}
            onClick={()=>p.enter('recent',f.kind,f)} title={f.folder+'\\'+f.name}>
            <Doc kind={f.kind}/><span><b>{f.name}</b><small>{f.folder}</small></span>
            {f.recovery?<small>可恢复</small>:f.current&&<small>{p.sessions.find(item=>item.kind===f.kind)?.dirty?'未保存':'正在编辑'}</small>}
          </button>
          {!f.recovery&&<button className="zx-star" aria-label={(flagged(f)?'取消收藏 ':'收藏 ')+f.name} aria-pressed={flagged(f)} onClick={()=>toggle(f)}><Icon id="star"/></button>}
        </div>)}
        {!files.length&&<div className="zx-empty"><Icon id="page" size={38}/>
          {query?'没有匹配的文档':!p.ready?'正在读取最近文件':section==='stars'?'点击文件旁的星标即可收藏':'暂无最近文件'}</div>}
      </div>
    </main></div>
  </div>
}
