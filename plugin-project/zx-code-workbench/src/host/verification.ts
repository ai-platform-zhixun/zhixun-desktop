import { randomUUID } from 'node:crypto'
import type { Candidate } from '../shared/workbench.ts'
import type { indexServer } from './project-index.ts'
import { groupModules } from './knowledge.ts'
import { WorkbenchError } from './errors.ts'

type Index = Awaited<ReturnType<typeof indexServer>>

export function describeCandidate(index: Index): Candidate {
  const modules = groupModules(index)
  const refs = index.topics.reduce((sum,topic) => sum + topic.evidence.length, 0)
  const pending = Array.from(index.review.values()).reduce((sum,sites) => sum + sites.length, 0)
  return {
    id:randomUUID(), verified:false, cached:index.cached, checks:[],
    tasks:[
      {label:'项目结构', evidence:index.files+' 个源文件 · '+index.symbols.size+' 个符号'},
      {label:'代码关系', evidence:index.callCount+' 条静态调用 · '+pending+' 处同名候选未计入'},
      {label:'架构导航', evidence:modules.length+' 个模块 · 按源码路径分组'},
      {label:'功能识别', evidence:index.topics.length ? index.topics.length+' 个有源码依据的专题' : '未匹配专题，保留模块入口'},
      {label:'基础 Wiki', evidence:modules.length+' 个模块入口 · '+index.topics.length+' 篇专题'},
      {label:'研发检索', evidence:index.symbols.size+' 个可检索的位置'},
      {label:'知识关联', evidence:refs+' 处专题引用 · '+modules.length+' 个模块代表符号'},
    ],
  }
}

export function verifyIndex(index: Index) {
  function fail(reason:string): never {
    throw new WorkbenchError(422,reason+'，请重新建设。')
  }
  if (!index.engine.files || !index.symbols.size) fail('没有可验证的结构')
  let calls = 0
  for (const [uid, symbol] of index.symbols) {
    const lines = index.lines.get(symbol.relativePath)
    if (!lines || symbol.startLine < 1 || symbol.endLine < symbol.startLine || symbol.endLine > lines.length) fail('源码范围无效')
    const edges = index.calls.get(uid)
    if (!edges) fail('符号缺少关系记录')
    for (const to of edges.outgoing) {
      if (!index.calls.get(to)?.incoming.has(uid)) fail('调用目标无法追溯')
      calls++
    }
    for (const from of edges.incoming) if (!index.calls.get(from)?.outgoing.has(uid)) fail('上游关系无法追溯')
  }
  if (calls !== index.callCount) fail('调用数量不一致')
  for (const topic of index.topics) {
    if (!topic.evidence.length || topic.evidence.some(ref => {
      const actual = index.symbols.get(ref.uid)
      return !actual || actual.relativePath !== ref.relativePath || actual.startLine !== ref.startLine ||
        actual.endLine !== ref.endLine || actual.name !== ref.name
    })) fail('专题引用无法复核')
  }
  const sample = Array.from(index.symbols.values()).find(s => /^[a-zA-Z][a-zA-Z0-9_]{2,60}$/.test(s.name))
  if (sample && !index.search.find(sample.name,[],30).some(s => s.name === sample.name)) fail('检索抽查失败')
  return [index.symbols.size+' 个符号行号有效',calls+' 条调用可双向追溯',
    index.topics.length+' 个专题已核对引用',sample ? '检索命中 '+sample.name : '无适用英文符号，跳过检索抽查']
}
