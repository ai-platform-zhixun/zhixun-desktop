import {useEffect,useRef,useState} from 'react'
import {checks,steps,reviewPrompt,type Answer,type Result} from './shared.ts'
import {actions} from './cleaning.ts'

type Props={
 result:Result;view:number;busy:boolean;dirty:boolean;unsavedLine:boolean;answer?:Answer;line?:number
 focus:(n:number)=>void;clear:()=>void;resume:()=>void
 run:(action:string,fields?:Record<string,unknown>)=>Promise<boolean|undefined>
 onAsk?:(prompt:string)=>boolean;error:string
}

function Icon({name}:{name:'spark'|'send'|'plus'|'arrow'|'more'}){
 const path={
  spark:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3ZM19 2V8M16 5H22',
  send:'M12 20V4M5 11L12 4L19 11',plus:'M5 12H19M12 5V19',
  arrow:'M5 18L18 5M7 5H18V16',more:'M5 12h.1M12 12h.1M19 12h.1'
 }
 return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name==='more'?3.5:1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path[name]}/></svg>
}

export function Copilot({result,view,busy,dirty,unsavedLine,answer,line,focus,clear,resume,run,onAsk,error}:Props){
 const {state:s,model}=result
 const active=Math.min(s.step,5)
 const live=active===view
 const [text,setText]=useState('')
 const [tools,setTools]=useState(false)
 const [draftError,setDraftError]=useState(false)
 const [waiting,setWaiting]=useState('')
 const history=useRef<HTMLDivElement>(null)
 const file=useRef<HTMLInputElement>(null)
 const lines=s.source.text.split(/\r\n|\r|\n/u)
 const snippet=(n:number)=>lines[n-1]?.trim().slice(0,70)
 const turns=s.thread??[]
 const hasMaterial=!!s.source.text.trim()||dirty
 const remote=s.mode==='remote'
 const review=tools?reviewPrompt(s,active,answer,text,line):''
 useEffect(()=>{
  if(history.current)history.current.scrollTop=history.current.scrollHeight
 },[s.thread,waiting,active,tools,error])
 async function submit(request:string,tool?:string){
   if(busy||!live)return
   const extract=model&&remote&&active===0&&/^(?:请)?(?:帮我)?(?:从原文)?提取(?:登记项|文号|登记信息)[。！]?$/u.test(request)
   const diagnose=model&&remote&&active===1&&/^(?:请)?(?:帮我)?逐(?:行|段)诊断(?:清洗问题)?[。！]?$/u.test(request)
   if(extract||diagnose){
     setWaiting(request)
     if(await run(extract?'extract':'diagnose'))setText('')
     setWaiting('')
     return
   }
   setWaiting(request||'请 AI 复核')
   const ok=await run('assist',{request,tool,line:tool?undefined:line,query:answer?.query})
   setWaiting('')
   if(ok&&!tool){if(request)setText('');clear()}
 }
 const addFile=()=>file.current?.click()
 const ask=(label:string,action:()=>void)=><button key={label} disabled={busy} onClick={action}><span>{label}</span><Icon name="arrow"/></button>
 const shortcuts=<div className="gv-starters">
   {!hasMaterial?ask('添加一份制度文件',addFile):<>
    {model&&remote&&view===0&&ask('从原文提取登记项',()=>void submit('从原文提取登记项'))}
    {model&&remote&&view===1&&s.clean&&ask('逐段诊断清洗问题',()=>void submit('逐段诊断清洗问题'))}
    {model&&!turns.length&&ask('请 AI 复核',()=>void submit(''))}
    {view===1&&ask(checks.pending,()=>void submit(checks.pending,'pending'))}
    {ask(checks.terms,()=>void submit(checks.terms,'terms'))}
    {ask(checks.limits,()=>void submit(checks.limits,'limits'))}
   </>}
 </div>
 const ref=(n:number)=> <button key={n} className="gv-ref" aria-label={'定位原文第 '+n+' 行'} disabled={busy||dirty||unsavedLine} onClick={()=>focus(n)}>
   <b>行 {n}</b><span>{snippet(n)}</span><Icon name="arrow"/>
 </button>
 return <aside aria-label="治理对话">
   <div className="gv-between gv-byline">
    <strong><i><Icon name="spark"/></i>智询助手</strong>
    <button aria-label="对话设置" aria-expanded={tools} onClick={()=>setTools(!tools)}><Icon name="more"/></button>
   </div>
   <div className="gv-thread" ref={history} aria-live="polite">
    {tools?<div className="gv-options">
     <h2>当前任务</h2>
     <p>本机保留最近 20 轮对话。更换正文会清空对话。</p>
     <button disabled={busy||!turns.length} onClick={()=>{if(window.confirm('清空本任务的对话？原件和治理记录将保留。')){void run('clearThread');setTools(false)}}}>清空对话</button>
     <h2>复核提示</h2>
     {dirty?<p>请先保存草稿。</p>:<><textarea aria-label="复核提示" readOnly rows={7} value={review} onFocus={e=>e.target.select()}/>
     {onAsk&&!remote&&<button disabled={busy} onClick={()=>setDraftError(!onAsk(review))}>带到聊天草稿</button>}
     {draftError&&<p>请打开可用的空白聊天，或复制提示。</p>}</>}
    </div>:<>
     {!turns.length&&!waiting&&<div className="gv-welcome">
       <h2>{!hasMaterial?'从一份制度开始':['一起核对这份制度','一起清洗这份材料','检查评测题的覆盖范围','复核入库条款','一起分析错题','核对回答依据'][view]}</h2>
       <p>{!hasMaterial?'添加 TXT 或 Markdown 文件，也可以在右侧粘贴正文。':view===1&&remote?'还有 '+(s.pending??0)+' 段待核对。点击原文可引用该段，清洗决定由你确认。':model?'可以直接提问，或从下面的建议开始。':'可以查找原文，或用本机规则定位值得复核的段落。'}</p>
       {live&&shortcuts}
     </div>}
     {turns.map((t,i)=><div className="gv-turn" key={i}>
       <div className="gv-user">{t.quote&&<small>引用第 {t.quote} 行</small>}{t.request}</div>
       <small>{t.speaker} · {steps[t.step]}</small>
       <div className="gv-reply">{t.reply}</div>
       {t.lines.map(ref)}
     </div>)}
     {waiting&&<><div className="gv-user">{waiting}</div><p>正在核对材料…</p></>}
     {result.extracted&&<p>在原文中找到 {Object.keys(result.extracted).length} 个登记候选值。请在材料中核实后填入。</p>}
     {view===1&&s.clean?.suggestions.map(item=><button key={item.line} className="gv-ref" disabled={busy||unsavedLine} onClick={()=>focus(item.line)}>
       <b>行 {item.line}</b><span>AI 建议{actions[item.action]} · {item.reason}</span><Icon name="arrow"/></button>)}
     {error&&<p className="gv-chaterror">{error}</p>}
    </>}
   </div>
   <div className="gv-dock" onFocus={()=>{if(tools)setTools(false)}}>
    {live&&!!turns.length&&!tools&&<div className="gv-tools">{model&&<button disabled={busy} onClick={()=>void submit('')}>请 AI 复核</button>}<details className="gv-more"><summary>继续检查</summary>{shortcuts}</details></div>}
    {!live?<button disabled={busy} onClick={resume}>回到{steps[active]}继续对话</button>:<div className="gv-compose">
      {line&&<button className="gv-quote" onClick={clear} aria-label="取消引用">第 {line} 行　{snippet(line)?.slice(0,14)}　×</button>}
      <textarea aria-label="给智询助手发消息" rows={2} maxLength={500} value={text} disabled={busy}
        placeholder={model?'提问，或告诉我想检查什么':'输入「查找 关键词」定位原文'}
        onChange={e=>setText(e.target.value)} onKeyDown={e=>{
          if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(text.trim())void submit(text.trim())}
        }}/>
      <div className="gv-between">
        <input ref={file} hidden type="file" accept=".txt,.md" onChange={e=>{
          const f=e.target.files?.[0]
          if(f)void run('collect',{file:f})
          e.target.value=''
        }}/>
        <button disabled={busy||unsavedLine} aria-label="添加材料并新建任务" title="添加 TXT / MD 并新建语料任务" onClick={addFile}><Icon name="plus"/></button>
        <small title={model||'未连接企业模型'}>{model||'本机规则 · 模型未连接'}</small>
        <button className="primary" aria-label="发送" disabled={busy||!text.trim()} onClick={()=>void submit(text.trim())}><Icon name="send"/></button>
      </div>
    </div>}
    {unsavedLine&&<small>当前只引用原件。请先保存或放弃本行修改再跳转。</small>}
    {dirty&&<small>提问或检查时会先保存当前草稿</small>}
   </div>
 </aside>
}
