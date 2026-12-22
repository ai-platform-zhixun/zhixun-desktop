export function makeIndex({nodes,links,review,references}){
  const incoming=new Map(),outgoing=new Map(),usage=new Map(),sites=new Map()
  const add=(map,k,value)=>{if(!map.has(k)) map.set(k,new Set());map.get(k).add(value)}
  for(const [a,b] of links){
    if(!nodes[a]||!nodes[b]) throw Error('缺少调用端点')
    add(incoming,b,a);add(outgoing,a,b)
  }
  for(const [a,b,type] of references) add(usage,b,{id:a,type})
  for(const [name,path,line,targets] of review) if(!targets.length) add(sites,name,{path,line})
  const symbols=nodes.map((s,id)=>({...s,id}))
  const names=symbols.map(n=>n.name.toLowerCase())
  const files=symbols.map(n=>n.path.toLowerCase())
  const byFile=new Map()
  for(const n of symbols) if(incoming.has(n.id)||outgoing.has(n.id))add(byFile,n.path,n.id)
  function search(raw) {
    const q=raw.trim().toLowerCase()
    if(!q) return []
    const found=[[],[],[],[]]
    for(let i=0;i<names.length;i++){
      const k=names[i]===q?0:names[i].startsWith(q)?1:names[i].includes(q)?2:files[i].includes(q)?3:-1
      if(k>=0&&found[k].length<60) found[k].push(symbols[i])
    }
    return found.flat().slice(0,60)
  }
  function inspect(id,limit) {
    const focus=symbols[id]
    if(!focus||![0,1,2,3].includes(limit)) throw Error('检查符号与层数')
    const up=new Map([[id,0]])
    const upstream=[]
    const queue=[id]
    for(let i=0;i<queue.length;i++){
      const parent=queue[i], depth=up.get(parent)+1
      if(limit&&depth>limit) continue
      for(const next of incoming.get(parent)??[]){
        if(up.has(next)) continue
        up.set(next,depth); queue.push(next)
        upstream.push({...symbols[next],parent,depth})
      }
    }
    const down=new Set(outgoing.get(id)??[])
    const downstream=[...down].map(i=>symbols[i])
    const refs=Array.from(usage.get(id)??[],v=>({...symbols[v.id],type:v.type}))
    const seen=new Set()
    const unresolved=Array.from(sites.get(focus.name)??[]).filter(s=>{
      const key=JSON.stringify([s.path,s.line])
      if(seen.has(key))return false
      seen.add(key);return true
    })
    // The canvas budget never participates in the impact traversal.
    const picked=new Set([id])
    const take=i=>{if(picked.size<750)picked.add(i)}
    for(const i of down) if(picked.size<50) take(i)
    for(const i of queue) take(i)
    for(const i of down) take(i)
    const highlighted=picked.size
    for(const i of [...picked]){
      if(picked.size>=750) break
      for(const j of byFile.get(symbols[i].path)??[]) take(j)
    }
    for(const i of picked){
      if(picked.size>=750) break
      for(const j of incoming.get(i)??[]) take(j)
      for(const j of outgoing.get(i)??[]) take(j)
    }
    const edges=[],keys=new Set()
    function edge(a,b,role){
      const k=a+':'+b
      if(a===b||keys.has(k)||!picked.has(a)||!picked.has(b)||edges.length>=1800)return
      keys.add(k);edges.push([a,b,role])
    }
    for(const {id:a,parent} of upstream) edge(a,parent,'up')
    for(const j of down) edge(id,j,'down')
    for(const i of picked) for(const j of outgoing.get(i)??[]) edge(i,j,'context')
    const view={nodes:[...picked].map(i=>({...symbols[i],role:i===id?'focus':up.has(i)?'up':down.has(i)?'down':'context',depth:up.get(i)})),edges,
      clipped:new Set([...queue,...down]).size>highlighted||edges.length>=1800}
    return {focus,upstream,downstream,review:unresolved,refs,view}
  }
  return {inspect,search}
}
