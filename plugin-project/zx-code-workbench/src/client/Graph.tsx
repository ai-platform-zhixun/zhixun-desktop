import {useEffect, useId, useMemo, useRef, useState} from 'react'
import {DirectedGraph} from 'graphology'
import {Sigma} from 'sigma'
import type {CallGraph, CodeSymbol} from '../shared/contracts.ts'

type Point = {x:number;y:number}
const lines=['#1e4658','#25345c','#492b46','#4c3c2d','#184741','#362f55','#233f60']
const palette=['#38c6df','#7997ff','#ef75a4','#efb059','#40c695','#a788f2','#60baff']
const origin={x:0,y:0}
function layout(graph:CallGraph, context:CallGraph, width:number,height:number){
  const ranks=new Map([[graph.focusUid,0]])
  const queue=[graph.focusUid]
  for(let i=0;i<queue.length;i++){
    const uid=queue[i],rank=ranks.get(uid)!
    for(const {sourceUid:a,targetUid:b} of graph.edges){
      const id=a===uid?b:b===uid?a:null
      if(!id || ranks.has(id))continue
      ranks.set(id,rank===0?(a===uid?1:-1):rank+Math.sign(rank))
      queue.push(id)
    }
  }
  const foreground=new Map<number,CodeSymbol[]>(),groups=new Map<string,CodeSymbol[]>()
  const positions=new Map<string,Point>()
  const network=new DirectedGraph()
  for(const node of context.nodes){
    const rank=ranks.get(node.uid)
    if(rank!==undefined){
      if(!foreground.has(rank))foreground.set(rank,[])
      foreground.get(rank)!.push(node)
    }else{
      if(!groups.has(node.relativePath))groups.set(node.relativePath,[])
      groups.get(node.relativePath)!.push(node)
    }
  }
  const vertical=width<530
  const sizes=[...foreground.keys()]
  const span=Math.max(...sizes)-Math.min(...sizes)
  const shift=(Math.max(...sizes)+Math.min(...sizes))/2
  for(const [rank,nodes] of foreground){
    nodes.forEach((node,i)=>{
      const size=Math.max(1,nodes.length)
      const across=(rank-shift)/Math.max(2,span)
      const along=(i-(size-1)/2)*Math.min(76,(vertical?width-64:height-122)/size)
      const x=width/2+(vertical?along:across*(width-255))
      const y=height/2-6+(vertical?across*(height-160):along)
      positions.set(node.uid,{x,y})
      network.addNode(node.uid,{x,y:-y,size:1,color:'#f1fbff'})
    })
  }
  let g=0
  for(const nodes of groups.values()){
    const a=g*2.39996,r=.32+.62*Math.sqrt((g+.5)/groups.size)
    const color=palette[g%palette.length],tint=lines[g%lines.length]
    nodes.forEach((node,i)=>{
      const t=i*2.39996+g
      const radius=Math.sqrt(i)*Math.min(12,Math.max(4,height*.18/Math.sqrt(nodes.length)))
      const x=width*.5+Math.cos(a)*width*.48*r+radius*Math.cos(t)
      const y=height*.5+Math.sin(a)*height*.46*r+radius*Math.sin(t)
      positions.set(node.uid,{x,y})
      network.addNode(node.uid,{x,y:-y,size:2,color,tint})
    })
    g++
  }
  for(const {sourceUid:a,targetUid:b} of context.edges){
    if(a===b||network.hasEdge(a,b))continue
    const color=network.getNodeAttribute(a,'tint')??'#224255'
    network.addEdge(a,b,{size:.55,color})
  }
  network.forEachNode(id=>network.setNodeAttribute(id,'size',Math.min(6,1.75+Math.sqrt(network.degree(id))*.58)))
  return {network,positions,ranks}
}

