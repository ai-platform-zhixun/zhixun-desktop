import { useEffect, useRef, useState } from 'react'
import { metrics, type Question, type Source } from './corpus.ts'
import { reviewPrompt, route, steps, tasks, type Answer, type Result, type State } from './shared.ts'

const actions=['确认来源','确认条款','确认评测集','建立演练索引','确认验收','开通演练查询']
const hints=['从授权材料中登记一份制度和一个版本。每条另起一行，保留原条号。','对照原件，逐条核对主体、期限、例外与上下文。前言和章节标题不参与检索。','每道题只对应一条完整依据。没有依据的问题选择「应拒答」。','先写入隔离候选库，待解析完成后核对远端正文。','分别核对召回依据与最终回答。未复核的正例暂计为未通过。','仅在本工作台内查询该版本。变更来源或模型后需重新验收。']
const format=(ratio:number)=>(ratio*100).toFixed(1).replace(/\.0$/,'')+'%'
const errorText=(e:unknown)=>e instanceof Error?e.message:'操作失败，请刷新重试。'
const blank=():Question=>({query:'',ref:'',expected:''})

function Evidence({answer}:{answer:Answer}){
  const selected=answer.hits.find(c=>c.ref===answer.answeredRef)
  return <div className="gv-evidence">
    {selected?<><strong>{selected.ref}</strong><p>{selected.text}</p></>:<p>本版资料没有足够依据，请转人工核实。</p>}
    <details><summary>召回证据 · {answer.hits.length} 条</summary>
      {answer.hits.map(c=><p key={c.ref}>{c.ref}　{c.text}</p>)}</details>
  </div>
}

