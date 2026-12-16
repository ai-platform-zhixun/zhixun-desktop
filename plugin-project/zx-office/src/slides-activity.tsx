import {useEffect,useState} from 'react'
import {elapsed,type SlideProgress} from './slides-progress.ts'

/** Keep live status above the composer even when the transcript is scrolled up. */
export function SlideActivity({progress}:{progress:SlideProgress}){
  const [,tick]=useState(0)
  useEffect(()=>{
    const timer=setInterval(()=>tick(value=>value+1),1000)
    return ()=>clearInterval(timer)
  },[])
  const now=Date.now()
  const details=progress.details(now)
  return <div className="zx-slide-activity">
    <div><strong role="status">{progress.phase}</strong>
      {progress.written&&progress.phase==='制作幻灯片'&&<span>{progress.written}</span>}
      <time>{elapsed(now-progress.started)}</time>
    </div>
    {details.map((detail,i)=><div key={i}>{detail}</div>)}
  </div>
}
