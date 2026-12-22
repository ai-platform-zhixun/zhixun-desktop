import {useEffect, useLayoutEffect, useId, useMemo, useRef, useState} from 'react'
import { Icon } from './Icon.tsx'
import {DirectedGraph} from 'graphology'
import {Sigma} from 'sigma'
import type {CallGraph, CodeSymbol} from '../shared/contracts.ts'
import {arrange, curve, placeLabels, views, type Point, type Layout} from './graph-layout.ts'

// Keep file groups in the same hue family across both themes.
const themes={
  light:{palette:['#008aa5','#5367dc','#d6447a','#b86b10','#08957a','#8452cc','#2682cc'],ring:'#547d91',opacity:.25},
  dark:{palette:['#38c6df','#7997ff','#ef75a4','#efb059','#40c695','#a788f2','#60baff'],ring:'#85cedf',opacity:.34},
}
type Theme=keyof typeof themes

// CSS resolves host preferences and system fallback once for all drawing layers.
function useGraphTheme(view:React.RefObject<HTMLDivElement | null>){
  const [theme,select]=useState<Theme>('light')
  useLayoutEffect(()=>{
    const element=view.current!
    const sync=()=>select(getComputedStyle(element).getPropertyValue('--ck-scheme').trim()==='dark'?'dark':'light')
    const media=window.matchMedia('(prefers-color-scheme: dark)')
    const observer=new MutationObserver(sync)
    for(let parent:HTMLElement|null=element.parentElement;parent;parent=parent.parentElement){
      observer.observe(parent,{attributes:true,attributeFilter:['class','data-theme','data-ds-dark-theme','data-ds-theme-source']})
    }
    media.addEventListener('change',sync)
    sync()
    return ()=>{observer.disconnect();media.removeEventListener('change',sync)}
  },[view])
  return theme
}
const origin={x:0,y:0}
export type GraphOptions={mode:Layout; changeMode(mode:Layout):void}

function layout(mode:Layout,graph:CallGraph,context:CallGraph,width:number,height:number){
  const {positions,rings,center,depth}=arrange(mode,graph,context,width,height)
  const hub=mode==='chord'?center:undefined
  const network=new DirectedGraph()
  const files=new Map<string,number>()
  const degree=new Map<string,number>()
  const background=[]
  const foreground=new Map<string,Set<string>>()
  for(const {sourceUid:a,targetUid:b} of graph.edges){
    const targets=foreground.get(a)??new Set()
    targets.add(b)
    foreground.set(a,targets)
  }
  for(const n of context.nodes){
    if(!files.has(n.relativePath))files.set(n.relativePath,files.size%themes.light.palette.length)
  }
  for(const {sourceUid:a,targetUid:b} of context.edges){
    degree.set(a,(degree.get(a)??0)+1)
    degree.set(b,(degree.get(b)??0)+1)
    if(foreground.get(a)?.has(b))continue
    const p=positions.get(a),q=positions.get(b)
    if(p&&q)background.push({source:a,d:curve(p,q,hub,0).d})
  }
  for(const node of context.nodes){
    const p=positions.get(node.uid)
    if(!p)continue
    const slot=files.get(node.relativePath)!
    const size=Math.min(6,1.65+Math.sqrt(degree.get(node.uid)??0)*.65)
    network.addNode(node.uid,{x:p.x,y:-p.y,size,slot,color:themes.light.palette[slot]})
  }
  return {network,positions,background,rings,center,hub,depth}
}

type Scene = ReturnType<typeof layout>