function readFile(file:File,done:(text:string)=>void,fail:(text:string)=>void){
  if(file.size>600000)return fail('文件超过 600 KB，请拆分后导入。')
  file.arrayBuffer().then(bytes=>done(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
    .catch(()=>fail('无法读取，请确认文件为 UTF-8 文本。'))
}

function exportReport(s:State){
  const url=URL.createObjectURL(new Blob([JSON.stringify({scope:s.mode,source:s.source.title,version:s.source.version,
    fingerprint:s.fingerprint,doc:s.doc,engine:s.engine,metrics:metrics(s.rows),rows:s.rows,events:s.events},null,2)],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url;link.download='governance-'+s.mode+'-'+s.fingerprint.slice(0,12)+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

type Props={onBack():void;onAsk?:(prompt:string)=>boolean}
export function Workbench({onBack,onAsk}:Props){
  const [result,setResult]=useState<Result>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [source,setSource]=useState<Source>()
  const [questions,setQuestions]=useState<Question[]>()
  const [view,setView]=useState(0)
  const [query,setQuery]=useState('')
  const [answer,setAnswer]=useState<Answer>()
  const [advice,setAdvice]=useState('')
  const [request,setRequest]=useState('')
  const [doc,setDoc]=useState('')
  const [index,setIndex]=useState(0)
  const [prompt,setPrompt]=useState('')
  const controller=useRef<AbortController|null>(null)
  const scroll=useRef<HTMLElement>(null)
  const state=result?.state
  const dirty=!!source||!!questions

  async function run(action:string,fields:Record<string,unknown>={}){
    if(controller.current)return
    const abort=new AbortController()
    controller.current=abort
    setBusy(true);setError('')
    if(action==='assist'||action==='grade'||action==='evaluate')setAdvice('')
    let current=state
    async function send(action:string,data:Record<string,unknown>={}){
      const response=await fetch(route,{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,revision:current?.revision,mode:current?.mode,...data})})
      const output=await response.json()
      if(!response.ok)throw new Error(output.error||'工作台请求失败。')
      const next:Result=output
      current=next.state
      setResult(next)
      return next
    }
    try{
      if(action==='save'||action==='confirm'||action==='assist'){
        if(source){await send('edit',{source});setSource(undefined)}
        if(questions){await send('questions',{questions});setQuestions(undefined)}
        if(action==='save')return
      }
      if(action==='ask')setAnswer(undefined)
      const output=await send(action,fields)
      const s=output.state
      if(output.answer)setAnswer(output.answer)
      if(output.advice)setAdvice(output.advice)
      if(action==='grade')setIndex(Math.max(0,s.rows.findIndex(r=>r.correct===null)))
      if(action==='evaluate'&&fields.restart)setIndex(0)
      if(['reset','load','new','pilot','confirm','reopen'].includes(action)){
        setView(Math.min(s.step,5));setSource(undefined);setQuestions(undefined);setPrompt('')
        setAnswer(undefined);setQuery('');setAdvice('');setRequest('');setIndex(0);setDoc('')
        scroll.current?.scrollTo(0,0)
      }
    }catch(e){if(!abort.signal.aborted){
        if(['ingest','ask','evaluate','confirm'].includes(action)&&current?.mode==='remote'){
          try{
            const sync=await send('load')
            setView(Math.min(sync.state.step,5))
          }catch{ /* Keep the specific failed operation visible until the next refresh. */ }
        }
        setError(errorText(e))
      }}
    finally{if(controller.current===abort){controller.current=null;setBusy(false)}}
  }
  useEffect(()=>{
    void run('load')
    return ()=>{controller.current?.abort();controller.current=null}
  },[])
  useEffect(()=>{
    const nav=scroll.current?.parentElement?.querySelector('ol')
    const item=nav?.querySelector<HTMLElement>('[aria-current]')
    if(nav&&item&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=item.getBoundingClientRect().left-nav.getBoundingClientRect().left+nav.scrollLeft-nav.clientWidth/3
  },[view,state?.mode])
  if(!state||!result)return <div className="gov"><p>{error||'正在读取工作记录'}</p><button disabled={busy} onClick={()=>run('load')}>刷新</button></div>
  const s=state
  const pilot=s.mode==='pilot'
  const src=source??s.source
  const qs=questions??s.questions
  const editing=s.step===view
  const active=Math.min(s.step,5)
  const row=s.rows[index]
  const graded=s.rows.filter(r=>r.correct!==null).length
  const score=metrics(s.rows)
  const review=reviewPrompt({...s,source:src,questions:qs},view,answer,request)
  const action=(!pilot&&view===3)?'确认入库':(!pilot&&view===5)?'开通本版查询':actions[view]
  function choose(next:number){
    if(!dirty||window.confirm('将丢弃未保存的修改，继续切换？')){
      setSource(undefined);setQuestions(undefined);setView(next);setPrompt('');setAdvice('');setError('');scroll.current?.scrollTo(0,0)
    }
  }
  function amend(i:number,change:Partial<Question>){setQuestions(qs.map((q,n)=>n===i?{...q,...change}:q))}
  function changeLane(action:string){
    if(!dirty||window.confirm('材料尚未保存，确认放弃修改？'))void run(action)
  }
  const locked=busy||!editing
  const writeLock=s.status==='writing'
  const canConfirm=view===3&&!pilot?s.status==='ready':view!==4||s.rows.length>0&&graded===qs.length
  return <div className="gov">
    <header>
      <button aria-label="返回智询" disabled={busy||dirty} onClick={onBack}>←</button>
      <strong>数据治理工作台</strong>
      <div className="gv-tabs">
        <button disabled={busy} aria-pressed={pilot} onClick={()=>changeLane('pilot')}>公开制度演练</button>
        <button disabled={busy} aria-pressed={!pilot} onClick={()=>changeLane('new')}>实库治理</button>
      </div>
      <button disabled={busy} onClick={()=>changeLane('load')}>刷新</button>
    </header>
    <div className="gv-body">
      <nav aria-label="治理步骤">
        <div className="gv-between"><strong>治理流程</strong><span>{s.step} / 6</span></div>
        <ol>{steps.map((label,i)=><li key={label} className={i<s.step?'done':''}>
          <button disabled={busy||i>s.step} aria-current={i===view?'step':undefined} onClick={()=>choose(i)}>
            <span aria-label={i<s.step?'已确认':'第 '+(i+1)+' 步'}>{i<s.step?'✓':i+1}</span>{label}
          </button></li>)}</ol>
        <section>
          <strong>{pilot?'本机演练':result.connected?'WeKnora 已配置':'未配置 WeKnora'}</strong>
          <p>{pilot?'节选释义仅供验证流程，不写入实库。':'只向管理员指定的隔离候选库写入。'}</p>
          <button disabled={busy||writeLock} onClick={()=>window.confirm('替换当前任务和评测记录？远端文档仍会保留。')&&run('reset')}>{pilot?'恢复演练样本':'新建治理任务'}</button>
        </section>
      </nav>
      <main ref={scroll}>
        <div className="gv-heading">
          <div className="gv-between"><h1>{s.step===6&&view===5?'制度查询':steps[view]}</h1>
          <small>{s.step>view?'已确认':dirty?'草稿未保存':'第 '+(view+1)+' 步'}</small></div>
          <p>{pilot&&view===3?'使用本机关键词检索验证问题与条款的对应关系。':hints[view]}</p>
        </div>
        {view!==0&&<div className="gv-meta"><strong>{s.source.title}</strong><small>{s.source.version} · {s.fingerprint.slice(0,12)}</small></div>}
        {error&&<div role="alert">{error}</div>}
        {view===0&&<fieldset disabled={locked}>
          <div className="gv-source">
          {([['title','制度名称'],['version','版本 / 文号'],['origin','来源记录']] as const).map(([field,label])=>
            <label key={field}>{label}<input value={src[field]} maxLength={field==='origin'?600:140} onChange={e=>setSource({...src,[field]:e.target.value})}/></label>)}
          </div>
          <div className="gv-between"><label htmlFor="gov-body">条款正文</label><label className="gv-file">导入 TXT / MD<input type="file" accept=".txt,.md" onChange={e=>{
            const file=e.target.files?.[0]
            if(file)readFile(file,text=>setSource({...src,text}),setError)
            e.target.value=''
          }}/></label></div>
          <textarea id="gov-body" rows={12} maxLength={100000} placeholder="第一条　填写条款正文" value={src.text} onChange={e=>setSource({...src,text:e.target.value})}/>
          <small>{src.text.length} 字符 · UTF-8 · 最多 200 条</small>
        </fieldset>}
        {view===1&&<section><div className="gv-between"><strong>识别到 {s.clauses.length} 条</strong><small>按原文顺序</small></div>
          {s.clauses.map(c=><article key={c.ref}><strong>{c.ref}</strong><p>{c.text}</p></article>)}
          <details><summary>对照登记正文</summary><pre>{s.source.text}</pre></details></section>}
        {view===2&&<fieldset disabled={locked}>
          <div className="gv-between"><strong>{qs.length} 道题 · {qs.filter(q=>!q.ref).length} 道拒答</strong>
          <label className="gv-file">导入 JSON<input type="file" accept=".json" onChange={e=>{
            const file=e.target.files?.[0]
            if(file)readFile(file,text=>{try{
              const data=JSON.parse(text)
              if(!Array.isArray(data)||data.length>250||!data.every(q=>q&&['query','ref','expected'].every(k=>typeof q[k]==='string')))throw Error()
              setQuestions(data.map(({query,ref,expected})=>({query,ref,expected})))
            }catch{setError('请导入包含 query、ref、expected 字符串的 JSON 数组。')}},setError)
            e.target.value=''
          }}/></label></div>
          <p>{pilot?'至少覆盖两条不同条款并保留一道拒答题。':'至少 20 道正例、5 道拒答题，覆盖每条。'}</p>
          {qs.map((q,i)=><section className="gv-q" key={i}>
            <div className="gv-between"><b>问题 {i+1}</b>
              <select aria-label={'依据 '+(i+1)} value={q.ref} onChange={e=>amend(i,{ref:e.target.value})}>
                <option value="">应拒答</option>{s.clauses.map(c=><option key={c.ref}>{c.ref}</option>)}</select>
              <button onClick={()=>setQuestions(qs.filter((_,n)=>i!==n))}>移除</button></div>
            <input aria-label={'问题 '+(i+1)} placeholder="用户可能怎样问" value={q.query} onChange={e=>amend(i,{query:e.target.value})}/>
            <input aria-label={'判分点 '+(i+1)} placeholder="判分点或拒答原因" value={q.expected} onChange={e=>amend(i,{expected:e.target.value})}/>
          </section>)}
          <button disabled={qs.length>=250} onClick={()=>setQuestions([...qs,blank()])}>添加问题</button>
        </fieldset>}
        {view===3&&<section>
          <h2>{pilot?'演练索引':'WeKnora 候选库'}</h2>
          <p>{s.clauses.length} 条 · {qs.length} 道评测题 · 评测答案不入库</p>
          {!pilot&&<fieldset disabled={locked}>
            {!result.connected&&<p>请联系管理员配置本机服务、密钥和隔离候选库。</p>}
            {s.status==='idle'&&<button disabled={!result.connected} onClick={()=>run('list')}>查看授权库</button>}
            {result.bases?.map(k=><p key={k.id}>{k.name}　<button onClick={()=>window.confirm('立即写入隔离库「'+k.name+'」？该库的读者可能直接检索此文档。')&&run('ingest',{kb:k.id})}>写入候选库</button></p>)}
            {s.doc&&<><p>文档 {s.doc} · {{pending:'等待解析',ready:'已解析',failed:'解析失败',idle:'未写入',writing:'待核对'}[s.status]}</p>
            <button onClick={()=>run('status')}>检查解析状态</button> <button onClick={()=>run('read')}>读取远端正文</button></>}
            {(writeLock||s.status==='failed')&&<section><p>请核对写入结果。找到相同文档时，输入文档编号重新关联。</p>
              <input aria-label="文档编号" value={doc} onChange={e=>setDoc(e.target.value)}/>
              <button disabled={!doc} onClick={()=>run('reconcile',{doc})}>核对文档</button>
              <button onClick={()=>window.confirm('已确认没有可用副本？再次写入可能产生重复。')&&run('reconcile',{absent:true})}>已核实无可用副本</button>
            </section>}
            {result.document&&<pre>{result.document}</pre>}
          </fieldset>}
          <details open><summary>入库条款</summary>{s.clauses.map(c=><article key={c.ref}><strong>{c.ref}</strong><p>{c.text}</p></article>)}</details>
        </section>}
        {view===4&&<section>
          <div className="gv-scores">{[['前五条召回',score.recall],['回答正确',score.accuracy],['无依据拒答',score.refusal]].map(([label,value])=>
            <div key={label}><small>{label}</small><strong>{s.rows.length?format(Number(value)):'未测'}</strong></div>)}</div>
          <p>门槛依次为 95%、95%、100%。{pilot?'演练分数只用于检查流程。':'实库逐题执行，可中断后继续。'}</p>
          <div className="gv-between"><span>已复核 {graded} / {qs.length}</span>
            {editing&&<button disabled={busy} onClick={()=>s.rows.length<qs.length?run('evaluate'):window.confirm('重新评测将清除本次判分，继续？')&&run('evaluate',{restart:true})}>
              {!s.rows.length?'开始评测':s.rows.length<qs.length?'评测下一题':'重新评测'}</button>}</div>
          {row&&<><div className="gv-nums">{s.rows.map((r,i)=><button key={i} aria-label={'第 '+(i+1)+' 题'} aria-pressed={index===i} onClick={()=>setIndex(i)}>{i+1}{r.correct===null?'':r.correct?' ✓':' ×'}</button>)}</div>
            <h2>{row.query}</h2><Evidence answer={row}/>
            <p>参考 · {row.ref||'应拒答'}　{row.expected}</p>
            {editing&&<div className="gv-tools"><button disabled={busy||row.answeredRef!==row.ref} onClick={()=>run('grade',{index,correct:true})}>判对</button>
            <button disabled={busy} onClick={()=>run('grade',{index,correct:false})}>判错</button></div>}</>}
          {!!s.rows.length&&<button onClick={()=>exportReport(s)}>导出评测记录</button>}
        </section>}
        {view===5&&<section>
          <h2>{pilot?'本机演练查询':'WeKnora 证据查询'}</h2>
          {s.step===6?<form onSubmit={e=>{e.preventDefault();void run('ask',{query})}}>
            <textarea placeholder="输入制度问题" rows={3} maxLength={500} value={query} onChange={e=>setQuery(e.target.value)}/>
            <button className="primary" disabled={busy||!query.trim()}>查询制度</button>
            {answer&&<><h2>{answer.query}</h2><Evidence answer={answer}/><small>{src.origin}</small></>}
          </form>:<p>已复核 {graded} 题。确认后在此按问题查看条款和出处，不变更其他用户的访问权限。</p>}
          <button onClick={()=>exportReport(s)}>导出评测记录</button>
        </section>}
        <footer>
          {busy?<span>正在处理</span>:editing?<><small>{dirty?'确认时同步保存':pilot?'本机演练':'仅当前版本'}</small><div className="gv-tools">
            {dirty&&<button onClick={()=>run('save')}>保存草稿</button>}
            <button className="primary" disabled={!canConfirm} onClick={()=>run('confirm',{step:view})}>{action}</button></div></>:
            <><button disabled={writeLock} onClick={()=>window.confirm('退回此步将撤销本步及后续确认，保留远端文档。继续？')&&run('reopen',{step:view})}>{view===5?'停用查询':'退回此步'}</button>
            {view!==active&&<button onClick={()=>choose(active)}>回到当前步骤</button>}</>}
        </footer>
      </main>
      <aside>
        <h2>AI 复核助手</h2>
        <small>{result.model||'未连接企业模型'}</small>
        <p>{tasks[view]}</p>
        <textarea rows={3} value={request} maxLength={500} onChange={e=>setRequest(e.target.value)} placeholder="补充关注点（选填）"/>
        {result.model&&view===active&&<button disabled={busy} onClick={()=>run('assist',{request,query:answer?.query})}>请 AI 复核</button>}
        <button onClick={()=>setPrompt(prompt?'':review)}>{prompt?'收起提示':'查看复核提示'}</button>
        {prompt&&<><textarea aria-label="复核提示" readOnly rows={7} value={review} onFocus={e=>e.target.select()}/>
          {onAsk&&pilot&&<button disabled={dirty||busy} onClick={()=>{if(!onAsk(review))setError('请打开可用的空白聊天，或复制提示。')}}>带到聊天草稿</button>}</>}
        {advice&&<pre>{advice}</pre>}
        <section><h2>确认记录</h2>
          {s.events.length===0?<p>确认后在此留存时间与版本。</p>:s.events.slice(0,8).map((e,i)=><div key={i} className="gv-event">
            <small>{new Date(e.at).toLocaleString('zh-CN',{hour12:false})}</small><div>{e.detail}</div></div>)}
        </section>
      </aside>
    </div>
  </div>
}
