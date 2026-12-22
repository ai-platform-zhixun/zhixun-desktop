import { useEffect, useRef, useState } from 'react'
import {Library,Intake,readSource,type Receipt} from './Intake.tsx'
import {Copilot} from './Copilot.tsx'
import {priority} from './triage.ts'
import {Cleaning} from './Cleaning.tsx'
import { metrics, type Question, type Source } from './corpus.ts'
import { Evidence, Quality } from './Quality.tsx'
import { compareRuns, nextReview, runBatch } from './review.ts'
import { route, steps, type Answer, type Result, type State } from './shared.ts'

const actions=['确认来源','确认条款','确认评测集','建立演练索引','确认验收','开通演练查询']
const hints=['从授权材料中登记一份制度和一个版本。每条另起一行，保留原条号。','对照原件，逐条核对主体、期限、例外与上下文。前言和章节标题不参与检索。','每道题只对应一条完整依据。没有依据的问题选择「应拒答」。','先写入隔离候选库，待解析完成后核对远端正文。','先核对异常，再复核其余问题。每次重测保留上一轮选条结果。','仅在本工作台内查询该版本。变更来源或模型后需重新验收。']
const errorText=(e:unknown)=>e instanceof Error?e.message:'操作失败，请刷新重试。'
const blank=():Question=>({query:'',ref:'',expected:''})

