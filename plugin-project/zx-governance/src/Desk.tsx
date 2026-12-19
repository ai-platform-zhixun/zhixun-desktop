import {useRef,useState,type ReactNode} from 'react'
import {steps} from './shared.ts'
import {inspections,type Survey} from './survey.ts'
import {priority,impact} from './triage.ts'
import type {TaskInfo} from './shared.ts'

function next(item:TaskInfo){
 if(item.hold&&!item.scan?.open)return '核实补件'
 if(!item.step)return '核对来源'
 if(item.step===1)return item.scan?.blocked?'校正清洗稿':item.pending?'处理问题':'签收清洗稿'
 return steps[item.step]??'查询制度'
}
const paths={
 file:'M6 3h8l5 5v13H5V3h1M14 3v6h5M9 13h6M9 17h5',
 paper:'M20 12v7H4V5h10M19 3l2 2-9 9-4 1 1-4Z',
 scope:'M4 5h5M4 5v5M20 5h-5M20 5v5M4 19h5M4 19v-5M20 19h-5M20 19v-5M8 12h8',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 stack:'M3 7l9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4',
 list:'M4 5l2 2 3-4M12 5h8M4 12l2 2 3-4M12 12h8M4 19l2 2 3-4M12 19h8',
 send:'M12 20V4M5 11l7-7 7 7',arrow:'M4 12h16m-6-6 6 6-6 6',find:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 spark:'M10 4Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 4ZM19 2V8M16 5H22',
}
export function Mark({name}:{name:keyof typeof paths}){
 return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
function Emblem(){
 return <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" fill="none">
  <path d="M4 28 23 18l19 10-19 11Z" fill="#41b8ba"/>
  <path d="M4 22 23 12l19 10-19 11Z" fill="#838cf6" stroke="var(--paper)" strokeWidth="2"/>
  <path d="M4 15 23 5l19 10-19 11Z" fill="#5455cf" stroke="var(--paper)" strokeWidth="2"/>
  <path d="M35 2Q35 13 24 13Q35 13 35 24Q35 13 46 13Q35 13 35 2Z" fill="var(--paper)" stroke="var(--accent)" strokeWidth="1.6"/>
 </svg>
}
type Props={active:TaskInfo[];model:string;busy:boolean;upload:ReactNode;option:ReactNode;receipt:ReactNode
 run:(action:string,data?:Record<string,unknown>)=>Promise<boolean|undefined>;report?:Survey;clear:()=>void}
const status=(t:TaskInfo)=>t.hold?'待补材料':!t.step?'待登记':t.step===1?'清洗中':'已清洗'
const nameOf=(t:TaskInfo)=>t.title||t.filename||'未命名草稿'

function exportList(report:Survey){
 const lines=[report.request,report.check+' · 检查 '+report.scope.length+' 份，命中 '+report.total+' 段，列出 '+report.hits.length+' 段。',report.warning||'']
 for(const h of report.hits){
   lines.push('',nameFor(h)+' · '+h.kind,'原文　'+h.raw)
   if(h.note)lines.push('复核记录　'+h.note)
   if(h.advice)lines.push('AI 建议，待复核　'+h.advice)
 }
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/plain;charset=utf-8'}))
 link.download='语料复核清单.txt'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
const nameFor=(h:Survey['hits'][number])=>(h.title||'未命名')+' · '+(h.version||'待补文号')+' · 第 '+h.line+' 行'

export function Desk({active,model,busy,upload,option,receipt,run,report,clear}:Props){
 const rail=useRef<HTMLElement>(null)
 const chooseFiles=()=>rail.current?.querySelector<HTMLInputElement>('input[type=file]')?.click()
 const [filter,setFilter]=useState('全部')
 const [query,setQuery]=useState('')
 const [text,setText]=useState('')
 const [ai,setAI]=useState(false)
 const [asking,setAsking]=useState('')
 const list=active.filter(t=>(filter==='全部'||filter===status(t))&&[t.title,t.filename,t.version,t.scan?.groups.join(' ')].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const scope=list.filter(t=>t.locked&&(!report||report.scope.some(s=>s.id===t.id)))
 const first=list.find(t=>t.step<2&&priority(t)<9)??list[0]
 const stale=report?.scope.some(s=>s.revision!==active.find(t=>t.id===s.id)?.revision)
 const change=()=>{if(report)clear()}
 const empty=!active.length
 const ready=!!scope.length&&!busy&&scope.length<=50
 async function ask(request:string,ids=scope.map(t=>t.id)){
   if(!request.trim()||busy||!ids.length)return
   setAsking(request)
   try{
     if(await run('survey',{request:request.trim(),ids,ai:!!model&&ai}))setText('')
   }finally{setAsking('')}
 }
 const composer=<div className="gv-ask">
   <textarea aria-label="这批语料要检查什么" rows={2} maxLength={500} value={text} disabled={busy}
     placeholder={empty?'先写下核对要求，再添加制度原文':'这批制度中，哪些条款需要补附件？'}
     onChange={e=>setText(e.target.value)} onKeyDown={e=>{
      if(!e.nativeEvent.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(empty)chooseFiles();else if(ready)void ask(text)}
     }}/>
   <div className="gv-between">
    <div className="gv-tools">{empty?<button className="gv-pick" disabled={busy} onClick={chooseFiles}><Mark name="file"/>添加制度</button>:<><Mark name="stack"/><small>{report?'本次检查':'当前列表'} · {scope.length} 份原件</small></>}
     {!!model&&<button disabled={busy} aria-pressed={ai} onClick={()=>setAI(!ai)}><Mark name="spark"/>企业 AI 分析</button>}
    </div>
    <button className="primary" aria-label={empty?"选择原件":"开始检查"} disabled={empty?busy:!ready||!text.trim()} onClick={()=>empty?chooseFiles():ask(text)}><Mark name="send"/></button>
   </div>
 </div>
 return <>
  <section ref={rail} className="gv-rail">
   <div className="gv-between"><h2>语料待办</h2>
    <button title="粘贴正文" aria-label="粘贴正文" disabled={busy} onClick={()=>run('create')}><Mark name="paper"/></button>
   </div>
   {upload}
   <small>可拖入 TXT、Markdown · UTF-8</small>
   {option}
   {!!active.length&&<>
    <label className="gv-find"><Mark name="find"/><input type="search" disabled={busy} value={query} onChange={e=>{change();setQuery(e.target.value)}} placeholder="名称、文号或问题" aria-label="搜索语料"/></label>
    <select disabled={busy} aria-label="筛选语料" value={filter} onChange={e=>{change();setFilter(e.target.value)}}>
     {['全部','待登记','清洗中','待补材料','已清洗'].map(f=><option key={f} value={f}>{f} {active.filter(t=>f==='全部'||status(t)===f).length}</option>)}
    </select>
    <div className="gv-files">
     {list.map(t=><button key={t.id} title={[nameOf(t),t.filename,t.version].filter(Boolean).join(' · ')} disabled={busy} aria-label={'打开 '+nameOf(t)} onClick={()=>run('switch',{id:t.id})}>
      <Mark name="file"/><span>{nameOf(t)}<small data-state={status(t)}>{status(t)}　{t.version||t.filename||'待补文号'}</small>
       {t.step===0&&t.warning&&<small>{t.warning}</small>}</span>
     </button>)}
     {!list.length&&<p>没有匹配的语料。</p>}
    </div>
   </>}
  </section>
  <main className={'gv-hub'+(report?' gv-results':'')}>
   {receipt}
   {!report&&<div className="gv-greeting"><Emblem/>
    <h1>{active.length?'这批制度，先核对什么？':'从一批制度开始'}</h1>
    {empty&&<p>支持拖入多份制度，先在本机检查重复内容、条号和缺件。</p>}
   </div>}
   {asking&&<div className="gv-wait" role="status"><Mark name="spark"/>正在核对原文　{asking}</div>}
   {!asking&&report&&<section className="gv-survey">
    <div className="gv-between"><button aria-label="返回工作区" disabled={busy} onClick={clear}>← 返回工作区</button>
      <button disabled={busy||stale||!report.total} onClick={async()=>{if(await run('verifySurvey',{scope:report.scope}))exportList(report)}}>导出复核清单</button></div>
    <h1>{report.request}</h1>
    <div className="gv-tools"><Mark name="stack"/><strong>{report.matched} / {report.scope.length} 份命中，共 {report.total} 段</strong></div>
    <p>本机筛查 · {report.check}{report.analyzed!==undefined?'　AI 已补充 '+report.analyzed+' 条意见':''}{report.total>report.hits.length?'　仅展示和导出前 100 段':''}</p>
    {stale&&<div className="gv-between gv-warning">材料有更新，请重新核对这批原件。<button disabled={busy} onClick={()=>ask(report.request,report.scope.map(s=>s.id))}>重新检查</button></div>}
    {report.warning&&<p>{report.warning}</p>}
    {!report.total&&<p>未匹配到相关段落。可换关键词查找，仍需核实原件是否完整。</p>}
    {report.hits.map(h=><div key={h.id+':'+h.line} className="gv-hit">
     <div className="gv-between"><strong>{h.kind}</strong>
      <button disabled={busy||stale} onClick={()=>run('switch',{id:h.id,line:h.line,evidenceRevision:report.scope.find(s=>s.id===h.id)?.revision})}>
       {nameFor(h)} <Mark name="arrow"/></button>
     </div>
     <pre>{h.quote?<>{h.raw.slice(0,h.raw.indexOf(h.quote))}<mark>{h.quote}</mark>{h.raw.slice(h.raw.indexOf(h.quote)+h.quote.length)}</>:h.raw}</pre>
     {h.note&&<p>复核记录　{h.note}</p>}
     {h.advice&&<div><strong>AI 建议　</strong>{h.advice}</div>}
    </div>)}
   </section>}
   <div className="gv-question">
    {composer}
    <div className="gv-quick">{inspections.map((q,i)=><button key={q} disabled={empty?busy:!ready} onClick={()=>empty?setText(q):ask(q)}>
     <Mark name={(['list','scope','clock','find'] as const)[i]}/>{q}</button>)}</div>
    {empty?<div className="gv-blank-tools"><button disabled={busy} onClick={()=>run('create')}>粘贴制度原文</button><button disabled={busy} onClick={()=>run('pilot')}>用公开制度演练</button></div>:<small>{scope.length>50?'请先筛选到 50 份以内':!scope.length?'请先选择已锁定的原件':model&&ai?'问题和前 12 段摘录将交给企业模型，每段最多 380 字':'本机检查 · 也可输入“查找 关键词”'+(model?'':' · 企业 AI 未连接')}</small>}
   </div>
   {!report&&!asking&&first&&<section className="gv-first">
    <div className="gv-between"><span><Mark name="clock"/>接着处理</span><small>{first.step<=1&&!!first.ai?'已有 '+first.ai+' 条 AI 建议':status(first)}</small></div>
    <div className="gv-between"><h2>{nameOf(first)}</h2>
     <button disabled={busy} onClick={()=>run('switch',{id:first.id})}>{next(first)} <Mark name="arrow"/></button></div>
    {first.scan?.blocked?<p>{first.scan.blocked}</p>:first.step<=1&&first.scan?.issue&&<p>第 {first.scan.line} 行 · {first.scan.issue}　{impact(first.scan.issue)}</p>}
   </section>}
  </main>
 </>
}
