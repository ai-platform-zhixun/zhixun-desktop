import {useEffect,useState,useRef} from 'react'
import {Database,Network,ChevronLeft,Sparkles,Check,Plus,Table2,Save,FolderOpen,GitMerge,ArrowUpRight,X} from 'lucide-react'
import {Graph} from './Graph.tsx'
import {name,route,materials,type Project,type Concept} from './domain.ts'
import styles from './style.css'
export {name}
export const inject=['slots','layout']
declare const CANVAS:string
const logo=<svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}>
      <path d="M12 5 5 18h14L12 5Z" fill="none" stroke="#4084B2" strokeWidth="2.2" strokeLinejoin="round"/>
      <rect x="8" y="1" width="8" height="8" rx="2" fill="#3478E5"/>
      <circle cx="5" cy="18" r="4" fill="#00AA96"/>
      <circle cx="19" cy="18" r="4" fill="#8266DC"/>
    </svg>
export function apply(ctx:any){
  ctx.effect(()=>{
    const el=document.createElement('style')
    el.textContent='@scope (.zx-onto) {'+CANVAS+'}'+styles
    document.head.append(el)
    return ()=>el.remove()
  },'本体工作台样式')
  ctx.effect(()=>ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:name},()=><Workbench back={()=>ctx.layout.selectPanel(null)}/>)),'本体主面板')
  ctx.effect(()=>ctx.slots.inject('sidebar.panellist',()=>{
    let remove:(()=>void)|undefined
    const sync=()=>{
      if(ctx.get('worktableDrawer')?.hasPanel?.(name)){remove?.();remove=undefined}
      else remove??=ctx.slots.register({name:'sidebar.panellist',id:name,order:45,label:'业务本体工作台'},()=>logo)
    }
    const stop=ctx.on('internal/service',(id:string)=>{if(id==='worktableDrawer')sync()})
    sync()
    return ()=>{stop();remove?.()}
  }),'本体备用入口')
}
const labels:Record<string,string>={sample:'订单与回款 · SQLite',scan:'本机 PostgreSQL',catalog:'OpenMetadata 快照'}
export function Workbench({back}:{back:()=>void}){
  const [p,set]=useState<Project>(),[model,setModel]=useState(''),[dirty,mark]=useState(false)
  const [raw,source]=useState(false),[index,select]=useState(0),[modal,show]=useState(''),[busy,task]=useState('正在打开')
  const [error,fail]=useState(''),[report,result]=useState<any>(),[proposal,suggest]=useState<Concept[]>()
  const controller=useRef<AbortController|null>(null)
  const group=p?.concepts[index]
  async function request(action:string,args:any={}){
    const abort=new AbortController()
    controller.current=abort
    task(action==='infer'?'正在归纳业务对象':action==='verify'?'正在复算订单':'正在读取')
    fail('')
    try{
      const r=await fetch(route,{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action,revision:p?.revision??0,...args})})
      const data=await r.json()
      if(!r.ok||data.error)throw Error(data.error||'请求未完成。')
      if(action==='load')setModel(data.model??'')
      if(data.project){
        set(data.project);mark(false);result(undefined)
        if(action!=='save'){select(0);source(false)}
      }
      if(action==='infer'){suggest(data.concepts);show('compare')}
      else if(action==='verify'){result(data);show('report')}
      else show('')
    }catch(e){fail(abort.signal.aborted?'已停止等待，请重新打开核对保存状态。':(e as Error).message)}
    finally{if(controller.current===abort)task('')}
  }
  useEffect(()=>{void request('load');return ()=>controller.current?.abort()},[])
  function update(changes:Partial<Project>){if(p){set({...p,...changes});mark(true);result(undefined)}}
  function change(changes:Partial<Concept>){
    update({concepts:p!.concepts.map((g,i)=>i===index?{...g,...changes}:g)})
  }
  function open(id:string){fail('');show(id)}
  const save=()=>request('save',{concepts:p?.concepts,key:p?.key,model:p?.model})
  const titles:Record<string,string>={input:'选择数据来源',scan:'读取本机 PostgreSQL',catalog:'导入 OpenMetadata',infer:'确认模型输入',compare:'审核 AI 建议',edit:'修改关系与来源',report:'独立凭证核对',verify:'核对订单归属'}
  const fields=group?.tables.flatMap(n=>p!.tables.find(t=>t.name===n)!.columns.map(c=>n+'.'+c.name))??[]
  const targets=p?.tables.filter(t=>!group?.tables.includes(t.name))??[]
  const inputs=<div className="zo-choices">
    <button onClick={()=>open('scan')}><Database/><b>连接 PostgreSQL</b><small>本机测试库 · 只读结构</small></button>
    <button onClick={()=>open('catalog')}><FolderOpen/><b>导入目录快照</b><small>OpenMetadata · JSON</small></button>
    <button onClick={()=>request('sample')}><Network/><b>载入六表样本</b><small>客户、订单、回款与分摊</small></button>
  </div>
  const ambiguous=(c:Concept)=>c.roles.some((r,i)=>c.roles.some((o,j)=>i!==j&&r.field===o.field&&r.target===o.target))
  const feedback=<>{error&&<div role="alert">{error}</div>}{busy&&<div className="zo-message" role="status">{busy}… <button onClick={()=>controller.current?.abort()}>取消</button></div>}</>
  return <main className="zx-onto">
    <header><button aria-label="返回会话" onClick={back}><ChevronLeft/></button>{logo}<strong>业务本体工作台</strong>
      {p&&<><small>{labels[p.source]} · {dirty?'有未保存修改':'草稿 '+p.revision}</small>
      <button className="zo-push" disabled={!!busy} onClick={()=>open('input')}><Database/>换源</button>
      <button disabled={!!busy||!model} title={model||'请先在智询选择可用模型'} onClick={()=>open('infer')}><Sparkles/>AI 归纳</button>
      <button className="zo-primary" disabled={!!busy||!dirty} onClick={save}><Save/>保存草稿</button></>}
    </header>
    {!modal&&feedback}
    {!p&&!busy&&<section className="zo-start"><div className="zo-emblem">{logo}</div>
      <h1>从数据表建立业务本体</h1><p>读取结构，归纳业务对象，再用独立凭证核对关系。</p>
      {inputs}<small>开发验证版 · 限合成测试材料 · 连接密码仅用于本次读取</small></section>}
    {p&&group&&<div className="zo-body">
      <aside><b>业务对象　{p.concepts.length}</b>
      {p.concepts.map((c,i)=><button key={i} aria-pressed={index===i} onClick={()=>select(i)}><Network/>{c.name}<small>{c.tables.length}</small></button>)}
      <footer><small>{p.tables.length} 张表 · {p.tables.reduce((a,t)=>a+t.columns.length,0)} 个字段</small>
        <small>{p.source!=='catalog'?'KnowFlow 规则建模':''}</small><small>OpenMetadata 结构已校验</small>
        <small>{p.model||'尚未采纳 AI 建议'}</small>{!model&&<small>模型不可用，可手工修订</small>}</footer></aside>
      <section className="zo-stage studioCanvas">
        <nav><button aria-pressed={!raw} onClick={()=>source(false)}><Network/>业务对象</button>
        <button aria-pressed={raw} onClick={()=>source(true)}><Table2/>来源表</button>
        <small>{raw?'来源外键':'草稿 · 连线待核'}</small></nav>
        <Graph key={p.source+String(raw)+p.concepts.map(c=>c.tables.join(',')+c.roles.length).join('/')} project={p} raw={raw} select={select} edit={()=>open('edit')}/>
      </section>
      <aside className="zo-detail">
        <b>对象定义</b><label>业务名称<input value={group.name} maxLength={100} onChange={e=>change({name:e.target.value})}/></label>
        <label>业务含义与待核事项<textarea rows={4} value={group.definition} maxLength={800} placeholder="补充业务定义、口径或例外" onChange={e=>change({definition:e.target.value})}/></label>
        <b>来源证据</b>{group.tables.map(n=><details key={n}><summary>{n}</summary>{p.tables.find(t=>t.name===n)?.columns.map(f=><small key={f.name}>{f.pk?'主键 · ':''}{f.name}　{f.type}</small>)}</details>)}
        <b>业务关系</b>{ambiguous(group)&&<small role="alert">多个角色共用同一字段，请核对引用方向与来源列。</small>}{group.roles.map((r,i)=><div key={i}>{r.label} → {p.concepts.find(c=>c.tables.includes(r.target))?.name}<small>{r.field}</small></div>)}
        <button onClick={()=>open('edit')}><GitMerge/>修改关系与来源</button>
        {p.source==='sample'&&<><b>订单凭证</b><label>购买方关联到客户<select value={p.key} onChange={e=>update({key:e.target.value as 'id'|'code'})}><option value="code">业务编码 code</option><option value="id">内部编号 id</option></select></label>
          <button disabled={dirty||!!busy} onClick={()=>request('verify')}><Check/>核对订单归属</button><small>{dirty?'请先保存草稿':report?report.passed?'样本核对通过':'客户归属不符':'只核对合成订单的归属键与金额'}</small></>}
      </aside>
    </div>}
    {modal&&<div className="zo-overlay"><section role="dialog" aria-label={titles[modal]}>
      <header><strong>{titles[modal]}</strong><button className="zo-push" aria-label="关闭" disabled={!!busy} onClick={()=>open('')}><X/></button></header>
      {feedback}
      <fieldset disabled={!!busy}>
      {['scan','input','catalog'].includes(modal)&&p&&<p>成功导入会替换本机当前草稿及未保存修改。请先确认。</p>}
      {modal==='input'&&inputs}
      {modal==='scan'&&<form onSubmit={e=>{
        e.preventDefault()
        const values=Object.fromEntries(new FormData(e.currentTarget))
        void request('scan',{...values,tables:String(values.tables).trim().split(/[,，\s]+/)})
      }}><p>仅访问 127.0.0.1 上指定的表，不读取业务行。请使用只读账号。</p>
        {Object.entries({port:'端口',database:'数据库',schema:'模式',user:'用户名',password:'密码',tables:'表名，以逗号分隔'}).map(([k,t])=><label key={k}>{t}<input name={k} type={k==='password'?'password':'text'} required autoComplete="off" defaultValue={k==='port'?'5432':k==='schema'?'public':''}/></label>)}
        <button className="zo-primary">读取选定表</button></form>}
      {modal==='catalog'&&<><p>限含 tables 或 data 数组的单来源目录，最多 40 张表、450 KB。只保留表名、显示名、列名和类型。</p><input type="file" accept=".json" onChange={async e=>{
        const file=e.target.files?.[0];if(!file)return
        try{if(file.size>450000)throw Error();await request('catalog',{data:JSON.parse(await file.text())})}catch{fail('文件过大或 JSON 无效。')}
      }}/></>}
      {modal==='infer'&&p&&<><p>将以下结构交给 {model}。不包含密码、注释和业务行。请确认所选表名、字段和类型可发送。</p>
        <pre>{JSON.stringify(materials(p.tables),null,2)}</pre><button className="zo-primary" onClick={()=>request('infer',{model})}>开始归纳</button></>}
      {modal==='compare'&&proposal&&<><p>采纳将替换当前对象草稿，保存前不会写入项目。</p>
        {proposal.map((c,i)=><div className="zo-review" key={i}><b>{c.name}</b><small>{c.tables.join(' + ')}</small>{c.definition}{ambiguous(c)&&<small role="alert">同一字段引用同一对象，角色有歧义，采纳后请复核。</small>}<small>{c.roles.map(r=>r.label+' · '+r.field+' → '+r.target).join(' · ')}</small></div>)}
        <button className="zo-primary" onClick={()=>{update({concepts:proposal,model});select(0);source(false);open('')}}>采纳为草稿</button></>}
      {modal==='edit'&&p&&group&&<>
        <b>{group.name} 的业务关系</b>
        {group.roles.map((r,i)=>{
          const edit=(val:object)=>change({roles:group.roles.map((x,j)=>i===j?{...x,...val}:x)})
          return <div className="zo-line" key={i}><input aria-label="角色" value={r.label} onChange={e=>edit({label:e.target.value})}/>
          <select aria-label="来源字段" value={r.field} onChange={e=>edit({field:e.target.value})}>{fields.map(f=><option key={f}>{f}</option>)}</select>
          <select aria-label="目标表" value={r.target} onChange={e=>edit({target:e.target.value})}>{targets.map(t=><option key={t.name}>{t.name}</option>)}</select>
          <button aria-label="删除关系" onClick={()=>change({roles:group.roles.filter((_,j)=>i!==j)})}><X/></button></div>
        })}
        {targets.length>0&&<button onClick={()=>change({roles:[...group.roles,{field:fields[0],target:targets[0].name,label:'关联'}]})}><Plus/>新增关系</button>}
        <b>合并来源或拆分为独立对象</b>
        {p.concepts.map((other,i)=>index!==i&&<button key={i} onClick={()=>{
          const tables=[...group.tables,...other.tables]
          const merged={...group,tables,roles:[...group.roles,...other.roles].filter(r=>!tables.includes(r.target)),definition:[group.definition,other.definition].filter(Boolean).join('；')}
          update({concepts:[merged,...p.concepts.filter((_,j)=>j!==i&&j!==index)]});select(0)
        }}><GitMerge/>将 {other.name} 并入 {group.name}</button>)}
        {group.tables.length>1&&group.tables.map(n=><button key={n} onClick={()=>{
          const rest={...group,tables:group.tables.filter(x=>x!==n),roles:group.roles.filter(r=>!r.field.startsWith(n+'.'))}
          update({concepts:[rest,...p.concepts.filter((_,j)=>j!==index),{name:n,tables:[n],roles:group.roles.filter(r=>r.field.startsWith(n+'.')),definition:''}]});select(0)
        }}><ArrowUpRight/>拆出 {n}</button>)}
        <button className="zo-primary" onClick={()=>open('')}>返回草稿</button></>}
      {modal==='report'&&report&&<><strong>{report.passed?'订单凭证吻合':'金额合计正确，客户归属错误'}</strong>
        <p>东部 · 状态 P · 有明细的订单每单只算一次</p>
        <table><thead><tr><th>核对项</th><th>独立凭证</th><th>实算</th></tr></thead>
        <tbody>{[['客户 A',100,report.amounts.A],['客户 B',200,report.amounts.B],['订单 11 未分摊',25,report.balance]].map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table>
        <p>订单 11 的购买方编码为 2。凭证归属 A，收货方为 B。分摊两次后剩余 100 − 60 − 15 = 25 元。</p>
        <small>本次仅核对客户键和固定公式，其他对象定义仍需人工复核。</small></>}
      </fieldset>
    </section></div>}
  </main>
}
