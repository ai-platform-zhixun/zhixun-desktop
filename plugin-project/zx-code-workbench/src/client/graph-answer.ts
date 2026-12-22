import type {CallGraph, CodeSymbol} from '../shared/contracts.ts'

export function refersToNode(text:string){
  return !/[A-Za-z_$]/.test(text) && /(?:^它|谁调用它|修改它|改动它|改了它|删除它|删掉它|这个(?:节点|函数|符号|方法)|当前(?:节点|函数|符号|方法))/.test(text)
}

// Do not represent two independently retrieved definitions as a call.
export function answerChain(graph:CallGraph,path?:string[]):CodeSymbol[]{
  if(!path?.includes(graph.focusUid))return []
  const nodes=new Map(graph.nodes.map(node=>[node.uid,node]))
  if(!path.every((uid,i)=>nodes.has(uid)&&(!i||graph.edges.some(e=>e.sourceUid===path[i-1]&&e.targetUid===uid))))return []
  return path.map(uid=>nodes.get(uid)!)
}

type Evidence = {
  project:string
  generation:string
  focus:CodeSymbol
  chain:CodeSymbol[]
  checks:string[]
  pending:number
}

export function buildEvidence({project,generation,focus,chain,checks,pending}:Evidence){
  const cite=(s:CodeSymbol)=>s.name+' ('+s.relativePath+':'+s.startLine+')'
  const lines=['项目 '+project,'索引 '+generation,'当前节点 '+cite(focus),
    '待复核 '+pending+' 处。仅统计已解析的静态调用，仍需核对当前源码和运行时注册。']
  if(chain.length>1){
    const start=Math.max(0,chain.length-10)
    let route=chain.slice(start).map(cite).join(' → ')
    let cut=start>0
    while(route.length>1600 && route.includes(' → ')){
      route=route.slice(route.indexOf(' → ')+3)
      cut=true
    }
    lines.push((cut?'调用链（前段已截断） ':'调用链 ')+route)
  }
  if(checks.length)lines.push('建议验证 '+checks.slice(0,3).join(' '))
  const text=lines.join('\n')
  return text.length<=3200?text:text.slice(0,3180)+'\n内容已截断'
}
