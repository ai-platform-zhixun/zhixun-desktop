import {useEffect,useMemo,useState} from 'react'
import {actions,inspectText,finalize,pageSequence,type Action,type Line,type Choice,type Suggestion} from './cleaning.ts'
import type {State} from './shared.ts'

type Props={state:State;busy:boolean;run:(a:string,data?:Record<string,unknown>)=>void;model:string}
function Decision({line,ai,save,busy}:{line:Line;ai?:Suggestion;save:(choice:Choice)=>void;busy:boolean}){
 const [action,setAction]=useState<Action>(line.action)
 const [reason,setReason]=useState(line.choice?.reason??'')
 const [text,setText]=useState(line.value)
 const excluded=['meta','attachment','exclude','hold','context'].includes(action)
 return <fieldset disabled={busy}>
  <div className="gv-pair">
    <div><small>原件　行 {line.line}</small><pre>{line.raw}</pre></div>
    <div><small>处理预览　{actions[action]}</small>
     {action==='edit'?<textarea aria-label="手工校正" value={text} maxLength={4000} onChange={e=>setText(e.target.value)}/>:
      <pre>{action==='exclude'?'仅留在原件与处理记录中':action==='hold'?'待材料补齐后再核对':action==='split'?line.value.replace(/([。！？；])\s*(?=第)/gu,'$1\n'):line.raw.trim().replace(/^#{1,6}\s+(?=第|附件)/u,'')}</pre>}
     <small>{action==='context'?'作为后续条款的适用范围':excluded?'不写入条款正文':action==='join'?'与前一段合并，不另起一行':'纳入清洗稿'}</small>
    </div>
  </div>
  {ai&&<div className="gv-ai"><strong>AI 建议　{actions[ai.action]}</strong><p>{ai.reason}</p>
    <button onClick={()=>{setAction(ai.action)}}>采用建议并预览</button></div>}
  <div className="gv-between gv-select">
    <label>处理方式　<select aria-label="处理方式" value={action} onChange={e=>setAction(e.target.value as Action)}>
      {Object.entries(actions).map(([k,label])=><option key={k} value={k}>{label}</option>)}
    </select></label>
    <small>数字、单位和例外条件需逐项核实</small>
  </div>
  <label>复核理由<input maxLength={300} value={reason} placeholder="记录原件位置、排除依据或补件要求" onChange={e=>setReason(e.target.value)}/></label>
  <div className="gv-between">
   <small>决定自动留存，可逐步撤销</small>
   <button className="primary" onClick={()=>save({action,reason,text})}>{action==='hold'?'登记待补材料':'保存并看下一项'}</button>
  </div>
 </fieldset>
}

export function Cleaning({state:s,busy,run,model}:Props){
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
 const matches=lines.filter(l=>(filter==='all'||filter==='pending'&&l.pending||filter==='done'&&l.choice||filter==='format'&&l.format)
     &&(!category||category===l.issue)&&(!lookup||l.raw.includes(lookup)||l.line===Number(lookup)))
 const current=matches.find(l=>l.line===selected)??matches.find(l=>!l.choice)??matches[0]
 const idx=current?matches.indexOf(current):-1
 const pos=current?lines.indexOf(current):-1
 const readOnly=s.step!==1
 useEffect(()=>{
  function move(e:KeyboardEvent){
   if(!e.altKey||busy||!['ArrowUp','ArrowDown'].includes(e.key))return
   const hit=matches[idx+(e.key==='ArrowUp'?-1:1)]
   if(hit){e.preventDefault();select(hit.line)}
  }
  window.addEventListener('keydown',move)
  return ()=>window.removeEventListener('keydown',move)
 },[matches,idx,busy])
 let preview:ReturnType<typeof finalize>=[],error=''
 if(!pending){
  try{preview=finalize(report)}catch(e){error=e instanceof Error?e.message:'请检查清洗稿。'}
 }
 function reset(f:string){setFilter(f);select(undefined);setCategory('');setLookup('')}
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
   <strong>原文 {report.rawCount} 行　{lines.length} 个非空段</strong>
   <div className="gv-tools">
    {!readOnly&&model&&<button disabled={busy} onClick={()=>{reset(pending?'pending':'all');run('diagnose')}}>AI 逐行诊断</button>}
    {!readOnly&&<button disabled={busy||!clean.history.length} onClick={()=>{reset('pending');run('undo')}}>撤销上一步</button>}
    <button disabled={busy} onClick={download}>导出留痕</button>
   </div>
  </div>
  {!!clean.suggestions.length&&<div className="gv-tools gv-suggestions"><small>AI 建议</small>
   {clean.suggestions.map(i=><button key={i.line} onClick={()=>{reset('all');select(i.line)}}>行 {i.line}　{actions[i.action]}</button>)}</div>}
  <div className="gv-tools gv-filters">
   {([['pending','待处理',pending],['all','全部',lines.length],['done','已决定',edited.length],['format','格式整理',format.length]] as const).map(([f,name,n])=>
     <button key={f} aria-pressed={filter===f} onClick={()=>reset(f)}>{name} {n}</button>)}
  </div>
  <div className="gv-tools gv-narrow">
   <select aria-label="异常类型" value={category} onChange={e=>{setCategory(e.target.value);select(undefined)}}>
    <option value="">所有类型</option>{types.map(t=><option key={t}>{t}</option>)}
   </select>
   <input type="search" aria-label="查找原文" value={lookup} onChange={e=>{setLookup(e.target.value);select(undefined)}} placeholder="输入行号或原文"/>
  </div>
  {!readOnly&&pages.length>=2&&<details>
   <summary>核对并批量排除 {pages.length} 个连续页码</summary>
   {pages.map(line=><div key={line}>行 {line}　{rawLines[line-1]}</div>)}
   <button disabled={busy} onClick={()=>{reset('pending');run('pages',{lines:pages})}}>已逐项核对，排除以上页码</button>
  </details>}
  {current&&<div className="gv-review">
   <div className="gv-between">
    <h2>{current.issue||'正文'}　<small>行 {current.line}　{idx+1} / {matches.length}</small></h2>
    <div className="gv-tools">
     <button title="Alt + ↑" disabled={idx<=0} onClick={()=>select(matches[idx-1]!.line)}>上一项</button>
     <button title="Alt + ↓" disabled={idx>=matches.length-1} onClick={()=>select(matches[idx+1]!.line)}>下一项</button>
    </div>
   </div>
   <details><summary>查看前后文</summary>{lines.slice(Math.max(0,pos-2),pos+3).map(l=>
    <div key={l.line} className={l===current?'gv-focus':''}>行 {l.line}　{l.raw}</div>)}</details>
   {!readOnly?<Decision key={current.line+'-'+clean.history.length} line={current} busy={busy}
     ai={clean.suggestions.find(v=>v.line===current.line)}
     save={choice=>{if(filter!=='pending')reset('pending');else select(undefined);run('decide',{line:current.line,choice})}}/>:
     <><pre>{current.raw}</pre><p>{actions[current.action]}　{current.choice?.reason}</p></>}
  </div>}
  {!current&&pending>0&&<button onClick={()=>reset('pending')}>查看全部待处理项</button>}
  {!current&&pending===0&&filter!=='pending'&&<p>没有符合筛选条件的段落。</p>}
  {!current&&pending===0&&filter==='pending'&&<p>已完成异常处理，请核对下方条款。</p>}
  {error&&<p className="gv-warning">{error}　切换到“全部”可逐行校正。</p>}
  {!pending&&!error&&<section className="gv-final">
    <h2>清洗稿　{preview.length} 条</h2>
    {preview.map(c=><article key={c.ref}><strong>{c.ref}</strong><p>{c.text}</p></article>)}
  </section>}
  <details><summary>原文去向与处理记录　{lines.length} 段</summary>
   <p>保留原件。清洗稿统一换行，去掉首尾空白、空行和标题标记。前言、附件只留档，章节目标题随正文保留。</p>
   {lines.map(l=><div key={l.line} className="gv-trace">
    <button onClick={()=>{reset('all');select(l.line)}}>行 {l.line}</button>
    <span>{l.pending?'待处理 · ':''}{actions[l.action]}　{l.raw.slice(0,120)}<small>{l.choice?.reason}</small></span>
   </div>)}
  </details>
 </section>
}
