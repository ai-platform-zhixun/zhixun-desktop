import {useState} from 'react'
import {Database, Sparkles} from 'lucide-react'
import {sampleGoals,sampleModel,selectedNames,type Plan} from './assistant.ts'

type Directory={names:string[],id:string}
type Suggestion={plan:Plan,planId:string}
type Props={legacy:boolean,model:string,demo:boolean,request:(action:string,args?:object)=>Promise<any>,clear:()=>void}

export function Connection({legacy,model,demo,request,clear}:Props){
  const [login,credentials]=useState({database:'',schema:'public',port:'5432',user:'',password:'',prefix:''})
  const [goal,setGoal]=useState(demo?sampleGoals[0]:'')
  const [direct,manual]=useState(legacy)
  const [typed,type]=useState('')
  const [dir,setDir]=useState<Directory>()
  const [checked,select]=useState<string[]>([])
  const [advice,suggest]=useState<Suggestion>()
  const [include,answer]=useState<boolean>()
  const [search,filter]=useState('')
  const available=!!model&&(demo||model!==sampleModel)
  const canAsk=available&&!!goal.trim()&&!!checked.length
  const canImport=checked.length>0&&checked.length<=40
  const labels={database:'数据库',schema:'模式',port:'端口',user:'只读用户名',password:'密码',prefix:'表名前缀（可选）'}
  const reset=()=>{clear();suggest(undefined);answer(undefined);filter('')}
  const changeGoal=(text:string)=>{reset();setGoal(text)}
  const target=<label>想弄清什么业务问题？
    {demo?<select value={goal} onChange={e=>changeGoal(e.target.value)}>
      {sampleGoals.map(item=><option key={item}>{item}</option>)}</select>:
      <input value={goal} onChange={e=>changeGoal(e.target.value)} placeholder="例如，按客户核对订单金额（手工选表可留空）" maxLength={160}/>}
    <small>{demo?'合成示例只使用预设问题。':'只写业务目标，请勿填写账号、连接串或客户信息。'}</small>
  </label>
  async function discover(){
    const response=await request(demo?'sampleNames':'discover',demo?{}:login)
    if(response){setDir(response);select(demo?response.names:[])}
  }
  if(!dir)return <form className="zo-connect" onSubmit={e=>{
    e.preventDefault()
    if(direct)void request('scan',{...login,tables:typed.trim().split(/[,，\s]+/)})
    else void discover()
  }}>
    {!direct&&target}
    {demo?<div className="zo-note"><strong>用订单库体验选表</strong><p>先看 6 张表的名字，再决定哪些表值得读。可以随时关闭，导入前不改变草稿。</p></div>:
      <><strong>本机 PostgreSQL · 127.0.0.1</strong>
      <div className="zo-grid">{(Object.keys(labels) as (keyof typeof labels)[]).map(key=>
        !(direct&&key==='prefix')&&<label key={key}>{labels[key]}<input name={key} required={key!=='prefix'} autoComplete="off"
          type={key==='password'?'password':'text'} value={login[key]} onChange={e=>credentials({...login,[key]:e.target.value})}/></label>)}</div>
      <small>仅限本机合成测试库。连接信息只用于本机只读访问，不保存密码。目录最多列出 200 张有只读权限的普通表。</small>
      <label className="zo-check"><input type="checkbox" disabled={legacy} checked={direct} onChange={e=>{manual(e.target.checked);clear()}}/>我知道表名，直接导入</label>
      {direct&&<label>表名<input required value={typed} placeholder="以逗号或空格分隔" onChange={e=>type(e.target.value)}/></label>}</>}
    <div className="zo-actions"><small>{direct?'将直接读取结构，不调用 AI。':'此步只列出表名，不调用 AI。'}</small>
      <button type="submit" className="zo-primary"><Database/>{direct?'读取选定表':'查看可用表'}</button></div>
  </form>
  const plan=advice?.plan
  const items=dir.names.filter(n=>n.toLowerCase().includes(search.toLowerCase()))
  const priority=(n:string)=>plan?.core.some(x=>x.table===n)?0:plan?.extra.some(x=>x.table===n)?1:2
  function choose(value:boolean){
    if(plan){answer(value);select(selectedNames(plan,value))}
  }
  return <div className="zo-connect">
    <div className="zo-actions"><strong>{demo?'订单样本':login.database+' / '+login.schema} · {dir.names.length} 张可用表</strong>
      <button onClick={()=>{reset();setDir(undefined)}}>返回上一步</button></div>
    {plan?<><div className="zo-note"><small>本体助手 · {goal}</small>
      {plan.question?<><strong>{plan.question}</strong>
        <p>选择「是」会加入 {plan.extra.map(x=>x.table).join('、')}，稍后可逐表调整。</p>
        <div className="zo-answers"><button aria-pressed={include===true} onClick={()=>choose(true)}>是，加入相关表</button>
          <button aria-pressed={include===false} onClick={()=>choose(false)}>否，只选核心表</button>
          <button aria-pressed={include===undefined} onClick={()=>{answer(undefined);select(selectedNames(plan,false))}}>暂不确定</button></div></>:
        <strong>助手建议先读这 {plan.core.length} 张表。请核对下面的选择。</strong>}
      </div><small>建议仅依据表名。最终导入以勾选为准，调整选择不会自动修改您的回答。</small></>:
      <>{target}<small>{available?'先勾选可交给模型判断的表。可只选一部分，导入前还能调整。':
        model?'当前预览只允许 AI 分析内置样本。请手工勾选要导入的表。':'未连接模型，可手工勾选并导入。'}</small></>}
    <div className="zo-answers"><input type="search" placeholder="筛选表名" aria-label="筛选表名" value={search} onChange={e=>filter(e.target.value)}/>
      <button onClick={()=>select([...new Set([...checked,...items])])}>选中可见表</button>
      <button onClick={()=>select([])}>清空选择</button><b>已选 {checked.length} 张</b></div>
    <div className="zo-tablelist">{items.sort((a,b)=>priority(a)-priority(b)).map(n=>{
      const pick=plan&&[...plan.core,...plan.extra].find(x=>x.table===n)
      return <label className="zo-check" key={n}><input type="checkbox" aria-label={n} checked={checked.includes(n)}
        onChange={e=>select(e.target.checked?[...checked,n]:checked.filter(v=>v!==n))}/>
        <code>{n}</code>{pick&&<small>{priority(n)===0?'核心':'可选'} · {pick.reason}</small>}</label>
    })}{!items.length&&<small>没有匹配的表，请修改筛选条件。</small>}</div>
    {checked.length>0&&<details><summary>核对全部已选表名（含筛选隐藏项）</summary><p>{checked.join('、')}</p></details>}
    {available&&!plan&&<small>点「请 AI 推荐」将向 {model} 发送上方目标和勾选的 {checked.length} 个表名，不发送字段、业务行和连接信息。</small>}
    {checked.length>40&&<small>一次最多导入 40 张表，请先缩小范围。</small>}
    <div className="zo-actions">
      {plan?<button onClick={()=>{reset();select([])}}>重新选范围</button>:available&&<button disabled={!canAsk} className="zo-primary"
        onClick={async()=>{
          const response=await request('advise',{id:dir.id,model,goal:goal.trim(),names:checked})
          if(response){filter('');suggest(response);select(selectedNames(response.plan,false))}
        }}><Sparkles/>请 AI 推荐</button>}
      <button disabled={!canImport} className={plan||!available?'zo-primary':''} onClick={()=>request(demo?'sample':'scan',{
        ...(demo?{}:login),tables:checked,directoryId:dir.id,goal:goal.trim(),planId:advice?.planId,include
      })}>导入所选表</button>
    </div>
  </div>
}