// WebGL and the software renderer share pixel coordinates with the keyboard-accessible path.
function Layer({network,width,height}:{network:DirectedGraph;width:number;height:number}){
  const area=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const container=area.current!
    if(!width||!height)return
    let renderer:Sigma|undefined
    try{
      if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL2')
      const half=Math.min(width,height)/2
      renderer=new Sigma(network,container,{renderLabels:false,stagePadding:0,enableCameraPanning:false,enableCameraZooming:false})
      renderer.setCustomBBox({x:[width/2-half,width/2+half],y:[-height/2-half,-height/2+half]})
      renderer.refresh()
      container.dataset.renderer='sigma'
    }catch{
      renderer?.kill()
      renderer=undefined
      const canvas=document.createElement('canvas')
      container.replaceChildren(canvas)
      container.dataset.renderer='canvas'
      const ratio=window.devicePixelRatio||1
      canvas.width=width*ratio
      canvas.height=height*ratio
      canvas.style.cssText='width:100%;height:100%'
      const ctx=canvas.getContext('2d')!
      ctx.scale(ratio,ratio)
      network.forEachEdge((_,e,a,b,p,q)=>{
        ctx.beginPath();ctx.moveTo(p.x,-p.y);ctx.lineTo(q.x,-q.y)
        ctx.strokeStyle=e.color;ctx.lineWidth=.7;ctx.stroke()
      })
      network.forEachNode((_,n)=>{
        ctx.beginPath();ctx.arc(n.x,-n.y,n.size,0,Math.PI*2)
        ctx.fillStyle=n.color;ctx.fill()
      })
    }
    return ()=>{renderer?.kill();container.replaceChildren()}
  },[network,width,height])
  return <div className="ck-layer" ref={area}/>
}

