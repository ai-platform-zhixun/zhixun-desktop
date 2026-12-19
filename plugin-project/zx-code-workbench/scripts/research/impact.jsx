import React,{useState,useEffect,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {DirectedGraph} from 'graphology'
import Sigma from 'sigma'
import {Network,Search,ArrowLeft,Plus,Minus,Scan,Sun,Moon,Download,ChevronRight,ArrowUpRight,Maximize2,Minimize2} from 'lucide-react'

const {data,worker,license}=window.PILOT
const nameOf=path=>path.split('/').at(-1)
const palette=['#39c7ce','#748cec','#db7599','#ffc16b','#58c99f','#967adc','#6fbff4']
function layout(view,context) {
  const graph=new DirectedGraph()
  const groups=new Map()
  const nodes=view.nodes.filter(n=>context||n.role!=='context')
  for(const n of nodes){
    const key=n.role==='context'?n.path:n.role==='focus'?'focus':n.role==='down'?'down':'up'+n.depth
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(n)
  }
  const families=[...groups.keys()].filter(k=>groups.get(k)[0].role==='context')
  const layers=Math.max(1,...nodes.filter(n=>n.role==='up').map(n=>n.depth))
  for(const [key,items] of groups){
    const g=families.indexOf(key)
    const angle=g*2.4
    const spread=0.34+Math.sqrt((g+1)/families.length)*0.58
    const size=Math.min(0.27,0.048*Math.sqrt(items.length))
    items.forEach((n,i)=>{
      const r=size*Math.sqrt(i/items.length)
      const center=n.role==='focus',back=n.role==='context',down=n.role==='down'
      const crowded=items.length>14||layers>8
      const band=down?0.72:0.22-1.02*n.depth/layers
      const x=back?Math.cos(angle)*spread+r*Math.cos(i*2.4):center?0.22:band+(crowded?.16*Math.cos(i*2.4):0)
      const y=back?Math.sin(angle)*spread*0.75+r*Math.sin(i*2.4):center?0:crowded?.59*Math.sin(i*2.4+(n.depth??1)*.4):Math.min(1.1/items.length,.23)*((items.length-1)/2-i)
      const color=back?palette[g%palette.length]:center?'#ffffff':down?'#bda1ff':n.depth===1?'#5df4ee':'#72acff'
      graph.addNode(String(n.id),{x,y,size:back?2.3:center?10:crowded?3:n.depth===1?6:5,color,label:back?null:n.name,forceLabel:center||(!back&&!crowded&&items.length<9),zIndex:back?0:center?4:2})
    })
  }
  view.edges.forEach(([a,b,role])=>{
    if(!graph.hasNode(String(a))||!graph.hasNode(String(b)))return
    const strong=role!=='context'
    if(!strong) graph.addEdge(String(a),String(b),{type:'line',size:.55,color:'#233c54',zIndex:0})
  })
  return graph
}
function MapView({view,choose,context,path}){
  const area=useRef(),renderer=useRef(),selection=useRef([])
  selection.current=path.map(n=>n.id)
  useEffect(()=>{renderer.current?.scheduleRender()},[path])
  const [hover,point]=useState(null),[failed,error]=useState(false)
  const graph=useMemo(()=>layout(view,context),[view,context])
  useEffect(()=>{
    const container=area.current
    const index=new Map(view.nodes.map(n=>[String(n.id),n]))
    point(null)
    try{
      const sigma=new Sigma(graph,container,{
        labelFont:'Consolas, Microsoft YaHei, sans-serif',labelSize:12,labelWeight:'500',labelColor:{color:'#f0f7ff'},
        zIndex:true,defaultEdgeType:'line',minCameraRatio:.025,maxCameraRatio:5,stagePadding:54,
        defaultDrawNodeLabel:(ctx,n)=>{
          if(!n.label)return
          ctx.font='600 12px Consolas, monospace'
          const text=n.label.length>24?n.label.slice(0,23)+'…':n.label
          const w=ctx.measureText(text).width+12,y=n.y+n.size+4
          const x=Math.max(1,Math.min(container.clientWidth-w-1,n.x-w/2))
          ctx.fillStyle=n.color==='#ffffff'?'#d5f9ff':'#132740ee'
          ctx.beginPath();ctx.roundRect(x,y,w,20,4);ctx.fill()
          ctx.fillStyle=n.color==='#ffffff'?'#092040':'#eff9ff';ctx.textAlign='left';ctx.fillText(text,x+6,y+14)
        }
      })
      renderer.current=sigma
      // Draw only the emphasized paths in front of the dense WebGL edge layer.
      const layer=document.createElement('canvas')
      layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
      container.insertBefore(layer,container.querySelector('canvas.sigma-nodes'))
      const pen=layer.getContext('2d')
      const relations=view.edges.filter(e=>e[2]!=='context')
      function arrows(){
        const ratio=window.devicePixelRatio||1
        const w=Math.floor(container.clientWidth*ratio),h=Math.floor(container.clientHeight*ratio)
        if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
        pen.setTransform(ratio,0,0,ratio,0,0)
        pen.clearRect(0,0,w,h)
        const selected=new Set(selection.current)
        for(const [a,b,role] of relations){
          const from=graph.getNodeAttributes(String(a)),to=graph.getNodeAttributes(String(b))
          const p=sigma.graphToViewport(from),q=sigma.graphToViewport(to)
          const angle=Math.atan2(q.y-p.y,q.x-p.x)
          const length=Math.hypot(q.y-p.y,q.x-p.x)-sigma.scaleSize(to.size)-1
          if(length<8)continue
          const strong=selected.has(a)&&selected.has(b)
          pen.save();pen.translate(p.x,p.y);pen.rotate(angle)
          pen.globalAlpha=strong?1:selected.size>1?.35:.93
          pen.strokeStyle=pen.fillStyle=strong?'#fff09e':role==='up'?'#59e1ed':'#b59af9'
          pen.lineWidth=strong?3.6:1.8
          pen.beginPath();pen.moveTo(0,0);pen.lineTo(length-7,0);pen.stroke()
          pen.beginPath();pen.moveTo(length,0);pen.lineTo(length-9,-4);pen.lineTo(length-9,4);pen.fill()
          pen.restore()
        }
      }
      sigma.on('afterRender',arrows)
      arrows()
      sigma.on('clickNode',({node})=>choose(Number(node)))
      sigma.on('enterNode',({node})=>point(index.get(node)))
      sigma.on('leaveNode',()=>point(null))
      return ()=>{sigma.off('afterRender',arrows);layer.remove();sigma.kill();renderer.current=null}
    }catch(e){console.error(e);renderer.current?.kill();renderer.current=null;error(true)}
  },[graph])
  return <div className="map">
    <div className="sigma" ref={area}/>
    {failed&&<p className="fallback">当前浏览器无法启动 WebGL，请使用左侧影响清单和路径定位。</p>}
    <div className="key"><span>直接调用方</span><span>间接调用方</span><span>下游依赖</span></div>
    <div className="zoom">{[[Plus,'放大','animatedZoom'],[Minus,'缩小','animatedUnzoom'],[Scan,'复位','animatedReset']].map(([Icon,label,cmd])=><button key={cmd} aria-label={label} onClick={()=>renderer.current?.getCamera()[cmd]()}><Icon/></button>)}</div>
    <div className="mapinfo">{hover?hover.name+' · '+hover.path+':'+hover.line:graph.order+' 个可见节点 · '+(graph.size+view.edges.filter(e=>e[2]!=='context').length)+' 条关系 · 箭头指向被调用方'+(view.clipped?' · 画布已限量，请查看清单':'')}</div>
  </div>
}
function Panel({project}){
  const meta=data[project], w=useRef(null)
  const [info,show]=useState(),[message,report]=useState('正在读取本地索引'),[q,edit]=useState(''),[hits,suggest]=useState([])
  const [depth,setDepth]=useState(3),[context,background]=useState(true),[history,trail]=useState([])
  const [tab,switchTab]=useState('upstream'),[active,select]=useState(),[limit,more]=useState(40)
  const [wide,expand]=useState(false)
  const input=useRef()
  useEffect(()=>{
    const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}))
    const service=new Worker(url)
    w.current=service
    service.onerror=()=>report('无法打开本机索引')
    service.onmessage=({data})=>{
      if(data.error)report(data.error)
      if(data.result){show(data.result);select(null);more(40)}
      if(data.hits&&input.current?.value===data.query)suggest(data.hits)
    }
    service.postMessage({init:meta.init})
    return ()=>{service.terminate();URL.revokeObjectURL(url)}
  },[])
  function focus(id,d=depth,back=false) {
    if(back)trail(h=>h.slice(0,-1))
    else if(info&&info.focus.id!==id)trail(h=>[...h.slice(-48),info.focus.id])
    edit('');suggest([]);switchTab('upstream')
    w.current.postMessage({id,depth:d})
  }
  if(!info)return <p className="wait">{message}</p>
  const {focus:f,upstream,downstream,refs,review,view}=info
  const direct=upstream.filter(s=>s.depth===1).length
  const count=new Set(upstream.map(s=>s.path)).size
  const path=[]
  if(active?.parent!=null){
    const chain=new Map(upstream.map(s=>[s.id,s]))
    for(let n=active;n;n=chain.get(n.parent))path.push(n)
    path.push(f)
  }else if(active?.type)path.push(active,f)
  else if(active&&active.id!==undefined)path.push(f,active)
  else path.push(f)
  function download(){
    const body=JSON.stringify({project:'zhixun-'+project,snapshot:meta.manifest,engine:'CodeGraph 1.6.7',depth:depth||'all',focus:f,upstream,downstream,refs,unresolvedByName:review},null,2)
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'application/json'}));a.download='impact-'+project+'-'+f.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  return <div className={wide?'panel wide':'panel'}>
    <aside>
      <div className="find"><Search/><input ref={input} placeholder="定位函数、类或文件" value={q} aria-label="定位符号"
         onChange={e=>{const query=e.target.value;edit(query);suggest([]);w.current.postMessage({query})}}
         onKeyDown={e=>{if(e.key==='Enter'&&hits.length)focus(hits[0].id);if(e.key==='Escape')edit('')}}/>
         {q&&<div className="matches">{hits.length?hits.map(n=><button key={n.id} onClick={()=>focus(n.id)}><b>{n.name}</b><small>{n.path}:{n.line}</small></button>):<p>未找到匹配项</p>}</div>}
      </div>
      <div className="summary"><strong>{upstream.length}</strong> 个上游符号，涉及 <b>{count}</b> 个文件
      <p>{direct} 个直接调用 · {upstream.length-direct} 个间接调用</p></div>
      {review.length>0&&<button className="notice" onClick={()=>{switchTab('review');more(40);select(null)}}>有 {review.length} 处同名调用未解析，需核对目标 <ChevronRight/></button>}
      <nav>{[['upstream','上游'],['downstream','下游'],['refs','引用'],['review','待复核']].map(([key,title])=><button key={key} aria-pressed={tab===key} onClick={()=>{switchTab(key);more(40);select(null)}}>{title} {info[key].length}</button>)}</nav>
      <div className="results" key={tab+f.id}>
        {info[tab].slice(0,limit).map((n,i)=><button key={i} aria-pressed={active===n} onClick={()=>select(n)}>
          <span>{n.depth?n.depth+' 层':n.type==='imports'?'导入':n.type?'引用':n.id===undefined?'复核':'依赖'}</span>
          <div><b>{n.name??f.name}</b><small>{nameOf(n.path)}:{n.line}</small></div><ChevronRight/>
        </button>)}
        {!info[tab].length&&<p>没有解析到对应关系。动态调用和间接分派仍需结合源码核对。</p>}
        {info[tab].length>limit&&<button onClick={()=>more(limit+60)}>显示更多</button>}
      </div>
      <button className="export" onClick={download}><Download/>导出本次分析 JSON</button>
    </aside>
    <article>
      <div className="tools"><button aria-label="上个焦点" disabled={!history.length} onClick={()=>focus(history.at(-1),depth,true)}><ArrowLeft/></button>
      <div><b>{f.name}</b><small>{f.path}:{f.line}</small></div>
      <select aria-label="追溯深度" value={depth} onChange={e=>{const d=Number(e.target.value);setDepth(d);focus(f.id,d)}}>{[1,2,3,0].map(n=><option key={n} value={n}>{n?'上游 '+n+' 层':'全部上游'}</option>)}</select>
      <button aria-pressed={context} onClick={()=>background(!context)}>文件背景</button>
      <button aria-label="切换大图" onClick={()=>expand(!wide)}>{wide?<Minimize2/>:<Maximize2/>}</button></div>
      <MapView key={f.id+'-'+depth} view={view} choose={focus} context={context} path={path}/>
      <footer><div className="path">{path.map((n,i)=><React.Fragment key={n.id}>{i>0&&<ChevronRight/>}<button onClick={()=>focus(n.id)}>{n.name}</button></React.Fragment>)}</div>
      <div className="location">{active?(active.id===undefined?'同名调用，目标待核对 · ':'')+active.path+':'+active.line:'点击图中节点切换焦点，选择左侧条目查看路径。背景仅显示相关文件的部分关系。'}
        {active?.id!=null&&<button onClick={()=>focus(active.id)}>以此为焦点 <ArrowUpRight/></button>}</div></footer>
    </article>
  </div>
}
function App(){
  const [project,choose]=useState('desktop'),[dark,theme]=useState(false)
  const meta=data[project]
  return <main className={dark?'dark':''}>
   <header><Network/><strong>代码影响分析</strong><select aria-label="项目" value={project} onChange={e=>choose(e.target.value)}><option value="desktop">zhixun-desktop</option><option value="server">zhixun-server</option></select>
   <small>{meta.files.toLocaleString()} 个文件 · {meta.count.toLocaleString()} 个节点 · {meta.calls.toLocaleString()} 对调用</small>
   <span>CodeGraph · {meta.manifest.slice(0,8)}　<a href="engine-comparison.html">样本引擎对照</a></span>
   <button aria-label="切换主题" onClick={()=>theme(!dark)}>{dark?<Sun/>:<Moon/>}</button></header>
   <Panel key={project} project={project}/>
   <div className="base">本地快照 · 仅展示静态分析依据，未解析到调用不代表没有影响。<button onClick={()=>document.querySelector('dialog').showModal()}>开源声明</button></div>
   <dialog><form method="dialog"><button>关闭</button></form><pre>{license.join('\n\n')}</pre></dialog>
  </main>
}
createRoot(document.querySelector('#app')).render(<App/>)
