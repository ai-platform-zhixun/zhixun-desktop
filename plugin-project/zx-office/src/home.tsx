import { useState } from 'react'

export type Recent = { key:string; name:string; folder:string; current:boolean }
export type HomeProps = {
  recent:Recent[]; ready:boolean; busy:boolean; error:string
  current?:{name:string;dirty:boolean}
  draft:string; update:(s:string)=>void; start:(s:string)=>void
  enter:(action:'new'|'open'|'resume'|'recent', key?:string)=>void
  back:()=>void; reload:()=>void
}

const icons = {
  back:'M20 12H4m7-7-7 7 7 7', next:'m9 6 6 6-6 6', send:'M12 20V4m-7 7 7-7 7 7',
  search:'M20.5 20.5 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  page:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 0v6h6M9 14h6m-3-3v6',
  folder:'M3 18 5 10h17l-2.6 9a2 2 0 0 1-2 1H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2.5 3H19v3',
  clock:'M3 10a9 9 0 1 1 1.2 7M3 5v5h5m4-3v6l3 2',
  sparkle:'M10 4c1.3 5.4 2.4 6.5 8 8-5.6 1.4-6.7 2.6-8 8-1.4-5.4-2.5-6.6-8-8 5.5-1.5 6.6-2.6 8-8ZM19 2v5m-2.5-2.5h5'
}
export function Icon({id,size=18}:{id:keyof typeof icons;size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[id]}/></svg>
}
function Doc(){
  return <svg width="28" height="32" viewBox="0 0 28 32" aria-hidden="true"><path fill="#4386da" d="M4 1h14l8 8v20q0 2-2 2H4q-2 0-2-2V3q0-2 2-2"/><path fill="#9acaff" d="M18 1v6q0 2 2 2h6"/><path fill="none" stroke="white" strokeWidth="2.2" strokeLinejoin="round" d="m7 13 3.5 11L14 14l3.5 10L21 13"/></svg>
}
const prompts=[
  ['工作总结','请帮我起草一份工作总结，按工作成果、问题和下一步计划组织内容。'],
  ['会议纪要','请根据我提供的记录整理会议纪要，列出会议结论、负责人和完成时间。'],
  ['项目方案','请帮我撰写一份项目方案，包含背景、目标、实施步骤、时间安排和风险。']
]
export function Home(p:HomeProps){
  const [filter,setFilter]=useState('')
  const query=filter.trim().toLowerCase()
  const files=p.recent.filter(f=>(f.name+' '+f.folder).toLowerCase().includes(query))
  const blocked=p.busy||!p.ready
  return <div className="zx-start">
    <nav><button onClick={p.back} aria-label="返回智询" title="返回智询"><Icon id="back"/></button>
      <i/><b>文档工作台</b>
      {p.current&&<button className="zx-resume" onClick={()=>p.enter('resume')} disabled={p.busy}>
        继续编辑<span>{p.current.name}</span>{p.current.dirty&&<em>未保存</em>}<Icon id="next" size={15}/></button>}
    </nav>
    <div className="zx-scroll"><main>
      <h1>今天想写点什么？</h1>
      <div className="zx-compose">
        <textarea rows={2} maxLength={8000} aria-label="写作要求" value={p.draft}
          placeholder="描述你想写的内容，或选择下方的写作示例"
          onChange={e=>p.update(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&e.ctrlKey&&!e.nativeEvent.isComposing&&p.draft.trim())p.start(p.draft)}}/>
        <div className="zx-tools">
          <Icon id="sparkle" size={19}/>
          {prompts.map(([title,prompt])=><button key={title} onClick={()=>p.update(p.draft.trim()?p.draft.trimEnd()+'\n'+prompt:prompt)}>{title}</button>)}
          <button className="zx-draft" disabled={!p.draft.trim()} title="填入智询主对话，确认后再发送" onClick={()=>p.start(p.draft)}>带到智询<Icon id="send" size={16}/></button>
        </div>
      </div>
      <div className="zx-actions">
        <button disabled={blocked} onClick={()=>p.enter('new')}><span><Icon id="page" size={23}/></span>新建 Word 文档<Icon id="next" size={16}/></button>
        <button disabled={blocked} onClick={()=>p.enter('open')}><span><Icon id="folder" size={24}/></span>打开本地文件<Icon id="next" size={16}/></button>
      </div>
      {p.error&&<div className="zx-warning" role="alert">{p.error}<button onClick={p.reload}>重试</button></div>}
      <div className="zx-list-head"><h2>最近文档</h2>
        {!!p.recent.length&&<label><Icon id="search" size={16}/><input type="search" placeholder="搜索文档" aria-label="搜索文档" value={filter} onChange={e=>setFilter(e.target.value)}/></label>}
      </div>
      <div className="zx-docs">
        {files.map(f=><button key={f.key} disabled={blocked} onClick={()=>p.enter('recent',f.key)} title={f.folder+'\\'+f.name}>
          <Doc/><span><b>{f.name}</b><small>{f.folder}</small></span><small>{f.current?'正在编辑':'本地文件'}</small><Icon id="next" size={15}/>
        </button>)}
        {!files.length&&<div className="zx-empty"><Icon id={query?'search':'clock'} size={25}/>
          {query?'没有匹配的文档':!p.ready?'正在读取最近文档':'打开或保存的 Word 文档会显示在这里'}</div>}
      </div>
    </main></div>
  </div>
}