// Changing palette updates the existing renderer and keeps graph positions intact.
function Layer({scene,width,height,theme}:{scene:Scene;width:number;height:number;theme:Theme}){
  const area=useRef<HTMLDivElement>(null)
  const backdrop=useRef<HTMLCanvasElement>(null)
  const renderer=useRef<Sigma | undefined>(undefined)
  const {network}=scene
  useLayoutEffect(()=>{
    if(!width||!height)return
    const container=area.current!
    try{
      // Sigma can silently use experimental WebGL when the host disables WebGL2.
      const probe=document.createElement('canvas').getContext('webgl2')
      if(!probe)throw Error('WebGL2')
      probe.getExtension('WEBGL_lose_context')?.loseContext()
      const half=Math.min(width,height)/2
      const sigma=new Sigma(network,container,{renderLabels:false,stagePadding:0,enableCameraPanning:false,enableCameraZooming:false})
      renderer.current=sigma
      sigma.setCustomBBox({x:[width/2-half,width/2+half],y:[-height/2-half,-height/2+half]})
      container.parentElement!.dataset.renderer='sigma'
    }catch{
      renderer.current?.kill()
      renderer.current=undefined
      container.replaceChildren()
      container.parentElement!.dataset.renderer='canvas'
    }
    return ()=>{
      renderer.current?.kill()
      renderer.current=undefined
      container.replaceChildren()
    }
  },[network,width,height])

  useLayoutEffect(()=>{
    if(!width||!height)return
    const {background,rings,center}=scene
    const {palette,ring,opacity}=themes[theme]
    network.updateEachNodeAttributes((_,node)=>({...node,color:palette[node.slot]}),{attributes:['color']})
    const canvas=backdrop.current!
    const ratio=window.devicePixelRatio||1
    canvas.width=width*ratio
    canvas.height=height*ratio
    const ctx=canvas.getContext('2d')!
    ctx.scale(ratio,ratio)
    ctx.globalAlpha=opacity
    ctx.lineWidth=.9
    for(const {source,d} of background){
      ctx.strokeStyle=network.getNodeAttribute(source,'color')
      ctx.stroke(new Path2D(d))
    }
    ctx.strokeStyle=ring
    ctx.globalAlpha=.43
    ctx.setLineDash([3,5])
    for(const r of rings){
      ctx.beginPath()
      ctx.ellipse(center.x,center.y,r.x,r.y,0,0,Math.PI*2)
      ctx.stroke()
    }
    if(renderer.current){
      renderer.current.refresh()
    }else{
      ctx.globalAlpha=1
      network.forEachNode((_,n)=>{
        ctx.beginPath();ctx.arc(n.x,-n.y,n.size,0,Math.PI*2)
        ctx.fillStyle=n.color;ctx.fill()
      })
    }
  },[scene,network,width,height,theme])
  return <div className="ck-layer"><canvas ref={backdrop}/><div ref={area}/></div>
}
const emptyPath:string[]=[]
export function Graph({graph,background,path=emptyPath,onFocus,mode,changeMode,controls}:GraphOptions & {controls?:React.ReactNode;graph:CallGraph;background:CallGraph;path?:string[];onFocus(uid:string):void}){
  const [zoom,scale]=useState(100),[offset,pan]=useState(origin)
  const [wide,expand]=useState(false),[local,limit]=useState(false)
  const [query,search]=useState(''),[hover,point]=useState<CodeSymbol>()
  const [size,resize]=useState({width:0,height:0})
  const view=useRef<HTMLDivElement>(null),drag=useRef<Point | undefined>(undefined)
  const theme=useGraphTheme(view)
  const marker=useId().replace(/:/g,'')
  const context=local||mode==='ripple'?graph:background
  const scene=useMemo(()=>layout(mode,graph,context,size.width,size.height),[mode,graph,context,size])
  const {positions,hub,network}=scene
  const labels=useMemo(()=>placeLabels(graph,positions,path,size.width,size.height),[graph,positions,path,size])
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
      const p=positions.get(n.uid)
      if(!p)continue
      const d=Math.hypot(p.x-x,p.y-y)
      if(d<best){best=d;found=n}
    }
    return found
  }
  return <div className={'ck-graph'+(wide?' ck-expanded':'')}>
    <div className="ck-map-bar">
    <div className="ck-layouts" role="group" aria-label="图谱布局">
      {(Object.keys(views) as Layout[]).map(id=><button type="button" key={id}
        aria-pressed={mode===id} onClick={()=>{
          if(id!==mode){changeMode(id);reset();point(undefined)}
        }}><Icon name={id} size={15}/>{views[id]}</button>)}
    </div>
    {controls}
    </div>
    <div className="ck-map-scroll" data-layout={mode} data-graph-theme={theme} ref={view} onPointerDown={e=>{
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
        <Layer scene={scene} theme={theme} {...size}/>
        <svg aria-hidden="true" width="100%" height="100%">
          <defs>{['edge','highlight'].map(kind=><marker key={kind} id={marker+kind}
            markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6Z" fill={'var(--ck-map-'+kind+')'}/>
          </marker>)}</defs>
          {graph.edges.map(({sourceUid:a,targetUid:b})=>{
            const p=positions.get(a),q=positions.get(b)
            if(!p||!q)return null
            const {d}=curve(p,q,hub,b===graph.focusUid?14:10)
            const hit=selected.has(a)&&path[path.indexOf(a)+1]===b
            const kind=hit?'highlight':'edge'
            return <g key={JSON.stringify([a,b])} fill="none">
              {hit&&<path d={d} stroke="var(--ck-map-base)" strokeWidth={6} opacity={.88}/>}
              <path d={d} stroke={'var(--ck-map-'+kind+')'} strokeWidth={hit?3:1.8}
                opacity={path.length&&!hit ? .44 : .96} markerEnd={'url(#'+marker+kind+')'}/>
            </g>
          })}
        </svg>
        {graph.nodes.map(n=>{
          const p=positions.get(n.uid)
          if(!p)return null
          const focus=n.uid===graph.focusUid
          const label=labels.get(n.uid)
          return <button type="button" key={n.uid} aria-current={focus} aria-label={n.name} data-path={selected.has(n.uid)}
            title={n.name+' · '+n.relativePath+':'+n.startLine}
            style={{left:p.x,top:p.y,backgroundColor:focus||selected.has(n.uid)?undefined:themes[theme].palette[network.getNodeAttribute(n.uid,'slot')]}} onClick={()=>onFocus(n.uid)}
            onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))pan({x:(size.width/2-p.x)*zoom/100,y:(size.height/2-p.y)*zoom/100})}}>
            <span hidden={!label} style={label?{left:'calc(50% + '+(label.x-p.x)+'px)',top:'calc(50% + '+(label.y-p.y)+'px)',maxWidth:label.width}:undefined}>{n.name}</span></button>
        })}
      </div>
      <div className="ck-find"><Icon name="search" size={15}/>
        <input aria-label="图内定位" placeholder="定位文件或符号" value={query} onChange={e=>search(e.target.value)}/>
        {query&&<div>{hits.length?hits.map(n=><button key={n.uid} title={n.relativePath} onClick={()=>{search('');onFocus(n.uid)}}>{n.name} · {n.relativePath.split('/').pop()}:{n.startLine}</button>):'图中无匹配，请用项目检索'}</div>}
      </div>
      <div className="ck-mode">
        {mode!=='ripple'&&<button onClick={()=>{limit(!local);reset()}}>{local?'全景':'局部'}</button>}
        <button aria-label={wide?'还原画布':'扩大画布'} onClick={()=>{expand(!wide);reset()}}><Icon name={wide?'close':'expand'} size={16}/></button>
      </div>
      <div className="ck-zoom">
        <button aria-label="放大图谱" disabled={zoom>=300} onClick={()=>scale(zoom+20)}><Icon name="plus"/></button>
        <button aria-label="重置图谱比例" onClick={reset}>{zoom}%</button>
        <button aria-label="缩小图谱" disabled={zoom<=40} onClick={()=>scale(zoom-20)}><Icon name="minus"/></button>
      </div>
      <div className="ck-key">{hover?hover.name+' · '+hover.relativePath+':'+hover.startLine:
        context.nodes.length+' 个符号 · '+(scene.background.length+graph.edges.length)+' 条调用 · '+
          (context.truncated||graph.truncated?'局部采样 · ':'')+
          (mode==='ripple'?'每圈一跳，箭头指向被调用方':'按文件分色，箭头指向被调用方')}</div>
    </div>
  </div>
}
