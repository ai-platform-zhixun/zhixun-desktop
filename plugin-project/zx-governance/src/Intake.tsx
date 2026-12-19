import {useState} from 'react'
import type {Source} from './corpus.ts'
import {priority,impact} from './triage.ts'
import {steps,type TaskInfo} from './shared.ts'

export async function readSource(file:File):Promise<Source>{
 if(!/\.(txt|md)$/iu.test(file.name))throw Error('仅支持 TXT 或 Markdown')
 if(file.size>600000)throw Error('超过 600 KB')
 let text=''
 try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())}
 catch{throw Error('无法读取 UTF-8 文本')}
 if(!text.trim())throw Error('空文件')
 if(text.length>100000||text.includes('\0'))throw Error('需为 10 万字以内的纯文本')
 return {title:file.name.replace(/\.(txt|md)$/iu,'').slice(0,140),filename:file.name,text,origin:'',version:''}
}

export type Receipt={ok:number;errors:string[];reviewed:number;issues:string[];total:number;processed:number;activity?:string;target?:string;stopped?:boolean}

function next(item:TaskInfo){
 if(item.hold&&!item.scan?.open)return '核实补件'
 if(!item.step)return '核对来源'
 if(item.step===1)return item.scan?.blocked?'校正清洗稿':item.pending?'处理问题':'签收清洗稿'
 return steps[item.step]??'查询制度'
}

export function Library({items,busy,receipt,run,model,skip}:{items:TaskInfo[];busy:boolean;receipt?:Receipt;model:string;skip:()=>void;run:(action:string,data?:Record<string,unknown>)=>void}){
 const [filter,setFilter]=useState('全部')
 const [query,setQuery]=useState('')
 const [ai,setAI]=useState(false)
 const [drag,setDrag]=useState(false)
 const [skipped,setSkipped]=useState(false)
 const status=(item:TaskInfo)=>item.hold?'待补材料':item.step===0?'待登记':item.step===1?'清洗中':'已清洗'
 const active=items.filter(t=>t.title||t.filename||t.at||t.step).sort((a,b)=>priority(a)-priority(b))
 const list=active.filter(t=>(filter==='全部'||filter===status(t))&&[t.title,t.filename,t.version,t.scan?.groups.join(' ')].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const first=list.find(t=>t.step<2&&priority(t)<9)
 const start=(files:File[])=>{
   if(!files.length||busy||receipt?.target)return
   setSkipped(false);setFilter('全部');setQuery('')
   run('files',{files,ai:ai&&!!model})
 }
 return <main className={'gv-library'+(drag?' gv-drag':'')} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDrag(false)}}
   onDrop={e=>{e.preventDefault();setDrag(false);start(Array.from(e.dataTransfer.files))}}>
   <div className="gv-between">
    <div><h1>语料待办</h1><p>按问题优先级排列，已登记待补的材料可以稍后继续。</p></div>
    <div className="gv-tools"><button onClick={()=>run('create')} disabled={busy}>粘贴正文</button>
     <label className="gv-file gv-upload">批量导入
      <input type="file" disabled={busy||!!receipt?.target} multiple accept=".txt,.md" onChange={e=>{
       start(Array.from(e.target.files??[]));e.target.value=''
      }}/>
     </label></div>
   </div>
   <div className="gv-between gv-import-note">
     <small>可拖入 TXT 或 Markdown · UTF-8 · 每份最多 10 万字 · 导入后自动预检</small>
     {model?<label><input type="checkbox" disabled={busy||!!receipt?.target} checked={ai} onChange={e=>setAI(e.target.checked)}/>同时用企业 AI 提取登记项、预审每份前 10 个优先问题</label>:<small>本机规则可用 · 企业 AI 未连接</small>}
   </div>
   {receipt&&<div className="gv-receipt" role="status">
     {receipt.activity?<div className="gv-between"><span>{receipt.target?'已收件 '+receipt.ok+' 份 · 已预审 '+receipt.reviewed+' 份':receipt.processed+' / '+receipt.total}　{receipt.activity}</span>
       {receipt.target&&<button disabled={skipped} onClick={()=>{skip();setSkipped(true)}}>{skipped?'正在停止':'停止 AI 预审'}</button>}</div>:
       <><strong>已收件 {receipt.ok} 份，未导入 {receipt.errors.length} 份</strong>
        {receipt.stopped&&<span>　已停止预审，原件已保留</span>}{!!receipt.reviewed&&<span>　AI 预审取得结果 {receipt.reviewed} 份</span>}</>}
     {receipt.errors.map((m,i)=><small key={i}>{m}</small>)}
     {receipt.issues.map((m,i)=><small key={i}>已收件 · {m}</small>)}
   </div>}
   {!active.length&&!busy&&<section className="gv-drop">
     <h2>把待治理的制度拖到这里</h2>
     <p>先检查重复材料、条号和疑似缺件。确认来源后再处理具体段落。</p>
     <button onClick={()=>run('pilot')}>用公开制度演练</button>
   </section>}
   {first&&<section className="gv-first">
    <div><small>{first.scan?.risk===0?'优先核查':'建议先处理'}</small>
      <h2>{first.title||first.filename||'未命名草稿'}{first.scan?.issue?'　·　'+first.scan.issue:''}</h2>
      <p>{first.scan?.blocked|| (first.scan?.issue?'第 '+first.scan.line+' 行　'+impact(first.scan.issue):first.step===0?'核实来源、版本和适用范围，确认后进入清洗。':'异常已处理，请将清洗稿和原件作最后核对。')}</p>
    </div>
    <button disabled={busy} className="primary" onClick={()=>run('switch',{id:first.id})}>{next(first)}　→</button>
   </section>}
   {!!active.length&&<><div className="gv-between gv-search">
    <div className="gv-tools">{['全部','待登记','清洗中','待补材料','已清洗'].map(f=>
     <button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f} {active.filter(t=>f==='全部'||status(t)===f).length}</button>)}</div>
    <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜索名称、文号或问题" aria-label="搜索语料"/>
   </div>
   <section className="gv-register">
    <div className="gv-register-row"><strong>制度与版本</strong><strong>进度</strong><strong>需要核对</strong><strong>下一步</strong></div>
    {list.map(t=><div key={t.id} className="gv-register-row">
      <div><strong>{t.title||t.filename||'未命名草稿'}</strong><small>{t.version||'待补文号'}{t.filename?'　'+t.filename:''}</small></div>
      <span>{status(t)}<small>{t.at?new Date(t.at).toLocaleDateString('zh-CN'):''}</small></span>
      <div>{t.step>1?steps[t.step]||'已开通查询':t.scan?.blocked?'清洗稿异常':t.scan?.issue?t.scan.pending+' 段 · '+t.scan.groups.slice(0,3).join('、'):t.step===1&&t.pending?t.pending+' 段待核对':!t.step?'来源与版本':'核对清洗稿'}
       {receipt?.target===t.id&&<small>AI 预审中</small>}
       {t.step<=1&&!!t.ai&&<small>AI 建议 {t.ai} 条</small>}
       {t.step===0&&t.warning&&<small>{t.warning}</small>}
      </div>
      <button disabled={busy} aria-label={'打开 '+(t.title||t.filename||'未命名草稿')} onClick={()=>run('switch',{id:t.id})}>{next(t)}</button>
    </div>)}
    {!list.length&&!!active.length&&<p>没有匹配的语料。</p>}
   </section></>}
 </main>
}

