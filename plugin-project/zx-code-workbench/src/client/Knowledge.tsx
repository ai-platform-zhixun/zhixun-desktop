import { useState } from 'react'
import type { CodeSymbol } from '../shared/contracts.ts'
import type { ProjectView } from '../shared/workbench.ts'

export function Wiki({project,symbol,inspect}:{project:ProjectView;symbol:CodeSymbol;inspect:(uid:string)=>void}) {
  const topics=project.topics.filter(t=>t.evidence.some(s=>s.uid===symbol.uid))
  const notes=project.notes.filter(n=>n.symbol.uid===symbol.uid)
  return <section className="ck-wiki">
    <h2>{topics[0]?.title ?? symbol.name}</h2>
    {topics.map((topic,i)=><article key={topic.id}>
      {i>0 && <h3>{topic.title}</h3>}
      <p>{topic.summary}</p>
      {topic.evidence.map(ref=><button className="ck-citation" key={ref.uid} onClick={()=>inspect(ref.uid)}>
        {ref.name}<small>{ref.relativePath}:{ref.startLine}</small></button>)}
    </article>)}
    {!topics.length && <p>此符号暂无已核对的功能专题。可查看源码，或补充业务知识。</p>}
    <h3>知识笔记 · {notes.length}</h3>
    {notes.map(note=><article key={note.id}>
      <strong>{note.title}</strong>
      {note.generation!==project.generation && <small> · 来自旧版，待复核</small>}
      <p className="ck-note-text">{note.text}</p>
    </article>)}
  </section>
}

export function Handoff({initial,close}:{initial:string;close:()=>void}) {
  const [text,edit]=useState(initial)
  const [message,report]=useState('')
  async function copy() {
    try { await navigator.clipboard.writeText(text);report('已复制，粘贴到 Coding Agent 即可。') }
    catch { report('剪贴板不可用，请选择上方内容复制。') }
  }
  return <section className="ck-handoff">
    <h3>交给 Coding Agent</h3>
    <p>核对任务目标和证据后复制。不会自动发送或修改代码。</p>
    <textarea aria-label="任务上下文" rows={10} value={text} onChange={e=>{edit(e.target.value);report('')}} />
    <div className="ck-tabs"><button className="ck-primary" disabled={!text.trim()} onClick={copy}>复制上下文</button>
      <button onClick={close}>关闭交接</button><small>{message}</small></div>
  </section>
}
