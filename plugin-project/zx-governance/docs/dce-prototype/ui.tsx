import {cva} from 'class-variance-authority'
import {Check,ChevronRight, CirclePause,Clock3,Loader2, FileText,ArrowUpRight, X,ChevronLeft} from 'lucide-react'
import {useEffect,useRef,useState,type ReactNode,type ButtonHTMLAttributes} from 'react'
import {data,docs,body,loc,byRef,type Clause} from './model'
// shadcn/ui Button variant pattern, using native buttons in the offline shell.
const buttonVariants=cva('btn inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors disabled:opacity-50 disabled:pointer-events-none',{variants:{variant:{default:'primary',outline:'outline',ghost:'ghost',soft:'soft',danger:'danger'}},defaultVariants:{variant:'outline'}})
export type Variant='default'|'outline'|'ghost'|'soft'|'danger'
export function B({v,act,className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{v?:Variant;act?:string}){
 return <button type="button" data-act={act} className={buttonVariants({variant:v,className})} {...props}/>
}
export function Wave(){return <svg className="wave" viewBox="0 0 104 60" aria-hidden>{Array.from({length:16},(_,n)=><path key={n} d={'M'+(4+n*1.1)+' '+(31+12*Math.sin(n*.18))+' C '+(25+n*.6)+' '+(48-n*3.8)+' '+(25+n*2.6)+' '+(-19+n*5.2)+' 52 30 S '+(81-n*.8)+' '+(55-n*3.6)+' '+(100-n*1.1)+' '+(29-12*Math.sin(n*.18))}/>)}</svg>}
export const Heading=({name,sub,children}:{name:string;sub?:string;children?:ReactNode})=><div className="heading"><div><h2>{name}</h2>{sub&&<p className="muted">{sub}</p>}</div>{children}</div>
export function Status({value}:{value:string}){
 const Icon=value==='执行中'?Loader2:value==='已暂停'?CirclePause:value.startsWith('已')?Check:Clock3
 return <span className={'state s'+value}><Icon size={15}/>{value}</span>
}
export function Viewer({page,close}:{page:number;close:()=>void}){
 const [p,set]=useState(page),[zoom,z]=useState(false)
 return <Modal close={close} title="正文原页" wide>
  <div className="pageTools row"><B aria-label="上一页" disabled={p===1} onClick={()=>set(p-1)}><ChevronLeft/></B><select aria-label="页码" value={p} onChange={e=>set(+e.target.value)}>{data.pages.map((_,i)=><option value={i+1} key={i}>{i+1} / 18</option>)}</select><B disabled={p===18} aria-label="下一页" onClick={()=>set(p+1)}><ChevronRight/></B><B onClick={()=>z(!zoom)}>{zoom?'适应宽度':'放大'}</B></div>
  <div className="sheetview" key={p}><img alt={'正文第'+p+'页'} style={{width:zoom?'145%':'100%'}} src={'data:image/jpeg;base64,'+data.pages[p-1]}/></div>
 </Modal>
}
export function Modal({title,close,children,wide=false}:{title:string;close:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
 return <dialog ref={ref} aria-label={title} className={wide?'wide':''} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
  <section><div className="between"><h3>{title}</h3><B v="ghost" act="close" aria-label="关闭" onClick={close}><X/></B></div>{children}</section>
 </dialog>
}
export type Tools={open:(id:number)=>void;pdf:(page:number)=>void}
export function Evidence({d,pdf,raw=false}:{d:Clause;pdf:Tools['pdf'];raw?:boolean}){
 return <div className="evidence"><div className="between"><strong>{d.ref}</strong><B v="ghost" act={'pdf-'+d.id} onClick={()=>pdf(d.from)}><FileText/>{loc(d)}<ArrowUpRight/></B></div>
 <small>{d.chapter}　原文 {d.start}–{d.end} 行</small><p>{raw?data.raw.slice(d.start-1,d.end).join('\n'):body(d)}</p></div>
}
export function Refs({refs,open}:{refs:string[];open:Tools['open']}){
 return <span className="row">{refs.map(ref=><B key={ref} v="soft" onClick={()=>open(byRef(ref).id)}>{ref}<ChevronRight/></B>)}{!refs.length&&'无'}</span>
}
export function Library({open,pdf,focus}:{focus:number;open:Tools['open'];pdf:Tools['pdf']}){
 const [q,type]=useState(''),[ch,chapter]=useState(''),[cross,filter]=useState(false)
 const list=docs.filter(d=>(!ch||d.chapter===ch)&&(!cross||d.to>d.from)&&(!q||[d.ref,d.text].join('').replace(/\s/g,'').includes(q.replace(/\s/g,''))||String(d.id)===q))
 return <><Heading name="制度语料" sub="7 章 · 74 条 · 10 条跨页"><B onClick={()=>pdf(1)}><FileText/>查看正文</B></Heading>
 <div className="row filters"><input aria-label="搜索条文" placeholder="搜索条号或正文" value={q} onChange={e=>type(e.target.value)}/><select aria-label="选择章节" value={ch} onChange={e=>chapter(e.target.value)}><option value="">全部章节</option>{data.chapters.map(c=><option key={c}>{c}</option>)}</select><B v={cross?'soft':'outline'} onClick={()=>filter(!cross)}>只看跨页</B></div>
 <div className="panel book"><div className="chaplist"><small>找到 {list.length} 条</small>{list.map(d=><button key={d.id} onClick={()=>open(d.id)} className={focus===d.id?'chosen':''}><b>{d.ref}</b><span>{body(d).slice(0,20)}</span></button>)}</div>
 <div className="read">{list.length?<Reader d={list.find(d=>d.id===focus)||list[0]} pdf={pdf}/>:<p>没有找到条款，请更换关键词或章节。</p>}</div></div></>
}
function Reader({d,pdf}:{d:Clause;pdf:Tools['pdf']}){
 const [raw,set]=useState(false)
 return <><div className="row"><B v={!raw?'soft':'ghost'} onClick={()=>set(false)}>结构稿</B><B v={raw?'soft':'ghost'} onClick={()=>set(true)}>提取原文</B></div><Evidence d={d} pdf={pdf} raw={raw}/></>
}