export function Graph({graph,background,path=[],onFocus}:{graph:CallGraph;background:CallGraph;path?:string[];onFocus(uid:string):void}){
  const [zoom,scale]=useState(100),[offset,pan]=useState(origin)
  const [wide,expand]=useState(false),[local,limit]=useState(false)
  const [query,search]=useState(''),[hover,point]=useState<CodeSymbol>()
  const [size,resize]=useState({width:0,height:0})
  const view=useRef<HTMLDivElement>(null),drag=useRef<Point>()
  const marker=useId().replace(/:/g,'')
  const context=local?graph:background
  const {positions,network}=useMemo(()=>layout(graph,context,size.width,size.height),[graph,context,size])
  const selected=new Set(path)
  const hits=query.trim()?context.nodes.filter(n=>(n.name+' '+n.relativePath).toLowerCase().includes(query.trim().toLowerCase())).slice(0,6):[]
  function reset(){pan(origin);scale(100)}
  useEffect(()=>{
    const watch=new ResizeObserver(([entry])=>resize({width:entry.contentRect.width,height:entry.contentRect.height}))
    watch.observe(view.current!)
    return ()=>watch.disconnect()
  },[])
  useEffect(()=>{
    function close(e:KeyboardEvent){if(e.key==='Escape'){expand(false);search('')}}
    document.addEventListener('keydown',close)
    return ()=>document.removeEventListener('keydown',close)
  },[])
  function nearest(e:React.PointerEvent){
    const bounds=view.current!.getBoundingClientRect()
    const x=(e.clientX-bounds.left-offset.x-size.width/2)*100/zoom+size.width/2
    const y=(e.clientY-bounds.top-offset.y-size.height/2)*100/zoom+size.height/2
    let best=9*100/zoom,found:CodeSymbol|undefined
    for(const n of context.nodes){
      const p=positions.get(n.uid)!
      const d=Math.hypot(p.x-x,p.y-y)
      if(d<best){best=d;found=n}
    }
    return found
  }
  return <div className={'ck-graph'+(wide?' ck-expanded':'')}>
    <div className="ck-map-scroll" ref={view} onPointerDown={e=>{
      if(e.button!==0||(e.target as Element).closest('button,input,summary,details'))return
      drag.current={x:e.clientX-offset.x,y:e.clientY-offset.y}
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={e=>{
      if(!drag.current){point(nearest(e));return}
      pan({x:e.clientX-drag.current.x,y:e.clientY-drag.current.y})
    }} onPointerUp={e=>{
      if(!drag.current)return
      const hit=nearest(e)
      if(hit && e.currentTarget.dataset.moved!=='yes')onFocus(hit.uid)
      drag.current=undefined
    }} onPointerDownCapture={e=>{e.currentTarget.dataset.moved='no'}}
      onPointerMoveCapture={e=>{if(drag.current && e.buttons)e.currentTarget.dataset.moved='yes'}}
      onLostPointerCapture={()=>{drag.current=undefined}} onPointerLeave={()=>point(undefined)}>
      <div className="ck-map" style={{transform:'translate('+offset.x+'px,'+offset.y+'px) scale('+zoom/100+')'}}>
        <Layer network={network} {...size}/>
        <svg aria-hidden="true" width="100%" height="100%">
          <defs><marker id={marker} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="#bdfaff"/></marker></defs>
          {graph.edges.map(({sourceUid:a,targetUid:b})=>{
            const p=positions.get(a),q=positions.get(b)
            if(!p||!q)return null
            const angle=Math.atan2(q.y-p.y,q.x-p.x)
            const hit=selected.has(a)&&path[path.indexOf(a)+1]===b
            return <path key={JSON.stringify([a,b])} d={a===b?'M'+p.x+' '+p.y+'c-38 -42 38 -42 0 0':'M'+p.x+' '+p.y+'L'+(q.x-12*Math.cos(angle))+' '+(q.y-12*Math.sin(angle))}
              stroke={hit?'#ffe599':'#80edff'} strokeWidth={hit?3:1.8} opacity={path.length&&!hit ? .27 : .96} fill="none" markerEnd={'url(#'+marker+')'}/>
          })}
        </svg>
        {graph.nodes.map(n=>{
          const p=positions.get(n.uid)
          if(!p)return null
          const focus=n.uid===graph.focusUid
          const labeled=focus||((selected.has(n.uid)||graph.nodes.length<=Math.min(16,Math.ceil(size.height/45)*2))
            && !graph.nodes.some(other=>{
              const q=positions.get(other.uid)
              return q && other.uid!==n.uid && (other.uid===graph.focusUid || other.uid<n.uid) &&
                Math.abs(q.x-p.x)<Math.min(190,size.width*.22) && Math.abs(q.y-p.y)<44
            }))
          return <button type="button" key={n.uid} aria-current={focus} aria-label={n.name} data-path={selected.has(n.uid)}
            title={n.name+' · '+n.relativePath+':'+n.startLine}
            style={{left:p.x,top:p.y}} onClick={()=>onFocus(n.uid)}
            onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))pan({x:(size.width/2-p.x)*zoom/100,y:(size.height/2-p.y)*zoom/100})}}>
            <span hidden={!labeled}>{n.name}</span></button>
        })}
      </div>
      <div className="ck-find">
        <input aria-label="图内定位" placeholder="定位文件或符号" value={query} onChange={e=>search(e.target.value)}/>
        {query&&<div>{hits.length?hits.map(n=><button key={n.uid} title={n.relativePath} onClick={()=>{search('');onFocus(n.uid)}}>{n.name} · {n.relativePath.split('/').pop()}:{n.startLine}</button>):'图中无匹配，请用项目检索'}</div>}
      </div>
      <div className="ck-mode">
        <button onClick={()=>{limit(!local);reset()}}>{local?'全景':'局部'}</button>
        <button aria-label={wide?'还原画布':'扩大画布'} onClick={()=>{expand(!wide);reset()}}>{wide?'还原':'放大'}</button>
      </div>
      <div className="ck-zoom">
        <button aria-label="放大图谱" disabled={zoom>=300} onClick={()=>scale(zoom+20)}>＋</button>
        <button aria-label="重置图谱比例" onClick={reset}>{zoom}%</button>
        <button aria-label="缩小图谱" disabled={zoom<=40} onClick={()=>scale(zoom-20)}>−</button>
      </div>
      <div className="ck-key">{hover?hover.name+' · '+hover.relativePath+':'+hover.startLine:
        context.nodes.length+' 个符号 · '+context.edges.length+' 条调用 · '+(context.truncated?'局部采样 · ':'')+'同色为同文件分组，亮线指向被调用方'}</div>
    </div>
  </div>
}
