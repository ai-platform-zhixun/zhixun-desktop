import type { indexServer } from './project-index.ts'
import type { Impact } from '../shared/workbench.ts'
import type { CallGraph, CodeSymbol } from '../shared/contracts.ts'
import { moduleName } from './knowledge.ts'

type Index = Awaited<ReturnType<typeof indexServer>>
const regression:Record<string,string[]> = {
  'visual-history':['从历史会话和画廊打开同一作品，核对版本。','验证修订号不一致、缺失作品和取消加载。'],
  'office-search':['分别回归 Excel、PPT 的文件名命中与未命中。','核对消息正文、空查询和 Word 历史搜索未受影响。'],
  configuration:['分别执行审批通过与拒绝，核对员工生效配置。','模拟历史资源缺失，确认失败后原配置仍可读取。'],
  drawer:['独立启用工作台后检查入口与快捷方式。','调整固定顺序，重启后核对顺序。'],
  market:['检查重复审批、权限不足与制品版本变化。'],
}

/** Reverse BFS with one shortest path per caller. Never use a rendered slice as the input. */
export function analyze(index:Index, focus:CodeSymbol):Impact {
  const callers:Impact['callers']=[]
  const seen=new Set([focus.uid])
  const files=new Set<string>(), modules=new Set<string>()
  const queue=[{uid:focus.uid,depth:0}]
  let direct=0
  for(let i=0;i<queue.length;i++){
    const {uid,depth}=queue[i]
    for(const source of index.calls.get(uid)!.incoming){
      if(seen.has(source)) continue
      seen.add(source)
      const symbol=index.symbols.get(source)!
      files.add(symbol.relativePath)
      modules.add(moduleName(symbol.relativePath))
      if(!depth) direct++
      callers.push({symbol,depth:depth+1,next:uid,origin:index.origins.get(source)?.has(uid)?index.engine.name:'TypeScript'})
      queue.push({uid:source,depth:depth+1})
    }
  }
  const review=index.review.get(focus.name)??[]
  const topic=index.topics.find(t=>t.evidence.some(s=>s.uid===focus.uid))
  const checks=[...(regression[topic?.id??'']??[])]
  if(direct) checks.push('从 '+callers.slice(0,Math.min(direct,3)).map(c=>c.symbol.name).join('、')+' 验证正常返回、异常和边界输入。')
  else checks.push('核对注册入口、运行时分派与外部调用。当前没有解析到直接调用方。')
  if(review.length) checks.push('逐项核对同名调用的接收对象和实际绑定。')
  return {callers,direct,files:files.size,modules:[...modules],review,checks}
}

export function explain(index:Index,focus:CodeSymbol) {
  const topic=index.topics.find(t=>t.evidence.some(s=>s.uid===focus.uid))
  const links=index.calls.get(focus.uid)!
  function describe(ids:Set<string>){
    return [...ids].slice(0,3).map(id=>index.symbols.get(id)!.name).join('、')
  }
  const incoming=links.incoming.size?'由 '+describe(links.incoming)+' 等调用。':'未确认静态入口。'
  const outgoing=links.outgoing.size?'直接调用 '+describe(links.outgoing)+'。':''
  return (topic?.summary??'')+incoming+outgoing
}

/** Start with the selected slice, expand by proximity, then add connected peers in the same files. */
export function surroundings(index:Index, graph:CallGraph):CallGraph {
  const nodes=new Map(graph.nodes.map(s=>[s.uid,s]))
  const paths=new Set(graph.nodes.map(s=>s.relativePath))
  const queue=[...nodes.keys()]
  const add=(id:string)=>{
    if(nodes.size>=520||nodes.has(id)) return
    nodes.set(id,index.symbols.get(id)!)
    queue.push(id)
  }
  for (const s of index.symbols.values()){
    if(nodes.size>=190) break
    const links=index.calls.get(s.uid)!
    if(paths.has(s.relativePath)&&(links.incoming.size||links.outgoing.size)) add(s.uid)
  }
  for(let i=0;i<queue.length && nodes.size<520;i++){
    const links=index.calls.get(queue[i])!
    for(const id of links.incoming) add(id)
    for(const id of links.outgoing) add(id)
  }
  const edges:CallGraph['edges']=[]
  for(const id of nodes.keys()){
    for(const to of index.calls.get(id)!.outgoing){
      if(!nodes.has(to)||edges.length>=1500) continue
      edges.push({sourceUid:id,targetUid:to,evidenceUid:id,type:'CALLS'})
    }
  }
  return {...graph,nodes:[...nodes.values()],edges,truncated:nodes.size>=520||edges.length>=1500}
}
