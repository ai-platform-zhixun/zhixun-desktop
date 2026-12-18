import { createHash, randomUUID } from 'node:crypto'
import { lstat, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Depth, Direction } from '../shared/contracts.ts'
import type { Note } from '../shared/workbench.ts'
import { loadCallGraph } from './graph.ts'
import { indexServer } from './project-index.ts'
import { answerQuestion } from './answer.ts'
import { ensureLocalDir, publishIndex } from './knowledge.ts'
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
  let building: Promise<Index> | undefined
  let closed = false

  async function current(refresh = false) {
    if (closed) throw new WorkbenchError(503, '工作台已停用。')
    if (building) return building
    if (active && !refresh) return active
    building = (async () => {
      await ensureLocalDir(storage)
      await ensureLocalDir(notesRoot)
      const index = await indexServer(root)
      try {
        const info = await publishIndex(index, root, notesRoot, () => !closed)
        if (closed) throw new WorkbenchError(503,'工作台已停用。')
        active?.search.close()
        active = { ...index, ...info }
        return active
      } catch (error) {
        index.search.close()
        throw error
      }
    })().finally(() => { building = undefined })
    return building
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
      const action = body.action
      if (!['project', 'refresh', 'search', 'inspect', 'save'].some(option => option === action)) {
        throw new WorkbenchError(400, '无法识别工作台操作。')
      }
      const index = await current(action === 'refresh')
      signal?.throwIfAborted()
      if (action === 'project' || action === 'refresh') {
        return { generation: index.generation, files: index.files, symbols: index.symbols.size, calls: index.callCount,
          topics: index.topics, ...await allNotes(), modules:index.modules, name:index.name,
          kind:index.kind, knowledgeDir:index.knowledgeDir }
      }
      if (action === 'search') {
        const question = required(body.question, 400)
        const scope = body.module === undefined ? undefined : required(body.module,500)
        if (scope && !index.modules.some(group=>group.name===scope)) throw new WorkbenchError(400,'请选择当前项目中的模块。')
        return answerQuestion(index, question, scope)
      }
      if (body.generation !== index.generation) throw new WorkbenchError(409, '索引已更新，请重新检索后继续。')
      const symbol = index.symbols.get(required(body.uid, 1000))
      if (!symbol) throw new WorkbenchError(404, '当前索引找不到这个符号。')
      if (action === 'inspect') {
        if (![1, 2, 3].some(depth => depth === body.depth)
          || !['both', 'upstream', 'downstream'].some(direction => direction === body.direction)) {
          throw new WorkbenchError(400, '调用方向和深度无效。')
        }
        const graph = await loadCallGraph(symbol.uid, async uid => {
          const related = index.calls.get(uid)!
          return { symbol: index.symbols.get(uid)!, incoming: [...related.incoming], outgoing: [...related.outgoing] }
        }, { depth: body.depth as Depth, direction: body.direction as Direction, signal })
        const endLine = Math.min(symbol.endLine, symbol.startLine + 45)
        return { graph, source: { symbol, endLine, text: index.lines.get(symbol.relativePath)!
          .slice(symbol.startLine - 1, endLine).join('\n') } }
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
    close() {
      closed = true
      active?.search.close()
      active = undefined
    },
  }
}
