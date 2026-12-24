import {useEffect,useRef,useState} from 'react'
import {layoutEngine,layouts,runQuery,type Mode,type Network} from './network.ts'
import {Icon} from './Icon.tsx'

type Props={net:Network; selected?:string; path:string[]; pick:(uid:string)=>void}
type Camera={zoom:(factor:number)=>void;fit:()=>void;pause:(state:boolean)=>void}
const examples=['MATCH (n:Function) RETURN n.name, n.filePath LIMIT 10','MATCH (n:File) RETURN n.name LIMIT 20','MATCH (n) RETURN n LIMIT 50']

function Query({net,pick,close}:{net:Network;pick:Props['pick'];close:()=>void}){
  const [value,set]=useState(examples[0])
  const [query,run]=useState('')
  let results:Network['nodes']=[],error=''
  if(query)try{results=runQuery(net,query)}catch(e){error=(e as Error).message}
  return <form className="cx-console" onSubmit={e=>{e.preventDefault();run(value.trim())}}>
    <header><Icon name="terminal"/>Cypher 查询 <small>当前画布 · 只读子集</small><button type="button" aria-label="关闭查询" onClick={close}><Icon name="close"/></button></header>
    <textarea value={value} aria-label="查询语句" autoFocus maxLength={500} onChange={e=>{set(e.target.value);run('')}}
      onKeyDown={e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))run(value.trim())}}/>
    <div><select aria-label="查询示例" value="" onChange={e=>{set(e.target.value);run('')}}><option disabled value="">示例</option>
      {examples.map((q,i)=><option key={q} value={q}>{['函数和路径','文件名','所有节点'][i]}</option>)}</select>
      <button disabled={!value.trim()}><Icon name="run"/>运行 <kbd>Ctrl ↵</kbd></button></div>
    {error?<p role="alert">{error}</p>:query&&<section>{results.length} 个结果{results.map(n=>
      <button key={n.uid} type="button" onClick={()=>{pick(n.uid);close()}}>{n.name}{!/^.*return\s+n\.name\s*(limit\s+\d+)?;?$/i.test(query)&&<small>{n.relativePath}</small>}</button>)}</section>}
  </form>
}

