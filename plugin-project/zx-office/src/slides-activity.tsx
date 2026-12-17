import {useEffect,useState} from 'react'
import {elapsed,type SlideProgress} from './slides-progress.ts'

/** Tick only the current message, never the transcript or the input. */
export function useSlideActivity(progress?:SlideProgress){
  const [,tick]=useState(0)
  useEffect(()=>{
    if(!progress)return
    const timer=setInterval(()=>tick(value=>value+1),1000)
    return ()=>clearInterval(timer)
  },[progress])
  if(!progress)return
  const now=Date.now()
  const phase=progress.phase==='制作幻灯片'&&progress.written?progress.written:progress.phase
  return {phase,duration:elapsed(now-progress.started),details:progress.details(now)}
}

export function SlideDetails({details}:{details:ReturnType<SlideProgress['details']>}){
  return <>{details.map(({action,status},i)=>
    <span className="zx-slide-detail" key={i}>
      {action&&<span>{action}</span>}
      <span className="zx-slide-update">{status}</span>
    </span>
  )}</>
}

/** Before a deck exists, use the assistant's own typing row. */
export function SlideActivity({progress}:{progress:SlideProgress}){
  const live=useSlideActivity(progress)!
  return <div className="zx-slide-activity">
    <span className="ai-typing-row"><span role="status">{live.phase}</span>
      <time>{live.duration}</time>
    </span>
    <SlideDetails details={live.details}/>
  </div>
}
