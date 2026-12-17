import { useEffect, useRef, useState } from 'react'
import {Stationery,Slide,Paper,Sheet,cells} from './home-art'
import {kinds,pages,titles,modes,examples,templates,instruction,inferKinds,type Draft,type Page} from './home-tasks.ts'

export const labels={docs:'Word 文档',sheets:'Excel 工作簿',slides:'PPT 演示文稿'} as const
export type Kind=keyof typeof labels
export type Recent={key:string;kind:Kind;name:string;folder:string;recovery:boolean;current?:boolean}
export function pathId(file:Recent|string|undefined){
  const path=typeof file==='string'?file:file?file.folder.replace(/[\\/]+$/,'')+'\\'+file.name:''
  return path.replaceAll('/','\\').toLowerCase()
}
type Session={kind:Kind;name:string;dirty:boolean;writing?:boolean;path?:string;progress?:string}
type HomeProps={
  recent:Recent[]; ready:boolean; busy:boolean; error:string; sessions:Session[]
  enter:(action:'new'|'open'|'resume'|'recent',kind?:Kind,file?:Recent,prompt?:string)=>void
  page:Page;nav:(page:Page)=>void; drafts:Record<Exclude<Page,"templates">,Draft>
  reload():void; back():void
}
const icons = {
  home:'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10',
  star:'M12 3 15 9l6.5 1-4.8 4.7 1.1 6.3L12 18l-5.8 3 1.1-6.3L2.5 10 9 9Z',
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
function Preview({kind,index}:{kind:Kind;index:number}){
  if(kind==='docs')return <Paper title={templates.docs[index][0]}/>
  if(kind==='slides')return <Slide title={templates.slides[index][0]} theme={index} sub="示例版式"/>
  return <Sheet data={sheetSamples[index]}/>
}
const sheetSamples=[cells,
  [['账单号','应收','实收','差额'],['A001','200','180','20'],['A002','150','150','0'],['A003','130','125','5'],['合计','480','455','25']],
  [['项目','负责人','节点','进度'],['调研','林晓','12/01','100%'],['方案','周宁','12/08','90%'],['试点','沈安','12/18','50%'],['验收','陈言','12/30','10%']],
  [['科目','预算','已用','结余'],['研发','200','148','52'],['运营','150','132','18'],['管理','130','95','35'],['合计','480','375','105']]]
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
type ShelfProps={pick:(kind:Kind,index:number)=>void}
function Shelf({pick}:ShelfProps){
  const [type,setType]=useState<Kind|'all'>('all')
  const [query,search]=useState('')
  const results=kinds.filter(k=>type==='all'||k===type).flatMap(kind=>templates[kind].map(([title,description],index)=>({title,description,index,kind}))).filter(t=>t.title.includes(query.trim()))
  return <section className="zx-shelf">
    <div className="zx-list-head"><h2>选择任务模板</h2><label><Icon id="search"/><input type="search" aria-label="搜索模板" placeholder="搜索模板" value={query} onChange={e=>search(e.target.value)}/></label></div>
    <div className="zx-modes">{(['all',...kinds] as const).map(v=><button key={v} aria-pressed={type===v} onClick={()=>setType(v)}>{v==='all'?'全部':titles[v]}</button>)}</div>
    <div className="zx-library">{results.map(({kind,index,title,description})=><button key={title} title={description} onClick={()=>pick(kind,index)}>
      <div className="zx-sample"><Preview kind={kind} index={index}/></div><span><Doc kind={kind}/>{title}</span>
    </button>)}</div>{!results.length&&<p>没有匹配的模板</p>}
  </section>
}
function Tasks({page,draft,update,nav,enter,busy}:{page:Exclude<Page,'templates'>;draft:Draft;update:(value:Partial<Draft>)=>void;nav:(value:Page)=>void;enter:HomeProps['enter'];busy:boolean}){
  const [materials,setMaterials]=useState(!!draft.material)
  const [warning,warn]=useState('')
  const home=page==='home'
  const kind=page==='home'?'docs':page
  const options=templates[kind]
  const chosen=options[draft.template]
  const candidates=inferKinds(draft.text)
  const target=home?draft.target==='auto'?candidates.length===1?candidates[0]:undefined:draft.target:kind
  const useFile=!home&&((kind==='sheets'&&draft.mode!==3)||(kind==='docs'&&draft.mode===2)||(kind==='slides'&&draft.mode===2))
  function submit(){
    if(!target){warn('请选择要创建的文件类型。');return}
    if(!draft.text.trim()&&!draft.material.trim()&&!chosen?.length){warn('请写下要求或选择一个任务模板。');return}
    warn('')
    enter(useFile?'open':'new',target,undefined,instruction(target,draft,home))
  }
  return <section className={'zx-task zx-task-'+page}>
    <h1>{home?'今天想完成什么工作？':kind==='docs'?'今天要写什么？':kind==='sheets'?'要处理哪些数据？':'这次想汇报什么？'}</h1>
    <div className="zx-task-body">
      <div className="zx-task-fields">
        {!home&&<div className="zx-modes">{modes[kind].map((label,i)=><button key={label} aria-pressed={draft.mode===i} onClick={()=>{update({mode:i});warn('')}}>{label}</button>)}</div>}
        {page==='slides'&&draft.mode!==2&&<div className="zx-modes">
          <select aria-label="汇报对象" value={draft.audience} onChange={e=>update({audience:e.target.value})}>{['经营班子','部门同事','合作伙伴','全体员工'].map(s=><option key={s}>{s}</option>)}</select>
          <select aria-label="演示页数" value={draft.count} onChange={e=>update({count:Number(e.target.value)})}>{[4,6,8,10,12,16,20].map(n=><option key={n} value={n}>{n} 页</option>)}</select>
        </div>}
        <div className="zx-composer">
          <textarea aria-label="任务要求" maxLength={4000} value={draft.text} placeholder={home?'描述你想完成的工作，或添加参考材料':examples[kind]} onChange={e=>{warn('');update({text:e.target.value})}} onKeyDown={e=>{if(e.key==='Enter'&&e.ctrlKey&&!busy&&!e.nativeEvent.isComposing)submit()}}/>
          {materials&&<textarea aria-label="参考材料" maxLength={10000} placeholder="在此粘贴参考材料，最多一万字" value={draft.material} onChange={e=>update({material:e.target.value})}/>}
          <div className="zx-composer-tools">
            <button aria-expanded={materials} onClick={()=>setMaterials(!materials)}><Icon id="page" size={15}/>{materials?'收起材料':draft.material?'已添加材料':'粘贴材料'}</button>
            {home&&<select aria-label="成果类型" value={draft.target} onChange={e=>{update({target:e.target.value as Draft['target']});warn('')}}><option value="auto">自动{target?' · '+titles[target]:''}</option>{kinds.map(v=><option key={v} value={v}>{titles[v]}</option>)}</select>}
            <span className="zx-gap"/>
            <button onClick={()=>{update({text:examples[page]});warn('')}}>示例</button>
            <button disabled={busy} className="zx-go" aria-label={useFile?'选文件并继续':'进入编辑器'} title="带入助手，核对后发送" onClick={submit}>{home?<Icon id="send"/>:useFile?'选文件并继续':'进入编辑器'}</button>
          </div>
        </div>
        {warning&&<p role="alert">{warning}</p>}
        {!home&&<><div className="zx-template-head"><span>常用模板</span><button onClick={()=>nav('templates')}>全部模板<Icon id="next" size={14}/></button></div>
        <div className="zx-choices">{options.map(([title],i)=><button key={title} aria-pressed={draft.template===i} onClick={()=>update({template:draft.template===i?-1:i})}>{title}</button>)}</div></>}
      </div>
      {!home&&<div className="zx-visual"><div className="zx-sample"><Preview kind={kind} index={Math.max(0,draft.template)}/></div>
        <small>{chosen?'结构示例 · '+chosen[0]:'示例预览 · '+options[0][0]}</small></div>}
    </div>
    {home&&<div className="zx-cards">{kinds.map((v,i)=><button key={v} className={'zx-card-'+v} onClick={()=>nav(v)}>
      <span>{titles[v]}<Icon id="next" size={16}/></span><small>{['起草与审阅文档','处理与分析数据','制作汇报演示'][i]}</small><Stationery k={i}/>
    </button>)}</div>}
  </section>
}
export function Home(p:HomeProps){
  const page=p.page
  const [,force]=useState(0)
  function update(kind:Exclude<Page,'templates'>,patch:Partial<Draft>){
    Object.assign(p.drafts[kind],patch)
    force(value=>value+1)
  }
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
  const blocked=p.busy||!p.ready
  const sessions=p.sessions.filter(item=>matches(item.kind)&&!p.recent.some(f=>f.current&&f.kind===item.kind))
  return <div className="zx-start">
    <div className="zx-actions">
      <div className="zx-brand-row"><button title="返回智询" aria-label="返回智询" onClick={p.back} disabled={p.busy}><Icon id="back" size={18}/></button>
      <strong><img className="zx-brand" src="/icon.png" alt="" draggable={false}/>智询</strong></div>
      <nav aria-label="文档工作台">{pages.map(v=><button key={v} disabled={p.busy} aria-current={v===page?'page':undefined} onClick={()=>p.nav(v)}>{titles[v]}</button>)}</nav>
      <span className="zx-gap"/><Pin page={page}/>
      {page!=='home'&&page!=='templates'?<button className="zx-create" aria-label="新建" disabled={blocked} onClick={()=>p.enter('new',page)}>新建空白</button>:<>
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
        </>}
        <button className="zx-open" disabled={blocked} aria-label="打开本地文件" title="打开本地 Word、Excel 或 PPT 文件" onClick={()=>p.enter('open')}><Icon id="folder" size={17}/>打开</button>
      </div>
    <div className="zx-scroll"><main>
      {(fail||p.error)&&<div className="zx-warning" role="alert">{fail||p.error}
        <button onClick={()=>{setFail('');p.reload()}}>刷新</button></div>}
      {page==='templates'?<Shelf pick={(kind,i)=>{update(kind,{template:i,mode:kind==='sheets'?3:0});p.nav(kind)}}/>:<>
      <Tasks key={page} page={page} draft={p.drafts[page]} update={v=>update(page,v)} nav={p.nav} enter={p.enter} busy={blocked}/>
      {!!sessions.length&&<section className="zx-sessions" aria-label="继续编辑">
        <h2>继续编辑</h2>
        {sessions.map(item=><button className="zx-resume" key={item.kind} data-kind={item.kind} disabled={p.busy} onClick={()=>p.enter('resume',item.kind)}>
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
      </>}
    </main></div>
  </div>
}