export function MapCanvas({net,selected,path,pick}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const camera=useRef<Camera | undefined>(undefined)
  const [mode,switchTo]=useState<Mode>('force')
  const [paused,pause]=useState(false)
  const [query,showQuery]=useState(false)
  const [tips,showTips]=useState(false)
  const latest=useRef({pick,paused,selected,path})
  latest.current={pick,paused,selected,path}
  const repaint=useRef<(() => void) | undefined>(undefined)
  const route=JSON.stringify(path)
  useEffect(()=>{repaint.current?.()},[selected,route])
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext('2d')!
    const engine=layoutEngine(net,mode)
    let w=0,h=0,scale=1,x=0,y=0,frame=0,tick=0,hover=-1
    let points:{x:number;y:number}[]=[]
    let down:{x:number;y:number;left:number;top:number}|undefined
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    function schedule(){
      if(!frame)frame=requestAnimationFrame(draw)
    }
    function draw(){
      frame=0
      if(!w||!h)return
      if(mode==='force'&&!latest.current.paused&&tick<138&&!down&&hover===-1){
        for(let i=0;i<(reduced?138:3);i++){engine.step();tick++}
        if(tick<138)schedule()
      }
      const state=latest.current
      const focus=hover>=0?hover:net.nodes.findIndex(n=>n.uid===state.selected)
      const near=new Set([focus])
      const path=new Set(state.path)
      const theme=getComputedStyle(el)
      const dark=theme.getPropertyValue('--ck-scheme').trim()==='dark'
      el.dataset.graphTheme=dark?'dark':'light'
      ctx.clearRect(0,0,w,h)
      points=engine.positions(w,h).map(p=>({x:(p.x-w/2)*scale+w/2+x,y:(p.y-h/2)*scale+h/2+y}))
      ctx.lineCap='round'
      for(const {a,b,type} of net.edges){
        const p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y
        const active=focus===a||focus===b
        if(active){near.add(a);near.add(b)}
        const from=state.path.indexOf(net.nodes[a].uid)
        const onPath=from>=0&&state.path[from+1]===net.nodes[b].uid
        ctx.globalAlpha=active||onPath?1:focus>=0?.15:.9
        ctx.strokeStyle=onPath?'#00c6e8':active?(type==='Calls'?'#15bda2':'#d68cff'):type==='Calls'?'#8941f8':'#8046ff'
        ctx.lineWidth=onPath?2.4:active?1.5:.78
        ctx.beginPath()
        ctx.moveTo(p.x,p.y)
        const ax=(p.x+q.x)/2-dy*.16,ay=(p.y+q.y)/2+dx*.16
        ctx.quadraticCurveTo(ax,ay,q.x,q.y)
        ctx.stroke()
        if((active||onPath)&&type==='Calls'){
          ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.atan2(q.y-ay,q.x-ax))
          ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(-13,-4);ctx.lineTo(-13,4);ctx.fillStyle=ctx.strokeStyle;ctx.fill();ctx.restore()
        }
      }
      points.forEach((p,i)=>{
        const n=net.nodes[i],hit=focus===i||path.has(n.uid)
        const r=(n.type==='File'?5.4:3.3)*Math.min(2,Math.sqrt(scale))+(hit?2:0)
        ctx.globalAlpha=focus<0||hit||near.has(i)?1:.32
        ctx.beginPath();ctx.arc(p.x,p.y,r,0,2*Math.PI)
        ctx.fillStyle=n.type==='File'?'#3b82f6':dark?'#10bb90':'#008e76';ctx.fill()
        if(hit){ctx.strokeStyle=dark?'#fff':'#121423';ctx.lineWidth=1.6;ctx.stroke()}
      })
      ctx.globalAlpha=1
      if(focus>=0){
        const p=points[focus],label=net.nodes[focus].name
        ctx.font='12px Consolas,monospace'
        const width=Math.min(w-4,ctx.measureText(label).width+16),left=Math.max(1,Math.min(w-width-1,p.x-width/2))
        ctx.fillStyle='#10141f';ctx.strokeStyle='#10bb90'
        ctx.beginPath();ctx.roundRect(left,p.y-36,width,22,4);ctx.fill();ctx.stroke()
        ctx.fillStyle='#fff';ctx.fillText(label,left+8,p.y-21,width-16)
      }
    }
    function resize(){
      const dpr=Math.min(2,devicePixelRatio)
      w=el.clientWidth;h=el.clientHeight
      el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)
      ctx.setTransform(dpr,0,0,dpr,0,0);schedule()
    }
    function zoom(factor:number,ox=w/2,oy=h/2){
      const next=Math.min(14,Math.max(.2,scale*factor))
      x+=(ox-w/2-x)*(1-next/scale);y+=(oy-h/2-y)*(1-next/scale)
      scale=next;schedule()
    }
    function hit(e:PointerEvent){
      let best=11,index=-1
      points.forEach((p,i)=>{const d=Math.hypot(e.offsetX-p.x,e.offsetY-p.y);if(d<best){best=d;index=i}})
      return index
    }
    camera.current={zoom,fit(){x=y=0;scale=1;schedule()},pause(value){latest.current.paused=value;pause(value);schedule()}}
    repaint.current=schedule
    el.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)}
    el.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,left:x,top:y};el.setPointerCapture(e.pointerId)}
    el.onpointermove=e=>{
      if(down){x=down.left+e.clientX-down.x;y=down.top+e.clientY-down.y;schedule();return}
      const index=hit(e)
      if(index!==hover){hover=index;el.style.cursor=hover<0?'grab':'pointer';schedule()}
    }
    el.onpointerup=e=>{
      const i=hit(e)
      if(down&&i>=0&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)latest.current.pick(net.nodes[i].uid)
      down=undefined;schedule()
    }
    el.onpointerleave=el.onpointercancel=()=>{hover=-1;down=undefined;schedule()}
    const observer=new ResizeObserver(resize)
    observer.observe(el)
    const themes=new MutationObserver(schedule)
    for(let node:HTMLElement|null=el.parentElement;node;node=node.parentElement)themes.observe(node,{attributes:true,attributeFilter:['class','data-theme','data-ds-theme-source','data-ds-dark-theme']})
    const media=matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change',schedule)
    resize()
    return ()=>{
      media.removeEventListener('change',schedule)
      observer.disconnect();themes.disconnect();cancelAnimationFrame(frame)
      el.onpointerup=el.onpointerdown=el.onpointermove=el.onpointerleave=el.onpointercancel=el.onwheel=null
    }
  },[net,mode])
  return <>
    <canvas ref={canvas} className="cx-map" aria-label="代码关系图谱" data-layout={mode}/>
    {!net.nodes.length&&<p className="cx-empty">当前筛选没有节点</p>}
    <nav className="cx-layout">{(Object.keys(layouts) as Mode[]).map(m=>
      <button key={m} aria-pressed={mode===m} onClick={()=>switchTo(m)}><Icon size={14} name={m==='force'?'network':m==='sequence'?'branch':'ripple'}/>{layouts[m]}</button>)}</nav>
    <button className="cx-bulb" aria-label="图谱提示" aria-expanded={tips} onClick={()=>showTips(!tips)}><Icon name="bulb"/></button>
    {tips&&<div className="cx-tips">蓝色为文件，绿色为函数。悬停时，浅紫线表示定义，绿箭头表示调用。<br/>滚轮缩放，拖动画布，点击节点查看源码。画布为采样，修改影响查询完整索引。</div>}
    <nav className="cx-camera">
      <button aria-label="放大" onClick={()=>camera.current?.zoom(1.3)}><Icon name="zoomIn"/></button>
      <button aria-label="缩小" onClick={()=>camera.current?.zoom(1/1.3)}><Icon name="zoomOut"/></button>
      <button aria-label="适应画布" onClick={()=>camera.current?.fit()}><Icon name="expand"/></button>
      {mode==='force'&&<><hr/><button aria-label={paused?'继续布局':'暂停布局'} aria-pressed={paused} onClick={()=>camera.current?.pause(!paused)}><Icon name={paused?'run':'pause'}/></button></>}
    </nav>
    {query?<Query net={net} pick={pick} close={()=>showQuery(false)}/>:<button className="cx-query" onClick={()=>showQuery(true)}><Icon name="terminal"/>查询</button>}
  </>
}
