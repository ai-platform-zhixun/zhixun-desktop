import {createRoot} from 'react-dom/client'
import {useState,useRef,useEffect,useMemo} from 'react'
import {motion,MotionConfig} from 'framer-motion'
import {ArrowUp,BookOpen,ChevronRight,FileText,ArrowRight,History,LayoutDashboard,Columns3,Library,ChartNoAxesCombined,MessagesSquare,PanelLeftClose,PanelLeftOpen,Moon,Sun,Pause,Play,RotateCcw,LockKeyhole,MessageCircle,CornerDownRight,ArrowLeft,ScrollText,ClipboardList} from 'lucide-react'
import {Board,Tasks} from './board'
import {Review} from './review'
import {Quality,Service} from './quality'
import {B,Wave,Viewer,Library as Archive,Modal,Status,Evidence} from './ui'
import {pending,checks,jobResult,groups,stages,names,jobs,tips,rules,key,data,docs,describe,fmt,evaluate,inspection,restore,fresh,title,search,status,type State,type Task,type Result,type Message} from './model'

const tabs=['建设看板','任务看板','制度语料','当前复核','质量评测','服务试问']
const icons=[LayoutDashboard,Columns3,Library,ScrollText,ChartNoAxesCombined,MessagesSquare]
const prompts=['帮我整理制度、建候选库并评测，每个环节等我确认。','帮我检查跨页条款','区分批复与缴费','目前进度如何？','查看待办任务','暂停当前任务','查看第九条原文','添加任务：请业务复核人核对缴费期限','排查错题并复测','试问：申请席位后多久能收到批复？']
type Dialog='reset'|'help'|'task'|'detail'|'redo'|'history'|'ai'|'clause'|'pdf'|'source'|'info'|''
const toggle=(list:number[],n:number)=>list.includes(n)?list.filter(x=>x!==n):list.concat(n)
function download(s:State,rows:Result[]){
 const text=['# '+title+' · 本机交接单','演练状态 · 未开放服务。未接入 WeKnora、外部模型和企业授权。','正文 SHA-256 '+data.source,'对照表 SHA-256 '+data.old,'时间 '+new Date().toLocaleString('zh-CN'),'','## 建设进度',
 ...stages.map((v,i)=>v+'　'+status(s,i)+(s.signed[i]?'　'+new Date(s.signed[i]).toLocaleString('zh-CN'):'')),'','## 清洗复核',...groups.map(i=>docs[i-1].ref+'　'+(s.checked.includes(i)?'已确认':'待核对')),
 '','## 选证规则',...s.rules.map(i=>rules[i][0]),'','## 本机选证不符 · '+rows.filter(r=>!r.ok).length+' / '+rows.length,
 ...rows.filter(r=>!r.ok).map(r=>r.q+'　实际 '+describe(r.use)+'　预期 '+describe(r.need)+'　'+r.why),'','## 跟进任务',...s.tasks.map(t=>t.name+'　'+t.owner+'　'+t.due+'　'+(t.done?'已完成':'待办')),'','## 变更记录',...s.history,'','下一步请核准来源版本、验证实库与权限、检查模型回答、组织业务盲测和撤回演练。'].join('\r\n')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
 link.download='大商所交易管理办法-治理交接单.txt';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
function App(){
 const [s,set]=useState(restore)
 const [dlg,dialog]=useState<Dialog>(''),[detailId,detailSet]=useState(0),[focus,focusSet]=useState(9),[page,pageSet]=useState(1)
 const [draftTask,taskSet]=useState<Task|null>(null),[compact,hide]=useState(false),[mobileChat,showChat]=useState(false),[compare,swap]=useState(false)
 const [warn,warning]=useState(false),[toast,say]=useState('')
 const main=useRef<HTMLElement>(null),log=useRef<HTMLDivElement>(null)
 const rows=useMemo(()=>s.tested?evaluate([...data.rows,...s.extra],s.rules):[],[s.tested,s.extra,s.rules])
 const patch=(p:Partial<State>)=>set(old=>({...old,...p}))
 function update(text:string,p:Partial<State>={},me='',link?:number,record=false){
  const at=Date.now(),msg:Message[]=[]
  if(me)msg.push({me:true,text:me,at})
  if(text)msg.push({me:false,text,at,link})
  set(old=>({...old,...p,draft:me?'':old.draft,messages:[...old.messages,...msg].slice(-120),history:record?[...old.history,fmt(at)+'　'+text]:old.history}))
 }
 const top=()=>{if(main.current)main.current.scrollTop=0}
 const go=(tab:number)=>{patch({tab});dialog('');showChat(false);swap(false);top()}
 const pdf=(n:number)=>{pageSet(n);dialog('pdf')}
 const open=(n:number)=>{focusSet(n);dialog('clause')}
 const detail=(n:number)=>{detailSet(n);dialog('detail')}
 const show=(n:number)=>{if(n===s.step&&s.status==='review')go(n===4?4:3);else if(n===5&&s.tested)go(5);else detail(n)}
 const tools={open,pdf}
 const tried=s.status==='review'
 const idle=s.status==='idle',running=s.status==='run',paused=s.status==='pause'
 const busy=running||paused
 const tested=s.tested
 const latest=tabs[s.tab]
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(s))}catch{warning(true)}},[s])
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[s.messages,mobileChat,compact])
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>say(''),3200);return()=>clearTimeout(timer)},[toast])
 useEffect(()=>{
  if(!running)return
  const timer=setTimeout(()=>{
   const i=s.step
   const m=tips[i]+(i===4&&s.extra.length?' 本轮包含 '+s.extra.length+' 道补充题。':'')
   set(old=>{
    if(old.status!=='run'||old.step!==i||old.when!==s.when)return old
    return {...old,status:'review',tested:i===4,tab:old.tab===0||old.tab===3?i===4?4:3:old.tab,messages:[...old.messages,{text:m,at:Date.now(),me:false,link:i}]}
   })
   if(s.tab!==0&&s.tab!==3)say(stages[i]+'需要你处理')
  },Math.max(0,s.when-Date.now()))
  return()=>clearTimeout(timer)
 },[s.status,s.when,s.step,s.tab])
 useEffect(top,[s.tab,s.step,compare,s.status,s.issue])
 function start(me=prompts[0]){
  if(!idle){update('已有建设计划。当前在'+stages[s.step]+'，没有重复创建。',{},me,s.step);return}
  update('已拆成六步。我会先核对两份附件，每一步都等你签收。',{status:'run',when:Date.now()+2100,tab:0},me,undefined,true)
  dialog('');showChat(false)
 }
 function pause(me=paused?'继续执行':'暂停当前任务'){
  if(!busy){update('当前没有正在运行的任务。',{},me);return}
  update(paused?'继续'+jobs[s.step]+'。':'已暂停，保留当前进度。',{status:paused?'run':'pause',when:Date.now()+1400},me)
  dialog('');showChat(false)
 }
 function sign(){
  if(!tried||pending(s)||s.step>3||s.step===1&&!groups.every(id=>s.checked.includes(id))||s.step===3&&!inspection.every(x=>x.valid))return
  const i=s.step+1
  update(stages[s.step]+'已签收。开始'+jobs[i]+'。',{step:i,status:'run',signed:[...s.signed,Date.now()],tab:0,when:Date.now()+1400},'确认'+stages[s.step],undefined,true)
  showChat(false)
 }
 function redo(){
  const n=detailId
  if(n>=s.step)return
  update('已重开'+stages[n]+'。后续签收与试验规则已失效。',{step:n,signed:s.signed.slice(0,n),checked:n<=1?[]:s.checked,tab:3,status:'review',rules:[],tested:false,issue:84},'重开'+stages[n],n,true)
  dialog('');swap(false);showChat(false)
 }
 function delegate(job:number,me=checks[job]){
  const old=s.tasks.find(t=>t.job===job)
  if(old){update('已有相同核查任务，已打开原记录。',{},me);edit(old);return}
  const task={id:Date.now(),job,stage:1,name:checks[job],owner:'AI',due:'本机',done:false,until:Date.now()+3500}
  update('已安排独立核查「'+task.name+'」。你可以继续主任务，我会把结果放回这里。',{tasks:s.tasks.concat(task)},me,undefined,true)
  go(1)
 }
 useEffect(()=>{
   const next=s.tasks.filter(t=>t.job!==undefined&&!t.hold&&!t.done).sort((a,b)=>a.until!-b.until!)[0]
   if(!next)return
   const timer=setTimeout(()=>{
    const text=next.name+'完成。'+jobResult(next.job!).note
    set(old=>old.tasks.some(t=>t.id===next.id&&!t.done&&!t.hold)?{...old,tasks:old.tasks.map(t=>t.id===next.id?{...t,done:true}:t),messages:old.messages.concat({text,me:false,at:Date.now()}),history:old.history.concat(fmt(Date.now())+'　'+text)}:old)
    say(next.name+'完成，可在任务看板查看依据。')
   },Math.max(0,next.until!-Date.now()))
   return ()=>clearTimeout(timer)
 },[s.tasks])
 function edit(t?:Task,text=''){
  taskSet(t||{id:0,name:text,owner:/业务复核人/.test(text)?'业务复核人':'我',due:'今天',done:false,stage:s.step});dialog('task')
 }
 function block(){
  const t=pending(s)
  taskSet(t||{id:0,stage:s.step,name:'复核「'+stages[s.step]+'」的疑问：',owner:'业务复核人',due:'今天',done:false,block:true});dialog('task')
 }
 function save(t:Task){
  const task={...t,name:t.name.trim(),id:t.id||Date.now()}
  if(!task.name)return
  const tasks=t.id?s.tasks.map(x=>x.id===t.id?task:x):[...s.tasks,task]
  const msg=(task.done?'完成':t.id?'已更新':'已记录')+'「'+task.name+'」 · '+task.owner+' · '+task.due
  update(msg,{tasks},'',undefined,true);say(msg);dialog('');showChat(false);if(mobileChat)go(1)
 }
 function test(q:string,me=''){
  if(!tested){update('先完成候选建库和评测，再试问。',{},me,s.step);return}
  go(5)
  if(me)update('本机检索选证为'+describe(search(q,s.rules).use)+'。请在右侧核对适用条件。',{trial:q},me)
  else patch({trial:q})
 }
 function choose(i:number){
  swap(false);patch({issue:i});top()
 }
 function chat(input:string){
  const me=input.trim(),m=me.replace(/\s/g,'')
  if(!m)return
  if(/^(试问|提问|检索)[：:]/.test(m)&&me.split(/[：:]/).slice(1).join('').trim()){test(me.replace(/^[^：:]+[：:]\s*/,''),me);return}
  if(/(发布|上线|开放服务|全部通过|自动签|都签收|直接开通|跳过)/.test(m)){update('本机演练无法开通服务，也不能替你签收。可查看当前任务和依据。',{},me,s.step);return}
  if(/^(添加任务|新建任务|跟进任务|安排任务|记一笔|创建任务)[：:]?/.test(m)){
   const text=me.replace(/^(添加任务|新建任务|跟进任务|安排任务|记一笔|创建任务)[：:]?\s*/,'')
   if(s.tasks.some(t=>t.name===text)){update('已有同名跟进任务。',{},me);go(1);return}
   update('请核对任务、负责人和期限，保存后显示在任务看板。',{},me);edit(undefined,text);return
  }
  if(/(别|不要|禁止|不用|先不|取消)/.test(m)){update('已保留原状。正在运行的任务可用“暂停”停止。',{},me);return}
  if(/(暂停|先停|停止执行)/.test(m)){pause(me);return}
  if(/(进度|进展|怎么样|情况|报告|到哪|还差)/.test(m)){
   update('已签收 '+s.step+' / 6。'+stages[s.step]+' · '+status(s,s.step)+'。'+(tested?rows.filter(x=>!x.ok).length+' 道题选证不符。':'')+'跟进待办 '+s.tasks.filter(t=>!t.done).length+' 项。',{},me,s.step);go(0);return
  }
  if(/(核对|核查|检查|看看|区分|对比|比较|查一下)/.test(m)&&!/(复测|调整规则|建库|建设)/.test(m)){
   if(m.includes('跨页')){delegate(0,me);return}
   if(/批复.*缴费|缴费.*批复|第八.*九条/.test(m)){delegate(1,me);return}
   if(/交易时[间段]|日盘|时段/.test(m)){delegate(2,me);return}
  }
  const d=docs.find(x=>m.includes(x.ref)||m.includes('第'+x.id+'条'))
  if(d&&/查看|原文|定位|打开|看看|查一下/.test(m)){update('已定位到'+d.ref+'，原件第 '+d.from+' 页。',{},me);open(d.id);return}
  if(/(看板|待办|任务列表|看任务|任务进度)/.test(m)){go(m.includes('建设')?0:1);update('已打开看板。',{},me);return}
  if(tested&&/(试改|调整规则|区分.*批复|复测|改进选证)/.test(m)){
   go(4);swap(true);update('已打开独立试验。勾选要验证的规则，右侧会即时对比同一批问题。出现退步时不能采用。',{},me);return
  }
  if(/(错题|调优|优化|质量|诊断|评测结果)/.test(m)&&tested){
   go(4);const i=rows.findIndex(x=>!x.ok)
   update('尚有 '+rows.filter(x=>!x.ok).length+' 题不符，已定位到'+(i>=0?'第一道未通过的问题。':'评测详情。'),{issue:i<0?0:i},me);return
  }
  if(/(确认|签收|采纳|同意|下一步|继续|恢复|接着|处理异常|去复核)/.test(m)&&!idle){
   if(paused){pause(me);return}
   update(running?'正在执行，完成后会提醒你。':'已打开当前工作。请核对依据，在面板上确认。',{},me);show(s.step);return
  }
  if(/(建库|开始|整理|清洗|建设|知识库|拆解|治理|建一个|建成|建立|帮我处理|做成)/.test(m)){start(me);return}
  if(/(试问|预览服务|交接)/.test(m)){go(5);update(tested?'选择示例或输入实际问题。':'完成本机评测后可以试问。',{},me);return}
  if(/(题集|语料|条款|原文)/.test(m)){update('可以按条号、章节或关键词查阅。',{},me);go(2);return}
  update('本机演练没有执行这条指令。可说“查看第九条原文”，或输入“添加任务：”加上要跟进的事。',{},me)
 }
 const props={s,delegate:()=>dialog('ai'),step:show,detail,start:()=>start(),pause:()=>pause(),edit,go,open,pdf}
 const write=(q:string)=>edit(undefined,q)
 function mainview(){
  if(s.tab===0)return <Board {...props}/>
  if(s.tab===1)return <Tasks {...props}/>
  if(s.tab===2)return <Archive focus={focus} open={n=>focusSet(n)} pdf={pdf}/>
  if(s.tab===3&&tried&&s.step<4)return <Review {...tools} s={s} sign={sign} block={block} accept={id=>patch({checked:toggle(s.checked,id)})} add={q=>patch({extra:[...s.extra,q]})}/>
  if(!tested)return <section className="panel waiting"><LockKeyhole/><h2>{latest}尚未开始</h2><p>本机候选确认后，按题集检索并核对依据，再进入试问。</p><B v="default" onClick={()=>idle?start():tried?show(s.step):go(0)}>{idle?'开始建设':tried?names[s.step]:'查看进度'}<ArrowRight/></B></section>
  if(s.tab===4)return <Quality {...tools} rows={rows} s={s} compare={compare} toggle={swap} pick={choose} assign={write} test={test} adopt={ids=>{
   const result=evaluate(rows,ids)
   const msg='本机规则已更新。修复 '+result.filter((x,i)=>x.ok&&!rows[i].ok).length+' 题，仍有 '+result.filter(x=>!x.ok).length+' 题不符。可去试问或继续排查。'
   update(msg,{rules:ids},'采用本次试验',5,true);say(msg);top()
  }}/>
  return <Service key={s.trial} {...tools} rows={rows} s={s} ask={test} assign={write} exportFile={()=>download(s,rows)}/>
 }
 const task=s.tasks.find(t=>t.id===draftTask?.id&&t.job!==undefined)||draftTask
 const editTask=(delta:Partial<Task>)=>task&&taskSet({...task,...delta})
 const close=()=>dialog('')
 function modal(){
  const id=detailId
  if(dlg==='pdf')return <Viewer page={page} close={close}/>
  if(dlg==='clause')return <Modal title="核对依据" close={close}><Evidence d={docs[focus-1]} pdf={pdf}/><B onClick={()=>go(2)}>在语料库中查看<ArrowRight/></B></Modal>
  if(dlg==='ai')return <Modal title="交给 AI 核查" close={close}><p>独立核查可以和主任务同时运行。查看依据后，再决定是否签收。</p>{checks.map((v,i)=><button key={v} data-act={'delegate-'+i} className="line between" onClick={()=>delegate(i)}>{v}<ArrowRight/></button>)}</Modal>
  if(dlg==='task'&&task&&task.job!==undefined){
   const result=jobResult(task.job)
   return <Modal close={close} title={task.name}>{task.done?<><p>{result.note}</p>{result.found.map(d=><button className="between line" key={d.id} onClick={()=>open(d.id)}>{d.ref} · 第 {d.from} 页<ChevronRight/></button>)}</>:<><p>{task.hold?'已暂停':'正在核查条文及原页位置。'}</p><B act="job-toggle" onClick={()=>patch({tasks:s.tasks.map(t=>t.id===task.id?{...t,hold:!t.hold,until:Date.now()+1800}:t)})}>{task.hold?'继续核查':'暂停核查'}</B></>}</Modal>
  }
  if(dlg==='task'&&task){
   const dup=s.tasks.some(t=>t.id!==task.id&&t.name===task.name.trim())
   return <Modal title={task.id?'跟进任务':'添加跟进任务'} close={close}>
    <form className="formbox" onSubmit={e=>{e.preventDefault();if(!dup)save(task)}}>
    <label>任务内容<textarea required maxLength={320} id="task-name" value={task.name} onChange={e=>editTask({name:e.target.value})} placeholder="请业务复核人核对缴费期限"/></label>
    {task.block&&<b className="amber">此项未办结前，关联环节不能签收。</b>}
    <label>关联环节<select disabled={task.block} value={task.stage} onChange={e=>editTask({stage:+e.target.value})}>{stages.map((v,i)=><option key={i} value={i}>{v}</option>)}</select></label>
    <div className="row"><label>负责人<select id="owner" value={task.owner} onChange={e=>editTask({owner:e.target.value})}>{['我','资料经办人','业务复核人','平台管理员'].map(v=><option key={v}>{v}</option>)}</select></label>
    <label>期限<select value={task.due} onChange={e=>editTask({due:e.target.value})}>{['今天','明天','本周内','下周','待定'].map(v=><option key={v}>{v}</option>)}</select></label></div>
    {task.id!==0&&<label className="row"><input type="checkbox" checked={task.done} onChange={e=>editTask({done:e.target.checked})}/>已完成</label>}
    <small>仅在本机看板记录分工，不会向他人发送通知。</small>
    <B type="submit" act="save" v="default" disabled={dup||!task.name.trim()||task.block&&task.name.trim().endsWith('的疑问：')}>{dup?'已有同名任务':'保存到任务看板'}</B></form></Modal>
  }
  if(dlg==='detail')return <Modal title={names[id]} close={close}><Status value={status(s,id)}/><p>{['核对来源、效力与两份附件的用途。','复核跨页续行、误判标题、跨页表格。','确认单条、拒答和多依据问题及验收条件。','在浏览器内按整条正文建立候选并回查文本。','对同一题集试改规则，对照修复和退步。','试问、整理问题并导出交接单。正式开放仍需企业授权。'][id]}</p>
   {id<s.step?<><p>本机签收于 {new Date(s.signed[id]).toLocaleString('zh-CN')}</p><div className="row"><B onClick={()=>go(2)}>查看制度语料</B><B act="redo" onClick={()=>dialog('redo')}><RotateCcw/>重开此步</B></div></>:
   idle?<B v="default" onClick={()=>start()}>从收件开始建设</B>:busy?<><p>{jobs[s.step]}</p><B onClick={()=>pause()}>{paused?'继续执行':'暂停当前任务'}</B></>:<B v="default" onClick={()=>show(id===5&&tested?5:s.step)}>{names[id===5&&tested?5:s.step]}<ArrowRight/></B>}
   </Modal>
  if(dlg==='redo')return <Modal title={'重新办理'+stages[id]+'？'} close={close}><p>从此步起的签收、评测结果和试验规则将失效。保留原件、补充题、跟进任务与变更记录。</p><B act="confirm-redo" v="danger" onClick={redo}>确认重开</B></Modal>
  if(dlg==='reset')return <Modal close={close} title="重新开始本次演练？"><p>将清除这个浏览器中的演练进度、任务和对话。原始制度文件保留。</p><div className="row"><B onClick={close}>取消</B><B act="confirm-reset" v="danger" onClick={()=>{set({...fresh(),dark:s.dark});swap(false);hide(false);showChat(false);focusSet(9);close();top()}}>清除并重新开始</B></div></Modal>
  if(dlg==='help')return <Modal title="选择一条指令" close={close}>{prompts.map(q=><button className="between line" key={q} onClick={()=>{patch({draft:q});close();setTimeout(()=>document.getElementById('composer')?.focus(),40)}}>{q}<CornerDownRight/></button>)}<p>离线原型使用本地指令匹配和定时任务。复测读取真实条款，不调用通用模型。</p></Modal>
  if(dlg==='history')return <Modal title="项目记录" close={close}>{!s.history.length?<p>开始建设后，签收和变更会记录在这里。</p>:s.history.map((v,i)=><p className="line" key={i}>{v}</p>)}<B onClick={()=>dialog('reset')}><RotateCcw/>重新演练</B></Modal>
  if(dlg==='info')return <Modal close={close} title="本机演练说明"><p>正文和修改对照取自大商所发〔2026〕80 号公告转载附件，演练使用本机副本。左侧 AI 使用预制分析和指令匹配，进度为演示计时。问题检索和规则复测在浏览器内运行。</p><p>未连接 WeKnora、企业模型或真实任务系统。任务和对话保存在当前浏览器。请勿输入敏感资料。</p><B onClick={()=>dialog('reset')}><RotateCcw/>重新演练</B></Modal>
  return null
 }
 const quick=idle?['查看第九条原文','查看任务列表']:tested?['排查错题','试问','查进度']:['查进度','查看待办任务']
 return <MotionConfig reducedMotion="user"><div className={'shell'+(s.dark?' dark':'')+(compact?' compact':'')+(mobileChat?' chatopen':'')}>
 <header><div className="brand"><BookOpen/><strong>数据治理</strong><span>大商所制度试点</span></div>
 <div className="row"><B act="info" v="ghost" className="offline" onClick={()=>dialog('info')}><i/>本机演练</B>
 <B act="history" v="ghost" title="项目记录" aria-label="项目记录" onClick={()=>dialog('history')}><History/></B>
 <B act="reset" v="ghost" title="重新演练" aria-label="重新演练" onClick={()=>dialog('reset')}><RotateCcw/></B>
 <B act="theme" v="ghost" title="切换主题" aria-label="切换主题" onClick={()=>patch({dark:!s.dark})}>{s.dark?<Sun/>:<Moon/>}</B></div></header>
 <div className="mobilebar"><B v={mobileChat?'soft':'ghost'} act="chat" onClick={()=>showChat(true)}><MessageCircle/>AI 协作</B><B act="panel" v={!mobileChat?'soft':'ghost'} onClick={()=>showChat(false)}><LayoutDashboard/>{s.tab===3?stages[s.step]:latest}</B></div>
 <div className="panes">
 <aside><div className="asidehead between"><div className="row"><Wave/><b>AI 协作</b></div><B className="toggle" v="ghost" aria-label="收起对话" act="fold" onClick={()=>hide(true)}><PanelLeftClose/></B></div>
 <div className="log" ref={log} aria-live="polite">
 {idle&&<div className="intro"><h2>从这份制度开始</h2><p>我已读到正文和修改对照表。可以先帮你核对版本、整理条款，再用业务问题检查检索效果。</p>
 <button className="attachment" onClick={()=>pdf(1)}><div className="pdf"><FileText/></div><div><b>交易管理办法.pdf</b><small>正文 · 18 页</small></div><ChevronRight/></button>
 <p>可能影响原意的改动，我会标出来请你核对。</p>
 <B v="soft" act="delegate" onClick={()=>start()}>按六步计划交给 AI<ArrowRight/></B></div>}
 {s.messages.map((m,i)=><div className={'msg '+(m.me?'mine':'')} key={m.at+'-'+i}>{!m.me&&<small><Wave/>治理助手　{fmt(m.at)}</small>}<div>{m.text}</div>
 {m.link!==undefined&&<B v="soft" onClick={()=>show(m.link!)}>{m.link===4?'查看评测':names[m.link]}<ChevronRight/></B>}</div>)}
 </div>
 <div className="composer">
 {!idle&&<div className="now between"><button onClick={()=>show(s.step)}><Status value={status(s,s.step)}/><b>{busy?jobs[s.step]:names[s.step]}</b></button>{busy?<B v="ghost" aria-label={paused?'继续':'暂停'} act={paused?'resume':'pause'} onClick={()=>pause()}>{paused?<Play/>:<Pause/>}</B>:<B v="ghost" aria-label="打开当前任务" onClick={()=>show(s.step)}><ArrowRight/></B>}</div>}
 <div className="row quick">{quick.map(q=><B v="ghost" key={q} onClick={()=>chat(q)}>{q}</B>)}</div>
 <div className="inputwrap"><textarea id="composer" placeholder="给 AI 安排任务，或追问当前进度" aria-label="项目对话" maxLength={500} value={s.draft} onChange={e=>patch({draft:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();chat(s.draft)}}}/>
 <div className="between"><B v="ghost" act="examples" onClick={()=>dialog('help')}><ClipboardList/>指令示例</B><B act="send" className="send" v="default" aria-label="发送" disabled={!s.draft.trim()} onClick={()=>chat(s.draft)}><ArrowUp/></B></div></div>
 <small className="footnote">本地规则模拟 AI · {warn?'存储不可用，刷新将丢失进度':'进度保存在此浏览器'}</small></div>
 </aside>
 <div className="workspace"><nav>{compact&&<B v="ghost" aria-label="展开对话" act="unfold" className="toggle" onClick={()=>hide(false)}><PanelLeftOpen/></B>}
 {[0,1,2,4,5].map(i=>{const Icon=icons[i];return <button key={i} aria-current={(i===s.tab||s.tab===3&&i===0)?'page':undefined} data-act={i===0?'home':'nav-'+i} onClick={()=>go(i)}><Icon/>{tabs[i]}{i===1&&s.tasks.some(t=>!t.done)&&<i/>}</button>})}</nav>
 <main ref={main}><motion.div className="content" key={s.tab} initial={{opacity:.75,y:4}} animate={{opacity:1,y:0}} transition={{duration:.18}}>
 {s.tab===3&&<B v="ghost" className="return" onClick={()=>go(0)}><ArrowLeft/>建设看板　/　{stages[s.step]}</B>}
 {mainview()}
 </motion.div></main></div></div>
 {toast&&<div role="status" className="toast" style={{pointerEvents:'none'}}>{toast}</div>}
 {modal()}</div></MotionConfig>
}
createRoot(document.getElementById('root')!).render(<App/>)
