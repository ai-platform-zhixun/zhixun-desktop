import { Database, Network, Sparkles, Check, ArrowUpRight } from 'lucide-react'
import { materials, type Concept, type Project } from './domain.ts'

export function Guide({model,home=false}:{model:string,home?:boolean}){
  return <section className="zo-intro">
    {home&&<><h1>从数据表建立业务本体</h1>
      <p>把系统里的表和字段，整理成业务人员能看懂的对象、含义和关系。</p></>}
    <ol className="zo-steps">
      <li><Database/><div><b>1　导入数据表</b><p>不知道选哪些表？先写目标，让助手推荐。也可直接载入样本。</p></div></li>
      <li><Sparkles/><div><b>2　让 AI 归纳</b><p>点「AI 归纳」或「再次归纳」。AI 建议哪些表可以合并，解释对象和角色。</p></div></li>
      <li><Check/><div><b>3　人工核对并保存</b><p>选择对象，在右侧改定义和关系。保存后，可用样本凭证核对订单。</p></div></li>
    </ol>
    <div className="zo-example">
      <div><small>订单示例 · 字段与角色</small><strong>下单的人和收货的人是同一位吗？</strong>
      <p>两列都指向客户，却代表不同角色。要确认是否同一个人，还得核对这笔订单。</p></div>
      <div className="zo-map">
        <code>orders.buyer_code</code><span>→</span><b>购买方</b>
        <code>orders.receiver_code</code><span>→</span><b>收货方</b>
      </div>
    </div>
    {!model&&<p className="zo-model-note">未连接模型。可以先导入并手工整理，需要 AI 时请在智询配置模型后重新打开工作台。</p>}
  </section>
}

export function Inputs({p,model,start,ask=false}:{p:Project,model:string,start:()=>void,ask?:boolean}){
  return <>
    <div className="zo-note"><strong>{ask?'请助手找出下一个需要您判断的问题':'AI 会为这 '+p.tables.length+' 张表建议业务对象、定义和关系'}</strong>
      <p>{ask?'模型将根据结构和已确认的回答寻找歧义。回答时会显示对应的来源字段。':'它会比较表的主键和关联，寻找可以归并的表，区分同一对象的不同角色。状态码、金额口径等要由您核实。'}</p>
      <small>使用模型　{model}</small>
    </div>
    {p.scope&&<div><b>将发送业务目标</b>　{p.scope.goal}{p.scope.question&&<p>{p.scope.question}　{p.scope.answer}</p>}</div>}
    {!!p.rules?.length&&<div><b>将发送已确认的回答</b>{p.rules.map((r,i)=><p key={i}>{r.question}　{r.rule} · {r.field}</p>)}</div>}
    <b>请确认这些结构信息可以发送</b>
    <div className="zo-evidence">{p.tables.map(t=><div key={t.name}>
      <b>{t.name}</b><span>{t.columns.map(c=>c.name).join('、')}</span>
    </div>)}</div>
    <small>包含表名、字段名、类型、主键、外键和可能的扩展表关系。不会发送业务行、密码、注释或手写的对象定义。</small>
    <details><summary>查看发送给模型的完整结构</summary><pre>{JSON.stringify(materials(p.tables),null,2)}</pre></details>
    <div className="zo-actions"><small>仅生成建议，采纳前不改动草稿。</small>
    <button className="zo-primary" onClick={start}><Sparkles/>{ask?'请助手提问':'开始归纳'}</button></div>
  </>
}

export function ambiguous(c:Concept){
  return c.roles.some((r,i)=>c.roles.some((o,j)=>i!==j&&r.field===o.field&&r.target===o.target))
}

export function Review({p,proposal,accept,close}:{p:Project,proposal:Concept[],accept:()=>void,close:()=>void}){
  const count=proposal.reduce((sum,c)=>sum+c.roles.length,0)
  const nameOf=(table:string)=>proposal.find(c=>c.tables.includes(table))?.name
  const groups=proposal.filter(c=>c.tables.length>1).length
  return <>
    <div className="zo-note"><strong>当前草稿 {p.concepts.length} 个对象　→　AI 建议 {proposal.length} 个对象、{count} 条关系</strong>
      <p>{groups?'其中 '+groups+' 个对象来自多张表。请检查这些表是否描述同一主体。':'AI 没有合并表。请检查是否有只补充属性的扩展表。'} 角色、方向和口径仍需人工核实。</p>
    </div>
    <div className="zo-results">{proposal.map((c,i)=>{
      const affected=p.concepts.filter(old=>old.tables.some(t=>c.tables.includes(t)))
      const split=affected.some(old=>old.tables.some(t=>!c.tables.includes(t)))
      return <section key={i} className="zo-review">
        <div className="zo-pair"><span>{affected.map(o=>o.name).join(' + ')}</span><span>→</span><b>{c.name}</b>
          {affected.length>1&&<em>建议合并</em>}{split&&<em>建议拆分</em>}</div>
        <small>来源表　{c.tables.join('、')}</small><p>{c.definition||'待补充业务定义'}</p>
        {ambiguous(c)&&<small role="alert">多个角色共用同一字段，请核对引用方向。</small>}
        {c.roles.map((r,j)=><div className="zo-role" key={j}><code>{r.field}</code><ArrowUpRight/><span>{r.label} · {nameOf(r.target)}</span></div>)}
        {affected.some(old=>old.definition||old.roles.length>0)&&<details><summary>对照当前定义和关系</summary>
          {affected.map((o,j)=><div key={j}><b>{o.name}</b>　{o.definition||'未填写定义'}
          {o.roles.map((r,k)=><small key={k}>{r.field} → {r.label} · {r.target}</small>)}</div>)}</details>}
      </section>
    })}</div>
    <small>请滚动查看全部建议。整组采纳会替换定义和关系，保存前可撤回。</small>
    <div className="zo-actions"><button onClick={close}>保留原稿</button><button className="zo-primary" onClick={accept}><Network/>采纳为草稿</button></div>
  </>
}
