import type { SearchResult, GraphView } from '../shared/workbench.ts'
import type { CodeSymbol } from '../shared/contracts.ts'
import type { indexServer } from './project-index.ts'
import { moduleName } from './knowledge.ts'
import { analyze } from './impact.ts'

type Index = Awaited<ReturnType<typeof indexServer>>

// A topic needs both its subject and the corresponding operation.
const intents: Record<string, [RegExp, RegExp]> = {
  'visual-history': [/数图|图表|做的图|作品|修订号/, /会话|对话|历史|找回|校验|打开|恢复/],
  drawer: [/抽屉|工作台/, /固定|快捷入口|顺序|置顶/],
  'office-search': [/办公|excel|ppt|文件名/, /搜索|查找|检索|全角|匹配/],
  'word-history': [/word|文档|文字/, /上下文|长对话|早期对话|任务摘要/],
  'desktop-policy': [/更新/, /强制|策略|轮询|退避|地址/],
  'session-status': [/会话|未读/, /状态|提醒|待处理|通知/],
  market: [/插件|制品|市场/, /审核|审批|发布|下架/],
  configuration: [/员工|部门|配置/, /回滚|回退|生效|签名/],
  resource: [/mcp|技能|资源/, /目录|读取|装配|加载/],
  updates: [/客户端|终端|版本/, /更新|升级|下载/],
}

// Count distinct directed static calls. A high count alone does not establish a design defect.
function dependencies(index:Index, scope?:string, focus?:CodeSymbol, byModule=false){
  const groups=new Map<string,{from:CodeSymbol;to:CodeSymbol;count:number;label:string}>()
  let total=0
  function add(a:string,b:string){
    const from=index.symbols.get(a)!, to=index.symbols.get(b)!
    if(from.relativePath===to.relativePath)return
    const left=moduleName(from.relativePath), right=moduleName(to.relativePath)
    if(scope && left!==scope && right!==scope)return
    if(byModule && left===right)return
    const pair=byModule?[left,right]:[from.relativePath,to.relativePath]
    const key=JSON.stringify(pair)
    const group=groups.get(key)??{from,to,count:0,label:pair.join(' → ')}
    group.count++
    groups.set(key,group)
    total++
  }
  if(focus){
    const links=index.calls.get(focus.uid)!
    for(const uid of links.outgoing)add(focus.uid,uid)
    for(const uid of links.incoming)add(uid,focus.uid)
  }else{
    for(const [uid,links] of index.calls)for(const id of links.outgoing)add(uid,id)
  }
  const top=[...groups.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label)).slice(0,3)
  const label=byModule?'跨模块':'跨文件'
  const summary=(focus?focus.name:scope??'当前项目')+' 有 '+total+' 条'+label+'静态调用。'
  const answer=summary+top.map(g=>g.label+'（'+g.count+' 条）').join('、')+
    (total?'。按调用关系去重，图中高亮一条实例。调用数量不能单独判定耦合是否过高。':'未解析到的动态调用仍需复核。')
  const first=top[0]
  const refs=top.flatMap(g=>[g.from,g.to])
  if(focus)refs.unshift(focus)
  else if(scope&&first&&moduleName(first.from.relativePath)!==scope)refs.unshift(first.to)
  return {answer,refs:refs.filter(s=>!scope || moduleName(s.relativePath)===scope),path:first?[first.from.uid,first.to.uid]:[]}
}

