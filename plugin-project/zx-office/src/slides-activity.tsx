import {useEffect,useLayoutEffect,useRef,useState,type ComponentType} from 'react'
import {elapsed,type SlideEvent,type SlideProgress} from './slides-progress.ts'

/** Tick only the current message, never the transcript or the input. */
export function useSlideActivity(progress?:SlideProgress){
  const [,tick]=useState(0)
  useEffect(()=>{
    if(!progress)return
    // Coalesce deltas received together. The clock still advances on silence.
    let frame=0
    const update=()=>{
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;tick(value=>value+1)})
    }
    const unsubscribe=progress.subscribe(update)
    const timer=setInterval(update,1000)
    update()
    return ()=>{unsubscribe();clearInterval(timer);cancelAnimationFrame(frame)}
  },[progress])
  if(!progress)return
  const now=Date.now()
  const phase=progress.phase==='制作幻灯片'&&progress.written?progress.written:progress.phase
  return {phase,duration:elapsed(now-progress.started),details:progress.details(now),log:progress.log}
}

export function ActionIcon({kind}:{kind:SlideEvent['kind']}){
  const path=kind==='edit'?'M3 17 16 4a2.83 2.83 0 0 1 4 4L7 21l-5 1zM14 6l4 4':
    kind==='done'?'m5 12 4 4L19 6':'M5 3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V6q0-3 3-3ZM7 8l3 3-3 3m6 1h4'
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
}

export function SlideDetails({details,log=[],Markdown,Typing}:{
  details:ReturnType<SlideProgress['details']>;log?:readonly SlideEvent[]
  Markdown:ComponentType<{text:string}>;Typing:ComponentType<{label:string}>
}){
  const box=useRef<HTMLDivElement>(null)
  const follow=useRef(true)
  useLayoutEffect(()=>{
    const el=box.current
    if(el&&follow.current)el.scrollTop=el.scrollHeight
  },[details,log])
  return <div className="zx-slide-log" ref={box} onScroll={({currentTarget:el})=>{
    follow.current=el.scrollHeight-el.clientHeight-el.scrollTop<=4
  }}>
    {log.map(({kind,label,text,duration},i)=>text?
      <details className="zx-slide-record" key={i} onToggle={e=>{follow.current=!e.currentTarget.open&&
        !box.current?.querySelector('.zx-slide-record[open]')}}>
        <summary className="zx-slide-line">
          <ActionIcon kind={kind}/>
          <span>已生成<span>{label}</span>{duration&&<time> · 用时{duration}</time>}</span>
        </summary>
        <div className="zx-slide-copy" dir="auto"><Markdown text={text}/></div>
      </details>:
      <div className="zx-slide-line" key={i}><ActionIcon kind={kind}/>{label}</div>)}
    {details.map(({action,status,text},i)=>
      <div className="zx-slide-detail" key={action||'request-'+i}>
        {text&&action&&<div className="zx-slide-line"><ActionIcon kind="model"/>{action}</div>}
        {text&&<div className="zx-slide-copy zx-slide-draft" dir="auto"><Markdown text={text}/></div>}
        {status&&<div className="zx-slide-line"><ActionIcon kind="model"/><Typing label={status}/></div>}
      </div>
    )}
  </div>
}

/** Before a deck exists, use the assistant's own typing row. */
export function SlideActivity({progress,Typing}:{progress:SlideProgress;Typing:ComponentType<{label:string}>}){
  const live=useSlideActivity(progress)!
  return <div className="zx-slide-activity">
    <span className="ai-typing-row"><ActionIcon kind="model"/><Typing label={live.phase}/>
      <time>{live.duration}</time>
    </span>
  </div>
}
