import type {CallGraph, CodeSymbol} from '../shared/contracts.ts'
import type {Impact} from '../shared/workbench.ts'

export const views = {cluster:'星群网络', ripple:'影响涟漪', chord:'环形弦图'} as const
export type Layout = keyof typeof views
export type Point = {x:number;y:number}
const turn = 2*Math.PI
const golden = Math.PI*(3-Math.sqrt(5))

// Callers arrive in breadth-first order. Reserve the active chain before sampling peers.
export function impactSlice(focus:CodeSymbol, callers:Impact['callers'], current:string){
  const byId = new Map(callers.map(row=>[row.symbol.uid,row]))
  const selected = new Set<string>()
  for(let row=byId.get(current);row && !selected.has(row.symbol.uid);row=byId.get(row.next)){
    selected.add(row.symbol.uid)
  }
  const path = [...selected,focus.uid]
  for(const {symbol} of callers){
    if(selected.size>=119) break
    selected.add(symbol.uid)
  }
  const graph:CallGraph = {focusUid:focus.uid,nodes:[focus],edges:[],partial:false,truncated:selected.size<callers.length}
  for(const uid of selected){
    const {symbol,next}=byId.get(uid)!
    graph.nodes.push(symbol)
    graph.edges.push({sourceUid:uid,targetUid:next,type:'CALLS',evidenceUid:uid})
  }
  return {graph,path}
}

function distances(graph:CallGraph){
  const adjacent=new Map(graph.nodes.map(n=>[n.uid,[] as string[]]))
  for(const {sourceUid:a,targetUid:b} of graph.edges){
    adjacent.get(a)?.push(b)
    adjacent.get(b)?.push(a)
  }
  const depth=new Map([[graph.focusUid,0]])
  for(const [uid,d] of depth){
    for(const next of adjacent.get(uid)??[]) if(!depth.has(next))depth.set(next,d+1)
  }
  return depth
}

export function arrange(mode:Layout, graph:CallGraph, context:CallGraph, width:number, height:number){
  const center={x:width/2,y:height/2+1}
  const rx=Math.max(1,width/2-Math.min(94,width*.16)), ry=Math.max(1,height/2-83)
  const positions=new Map<string,Point>()
  const rings:Point[]=[]
  const depth=distances(graph)
  const groups=new Map<string,CodeSymbol[]>()
  for(const n of context.nodes){
    const group=groups.get(n.relativePath)??[]
    group.push(n)
    groups.set(n.relativePath,group)
  }
  const polar=(angle:number,r:number)=>({x:center.x+rx*r*Math.cos(angle),y:center.y+ry*r*Math.sin(angle)})
  if(mode==='ripple'){
    const levels=new Map<number,string[]>()
    for(const [id,d] of depth){
      const level=levels.get(d)??[]
      level.push(id)
      levels.set(d,level)
    }
    const last=Math.max(1,levels.size-1)
    for(const [d,level] of levels){
      const r=d/last
      if(d)rings.push({x:rx*r,y:ry*r})
      level.forEach((id,i)=>positions.set(id,polar(Math.PI+(d-1)*.52+turn*i/level.length,r)))
    }
  }else if(mode==='chord'){
    const ordered=[...groups.values()].flat()
    const weight=(n:CodeSymbol)=>depth.has(n.uid)?Math.max(1,context.nodes.length/35):1
    const total=ordered.reduce((sum,n)=>sum+weight(n),0)
    let arc=0
    for(const n of ordered){
      const size=weight(n)
      positions.set(n.uid,ordered.length===1?center:polar(turn*(arc+size/2)/total-Math.PI/2,depth.has(n.uid)?.84:1))
      arc+=size
    }
  }else{
    // File centres spiral outwards. The focus and its neighbours occupy the open middle.
    const important=graph.nodes.filter(n=>n.uid!==graph.focusUid)
    positions.set(graph.focusUid,center)
    important.forEach((n,i)=>{
      const r=.49+.5*Math.sqrt(i/important.length)
      positions.set(n.uid,polar(Math.PI+i*golden,r))
    })
    let group=0
    for(const members of groups.values()){
      const index=group++
      // Spread small files out to the perimeter. Keep larger neighbourhoods distinct.
      const phase=index*golden+.65
      const radius=.35+.66*Math.sqrt(index/groups.size)
      const hub=polar(phase,radius)
      const scale=Math.min(.34,.07+.026*Math.sqrt(members.length))
      members.forEach((n,i)=>{
        if(depth.has(n.uid))return
        const angle=i*golden+index, spread=Math.min(1,Math.sqrt((i+1)/members.length))
        const x=hub.x+Math.cos(angle)*spread*rx*scale
        const y=hub.y+Math.sin(angle)*spread*ry*scale*1.2
        positions.set(n.uid,{x:Math.min(width-6,Math.max(6,x)),y:Math.min(height-8,Math.max(8,y))})
      })
    }
  }
  return {positions,rings,center,depth}
}

// Use the tangent at the endpoint so the arrowhead clears the clickable node.
export function curve(a:Point,b:Point,center?:Point,clearance=12){
  const dx=b.x-a.x,dy=b.y-a.y, distance=Math.hypot(dx,dy)
  if(distance<.01){
    return {control:a,d:'M'+(a.x-6)+' '+(a.y-5)+'c-36 -43 48 -43 13 -4'}
  }
  const bend=Math.min(.25,65/distance)
  const control={x:a.x+dx/2-dy*bend,y:a.y+dy/2+dx*bend}
  if(center){
    control.x=control.x*.25+center.x*.75
    control.y=control.y*.25+center.y*.75
  }
  const scale=Math.min(.48,clearance/(Math.hypot(b.x-control.x,b.y-control.y)||1))
  const end={x:b.x+(control.x-b.x)*scale,y:b.y+(control.y-b.y)*scale}
  return {control,d:'M'+a.x+' '+a.y+' Q'+control.x+' '+control.y+' '+end.x+' '+end.y}
}

export function placeLabels(graph:CallGraph,positions:Map<string,Point>,path:string[],w:number,h:number){
  const labels=new Map<string,Point & {width:number}>()
  const nodes=new Map(graph.nodes.map(n=>[n.uid,n]))
  const order=new Set([graph.focusUid,...path,...nodes.keys()])
  const points=graph.nodes.map(n=>positions.get(n.uid)!)
  for(const uid of order){
    if(labels.size>=16)break
    const p=positions.get(uid),node=nodes.get(uid)
    if(!p||!node)continue
    const width=Math.min(Math.max(76,w*.32),196,20+node.name.replace(/[^\x00-\x7f]/g,'ww').length*7.5)
    const side=width/2+17
    for(const [dx,dy] of [[0,27],[0,-27],[-side,0],[side,0],[-side,28],[side,-28]]){
      const x=Math.max(width/2+5,Math.min(w-width/2-5,p.x+dx)), y=p.y+dy
      if(y<66||y>h-57||(x+width/2>=w-70 && y>=h-142))continue
      if(points.some(q=>Math.abs(q.x-x)<width/2+13 && Math.abs(q.y-y)<25))continue
      if([...labels.values()].some(q=>Math.abs(q.x-x)<(width+q.width)/2+4 && Math.abs(q.y-y)<26))continue
      labels.set(uid,{x,y,width})
      break
    }
  }
  return labels
}
