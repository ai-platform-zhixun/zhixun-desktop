import {useState} from 'react'
import type {Source} from './corpus.ts'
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

export type Receipt={ok:number;errors:string[]}
export function Library({items,busy,receipt,run}:{items:TaskInfo[];busy:boolean;receipt?:Receipt;run:(action:string,data?:Record<string,unknown>)=>void}){
 const [filter,setFilter]=useState('全部')
 const [query,setQuery]=useState('')
 const status=(item:TaskInfo)=>item.hold?'待补材料':item.step===0?'待登记':item.step===1?'清洗中':'已清洗'
 const active=items.filter(t=>t.title||t.filename||t.at||t.step)
 const list=active.filter(t=>(filter==='全部'||filter===status(t))&&[t.title,t.filename,t.version].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 return <main className="gv-library">
   <div className="gv-between">
    <div><h1>语料库</h1><p>每份原件独立保存。先登记来源，再核对清洗稿。</p></div>
    <div className="gv-tools"><button onClick={()=>run('create')} disabled={busy}>粘贴正文</button>
     <label className="gv-file gv-upload">批量导入
      <input type="file" disabled={busy} multiple accept=".txt,.md" onChange={e=>{
       const files=Array.from(e.target.files??[])
       if(files.length)run('files',{files})
       e.target.value=''
      }}/>
     </label></div>
   </div>
   <small>支持 UTF-8 TXT、Markdown，每份最多 10 万字。导入只保存在当前员工配置，不写入 WeKnora。</small>
   {receipt&&<div className="gv-meta" role="status"><strong>已收件 {receipt.ok} 份，未导入 {receipt.errors.length} 份</strong>
    {receipt.errors.map((m,i)=><small key={i}>{m}</small>)}</div>}
   <div className="gv-between gv-search">
    <div className="gv-tools">{['全部','待登记','清洗中','待补材料','已清洗'].map(f=>
     <button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f} {active.filter(t=>f==='全部'||status(t)===f).length}</button>)}</div>
    <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜索名称、文件或文号" aria-label="搜索语料"/>
   </div>
   <section className="gv-register">
    <div className="gv-register-row"><strong>制度与版本</strong><strong>当前步骤</strong><strong>待处理</strong><strong>最近操作</strong><strong>操作</strong></div>
    {list.map(t=><div key={t.id} className="gv-register-row">
      <div><strong>{t.title||t.filename||'未命名草稿'}</strong><small>{t.version||'待补文号'}{t.filename?'　'+t.filename:''}</small></div>
      <span>{t.hold?'待补材料':steps[t.step]||'已开通'}</span>
      <span>{t.step===1?t.pending+' 段':'—'}</span>
      <small>{t.at?new Date(t.at).toLocaleString('zh-CN',{hour12:false}):'—'}</small>
      <button disabled={busy} aria-label={'打开 '+(t.title||t.filename||'未命名草稿')} onClick={()=>run('switch',{id:t.id})}>{t.step?'继续':'登记'}</button>
    </div>)}
    {!list.length&&<p>{active.length?'没有匹配的语料。':'还没有语料。选择一批文件，或从粘贴第一份制度开始。'}</p>}
   </section>
 </main>
}

export function Intake({source,original,update,run,model,extracted}:{source:Source;original?:string;update:(s:Source)=>void;run:(a:string)=>void;model:string;extracted?:Record<string,string>}){
 const labels={title:'制度名称',version:'版本 / 文号',effective:'施行日期'}
 return <>
  <div className="gv-between gv-intake">
    <small>{original?'已留存原件　'+original.slice(0,12):'确认来源时锁定原文，修订稿请另建任务。'}</small>
    {model&&<button disabled={!source.text.trim()} onClick={()=>run('extract')}>AI 提取登记项</button>}
  </div>
  {extracted&&<div className="gv-meta"><strong>原文中的候选值</strong><small>核对文号与施行日期后再填入。仅检查开头 4200 字和末尾 1200 字。</small>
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
