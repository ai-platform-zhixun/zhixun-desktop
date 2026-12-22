import { createHash, randomUUID } from 'node:crypto'
import { lstat, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Depth, Direction } from '../shared/contracts.ts'
import type { Candidate, Note } from '../shared/workbench.ts'
import { loadCallGraph } from './graph.ts'
import { analyze, explain, surroundings } from './impact.ts'
import { engines } from './engines.ts'
import { describeCandidate, verifyIndex } from './verification.ts'
import { indexServer, snapshot } from './project-index.ts'
import { answerQuestion } from './answer.ts'
import { cachedStructure, ensureLocalDir, publishIndex, moduleName } from './knowledge.ts'
import { WorkbenchError } from './errors.ts'
export { WorkbenchError } from './errors.ts'

function required(value: unknown, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new WorkbenchError(400, '输入内容为空或超出长度上限。')
  return value.trim()
}

/** Owns one current index and the local project knowledge records. */
export function createWorkbench(root: string, storage: string) {
  type Index = Awaited<ReturnType<typeof indexServer>> & Awaited<ReturnType<typeof publishIndex>>
  const notesRoot = join(storage, createHash('sha256').update(root).digest('hex'))
  let active: Index | undefined
  type Raw = Awaited<ReturnType<typeof indexServer>>
  let pending: { index:Raw; view:Candidate } | undefined
  let sourceHash: string | undefined
  let stale = false
  let writing = false
  let closed = false

  function guard(signal?: AbortSignal) {
    signal?.throwIfAborted()
    if (closed) throw new WorkbenchError(503,'工作台已停用。')
  }

  function discard() {
    pending?.index.search.close()
    pending = undefined
  }

  async function view(index: Index) {
    return { generation:index.generation, files:index.files, symbols:index.symbols.size, calls:index.callCount,
      topics:index.topics, ...await allNotes(), modules:index.modules, name:index.name,
      cached:index.cached, kind:index.kind, knowledgeDir:index.knowledgeDir, engine:index.engine }
  }

  async function switchIndex(index:Raw, signal?:AbortSignal) {
    guard(signal)
    const info = await publishIndex(index,root,notesRoot,()=>!closed && !signal?.aborted)
    guard()
    active?.search.close()
    active = {...index,...info}
    sourceHash = index.generation
    stale = false
  }

  async function manage(action:string, id:unknown, signal?:AbortSignal) {
    if (writing) throw new WorkbenchError(409,'项目正在处理，请稍后重试。')
    writing = true
    try {
      await ensureLocalDir(storage)
      await ensureLocalDir(notesRoot)
      guard(signal)
      if (action === 'status') {
        const pointer = await lstat(join(notesRoot,'current.json')).catch((error:NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error
        })
        if (pointer || active) {
          const data = await snapshot(root)
          stale = data.generation !== sourceHash
          if (!active) {
            const restored = await cachedStructure(notesRoot,data.sources,data.generation,data.kind)
            if (restored) {
              try {
                verifyIndex(restored)
                await switchIndex(restored,signal)
              } catch (error) { restored.search.close(); throw error }
            }
          }
        }
      } else if (action === 'prepare' || action === 'refresh' || action === 'project') {
        if (action === 'project' && active) return view(active)
        if (pending && action !== 'prepare') throw new WorkbenchError(409,'请先完成当前候选的验证与启用。')
        discard()
        const index = await indexServer(root,notesRoot)
        try {
          guard(signal)
          stale = !!active && sourceHash !== index.generation
          if (action === 'prepare') pending = {index,view:describeCandidate(index)}
          else {
            verifyIndex(index)
            await switchIndex(index,signal)
            return view(active!)
          }
        } catch (error) { index.search.close(); throw error }
      } else {
        if (!pending || id !== pending.view.id) throw new WorkbenchError(409,'候选已失效，请重新建设。')
        if (action === 'verify') {
          pending.view.checks = verifyIndex(pending.index)
          pending.view.verified = true
        } else {
          if (!pending.view.verified) throw new WorkbenchError(409,'请先验证候选。')
          const { generation } = await snapshot(root)
          guard(signal)
          if (generation !== pending.index.generation) {
            discard()
            stale = generation !== sourceHash
            throw new WorkbenchError(409,'源码已变化，请重新建设。')
          }
          await switchIndex(pending.index,signal)
          pending = undefined
        }
      }
      return { engines:engines.list(), stale, candidate:pending?.view, project:active && await view(active) }
    } finally { writing = false }
  }

  async function allNotes() {
    await ensureLocalDir(notesRoot)
    const entries = (await readdir(notesRoot, { withFileTypes: true })).filter(entry =>
      entry.isFile() && /^[0-9a-f-]{36}\.json$/i.test(entry.name))
    const notes: Note[] = []
    for (const entry of entries) {
      try {
        const file = join(notesRoot,entry.name)
        const stat = await lstat(file)
        if (!stat.isFile() || stat.size > 64 * 1024) continue
        const note = JSON.parse(await readFile(file,'utf8')) as Note
        if (entry.name !== note.id + '.json' || !note.symbol ||
          ![note.id, note.title, note.text, note.generation, note.savedAt, note.symbol.name, note.symbol.uid,
            note.symbol.relativePath].every(value=>typeof value === 'string') ||
          !Number.isSafeInteger(note.symbol.startLine) || !Number.isSafeInteger(note.symbol.endLine)) continue
        notes.push(note)
      } catch { /* Keep damaged files for recovery. Report their count without disclosing content. */ }
    }
    notes.sort((a,b)=>b.savedAt.localeCompare(a.savedAt))
    return {notes, unreadableNotes:entries.length-notes.length}
  }

  return {
    async dispatch(body: Record<string, unknown>, signal?: AbortSignal) {
      guard(signal)
      const action = body.action
      if (typeof action === 'string' && ['status','prepare','verify','activate','project','refresh'].includes(action)) {
        return manage(action, body.candidateId, signal)
      }
      if (!['explore', 'search', 'inspect', 'impact', 'handoff', 'save'].some(option => option === action)) {
        throw new WorkbenchError(400, '无法识别工作台操作。')
      }
      const index = active
      if (!index) throw new WorkbenchError(409,'还没有已启用的知识，请先打开建设页。')
      if (action === 'search') {
        const question = required(body.question, 400)
        const scope = body.module === undefined ? undefined : required(body.module,500)
        if (scope && !index.modules.some(group=>group.name===scope)) throw new WorkbenchError(400,'请选择当前项目中的模块。')
        if(body.uid===undefined)return answerQuestion(index, question, scope)
        if(body.generation!==index.generation)throw new WorkbenchError(409,'索引已更新，请重新选择节点。')
        const anchor=index.symbols.get(required(body.uid,1000))
        if(!anchor)throw new WorkbenchError(404,'当前项目找不到这个节点。')
        if(scope && moduleName(anchor.relativePath)!==scope)throw new WorkbenchError(400,'当前节点超出模块范围，请先切换到全项目。')
        return answerQuestion(index, question, scope, anchor)
      }
      if (body.generation !== index.generation) throw new WorkbenchError(409, '索引已更新，请重新检索后继续。')
      if (action === 'explore') {
        const term = body.term === undefined ? '' : required(body.term,400).toLowerCase()
        const matches=[]
        if (term) {
          for(const s of index.symbols.values()){
            if (s.name.toLowerCase().includes(term) || s.relativePath.toLowerCase().includes(term)) matches.push(s)
            if(matches.length===100) break
          }
        }
        return {files:term?[]:[...index.lines.keys()].sort(),matches}
      }
      const symbol = index.symbols.get(required(body.uid, 1000))
      if (!symbol) throw new WorkbenchError(404, '当前索引找不到这个符号。')
      if (action === 'handoff') {
        const current = await snapshot(root)
        guard(signal)
        if (index !== active) throw new WorkbenchError(409,'索引已切换，请重新检索。')
        stale = current.generation !== sourceHash
        if (stale) throw new WorkbenchError(409,'源码已变化，请检查更新，重新建设后再交接。')
        return analyze(index,symbol)
      }
      if (action === 'impact') return analyze(index,symbol)
      if (action === 'inspect') {
        if (![1, 2, 3].some(depth => depth === body.depth)
          || !['both', 'upstream', 'downstream'].some(direction => direction === body.direction)) {
          throw new WorkbenchError(400, '调用方向和深度无效。')
        }
        const edge=body.edge
        if(edge!==undefined && (!Array.isArray(edge)||edge.length!==2||!edge.includes(symbol.uid)
          ||!edge.every(id=>typeof id==='string')||!index.calls.get(edge[0])?.outgoing.has(edge[1]))){
          throw new WorkbenchError(400,'当前索引未确认这条调用关系。')
        }
        const graph = await loadCallGraph(symbol.uid, async uid => {
          const related = index.calls.get(uid)!
          return { symbol: index.symbols.get(uid)!, incoming: [...related.incoming], outgoing: [...related.outgoing] }
        }, { depth: body.depth as Depth, direction: body.direction as Direction, signal, preferred: Array.isArray(edge)?edge:undefined })
        const line=body.line
        if(line!==undefined && (typeof line!=='number' || !Number.isSafeInteger(line) || line<symbol.startLine || line>symbol.endLine)){
          throw new WorkbenchError(400,'调用位置不在选定符号内。')
        }
        const startLine=typeof line==='number'?Math.max(symbol.startLine,line-7):symbol.startLine
        const endLine = Math.min(symbol.endLine, startLine + 45)
        const impact=analyze(index,symbol)
        return { graph, background:surroundings(index,graph), summary:explain(index,symbol),direct:impact.direct,
          indirect:impact.callers.length-impact.direct,pending:impact.review.length,
          source: { symbol, startLine, endLine, text: index.lines.get(symbol.relativePath)!
          .slice(startLine - 1, endLine).join('\n') } }
      }
      const note: Note = { id: randomUUID(), title: required(body.title, 120), text: required(body.text, 6000),
        symbol, generation: index.generation, savedAt: new Date().toISOString() }
      await ensureLocalDir(notesRoot)
      const temp = join(notesRoot, note.id + '.tmp')
      try {
        await writeFile(temp, JSON.stringify(note, null, 2), { flag: 'wx' })
        signal?.throwIfAborted()
        if (active !== index || closed) throw new WorkbenchError(409, '索引已更新，请重新选择依据。')
        await rename(temp, join(notesRoot, note.id + '.json'))
      } finally {
        await rm(temp, { force: true })
      }
      return { note }
    },
    async close() {
      closed = true
      active?.search.close()
      active = undefined
      discard()
    },
  }
}
