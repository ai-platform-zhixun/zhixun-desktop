import {useState} from 'react'
import type {Source} from './corpus.ts'
import {priority} from './triage.ts'
import {Desk} from './Desk.tsx'
import type {Survey} from './survey.ts'
import type {TaskInfo} from './shared.ts'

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

export function Library({items,busy,receipt,run,model,skip,report,clear}:{items:TaskInfo[];busy:boolean;receipt?:Receipt;model:string;skip:()=>void;report?:Survey;clear:()=>void;run:(action:string,data?:Record<string,unknown>)=>Promise<boolean|undefined>}){
 const [ai,setAI]=useState(false)
 const [drag,setDrag]=useState(false)
 const [skipped,setSkipped]=useState(false)
 const active=items.filter(t=>t.title||t.filename||t.at||t.step).sort((a,b)=>priority(a)-priority(b))
 const start=(files:File[])=>{
   if(!files.length||busy||receipt?.target)return
   setSkipped(false);clear()
   void run('files',{files,ai:ai&&!!model})
 }
 return <div className={'gv-library'+(drag?' gv-drag':'')} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDrag(false)}}
   onDrop={e=>{e.preventDefault();setDrag(false);start(Array.from(e.dataTransfer.files))}}>
   <Desk busy={busy} active={active} run={run} model={model} report={report} clear={clear}
    upload={<label className="gv-file gv-upload"><span aria-hidden="true">＋</span><span>批量导入</span>
      <input type="file" aria-label="批量导入" disabled={busy||!!receipt?.target} multiple accept=".txt,.md" onChange={e=>{
       start(Array.from(e.target.files??[]));e.target.value=''
      }}/>
     </label>}
    option={model&&<label className="gv-opt"><input type="checkbox" disabled={busy||!!receipt?.target} checked={ai} onChange={e=>setAI(e.target.checked)}/>导入时 AI 预审</label>}
    receipt={receipt&&(!report||receipt.activity)&&<div className="gv-receipt" role="status">
     {receipt.activity?<div className="gv-between"><span>{receipt.target?'已收件 '+receipt.ok+' 份 · 已预审 '+receipt.reviewed+' 份':receipt.processed+' / '+receipt.total}　{receipt.activity}</span>
       {receipt.target&&<button disabled={skipped} onClick={()=>{skip();setSkipped(true)}}>{skipped?'正在停止':'停止 AI 预审'}</button>}</div>:
       <><strong>已收件 {receipt.ok} 份，未导入 {receipt.errors.length} 份</strong>
        {receipt.stopped&&<span>　已停止预审，原件已保留</span>}{!!receipt.reviewed&&<span>　AI 预审取得结果 {receipt.reviewed} 份</span>}</>}
     {receipt.errors.map((m,i)=><small key={i}>{m}</small>)}
     {receipt.issues.map((m,i)=><small key={i}>已收件 · {m}</small>)}
   </div>}
   />
 </div>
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
