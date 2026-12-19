import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Mark} from './Desk.tsx'
import {actions,inspectText,finalize,project,pageSequence,type Action,type Line,type Choice,type Suggestion} from './cleaning.ts'
import {impact,prioritize,rank} from './triage.ts'
import type {State} from './shared.ts'

type Props={state:State;busy:boolean;run:(a:string,data?:Record<string,unknown>)=>Promise<boolean|undefined>;unsaved:boolean;setUnsaved:(value:boolean)=>void;model:string;focus?:{line:number};onQuote:(n:number)=>void;clearError:()=>void}
function Decision({line,ai,save,busy,setUnsaved,clearError}:{clearError:()=>void;setUnsaved:Props['setUnsaved'];line:Line;ai?:Suggestion;save:(choice:Choice)=>void;busy:boolean}){
 const [applied,setApplied]=useState(false)
 const [action,setAction]=useState<Action>(line.action)
 const [reason,setReason]=useState(line.choice?.reason??'')
 const [text,setText]=useState(line.value)
 const changed=action!==line.action||reason!==(line.choice?.reason??'')||text!==line.value
 useLayoutEffect(()=>{setUnsaved(changed);return ()=>setUnsaved(false)},[changed,setUnsaved])
 const excluded=['meta','attachment','exclude','hold','context'].includes(action)
 return <fieldset disabled={busy}>
  <div className={'gv-pair'+(action==='edit'||action==='split'||action==='exclude'||action==='hold'||line.format?'':' gv-same')}>
    <div><small>原件　行 {line.line}</small><pre>{line.raw}</pre></div>
    <div><small>处理预览　{actions[action]}</small>
     {action==='edit'?<textarea aria-label="手工校正" value={text} maxLength={4000} onChange={e=>setText(e.target.value)}/>:
      <pre>{action==='exclude'?'仅留在原件与处理记录中':action==='hold'?'待材料补齐后再核对':action==='split'?line.value.replace(/([。！？；])\s*(?=第)/gu,'$1\n'):line.raw.trim().replace(/^#{1,6}\s+(?=第|附件)/u,'')}</pre>}
     <small>{action==='context'?'作为后续条款的适用范围':excluded?'不写入条款正文':action==='join'?'与前一段合并，不另起一行':'纳入清洗稿'}</small>
    </div>
  </div>
  {ai&&<div className="gv-ai"><strong>AI 建议　{actions[ai.action]}</strong><p>{ai.reason}</p>
    <button disabled={applied&&action===ai.action} onClick={()=>{setAction(ai.action);setApplied(true)}}>{applied&&action===ai.action?'已预览，待人工保存':'采用建议并预览'}</button></div>}
  <div className="gv-between gv-select">
    <label>处理方式　<select aria-label="处理方式" value={action} onChange={e=>setAction(e.target.value as Action)}>
      {Object.entries(actions).map(([k,label])=><option key={k} value={k}>{label}</option>)}
    </select></label>
    <small>数字、单位和例外条件需逐项核实</small>
  </div>
  <div className="gv-commit"><label>复核理由<input maxLength={300} value={reason} placeholder="记录原件位置、排除依据或补件要求" onChange={e=>setReason(e.target.value)}/></label>
  <div className="gv-between">
   {changed&&<button onClick={()=>{clearError();setApplied(false);setAction(line.action);setReason(line.choice?.reason??'');setText(line.value)}}>放弃本行修改</button>}
   <button className="primary" onClick={()=>save({action,reason,text})}>{action==='hold'?'登记待补材料':'保存并看下一项'}</button>
  </div></div>
 </fieldset>
}

export function Cleaning({state:s,busy,run,model,focus,onQuote,unsaved,setUnsaved,clearError}:Props){
 const blocked=busy||unsaved
 const clean=s.clean!
 const [filter,setFilter]=useState('pending')
 const [selected,select]=useState<number>()
 const [lookup,setLookup]=useState('')
 const [category,setCategory]=useState('')
 const report=useMemo(()=>inspectText(s.source.text,clean.decisions,s.source.excerpt),[s.source,clean])
 const {lines,pending}=report
 const pages=pageSequence(lines)
 const rawLines=s.source.text.split(/\r\n|\r|\n/u)
 const edited=lines.filter(l=>l.choice)
 const format=lines.filter(l=>l.format)
 const types=Array.from(new Set(lines.map(l=>l.issue).filter(Boolean)))
 const ordered=prioritize(lines)
 const matches=(filter==='pending'?ordered:lines).filter(l=>(filter==='all'||filter==='pending'||filter==='done'&&l.choice||filter==='format'&&l.format)
     &&(!category||category===l.issue)&&(!lookup||l.raw.includes(lookup)||l.line===Number(lookup)))
 const current=matches.find(l=>l.line===selected)??matches.find(l=>!l.choice)??matches[0]
 const idx=current?matches.indexOf(current):-1
 const pos=current?lines.indexOf(current):-1
 const selectedAdvice=s.thread?.at(-1)
 const diagnosis=selectedAdvice?.step===1&&selectedAdvice.quote===current?.line?selectedAdvice.reply:undefined
 const readOnly=s.step!==1
 const [draft,setDraft]=useState(false)
 const [ask,setAsk]=useState('')
 const projection=useMemo(()=>{
  try{return {clauses:project(report)}}
  catch(e){return {problem:e instanceof Error?e.message:'请检查原件。'}}
 },[report])
 const annotated=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  setAsk('')
  const list=annotated.current
  const row=list?.querySelector<HTMLElement>('.gv-mark')
  if(!row||!list)return
  const top=row.getBoundingClientRect().top-list.getBoundingClientRect().top
  if(top<0||top+row.clientHeight>list.clientHeight)list.scrollTop+=top-28
 },[current?.line,draft])
 useEffect(()=>{
  function move(e:KeyboardEvent){
   if(!e.altKey||blocked||!['ArrowUp','ArrowDown'].includes(e.key))return
   const hit=matches[idx+(e.key==='ArrowUp'?-1:1)]
   if(hit){e.preventDefault();select(hit.line)}
  }
  window.addEventListener('keydown',move)
  return ()=>window.removeEventListener('keydown',move)
 },[matches,idx,blocked])
 let preview:ReturnType<typeof finalize>=[],error=''
 if(!pending){
  try{preview=finalize(report)}catch(e){error=e instanceof Error?e.message:'请检查清洗稿。'}
 }
 function reset(f:string){setDraft(false);setFilter(f);select(undefined);setCategory('');setLookup('')}
 useEffect(()=>{
  if(!focus)return
  reset('all')
  select(focus.line)
 },[focus])
 function download(){
  const bundle={source:s.source,original:s.original,lines,history:clean.history,pending,clauses:preview,confirmed:readOnly}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}))
  a.download='cleaning-'+s.fingerprint.slice(0,12)+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 return <section className="gv-clean">
  <div className="gv-between">
   <div><h1>{s.source.title}</h1><small>{s.source.version}　原文 {report.rawCount} 行　{lines.length} 个非空段</small></div>
   <div className="gv-tools">
    {!readOnly&&model&&<button disabled={blocked} onClick={()=>{reset(pending?'pending':'all');run('diagnose')}}>AI 逐行诊断</button>}
    {!readOnly&&<button disabled={blocked||!clean.history.length} onClick={()=>{reset('pending');run('undo')}}>撤销上一步</button>}
    <button disabled={blocked} onClick={download}>导出留痕</button>
   </div>
  </div>
  <div className="gv-desk">
   <section className="gv-issues">
    <div className="gv-between gv-docnav"><div className="gv-tools">
     <button disabled={blocked} aria-pressed={!draft} onClick={()=>setDraft(false)}>原件</button>
     <button disabled={blocked} aria-pressed={draft} onClick={()=>setDraft(true)}>检索预览</button>
    </div><small>{draft?'不写入知识库':'点击原文逐段核对'}</small></div>
    {draft?<div className="gv-sheet">
      <p>{pending?'未决定的段落按本机默认方式推演。AI 建议须经人工保存才会生效。':'按已保存的处理决定分条。'}</p>
      {projection.problem&&<p className="gv-warning">{projection.problem}</p>}
      {projection.clauses?.map(c=><article key={c.ref}><strong>{c.ref}</strong><p>{c.text}</p></article>)}
    </div>:<div ref={annotated} className="gv-annotated gv-queue" aria-label="原文批注">
     {lines.map(l=><button key={l.line} aria-label={'复核第 '+l.line+' 行'} disabled={blocked}
      aria-pressed={l===current} data-gv-line={l.line} className={l===current?'gv-mark':l.pending?'gv-flag':''}
      onClick={()=>{if(!matches.includes(l))reset('all');select(l.line)}}>
      <small>{l.line}</small><span>{l.raw}</span><small>{l.choice?actions[l.action]:l.issue}</small>
     </button>)}
    </div>}
  </section>
  <section className="gv-review-pane">
    <div className="gv-between gv-guidance"><h2><Mark name="spark"/> {clean.suggestions.length?'AI 复核建议':model?'智询复核':'原文复核'}</h2>
      <small>{clean.suggestions.length?'已有 '+clean.suggestions.length+' 条建议':model?'可带原文提问':'本机检查'}</small></div>
  <div className="gv-tools gv-filters">
   {([['pending','待处理',pending],['all','全部',lines.length],['done','已决定',edited.length],['format','格式整理',format.length]] as const).map(([f,name,n])=>
     <button key={f} disabled={blocked} aria-pressed={filter===f} onClick={()=>reset(f)}>{name} {n}</button>)}
  </div>
  <details className="gv-trim"><summary>筛选与查找{category||lookup?' · '+matches.length+' 段':''}</summary>
  <div className="gv-tools gv-narrow">
   <select disabled={blocked} aria-label="异常类型" value={category} onChange={e=>{setCategory(e.target.value);select(undefined)}}>
    <option value="">所有类型</option>{types.map(t=><option key={t}>{t}</option>)}
   </select>
   <input disabled={blocked} type="search" aria-label="查找原文" value={lookup} onChange={e=>{setLookup(e.target.value);select(undefined)}} placeholder="输入行号或原文"/>
  </div>
  </details>
  {!matches.length&&pending>0&&<p>没有匹配的段落。</p>}
  {!readOnly&&pages.length>=2&&<details className="gv-pages">
   <summary>核对并批量排除 {pages.length} 个连续页码</summary>
   {pages.map(line=><div key={line}>行 {line}　{rawLines[line-1]}</div>)}
   <button disabled={blocked} onClick={()=>{reset('pending');run('pages',{lines:pages})}}>已逐项核对，排除以上页码</button>
  </details>}
  {current&&<div className="gv-review">
   <div className="gv-between">
    <h2>{current.issue||'正文'}　<small>行 {current.line}　{idx+1} / {matches.length}</small></h2>
    <div className="gv-tools">
     {model&&!readOnly&&<button disabled={busy} onClick={()=>run('assist',{line:current.line,request:'核实这一段的适用范围与清洗风险。用不超过100字说明处理建议、证据和仍需核实之处。'})}>AI 分析此段</button>}
     {!model&&<button disabled={busy} onClick={()=>onQuote(current.line)}>带原文追问</button>}
     <button title="Alt + ↑" disabled={blocked||idx<=0} onClick={()=>select(matches[idx-1]!.line)}>上一项</button>
     <button title="Alt + ↓" disabled={blocked||idx>=matches.length-1} onClick={()=>select(matches[idx+1]!.line)}>下一项</button>
    </div>
   </div>
   {(!clean.suggestions.some(v=>v.line===current.line)||current.choice||rank(current)===0)&&<div className="gv-reason">
    <strong>{current.choice?.action==='hold'?'已登记待补':rank(current)===0?'优先核查':'核对要点'}</strong>
    <span>{current.choice?.action==='hold'?current.choice.reason:impact(current.issue)}</span>
   </div>}
   {draft&&<pre className="gv-current-quote">{current.raw}</pre>}
   {diagnosis&&<div className="gv-ai"><strong>AI 分析 · 原件第 {current.line} 行</strong><p>{diagnosis}</p></div>}
   {!readOnly?<Decision clearError={clearError} setUnsaved={setUnsaved} key={current.line+'-'+clean.history.length} line={current} busy={busy}
     ai={clean.suggestions.find(v=>v.line===current.line)}
     save={async choice=>{
       if(await run('decide',{line:current.line,choice}))reset('pending')
     }}/>:
     <><pre>{current.raw}</pre><p>{actions[current.action]}　{current.choice?.reason}</p></>}
   {!readOnly&&<form className="gv-inline" onSubmit={async e=>{
     e.preventDefault()
     if(!busy&&ask.trim()&&await run('assist',{line:current.line,request:ask.trim()}))setAsk('')
   }}>
     <input aria-label="追问当前段落" placeholder={model?'问智询，第 '+current.line+' 行会影响哪些回答？':'查找 关键词 · 本机检查'} maxLength={500} value={ask} disabled={busy} onChange={e=>setAsk(e.target.value)}/>
     <button disabled={busy||!ask.trim()} aria-label="发送问题"><Mark name="send"/></button>
   </form>}
  </div>}
  {!current&&pending>0&&<button onClick={()=>reset('pending')}>查看全部待处理项</button>}
  {!current&&pending===0&&filter!=='pending'&&<p>没有符合筛选条件的段落。</p>}
  {!current&&pending===0&&filter==='pending'&&<p>已完成异常处理，请核对下方条款。</p>}
  {error&&<p className="gv-warning">{error}　切换到“全部”可逐行校正。</p>}
  {!pending&&!error&&<section className="gv-final">
    <h2>清洗稿　{preview.length} 条</h2>
    {preview.map(c=><article key={c.ref}><strong>{c.ref}</strong><p>{c.text}</p></article>)}
  </section>}
  </section>
  </div>
  <details><summary>原文去向与处理记录　{lines.length} 段</summary>
   <p>保留原件。清洗稿统一换行，去掉首尾空白、空行和标题标记。前言、附件只留档，章节目标题随正文保留。</p>
   {lines.map(l=><div key={l.line} className="gv-trace">
    <button disabled={blocked} onClick={()=>{reset('all');select(l.line)}}>行 {l.line}</button>
    <span>{l.pending?'待处理 · ':''}{actions[l.action]}　{l.raw.slice(0,120)}<small>{l.choice?.reason}</small></span>
   </div>)}
  </details>
 </section>
}
