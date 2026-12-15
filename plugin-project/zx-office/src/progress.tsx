import {useState as useProgressState,useEffect as useProgressEffect} from 'react'

type Operation = {summary:string;running?:boolean;isError?:boolean}

/** Show only public execution events for this editor. Never persist model scratch text. */
export function OfficeProgress({tools=[],target}:{tools?:readonly Operation[];target:string}){
  const [start]=useProgressState(()=>Date.now())
  const [seconds,tick]=useProgressState(0)
  const [activity,setActivity]=useProgressState<number>()
  const [requested,setRequested]=useProgressState(false)
  useProgressEffect(()=>{
    const timer=window.setInterval(()=>tick(Math.floor((Date.now()-start)/1000)),1000)
    const update=(event:Event)=>{
      const elapsed=Math.max(0,Math.floor((Date.now()-start)/1000))
      setActivity(previous=>previous??elapsed)
      if((event as CustomEvent<string>).detail==='tool-call')setRequested(true)
    }
    window.addEventListener('zx-progress',update)
    return ()=>{
      window.clearInterval(timer)
      window.removeEventListener('zx-progress',update)
    }
  },[start])
  const active=tools.findLast(item=>item.running)
  const label=active?.summary || (tools.length?'整理操作结果':requested?'准备执行操作':activity!==undefined?'智询正在处理':'等待模型响应')
  return <details className="zx-progress">
    <summary><span>{label}</span>{seconds>0&&<time>{seconds} 秒</time>}</summary>
    <ol>
      <li>已提交到智询 · {target}</li>
      {activity!==undefined&&<li>已收到服务响应 · {activity===0?'不足 1':activity} 秒</li>}
      {requested&&!tools.length&&<li>已收到操作请求</li>}
      {tools.map((item,i)=><li key={i}>{item.running?'进行中':item.isError?'未完成':'已执行'} · {item.summary}</li>)}
      {!active&&!requested&&!tools.length&&<li aria-current="step">{activity===undefined?'正在等待服务返回数据':'正在等待正文或文件操作'}</li>}
    </ol>
    {seconds>=30&&!tools.length&&<small>等待时间较长，可以继续等待或点击停止。</small>}
  </details>
}
