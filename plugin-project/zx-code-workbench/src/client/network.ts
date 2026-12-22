import type {CallGraph,CodeSymbol} from '../shared/contracts.ts'

export const layouts={force:'力导向图',sequence:'顺序布局',radial:'径向布局'} as const
export type Mode=keyof typeof layouts
export const types=['File','Function','Defines','Calls'] as const
export type Filter=typeof types[number]
type Node=CodeSymbol & {type:'File'|'Function'}
type Link={a:number;b:number;type:'Defines'|'Calls'}
export type Network={nodes:Node[];edges:Link[]}

// Definitions are containment metadata, never additional CALLS edges.
export function networkOf(graph:CallGraph,hidden:Filter[]):Network{
  const nodes:Node[]=[],edges:Link[]=[]
  const ids=new Map<string,number>()
  function add(node:Node){
    if(hidden.includes(node.type)||ids.has(node.uid))return
    ids.set(node.uid,nodes.length)
    nodes.push(node)
  }
  function connect(from:string,to:string,type:Link['type']){
    const a=ids.get(from),b=ids.get(to)
    if(a!==undefined&&b!==undefined&&!hidden.includes(type))edges.push({a,b,type})
  }
  for(const n of graph.nodes){
    const name=n.relativePath.split('/').at(-1)!
    const uid=n.relativePath+'#'+name
    add({...n,uid,name,type:'File',startLine:1})
    if(n.uid!==uid){
      add({...n,type:'Function'})
      connect(uid,n.uid,'Defines')
    }
  }
  for(const e of graph.edges)connect(e.sourceUid,e.targetUid,'Calls')
  return {nodes,edges}
}

export function runQuery(net:Network,query:string) {
  const match=/^\s*MATCH\s*\(n(?::(File|Function))?\)\s+RETURN\s+n(?:\.name(?:\s*,\s*n\.filePath)?)?(?:\s+LIMIT\s+(\d{1,3}))?\s*;?\s*$/i.exec(query)
  if(!match)throw Error('只支持示例中的只读 MATCH 查询。')
  return net.nodes.filter(node=>!match[1]||node.type.toLowerCase()===match[1].toLowerCase()).slice(0,Number(match[2]??20))
}

type Point={x:number;y:number}
export function layoutEngine(net:Network,mode:Mode){
  const n=net.nodes.length
  const files=net.nodes.filter(s=>s.type==='File')
  const order=new Map(files.map((s,i)=>[s.relativePath,i]))
  const phi=Math.PI*(3-Math.sqrt(5))
  const degrees=new Float64Array(n)
  for(const {a,b} of net.edges){degrees[a]++;degrees[b]++}
  const points=net.nodes.map((node,i)=>{
    const phase=i*phi
    const file=order.get(node.relativePath)??i
    const branch=file*phi
    const depth=Math.sqrt((file+1)/Math.max(1,files.length||n))*Math.sqrt(n)*16
    if(mode==='sequence')return {x:node.startLine%2+i%Math.ceil(Math.sqrt(n))*38,y:Math.floor(i/Math.ceil(Math.sqrt(n)))*36}
    if(mode==='radial'){
      const angle=2*Math.PI*i/n, radius=node.type==='File'?68:100
      return {x:radius*Math.cos(angle),y:radius*Math.sin(angle)}
    }
    return {x:depth*Math.cos(branch)+30*Math.cos(phase),y:depth*Math.sin(branch)+30*Math.sin(phase)}
  })
  let tick=0
  function step(){
    if(mode!=='force')return
    // A spatial grid bounds the neighbour work on the large desktop sample.
    const buckets=new Map<number,number[]>()
    const key=(p:Point)=>Math.floor(p.x/75)+4096*Math.floor(p.y/75)
    points.forEach((p,i)=>{
      const k=key(p),group=buckets.get(k)
      if(group)group.push(i);else buckets.set(k,[i])
    })
    const dx=new Float64Array(n),dy=new Float64Array(n)
    function push(i:number,j:number,x:number,y:number,k:number){
      dx[i]+=x*k;dy[i]+=y*k;dx[j]-=x*k;dy[j]-=y*k
    }
    points.forEach((p,i)=>{
      const k=key(p)
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
        const group=buckets.get(k+x+y*4096)
        if(!group)continue
        for(const j of group){
          if(j<=i)continue
          const u=p.x-points[j].x,v=p.y-points[j].y,d=u*u+v*v
          if(d<5625)push(i,j,u,v,146/(d+12)*(1-d/5625))
        }
      }
    })
    for(const {a,b,type} of net.edges){
      const x=points[b].x-points[a].x,y=points[b].y-points[a].y
      const d=Math.sqrt(x*x+y*y)||1
      push(a,b,x,y,(1-(type==='Defines'?34:52)/d)*(type==='Defines'?.063:.033)/Math.max(1,Math.sqrt(Math.max(degrees[a],degrees[b]))*.45))
    }
    const cool=Math.max(.12,1-tick++/140)
    points.forEach((p,i)=>{
      p.x+=Math.max(-12,Math.min(12,dx[i]-p.x*.005))*cool
      p.y+=Math.max(-12,Math.min(12,dy[i]-p.y*.005))*cool
    })
  }
  function positions(w:number,h:number){
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
    const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys)
    const scale=Math.max(0,Math.min((w-56)/(r-l||1),(h-82)/(b-t||1)))
    return points.map(p=>({x:w/2+(p.x-(l+r)/2)*scale,y:h/2+(p.y-(t+b)/2)*scale}))
  }
  return {step,positions,degrees}
}