function readFile(file:File,done:(text:string)=>void,fail:(text:string)=>void){
  if(file.size>600000)return fail('文件超过 600 KB，请拆分后导入。')
  file.arrayBuffer().then(bytes=>done(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
    .catch(()=>fail('无法读取，请确认文件为 UTF-8 文本。'))
}

function exportReport(s:State){
  const url=URL.createObjectURL(new Blob([JSON.stringify({scope:s.mode,source:s.source.title,version:s.source.version,
    fingerprint:s.fingerprint,doc:s.doc,engine:s.engine,previous:s.previous,delta:compareRuns(s),metrics:metrics(s.rows),rows:s.rows,events:s.events},null,2)],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url;link.download='governance-'+s.mode+'-'+s.fingerprint.slice(0,12)+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

type Props={onBack():void;onAsk?:(prompt:string)=>boolean}
export function Workbench({onBack,onAsk}:Props){
  const [library,setLibrary]=useState(false)
  const [report,setReport]=useState<Result['survey']>()
  const [receipt,setReceipt]=useState<Receipt>()
  const [result,setResult]=useState<Result>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [source,setSource]=useState<Source>()
  const [questions,setQuestions]=useState<Question[]>()
  const [view,setView]=useState(0)
  const [query,setQuery]=useState('')
  const [answer,setAnswer]=useState<Answer>()
  const [unsavedLine,setUnsavedLine]=useState(false)
  const [chat,setChat]=useState(false)
  const [focus,setFocus]=useState<{line:number}>()
  const [quote,setQuote]=useState<number>()
  const [doc,setDoc]=useState('')
  const preflight=useRef<AbortController|null>(null)
  const paused=useRef(false)
  const [batch,setBatch]=useState<'idle'|'running'|'pausing'>('idle')
  const [index,setIndex]=useState(0)
  const controller=useRef<AbortController|null>(null)
  const scroll=useRef<HTMLElement>(null)
  const state=result?.state
  const dirty=!!source||!!questions

  async function prepareBatch(jobs:State[],summary:Receipt){
    const abort=new AbortController()
    preflight.current=abort
    const snapshot=()=>setReceipt({...summary,errors:[...summary.errors],issues:[...summary.issues]})
    try{
      for(const job of jobs.sort((a,b)=>(a.scan?.risk??4)-(b.scan?.risk??4))){
        if(abort.signal.aborted)break
        const name=job.source.filename||job.source.title
        summary.activity='AI 正在预审　'+name
        summary.target=job.task
        snapshot()
        try{
          const response=await fetch(route,{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},
            body:JSON.stringify({action:'prepare',background:true,task:job.task,revision:job.revision,mode:'remote'})})
          const output=await response.json()
          if(!response.ok)throw Error(output.error||'预审失败，请重试。')
          const updated:Result=output
          summary.reviewed++
          if(updated.state.prepared?.warning)summary.issues.push(name+'　'+updated.state.prepared.warning)
          setResult(previous=>{
            if(!previous)return previous
            const same=previous.state.task===job.task&&previous.state.revision===job.revision
            const entry=updated.library?.find(t=>t.id===job.task)
            const library=previous.library?.map(t=>entry&&t.id===job.task&&t.step===0?entry:t)
            return {...previous,state:same?updated.state:previous.state,library}
          })
        }catch(e){
          if(abort.signal.aborted)break
          summary.issues.push(name+'　'+errorText(e))
        }
      }
    }finally{
      if(preflight.current===abort){
        preflight.current=null
        summary.activity=undefined
        summary.target=undefined
        summary.stopped=abort.signal.aborted
        snapshot()
      }
    }
  }

  async function run(action:string,fields:Record<string,unknown>={}){
    if(controller.current)return
    if(unsavedLine&&!['assist','decide','clearThread'].includes(action)){
      setError('请先保存或放弃本行修改。')
      return
    }
    if(action==='extract'&&receipt?.target&&receipt.target===state?.task){
      setError('该文件正在预审，登记候选值会自动显示。')
      return
    }
    const abort=new AbortController()
    controller.current=abort
    setBusy(true);setError('')
    let current=state
    async function send(action:string,data:Record<string,unknown>={}){
      const response=await fetch(route,{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,revision:current?.revision,mode:current?.mode,task:current?.task,...data})})
      const output=await response.json()
      if(!response.ok)throw new Error(output.error||'工作台请求失败。')
      const next:Result=output
      if(action==='load'&&current&&data.checkTask===true&&
        (current.task!==next.state.task||current.mode!==next.state.mode))throw Error('当前任务已切换，请刷新。')
      current=next.state
      setResult(previous=>{
        if(!previous||previous.state.mode!==next.state.mode||previous.state.task!==next.state.task||
          previous.state.revision<=next.state.revision)return next
        // A concurrent background review can finish while an extract is in flight.
        return action==='extract'?{...previous,extracted:next.extracted}:previous
      })
      return next
    }
    try{
      if(action==='collect'&&fields.file){
        if(dirty&&!window.confirm('当前草稿未保存，放弃草稿并新建文件任务？'))return
        fields={source:await readSource(fields.file as File)}
      }
      if(action==='files'){
        const files=fields.files as File[]
        if(preflight.current)throw Error('请等待当前预审完成，或先停止预审。')
        const jobs:State[]=[]
        const summary:Receipt={ok:0,errors:[],issues:[],reviewed:0,total:files.length,processed:0}
        for(const file of files){
          if(abort.signal.aborted)return
          summary.processed++
          summary.activity='正在收件　'+file.name
          setReceipt({...summary})
          try{
            const accepted=await send('collect',{source:await readSource(file),home:true})
            if(fields.ai===true)jobs.push(accepted.state)
            summary.ok++
          }catch(e){
            summary.errors.push(file.name+'　'+errorText(e))
            continue
          }
        }
        if(jobs.length)void prepareBatch(jobs,summary)
        else setReceipt({...summary,activity:undefined})
        setAnswer(undefined);setSource(undefined);setQuestions(undefined)
        setView(Math.min(current?.step??0,5))
        return
      }
      if(['save','confirm','assist','extract','prepare'].includes(action)){
        if(source){await send('edit',{source});setSource(undefined)}
        if(questions){await send('questions',{questions});setQuestions(undefined)}
        if(action==='save')return
      }
      if(action==='ask')setAnswer(undefined)
      if(action==='evaluate'&&current){
        paused.current=false
        setBatch('running')
        await runBatch(current,fields.restart===true,async restart=>{
          const {state:updated}=await send('evaluate',{restart})
          setIndex(nextReview(updated.rows,compareRuns(updated)?.regressed))
          return updated
        },()=>paused.current||abort.signal.aborted)
        return
      }
      let output=action==='library'?await send('new',{home:true}):await send(action,fields)
      if(!state&&action==='load'&&output.state.mode==='pilot'&&!output.state.events.length&&!output.state.thread?.length){
        output=await send('new',{home:true})
      }
      if(action==='confirm'&&fields.continueWith){
        if(!output.library?.some(t=>t.id===fields.continueWith&&t.step<2))throw Error('已签收清洗稿。下一份材料已变更，请回语料库查看。')
        output=await send('switch',{id:fields.continueWith})
      }
      const s=output.state
      if(action==='assist'&&fields.line&&output.state.thread?.at(-1)?.speaker==='本机检查')setChat(true)
      if(output.survey)setReport(output.survey)
      if(output.answer)setAnswer(output.answer)
      if(['extract','prepare'].includes(action))setChat(false)
      if(action==='grade')setIndex(nextReview(s.rows,compareRuns(s)?.regressed))
      if(['decide','pages','undo','diagnose','edit'].includes(action))setQuote(undefined)
      if(['reset','load','new','pilot','confirm','reopen','switch','create','library','collect'].includes(action)){
        setLibrary(!!output.showLibrary)
        if(!preflight.current&&(!output.showLibrary||action==='load'))setReceipt(undefined)
        setView(Math.min(s.step,5));setSource(undefined);setQuestions(undefined);setFocus(undefined);setQuote(undefined);if(fields.continueWith||!['confirm','reopen','reset'].includes(action))setChat(false)
        if(action==='switch'&&typeof fields.line==='number'){
          setView(s.step===1&&s.clean?1:0)
          setFocus({line:fields.line});setQuote(fields.line)
        }
        setAnswer(undefined);setQuery('');setIndex(nextReview(s.rows,compareRuns(s)?.regressed));setDoc('')
        scroll.current?.scrollTo(0,0)
      }
      return true
    }catch(e){if(!abort.signal.aborted){
        if(['ingest','ask','evaluate','confirm','assist','verifySurvey'].includes(action)&&current?.mode==='remote'){
          try{
            const sync=await send('load',{checkTask:true})
            setView(Math.min(sync.state.step,5))
          }catch{ /* Keep the specific failed operation visible until the next refresh. */ }
        }
        if(action==='confirm'&&view===0)showFields()
        setError(errorText(e))
      }}
    finally{if(controller.current===abort){controller.current=null;setBusy(false);setBatch('idle')}}
  }
  useEffect(()=>{
    void run('load')
    return ()=>{controller.current?.abort();controller.current=null;preflight.current?.abort();preflight.current=null}
  },[])
  useEffect(()=>{
    const nav=scroll.current?.parentElement?.querySelector('ol')
    const item=nav?.querySelector<HTMLElement>('[aria-current]')
    if(!nav||!item)return
    const reveal=()=>{
      if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft+=item.getBoundingClientRect().left-nav.getBoundingClientRect().left-nav.clientWidth/3
    }
    const observer=new ResizeObserver(reveal)
    observer.observe(nav)
    return ()=>observer.disconnect()
  },[view,state?.mode,library])
  useEffect(()=>{
    if(!focus)return
    const main=scroll.current
    const target=main?.querySelector<HTMLElement>('[data-gv-line="'+focus.line+'"]')
    if(view===1&&state?.clean)main?.querySelector('.gv-desk')?.scrollIntoView({block:'start'})
    else if(target)target.scrollIntoView({block:'center'})
    else if(view===0){
      const area=main?.querySelector<HTMLTextAreaElement>('#gov-body')
      if(!area)return
      const lines=area.value.split('\n')
      const start=lines.slice(0,focus.line-1).join('\n').length+(focus.line>1?1:0)
      area.focus()
      area.setSelectionRange(start,start+(lines[focus.line-1]?.length??0))
    }
  },[focus,view])
  useEffect(()=>{
    if(result?.extracted){
      showFields()
    }
  },[result?.extracted])
  if(!state||!result)return <div className="gov"><p>{error||'正在读取工作记录'}</p><button disabled={busy} onClick={()=>run('load')}>刷新</button></div>
  const s=state
  const pilot=s.mode==='pilot'
  const src=source??s.source
  const qs=questions??s.questions
  const editing=s.step===view
  const active=Math.min(s.step,5)
  const graded=s.rows.filter(r=>r.correct!==null).length
  const paper=view===0&&(pilot||!!s.original)||view===1&&(pilot||!s.clean)
  function locate(line:number){
    if(unsavedLine)return
    const narrow=(scroll.current?.closest('.gov')?.clientWidth??0)<=760
    if(view>1)choose(0)
    setFocus({line});setQuote(line);setChat(!narrow)
  }
  const action=!pilot&&view===1?'确认清洗稿':(!pilot&&view===3)?'确认入库':(!pilot&&view===5)?'开通本版查询':actions[view]
  function choose(next:number){
    if(unsavedLine)return
    if(!dirty||window.confirm('将丢弃未保存的修改，继续切换？')){
      setSource(undefined);setQuestions(undefined);setView(next);if(next!==active)setQuote(undefined);setFocus(undefined);setChat(false);setError('');scroll.current?.scrollTo(0,0)
    }
  }
  function amend(i:number,change:Partial<Question>){setQuestions(qs.map((q,n)=>n===i?{...q,...change}:q))}
  function changeLane(action:string){
    if(!dirty||window.confirm('材料尚未保存，确认放弃修改？'))void run(action)
  }
  function showFields(){
    const section=scroll.current?.querySelector<HTMLDetailsElement>('.gv-fields')
    if(section){section.open=true;section.scrollIntoView({block:'start'})}
  }
  const locked=busy||!editing
  const writeLock=s.status==='writing'
  const navigating=busy||unsavedLine
  const upcoming=(result.library??[]).filter(t=>t.id!==(s.task??'remote')&&t.step<2&&priority(t)<9&&t.title).sort((a,b)=>priority(a)-priority(b))[0]
  const canConfirm=!pilot&&view===1?!s.pending&&!s.scan?.blocked:view===3&&!pilot?s.status==='ready':view!==4||s.rows.length>0&&graded===qs.length
  return <div className="gov">
    <header>
      <button aria-label="返回智询" disabled={navigating||dirty} onClick={onBack}>←</button>
      <strong>数据治理工作台</strong>
      {!library&&<button className="gv-chat-switch" aria-pressed={chat} onClick={()=>setChat(!chat)}>{chat?'收起助手':'智询助手'}</button>}
      <div className="gv-tabs">
        <button disabled={navigating} aria-pressed={library} onClick={()=>changeLane('library')}>语料库</button>
        <button disabled={navigating} aria-pressed={!pilot&&!library} onClick={()=>changeLane('new')}>实库治理</button>
        <button disabled={navigating} aria-pressed={pilot&&!library} onClick={()=>changeLane('pilot')}>公开制度演练</button>
      </div>
      <button aria-label="刷新" title="刷新" disabled={navigating} onClick={()=>changeLane(library?'library':'load')}><svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7"><path d="M20 11a8 8 0 1 0-1 5M20 4v7h-7"/></svg></button>
    </header>
    {library?<>{error&&<div role="alert">{error}</div>}<Library report={report} clear={()=>setReport(undefined)} items={result.library??[]} model={result.model} busy={busy} receipt={receipt} run={run} skip={()=>preflight.current?.abort()}/></>:<div className={'gv-body'+(chat?' gv-chat-open':'')}>
      <Copilot key={s.task??s.mode} result={result} view={view} busy={busy} dirty={dirty} unsavedLine={unsavedLine} answer={answer} line={quote}
        focus={locate} clear={()=>setQuote(undefined)} resume={()=>choose(active)} run={run} onAsk={onAsk} error={error}/>
      <div className="gv-work">
      <nav aria-label="治理步骤">
        <small>{s.step} / 6</small>
        <ol>{steps.map((label,i)=><li key={label} className={i<s.step?'done':''}>
          <button disabled={navigating||i>s.step} aria-current={i===view?'step':undefined} onClick={()=>choose(i)}>
            <span aria-label={i<s.step?'已确认':'第 '+(i+1)+' 步'}>{i<s.step?'✓':i+1}</span>{label}
          </button></li>)}</ol>
      </nav>
      <main ref={scroll} className={view===1&&!pilot?'gv-full':view===0&&!pilot&&s.original?'gv-incoming':''}>
        <div className="gv-between gv-heading">
          <div>
            <strong>{pilot?'公开制度演练':result.connected?'WeKnora 已配置':'未配置 WeKnora'}</strong>
            <small>　{pilot?'节选释义，仅在本机演练':view===1&&s.clean?'清洗修改仅在本机留存':s.events[0]?.detail||'仅写入授权候选库'}</small>
          </div>
          <div className="gv-tools">
            {!!s.original&&view===0&&<button onClick={showFields}>核对登记信息</button>}
            {pilot?<button disabled={busy||writeLock} onClick={()=>window.confirm('替换当前演练和评测记录？')&&run('reset')}>恢复演练样本</button>:
             <button disabled={navigating} onClick={()=>changeLane('create')}>新建治理任务</button>}
          </div>
        </div>
        {view>1&&<div className="gv-meta"><strong>{s.source.title}</strong><small>{s.source.version} · {s.fingerprint.slice(0,12)}</small></div>}
        {view>1&&<p>{pilot&&view===3?'使用本机关键词检索验证问题与条款的对应关系。':hints[view]}</p>}
        {error&&<div role="alert">{error}</div>}
        {view===1&&(pilot||!s.clean)&&<section className="gv-parsed">
          <h2>分条结果 · {s.clauses.length} 条</h2>
          <p>下方是本次索引实际使用的条款。请和原件核对，范围或条件丢失时退回登记。</p>
          {pilot&&src.text.split(/\r\n|\r|\n/u).filter(line=>/^第[一二三四五六七八九十百千零〇\d]+[章节编]/u.test(line.trim())).map((line,i)=>
            <p className="gv-warning" key={i}>演练分条未纳入章节限定　{line}</p>)}
          {s.clauses.map(c=><article key={c.ref}><strong>{c.ref}</strong><p>{c.text}</p></article>)}
        </section>}
        {view===0&&!pilot&&s.original&&<div className="gv-intro gv-between">
          <div><strong>{s.scan?'本机预检 · '+s.scan.pending+' 段待核对':'已保留原件'}</strong>
            <p>{s.scan?.groups.join('、')||'请核对版本和来源。'}{s.scan?.pages.length?'　可成组核对 '+s.scan.pages.length+' 个页码。':''}</p>
            {s.prepared&&<small>企业 AI 已提供 {s.prepared.suggestions.length} 条清洗建议。{s.prepared.warning}</small>}
          </div>
          {receipt?.target&&receipt.target===s.task?<small>企业 AI 预审中，可继续核对原件</small>:result.model&&editing&&!s.clean&&<button disabled={busy} onClick={()=>run('prepare')}>{busy?'正在处理':s.prepared?'重新预审':'AI 预审此件'}</button>}
        </div>}
        {paper&&<section className="gv-paper">
          <h1>{src.title}</h1>
          <p>{src.version||'待补文号'}{view===1?' · 已识别 '+s.clauses.length+' 条':''}</p>
          {src.text.split(/\r\n|\r|\n/u).map((raw,i)=>raw.trim()&&<button key={i} data-gv-line={i+1}
            className={quote===i+1?'gv-mark':''} title="引用此段" disabled={busy||dirty} onClick={()=>{locate(i+1);setChat(true)}}>
            <small>{i+1}</small><span>{raw}</span></button>)}
          <small>{src.origin}</small>
        </section>}
        {view===0&&<details key={s.task??s.mode} className="gv-fields" open={!pilot||!!result.extracted}>
          <summary>{pilot?'查看或编辑登记信息':'登记信息'}</summary>
          <fieldset disabled={locked}>
          {!pilot&&<Intake source={src} original={s.original} update={setSource} model={receipt?.target&&receipt.target===s.task?'':result.model} extracted={result.extracted??s.prepared?.fields} run={run}/>}

          <div className="gv-source">
          {([['title','制度名称'],['version','版本 / 文号'],['origin','来源记录']] as const).map(([field,label])=>
            <label key={field}>{label}<input value={src[field]} maxLength={field==='origin'?600:140} onChange={e=>setSource({...src,[field]:e.target.value})}/></label>)}
          </div>
          {!s.original&&<><div className="gv-between"><label htmlFor="gov-body">条款正文</label><label className="gv-file">导入 TXT / MD<input type="file" accept=".txt,.md" onChange={e=>{
            const file=e.target.files?.[0]
            if(file){
              if(pilot)readFile(file,text=>{setQuote(undefined);setSource({...src,text})},setError)
              else void run('collect',{file})
            }
            e.target.value=''
          }}/></label></div>
          <textarea id="gov-body" readOnly={!!s.original} rows={12} maxLength={100000} placeholder="第一条　填写条款正文" value={src.text} onChange={e=>{setQuote(undefined);setSource({...src,text:e.target.value})}}/>
          <small>{src.text.length} 字符 · UTF-8 · 最多 200 条</small></>}
        </fieldset></details>}
        {view===1&&!pilot&&s.clean&&<Cleaning key={s.task??'remote'} state={s} busy={busy} run={run} model={result.model} focus={focus} unsaved={unsavedLine} setUnsaved={setUnsavedLine} clearError={()=>setError('')}
          onQuote={n=>{setQuote(n);setChat(true)}}/>}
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
        {view===4&&<Quality state={s} busy={busy} index={index} select={setIndex} run={run}
          running={batch!=='idle'} pausing={batch==='pausing'} pause={()=>{paused.current=true;setBatch('pausing')}}
          onExport={()=>exportReport(s)}/>}
        {view===5&&<section>
          <h2>{pilot?'本机演练查询':'WeKnora 证据查询'}</h2>
          {s.step===6?<form onSubmit={e=>{e.preventDefault();void run('ask',{query})}}>
            <textarea placeholder="输入制度问题" rows={3} maxLength={500} value={query} onChange={e=>setQuery(e.target.value)}/>
            <button className="primary" disabled={busy||!query.trim()}>查询制度</button>
            {answer&&<><h2>{answer.query}</h2><Evidence answer={answer}/><small>{src.origin}</small></>}
          </form>:<p>已复核 {graded} 题。确认后在此按问题查看条款和出处，不变更其他用户的访问权限。</p>}
          <button onClick={()=>exportReport(s)}>导出评测记录</button>
        </section>}
        <details className="gv-log"><summary>确认记录 · {s.events.length}</summary>
          {s.events.map((e,i)=><div key={i} className="gv-event">
            <small>{new Date(e.at).toLocaleString('zh-CN',{hour12:false})}</small>　{e.detail}</div>)}
        </details>
        <footer>
          {busy?<span>正在处理</span>:editing?<><small>{unsavedLine?'请先保存或放弃本行修改':dirty?'确认时同步保存':pilot?'本机演练':view===1&&s.pending?'还有 '+s.pending+' 段未核':'仅当前版本'}</small><div className="gv-tools">
            {dirty&&<button onClick={()=>run('save')}>保存草稿</button>}
            {view===1&&!pilot&&upcoming&&canConfirm&&<button disabled={unsavedLine} title={upcoming.title}
              onClick={()=>run('confirm',{step:view,continueWith:upcoming.id})}>确认清洗稿并处理下一份</button>}
            <button className="primary" disabled={!canConfirm||unsavedLine} onClick={()=>run('confirm',{step:view})}>{action}</button></div></>:
            <><button disabled={writeLock} onClick={()=>window.confirm('退回此步将撤销本步及后续确认，保留远端文档。继续？')&&run('reopen',{step:view})}>{view===5?'停用查询':'退回此步'}</button>
            {view!==active&&<button onClick={()=>choose(active)}>回到当前步骤</button>}</>}
        </footer>
      </main>
      </div>
    </div>}
  </div>
}
