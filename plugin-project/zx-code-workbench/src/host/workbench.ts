import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Depth, Direction } from '../shared/contracts.ts'
import type { Note } from '../shared/workbench.ts'
import { loadCallGraph } from './graph.ts'
import { indexServer } from './project-index.ts'
import { serverTopics } from './topics.ts'

export class WorkbenchError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function required(value: unknown, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new WorkbenchError(400, '输入内容为空或超出长度上限。')
  return value.trim()
}

/** Owns one current index and the local project knowledge records. */
export function createWorkbench(root: string, storage: string) {
  type Index = Awaited<ReturnType<typeof indexServer>>
  const notesRoot = join(storage, createHash('sha256').update(root).digest('hex'))
  let active: Index | undefined
  let building: Promise<Index> | undefined
  let closed = false

  async function current(refresh = false) {
    if (closed) throw new WorkbenchError(503, '工作台已停用。')
    if (building) return building
    if (active && !refresh) return active
    building = indexServer(root).then(index => {
      if (closed) {
        index.search.close()
        throw new WorkbenchError(503, '工作台已停用。')
      }
      active?.search.close()
      active = index
      return index
    }).finally(() => { building = undefined })
    return building
  }

  async function allNotes() {
    await mkdir(notesRoot, { recursive: true })
    const entries = (await readdir(notesRoot, { withFileTypes: true })).filter(entry =>
      entry.isFile() && /^[0-9a-f-]{36}\.json$/i.test(entry.name))
    const notes = await Promise.all(entries.map(async file => JSON.parse(await readFile(join(notesRoot, file.name), 'utf8')) as Note))
    return notes.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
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
          topics: index.topics, notes: await allNotes() }
      }
      if (action === 'search') {
        const question = required(body.question, 400)
        const lower = question.toLowerCase()
        const matching = serverTopics.map(topic => ({
          id: topic.id,
          count: topic.terms.filter(term => lower.includes(term.toLowerCase())).length,
        })).filter(item => item.count > 0).sort((a, b) => b.count - a.count)
        const top = matching[0]
        const topic = top && top.count > (matching[1]?.count ?? 0) ? index.topics.find(item => item.id === top.id) : undefined
        const candidates = index.search.find(question, [], 8)
        const merged = new Map([...candidates, ...(topic?.evidence ?? [])].map(item => [item.uid, item]))
        const sorted = topic && !candidates.some(item => question.includes(item.name))
          ? [...topic.evidence, ...Array.from(merged.values()).filter(item => !topic.evidence.some(ref => ref.uid === item.uid))]
          : Array.from(merged.values())
        return { candidates: sorted.slice(0, 5), generation: index.generation, expanded: false, ...(topic ? { topic } : {}) }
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
      await mkdir(notesRoot, { recursive: true })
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
