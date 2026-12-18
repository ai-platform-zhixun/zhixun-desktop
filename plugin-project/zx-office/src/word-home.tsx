import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Icon,Doc} from './home-icons'
import type {HomeProps,Recent} from './home'
import {categories,personalTemplate,visitLabel,wordTemplates,type WordTemplate} from './word-templates'
import {templates} from './home-tasks'

const tabs=[['模板中心','grid'],['最近文件','clock'],['我的收藏','star'],['我的模板','folder']] as const
const storageKey='zx-office.word-templates.v1'
type Library={stars:string[];mine:WordTemplate[]}
type Props=HomeProps&{navigation:ReactNode;flagged:(file:Recent)=>boolean;toggle:(file:Recent)=>void}

function readLibrary():Library{
  try{
    const raw=localStorage.getItem(storageKey)
    if(!raw)return {stars:[],mine:[]}
    const {stars,mine}=JSON.parse(raw)
    if(Array.isArray(stars)&&Array.isArray(mine)&&mine.every(t=>typeof t?.title==='string'&&typeof t.text==='string'&&typeof t.id==='string'&&t.id.startsWith('personal-')))return {stars,mine}
  }catch{}
  throw Error('无法读取个人模板，请检查本地存储。')
}

function Paper({item}:{item:WordTemplate}){
  if(item.id==='committee-minutes')return <span className="wh-paper wh-minutes" aria-hidden="true">
    {item.text.split('\n').map((line,i)=><span key={i}>{line.replace(/^# /,'')}</span>)}
  </span>
  const annual=item.id==='annual'
  return <span className={'wh-paper wh-'+item.tone} aria-hidden="true">
    {annual?<span className="wh-cover"><b>年度工作总结</b><small>年度回顾　工作成效　重点计划</small>
      <svg viewBox="0 0 200 150" width="100%" fill="none" stroke="currentColor" strokeWidth=".6">
        {[[24,79,39],[67,46,42],[119,9,51],[175,67,34]].map(([x,y,w])=><g key={x}>
          <path d={`M${x} 134V${y+10}l${w*.6} -10 ${w*.4} 10V134M${x+w*.6} ${y}V134`}/>
          {Array.from({length:9},(_,i)=><path key={i} d={`M${x+i*w*.1} ${y+(i<=6?10-i*10/6:(i-6)*2.5)}V135`}/>)}
        </g>)}
        <path fill="#b3d5f8" d="M0 100 200 142V150H0Z"/><path fill="#1854a4" d="M0 145 200 109V150H0Z"/>
      </svg></span>:<>
      {item.id==='notice'&&<strong>集团文件</strong>}
      {item.text.split('\n').slice(0,18).map((line,i)=>line.startsWith('# ')?<b key={i}>{line.slice(2)}</b>:
        line.startsWith('## ')?<em key={i}>{line.slice(3)}</em>:<span key={i}>{line}</span>)}
    </>}
  </span>
}

function Resume({p,now}:{p:Props;now:number}){
  const active=p.sessions.find(s=>s.kind==='docs')
  const file=active?p.recent.find(f=>f.current):p.recent[0]
  if(!file&&!active)return null
  const name=active?.name||file?.name
  const status=active?.writing?active.progress||'正在写作':active?.dirty?'未保存':visitLabel(file?.visitedAt,now)||(active?'正在编辑':'最近打开')
  return <button className="wh-resume" disabled={p.busy||(!p.ready&&!active)} title={file?file.folder+'\\'+name:name}
    onClick={()=>active?p.enter('resume','docs'):p.enter('recent','docs',file)}>
    <Doc kind="docs"/><span><span><Icon id="resume" size={16}/>继续编辑<small>{status}</small></span><b>{name}</b></span>
  </button>
}

export function WordHome(p:Props){
  const [tab,select]=useState(0)
  const [category,filter]=useState('全部')
  const [query,search]=useState('')
  const [folder,choose]=useState('')
  const [now,tick]=useState(Date.now)
  const [library,store]=useState<Library|null>(()=>{try{return readLibrary()}catch{return null}})
  const [error,warn]=useState('')
  const [selected,preview]=useState<WordTemplate>()
  const [editing,edit]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const [confirmRemove,confirm]=useState(false)
  const blocked=p.busy||!p.ready
  const current=p.drafts.docs
  useEffect(()=>{
    const id=setInterval(()=>tick(Date.now()),30000)
    return ()=>clearInterval(id)
  },[])
  useEffect(()=>{
    const name=templates.docs[current.template]?.[0]
    const item=wordTemplates.find(t=>t.title===name)
    if(item){current.template=-1;preview(item)}
  },[current])
  useEffect(()=>{
    if(selected||editing)dialog.current?.showModal()
    else dialog.current?.close()
  },[selected,editing])
  function close(){
    preview(undefined);edit(false);confirm(false);warn('')
  }
  function save(value:Library){
    try{
      if(!library)throw Error()
      localStorage.setItem(storageKey,JSON.stringify(value))
      store(value);warn('')
      return true
    }catch{warn('无法保存，请检查本地存储空间。');return false}
  }
  const {stars=[],mine=[]}=library||{}
  const matches=(text:string)=>text.toLowerCase().includes(query.trim().toLowerCase())
  const results=(tab===3?mine:tab===2?[...wordTemplates,...mine].filter(t=>stars.includes(t.id)):
    wordTemplates.filter(t=>category==='全部'||category===t.category)).filter(t=>matches(t.title+' '+t.category))
  const files=p.recent.filter(f=>(tab!==2||p.flagged(f))&&(!folder||f.folder===folder)&&matches(f.folder+'\\'+f.name))
  const hasResume=p.sessions.some(s=>s.kind==='docs')||p.recent.length>0
  const shortcuts=(hasResume?['committee-minutes','minutes','summary']:['committee-minutes','minutes','summary','request','analysis'])
  const use=(item:WordTemplate)=>{
    close()
    p.enter('new','docs',undefined,undefined,item)
  }
  const label=['搜索模板','搜索最近文件','搜索收藏','搜索我的模板'][tab]
  const issue=error||p.error||(!library?'无法读取个人模板，请检查本地存储。':'')
  return <div className="zx-start wh-home">
    <div className="zx-actions">{p.navigation}
      <label className="wh-search"><Icon id="search" size={16}/><input type="search" aria-label={label} placeholder={label} value={query} onChange={e=>search(e.target.value)}/></label>
      <button className="zx-create" disabled={blocked} aria-label="打开本地文件" onClick={()=>p.enter('open')}><Icon id="folder"/>打开文件</button>
    </div>
    <div className="zx-scroll"><main>
      {issue&&<div className="zx-warning" role="alert">{issue}<button onClick={()=>{warn('');p.reload();try{store(readLibrary())}catch{store(null)}}}>刷新</button></div>}
      <h2>常用</h2>
      <div className={'wh-quick'+(hasResume?' wh-active':'')}>
        <button disabled={blocked} onClick={()=>p.enter('new','docs')}><span className="wh-blank"><Icon id="plus" size={22}/></span>空白文档</button>
        <Resume p={p} now={now}/>
        {shortcuts.map(id=>{
          const item=wordTemplates.find(t=>t.id===id)!
          return <button key={id} title={item.title} aria-label={item.title} disabled={blocked} onClick={()=>use(item)}><Paper item={item}/>{id==='committee-minutes'?'技委会纪要':item.title}</button>
        })}
      </div>
      <div className="wh-tabs" role="group" aria-label="文档导航">
        {tabs.map(([name,icon],i)=><button key={name} aria-pressed={tab===i} onClick={()=>{select(i);search('');choose('')}}><Icon id={icon} size={20}/>{name}</button>)}
      </div>
      {tab===0&&<div className="wh-categories">{categories.map(name=><button key={name} aria-pressed={category===name} onClick={()=>filter(name)}>{name}</button>)}</div>}
      {tab===3&&<button className="wh-add" disabled={!library} onClick={()=>edit(true)}><Icon id="plus"/>新建个人模板</button>}
      {tab!==1&&!!results.length&&<div className="wh-gallery">{results.map(item=>{
        const starred=stars.includes(item.id)
        return <div key={item.id}>
          <button className="wh-preview" title={item.title} onClick={()=>preview(item)}>
            <span className="wh-mat"><Paper item={item}/></span><span>{item.title}</span>
          </button>
          <button className="zx-star" aria-pressed={starred} disabled={!library} aria-label={(starred?'取消收藏模板 ':'收藏模板 ')+item.title}
            onClick={()=>save({mine,stars:starred?stars.filter(id=>id!==item.id):[item.id,...stars]})}><Icon id="star"/></button>
        </div>
      })}</div>}
      {(tab===1||tab===2)&&<>
        {!!p.recent.length&&<div className="wh-files"><h2>{tab===1?'最近打开':'收藏的文件'}</h2>
          <select value={folder} onChange={e=>choose(e.target.value)} aria-label="按文件夹筛选">
            <option value="">全部文件夹</option>{Array.from(new Set(p.recent.map(f=>f.folder))).map(path=><option key={path}>{path}</option>)}
          </select></div>}
        <div className="zx-docs">{files.map(f=><div key={f.key}>
          <button className="zx-file" disabled={blocked} title={f.folder+'\\'+f.name} onClick={()=>p.enter('recent','docs',f)}>
            <Doc kind="docs"/><span><b>{f.name}</b><small>{f.folder}</small></span>
            <small>{f.current?p.sessions.find(s=>s.kind==='docs')?.dirty?'未保存':'正在编辑':visitLabel(f.visitedAt,now)}</small>
          </button>
          <button className="zx-star" aria-pressed={p.flagged(f)} aria-label={(p.flagged(f)?'取消收藏 ':'收藏 ')+f.name} onClick={()=>p.toggle(f)}><Icon id="star"/></button>
        </div>)}</div>
      </>}
      {!(tab!==1&&results.length)&&!((tab===1||tab===2)&&files.length)&&<p className="wh-empty">
        {query?'没有匹配的结果':tab===1?'暂无最近文件':tab===2?'点击模板或文件旁的星标即可收藏':'将常用的标题和正文保存为个人模板，在本机重复使用。'}
      </p>}
    </main></div>
    <dialog className="wh-dialog" ref={dialog} onCancel={close} aria-label={editing?'新建个人模板':'模板预览'}>
      {editing?<form onSubmit={event=>{
        event.preventDefault()
        const data=new FormData(event.currentTarget)
        try{
          const item=personalTemplate(String(data.get('title')),String(data.get('body')))
          if(save({stars,mine:[item,...mine]})){search('');close()}
        }catch(err){warn(err instanceof Error?err.message:'请检查模板内容。')}
      }}>
        <h2>新建个人模板</h2>
        <label>模板名称<input required name="title" maxLength={48}/></label>
        <label>正文与填写项<textarea required name="body" maxLength={12000} placeholder={'# 【部门】工作周报\n## 一、本周进展\n【已完成事项】'}/></label>
        <small>保存在本机。用 # 和空格标记标题，用 ## 和空格标记小标题。</small>
        {error&&<p role="alert">{error}</p>}
        <footer><button type="button" onClick={close}>取消</button><button type="submit">保存模板</button></footer>
      </form>:selected&&<>
        <h2>{selected.title}</h2>
        {selected.id==='notice'&&<p>此为结构示例，正式发文请核对单位批准的格式。</p>}
        {selected.id==='committee-minutes'?<>
          <p>含套红版式和纪要校核。进入工作台后可填写会议信息，或请智询根据记录起草。</p>
          <div className="wh-minutes-preview"><Paper item={selected}/></div>
        </>:<div className={'wh-body wh-'+selected.tone}>{selected.text.split('\n').map((line,i)=>line.startsWith('# ')?<b key={i}>{line.slice(2)}</b>:line.startsWith('## ')?<strong key={i}>{line.slice(3)}</strong>:<div key={i}>{line||'　'}</div>)}</div>}
        {error&&<p role="alert">{error}</p>}
        <footer>{mine.includes(selected)&&<button className="wh-delete" onClick={()=>{
          if(!confirmRemove){confirm(true);return}
          if(save({stars:stars.filter(id=>id!==selected.id),mine:mine.filter(t=>t!==selected)}))close()
        }}>{confirmRemove?'确认删除':'删除模板'}</button>}
        <button onClick={close}>取消</button><button disabled={blocked} onClick={()=>use(selected)}>使用模板</button></footer>
      </>}
    </dialog>
  </div>
}
