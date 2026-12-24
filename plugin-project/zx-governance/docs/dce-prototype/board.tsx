import {ArrowRight,Check,ChevronRight,Plus,Play,Pause,UserRound,Loader2} from 'lucide-react'
import {B,Heading,Status} from './ui'
import {docs,data,stages,names,jobs,title,status,type State,type Task} from './model'
type BoardProps={s:State;go:(n:number)=>void;step:(i:number)=>void;start:()=>void;pause:()=>void;pdf:(p:number)=>void;edit:(t?:Task)=>void;detail:(i:number)=>void;open:(n:number)=>void;delegate:()=>void}
export function Board(p:BoardProps){
 const {s,go,step,start,pause,pdf,edit,detail,open}=p
 const idle=s.status==='idle',review=s.status==='review'
 const extras=s.tasks.filter(t=>!t.done)
 const action=idle?'开始建设':review?s.step===4?'查看错题':'继续复核':s.status==='pause'?'继续执行':'暂停'
 const n=s.step
 return <><div className="projecthead"><div><h1>{title}</h1><div className="row subline"><span>大商所发〔2026〕80 号</span><span>2026 年 9 月 11 日</span></div></div>
 <B act={idle?'start':review?'continue':s.status==='run'?'pause':'resume'} v="default" onClick={()=>idle?start():review?step(n):pause()}>{s.status==='run'?<Pause/>:s.status==='pause'?<Play/>:null}{action}{(review||idle)&&<ArrowRight/>}</B></div>
 <section className="panel pad pathbox"><div className="between"><h3>建设进度</h3><span className="muted"><b>{n} / 6</b> 已签收</span></div>
 <div className="road">{stages.map((name,i)=><button key={i} className={i<n?'past':i===n?'current':''} data-act={'step-'+i} onClick={()=>step(i)}><span>{i<n?<Check/>:i===n&&s.status==='run'?<Loader2 className="spin"/>:i+1}</span><b>{name}</b><small>{status(s,i)}</small></button>)}</div></section>
 <div className="overview">
 <section className="panel pad"><div className="between"><h3>制度语料</h3><B v="ghost" onClick={()=>go(2)}>查条文<ChevronRight/></B></div>
 <div className="docintro"><button className="paper" onClick={()=>pdf(1)} aria-label="查看正文首页"><img src={'data:image/jpeg;base64,'+data.pages[0]} alt="正文首页"/><em>PDF</em></button>
 <div><div className="stats">{[18,7,74].map((v,i)=><strong key={i}>{v}<small>{['页','章','条'][i]}</small></strong>)}</div><small>正文 1 份　·　修改对照表 1 份</small></div></div>
 <div className="chapters">{data.chapters.map(c=>{const items=docs.filter(d=>d.chapter===c);return <button key={c} title={c} onClick={()=>open(items[0].id)}><span className="truncate">{c.replace(/^第.章/,'')}</span><i><i style={{width:items.length/14*100+'%'}}/></i><small>{items.length}</small></button>})}</div></section>
 <section className="panel pad"><div className="between"><h3>{idle?'建设计划':'当前任务'}</h3><B v="ghost" onClick={()=>go(1)}>任务看板<ChevronRight/></B></div>
 <div className="simpletasks">{[n,...extras.slice(0,2),...names.map((_,i)=>i).filter(i=>i>n),...s.signed.map((_,i)=>i).reverse()].slice(0,4).map(v=>typeof v==='number'?<button key={v} onClick={()=>detail(v)}><div><b>{names[v]}</b><small>{stages[v]}　·　{status(s,v)}</small></div><ChevronRight/></button>:<button key={'t'+v.id} onClick={()=>edit(v)}><div><b>{v.name}</b><small>{v.owner}　·　{v.due}</small></div><ChevronRight/></button>)}</div>
 <B act="new" className="w-full" onClick={()=>edit()}><Plus/>添加跟进任务</B></section>
 </div>
 {s.signed.length>0&&<details className="panel pad"><summary>查看签收与变更记录</summary>{s.history.map((v,i)=><p key={i}>{v}</p>)}</details>}
 </>
}
export function Tasks({s,edit,detail,step,pause,delegate}:BoardProps){
 const labels=['待开始','执行中','等我处理','已完成']
 const lane=(i:number)=>i<s.step?3:i!==s.step||s.status==='idle'?0:s.status==='run'||s.status==='pause'?1:2
 return <><Heading name="任务看板" sub={6+s.tasks.length+' 项任务 · '+(s.step+s.tasks.filter(t=>t.done).length)+' 项完成'}><div className="row"><B act="new" onClick={()=>edit()}><Plus/>添加跟进任务</B><B act="assign-ai" v="default" onClick={delegate}>交给 AI<ArrowRight/></B></div></Heading>
 <div className="kanban">{labels.map((label,index)=>{
 const ids=names.map((_,i)=>i).filter(i=>lane(i)===index)
 const extras=s.tasks.filter(t=>(t.done?3:t.job!==undefined?1:t.owner==='我'||t.block?2:0)===index)
 return <section key={label}><h4><i/>{label}<small>{extras.length+ids.length}</small></h4>
 {ids.map(i=><div className="taskcard panel" key={i}>
 <button onClick={()=>detail(i)}><small>0{i+1}　{stages[i]}</small><h4>{i===s.step&&index===1?jobs[i]:names[i]}</h4><Status value={status(s,i)}/></button>
 {index===1?<B act="hold" onClick={pause}>{s.status==='pause'?'继续':'暂停'}</B>:index===2?<B v="soft" onClick={()=>step(i)}>去处理<ArrowRight/></B>:null}</div>)}
 {extras.map(t=><button key={t.id} className="taskcard panel" data-act={t.job!==undefined?'job-'+t.job:'follow'} onClick={()=>edit(t)}><small>{t.job!==undefined?'AI 核查':t.block?'签收前复核':'跟进'} · {stages[t.stage]}</small><h4>{t.name}</h4><small className="row">{t.job!==undefined?<Status value={t.hold?'已暂停':t.done?'已完成':'执行中'}/>:<><UserRound/>{t.owner}　{t.due}</>}</small></button>)}
 {!ids.length&&!extras.length&&<p className="empty">暂无任务</p>}</section>
 })}</div><div className="note">AI 可并行核查原件，结果只作复核参考。主任务随签收自动推进。跟进任务可改派或标记完成，均保存在本机。</div></>
}