export function Intake({source,original,update,run,model,extracted}:{source:Source;original?:string;update:(s:Source)=>void;run:(a:string)=>void;model:string;extracted?:Record<string,string>}){
 const labels={title:'制度名称',version:'版本 / 文号',effective:'施行日期'}
 return <>
  <div className="gv-between gv-intake">
    <small>{original?'已留存原件　'+original.slice(0,12):'确认来源时锁定原文，修订稿请另建任务。'}</small>
    {model&&<button disabled={!source.text.trim()} onClick={()=>run('extract')}>AI 提取登记项</button>}
  </div>
  {extracted&&Object.keys(extracted).length>0&&<div className="gv-meta"><strong>原文中的候选值</strong><small>核对文号与施行日期后再填入。仅检查开头 4200 字和末尾 1200 字。</small>
   {Object.entries(extracted).map(([k,v])=><div key={k} className="gv-between"><span>{labels[k as keyof typeof labels]}　{v}</span>
    <button onClick={()=>update({...source,[k]:v})}>填入{labels[k as keyof typeof labels]}</button></div>)}
  </div>}
  <div className="gv-source">
   <label>适用对象（选填）<input maxLength={200} value={source.audience??''} onChange={e=>update({...source,audience:e.target.value})}/></label>
   <label>施行日期（选填）<input maxLength={80} value={source.effective??''} onChange={e=>update({...source,effective:e.target.value})}/></label>
   <label>材料范围　<select aria-label="材料范围" value={source.excerpt?'excerpt':'full'} onChange={e=>update({...source,excerpt:e.target.value==='excerpt'})}>
    <option value="full">全文，检查条号连续性</option><option value="excerpt">节选，允许跳号</option>
   </select></label>
  </div>
 </>
}
