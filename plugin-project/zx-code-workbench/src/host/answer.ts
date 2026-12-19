import type { CodeSymbol } from '../shared/contracts.ts'
import type { indexServer } from './project-index.ts'
import { moduleName } from './knowledge.ts'
import { analyze } from './impact.ts'

type Index = Awaited<ReturnType<typeof indexServer>>

// A topic needs both its subject and the corresponding operation.
const intents: Record<string, [RegExp, RegExp]> = {
  'visual-history': [/数图|图表|做的图|作品|修订号/, /会话|对话|历史|找回|校验|打开|恢复/],
  drawer: [/抽屉|工作台/, /固定|快捷入口|顺序|置顶/],
  'word-history': [/word|文档|文字/, /上下文|长对话|早期对话|任务摘要/],
  'desktop-policy': [/更新/, /强制|策略|轮询|退避|地址/],
  'session-status': [/会话|未读/, /状态|提醒|待处理|通知/],
  market: [/插件|制品|市场/, /审核|审批|发布|下架/],
  configuration: [/员工|部门|配置/, /回滚|回退|生效|签名/],
  resource: [/mcp|技能|资源/, /目录|读取|装配|加载/],
  updates: [/客户端|终端|版本/, /更新|升级|下载/],
}

/** Use only the current snapshot. Full-text hits alone never establish a behavioural claim. */
export function answerQuestion(index: Index, question: string, scope?: string) {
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
  const result = (answer:string, refs:CodeSymbol[]) => ({
    answer, generation:index.generation, expanded:false,
    candidates:Array.from(new Map(refs.map(s=>[s.uid,s])).values()).slice(0,8),
    ...(topic && !exact.length ? {topic}:{}),
  })
  const focus = exact[0]
  if (!focus && topic) return result(topic.summary,[...topic.evidence,...candidates])
  if (!focus) return candidates.length
    ? result('找到相关源码，但不足以直接确认结论。请从下列候选核对实现。',candidates)
    : result('当前索引未找到依据，请换用项目内的文件名或函数名。',[])
  const same = exact.filter(s=>s.name===focus.name)
  if (same.length>1) return result('存在多个同名定义，请根据文件路径选择要查看的实现。',same)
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
  if(/影响|回归|波及|impact/i.test(question) && index.review){
    const report=analyze(index,focus)
    return result(where+'有 '+report.direct+' 个直接调用方、'+(report.callers.length-report.direct)+' 个间接调用方，涉及 '+report.files+
      ' 个上游文件。另有 '+report.review.length+' 处待复核。'+report.checks.join(''),
      [focus,...report.callers.map(c=>c.symbol).filter(s=>!scope || moduleName(s.relativePath)===scope)])
  }
  return result(where+parts.map(p=>p.text).join('')+'仅统计已解析的静态调用。',
    [focus,...parts.flatMap(p=>p.refs).filter(s=>!scope || moduleName(s.relativePath)===scope),...candidates])
}
