import { useState } from 'react'

export type Kind='docs'|'sheets'|'slides'
export type Recent = {kind?:Kind; key:string; name:string; folder:string; current:boolean }
export type HomeProps = {
  recent:Recent[]; ready:boolean; busy:boolean; error:string
  current?:{name:string;dirty:boolean}
  enter:(action:'new'|'open'|'resume'|'recent'|'ask', key?:string)=>void
  launch:(kind:Kind,action:'new'|'open'|'recent',file?:Recent)=>void
  reload:()=>void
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
function Doc(){
  return <svg width="28" height="32" viewBox="0 0 28 32" aria-hidden="true"><path fill="#4386da" d="M4 1h14l8 8v20q0 2-2 2H4q-2 0-2-2V3q0-2 2-2"/><path fill="#9acaff" d="M18 1v6q0 2 2 2h6"/><path fill="none" stroke="white" strokeWidth="2.2" strokeLinejoin="round" d="m7 13 3.5 11L14 14l3.5 10L21 13"/></svg>
}
const starKey='zx-office.stars.v1'
export function identity(f:Recent){return (f.folder.replace(/[\\/]+$/,'')+'/'+f.name).toLowerCase()}
function loadStars():string[]{
  try{const a=JSON.parse(localStorage.getItem(starKey)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch{return []}
}
export function Home(p:HomeProps){
  const [opening,setOpening]=useState(false)
  const [filter,setFilter]=useState('')
  const [section,setSection]=useState('recent')
  const [stars,setStars]=useState(loadStars)
  const [fail,setFail]=useState('')
  const hour=new Date().getHours()
  const greeting=hour<6?'夜深了':hour<12?'上午好':hour<18?'下午好':'晚上好'
  const flagged=(f:Recent)=>stars.includes(identity(f))
  const query=filter.trim().toLowerCase()
  const files=p.recent.filter(f=>(section==='recent'||(section==='stars'?flagged(f):f.folder===section))&&identity(f).includes(query))
  const folders=Array.from(new Set(p.recent.map(f=>f.folder).filter(Boolean)))
  function toggle(f:Recent){
    const key=identity(f)
    const next=flagged(f)?stars.filter(x=>x!==key):[key,...stars]
    try{localStorage.setItem(starKey,JSON.stringify(next));setStars(next);setFail('')}
    catch{setFail('无法保存收藏，请检查本地存储。')}
  }
  const blocked=p.busy||!p.ready
  const formats=[['docs','Word 文档','W'],['sheets','Excel 工作簿','X'],['slides','PPT 演示文稿','P']] as const
  return <div className="zx-start">
    <aside aria-label="文档导航">
      <strong><img className="zx-brand" src="/icon.png" alt="" draggable={false}/>智询</strong>
      <button aria-pressed={section==='recent'} onClick={()=>setSection('recent')}><Icon id="clock" size={16}/>最近<small>{p.recent.length}</small></button>
      <button aria-pressed={section==='stars'} onClick={()=>setSection('stars')}><Icon id="star" size={16}/>收藏<small>{p.recent.filter(flagged).length}</small></button>
      <button disabled={blocked} onClick={()=>p.enter('ask')}><Icon id="chat" size={16}/>Word 问答</button>
      <h3>文件夹</h3>
      {folders.length===0?<button disabled={blocked} onClick={()=>setOpening(true)}><Icon id="folder" size={16}/>打开文件</button>:
        folders.map(path=><button key={path} title={path} aria-pressed={section===path} onClick={()=>setSection(path)}>
          <Icon id="folder" size={16}/><span>{path.split('\\').pop()||path}</span></button>)}
    </aside>
    <div className="zx-scroll"><main>
      <h1><b>{greeting}。</b>今天从哪里开始？</h1>
      <div className="zx-actions">
        {formats.map(([kind,label,letter])=><button key={kind} disabled={blocked} title={'新建 '+label} aria-label={'新建 '+label}
          onClick={()=>p.launch(kind,'new')}><span data-kind={kind}>{letter}</span>{label}</button>)}
        <button disabled={blocked} onClick={()=>setOpening(true)}><Icon id="folder" size={26}/>打开本地文件</button>
        {opening&&<dialog ref={node=>{if(node&&!node.open)node.showModal()}} className="zx-open" aria-label="打开本地文件" onCancel={()=>setOpening(false)}>
          <strong>选择要打开的文件类型</strong>
          {formats.map(([kind,label,letter])=><button key={kind} onClick={()=>{setOpening(false);p.launch(kind,'open')}}>
            <span data-kind={kind}>{letter}</span>{label}<Icon id="next" size={15}/></button>)}
          <button onClick={()=>setOpening(false)}>取消</button>
        </dialog>}
        {p.current&&<button className="zx-resume" disabled={blocked} onClick={()=>p.enter('resume')} title={p.current.name}><Doc/>继续编辑</button>}
      </div>
      {(fail||p.error)&&<div className="zx-warning" role="alert">{fail||p.error}
        <button onClick={()=>{setFail('');p.reload()}}>关闭</button></div>}
      <div className="zx-list-head">
        <b>{section==='recent'?'最近文件':section==='stars'?'收藏':section.split('\\').pop()}</b>
        <label><Icon id="search" size={16}/><input type="search" placeholder="搜索文件名和路径" aria-label="搜索文档" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      </div>
      <div className="zx-docs">
        {files.map(f=><div key={f.key}>
          <button className="zx-file" disabled={blocked} onClick={()=>p.launch(f.kind??'docs','recent',f)} title={f.folder+'\\'+f.name}>
            <i className="zx-file-type" data-kind={f.kind??'docs'}>{f.kind==='sheets'?'X':f.kind==='slides'?'P':'W'}</i><span><b>{f.name}</b><small>{f.folder}</small></span>{f.current&&<small>正在编辑</small>}
          </button>
          <button className="zx-star" aria-label={(flagged(f)?'取消收藏 ':'收藏 ')+f.name} aria-pressed={flagged(f)} onClick={()=>toggle(f)}><Icon id="star"/></button>
        </div>)}
        {!files.length&&<div className="zx-empty"><Icon id="page" size={38}/>
          {query?'没有匹配的文档':!p.ready?'正在读取最近文档':section==='stars'?'点击文档旁的星标即可收藏':'暂无最近文件，试试新建或打开文件。'}</div>}
      </div>
    </main></div>
  </div>
}