/** Use only the current snapshot. Full-text hits alone never establish a behavioural claim. */
export function answerQuestion(index: Index, question: string, scope?: string, anchor?: CodeSymbol):SearchResult {
  const lower = question.normalize('NFKC').toLowerCase()
  const identifiers = new Set(lower.match(/[a-z_$][a-z0-9_$]*/gu) ?? [])
  const scores = index.topicDefinitions.map(topic => ({
    id: topic.id, count: topic.terms.filter(term => lower.includes(term.toLowerCase())).length,
  })).filter(item=>item.count>0 && (intents[item.id]?.every(rule=>rule.test(lower)) ?? true)).sort((a,b)=>b.count-a.count)
  const best = scores[0]
  const topic = scope ? undefined : best && best.count > (scores[1]?.count ?? 0) && best.count >= 2
    ? index.topics.find(item=>item.id===best.id) : index.topics.find(item=>item.title.toLowerCase()===lower)
  const candidates = index.search.find(question, [], 12, scope)
  const exact = candidates.filter(s=>identifiers.has(s.name.toLowerCase()) || lower === s.name.toLowerCase())
    .sort((a,b)=>b.name.length-a.name.length)
  const result = (answer:string, refs:CodeSymbol[],view?:GraphView,path?:string[]):SearchResult => ({
    view,path,
    answer, generation:index.generation, expanded:false,
    candidates:Array.from(new Map(refs.map(s=>[s.uid,s])).values()).slice(0,8),
    ...(topic && !anchor && !exact.length ? {topic}:{}),
  })
  const impact=/影响|回归|波及|修改它|改动它|删除它|删掉它|改了它|impact/i.test(lower)
  const coupling=/跨文件|跨模块|耦合|依赖|重构|coupling|dependencies/.test(lower)
  const focus=anchor??exact[0]??(topic?.evidence[0])
  const same=exact.filter(s=>s.name===focus?.name)
  if(!anchor && same.length>1)return result('存在多个同名定义，请根据文件路径选择要查看的实现。',same)
  if(coupling && !impact && (focus || (!identifiers.size && /项目|模块|哪些文件|哪些目录|全仓/.test(lower)))){
    const info=dependencies(index,scope,focus,/跨模块|哪些模块|模块间/.test(lower))
    return result(info.answer,info.refs,'chord',info.path)
  }
  if(!focus)return candidates.length
    ? result('找到相关源码，但不足以直接确认结论。请从下列候选核对实现。',candidates)
    : result('当前索引未找到依据，请换用项目内的文件名或函数名。',[])
  if(!anchor && !exact.length && topic && !impact){
    const links=index.calls?.get(focus.uid)
    const target=topic.evidence.find(n=>links?.outgoing.has(n.uid))?.uid??links?.outgoing.values().next().value
    const source=links?.incoming.values().next().value
    return result(topic.summary,[...topic.evidence,...candidates],'cluster',
      target?[focus.uid,target]:source?[source,focus.uid]:[focus.uid])
  }
  const links=index.calls.get(focus.uid)!
  const upstream = /谁调用|被谁调用|上游|调用方|影响|caller/i.test(question)
  const downstream = /调用了|下游|依赖|callee/i.test(question)
  const describe = (ids:Set<string>, label:string) => {
    const refs=Array.from(ids).slice(0,4).map(uid=>index.symbols.get(uid)!)
    return {refs,text:refs.length ? label+'有 '+ids.size+' 个，包括 '+refs.map(s=>s.name).join('、')+'。'
      : '未解析到直接'+label+'。'}
  }
  const from=describe(links.incoming,'调用方')
  const to=describe(links.outgoing,'被调用方')
  const parts=upstream&&!downstream ? [from] : downstream&&!upstream ? [to] : [from,to]
  const where=focus.name+' 位于 '+focus.relativePath+' 第 '+focus.startLine+' 行。'
  if(impact && index.review){
    const report=analyze(index,focus)
    return result(where+'有 '+report.direct+' 个直接调用方、'+(report.callers.length-report.direct)+' 个间接调用方，涉及 '+report.files+
      ' 个上游文件。另有 '+report.review.length+' 处待复核。'+report.checks.join(''),
      [focus,...report.callers.map(c=>c.symbol).filter(s=>!scope || moduleName(s.relativePath)===scope)],'ripple')
  }
  const first=parts.find(p=>p.refs.length)
  const uid=first?.refs[0]?.uid
  const path=uid?(first===from?[uid,focus.uid]:[focus.uid,uid]):[focus.uid]
  const description=anchor?index.topics.find(t=>t.evidence[0]?.uid===focus.uid)?.summary:undefined
  return result((description??'')+where+parts.map(p=>p.text).join('')+'仅统计已解析的静态调用。',
    [focus,...parts.flatMap(p=>p.refs).filter(s=>!scope || moduleName(s.relativePath)===scope),...(anchor?[]:candidates)],'cluster',path)
}
