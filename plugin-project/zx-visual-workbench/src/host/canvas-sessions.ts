import { allowsWorkbenchComponent } from '../shared/workbenchScope'
import { datasetVersion } from '../shared/datasetSnapshot'
import { createHash, randomUUID } from 'node:crypto'
import type { CanvasResponse } from '../shared/canvasResponse'
import type { CanvasContext, CanvasResult } from '../shared/canvasOperations'
import { isRecord } from '../shared/schema'
import { StoreError } from './projects'
import { checkDocumentSize, readDocument, requiredText } from './session-artifacts'

type Scope = Omit<CanvasContext, 'components' | 'doc'> & {
  sessionId: string
  token: string
  docId: string
  revision: number
  revisionId: string
  selectedIds: string[]
  filters: Record<string, unknown>
  summary: string
}

interface Editor {
  scope: Scope
  clientId: string
  documentHash: string
  doc: CanvasContext['doc']
  limit: number
  timer: NodeJS.Timeout
  baseCurrent?: () => boolean
  result?: CanvasResponse
  wake?: () => void
}

interface CanvasTurn {
  files: readonly import('@deepseek-ai/dsh-attachment').FileAttachmentRef[]
  createFromProject?: boolean
  id: number
  requestId: string
  scope: Scope
  text: string
  conflict?: boolean
  signal?: AbortSignal
  choice?: { id: string; options: NonNullable<CanvasResult['options']> }
  local?: { callId: string; result?: CanvasResult }
  response?: string
  delegated?: boolean
}

function identifiers(input: unknown, available: Set<string>): string[] {
  if (input == null) return []
  if (!Array.isArray(input) || input.some(id => typeof id !== 'string' || !available.has(id))) {
    throw new StoreError('bad-request', '请重新选择当前页上的卡片。')
  }
  return [...new Set<string>(input)]
}

const stale = () => new StoreError('conflict', '画布已更改。请在当前页面重新提交，原稿已保留。')

/** The inbox holds only a frozen scope. One document and at most one outstanding reply per editor. */
export class CanvasSessions {
  private readonly editors = new Map<string, Editor>()
  private readonly turns = new Map<string, CanvasTurn>()

  prepare(sessionId: string, docId: string, revisionId: string, pageId: string, selected: unknown, raw: unknown, limit: number) {
    if (!isRecord(raw) || typeof raw.revision !== 'number' || !Number.isSafeInteger(raw.revision) || raw.revision < 0) {
      throw new StoreError('bad-request', '画布副本序号无效。')
    }
    const clientId = requiredText(raw.clientId, '编辑器标识')
    const doc = readDocument(raw.doc)
    checkDocumentSize(doc, limit)
    const page = doc.pages.find(item => item.id === pageId)
    if (doc.id !== docId || !page) throw stale()
    const available = new Set(page.blocks.map(item => item.id))
    const selectedIds = identifiers(selected, available)
    const recentIds = identifiers(Array.isArray(raw.recentBlockIds) ? raw.recentBlockIds.filter(id => available.has(id)) : [], available)
    const protectedIds = identifiers(Array.isArray(raw.protectedBlockIds) ? raw.protectedBlockIds.filter(id => available.has(id)) : [], available)
    const filters = isRecord(raw.filters) ? raw.filters : {}
    if (JSON.stringify(filters).length > 32_768) throw new StoreError('bad-request', '当前筛选范围太大。')
    const documentHash = createHash('sha256').update(JSON.stringify([doc, filters, revisionId, pageId, raw.revision])).digest('hex')
    const old = this.editors.get(sessionId)
    const reuse = old?.clientId === clientId && old.documentHash === documentHash
    const token = reuse ? old.scope.token : randomUUID()
    const summary = JSON.stringify({
      artifactId: docId, revisionId, pageId, selectedBlockIds: selectedIds, recentIds, protectedIds,
      revision: raw.revision, filteredFields: Object.entries(filters).flatMap(([id, entry]) => isRecord(entry) && Object.keys(entry).length
        ? [{ id, fields: Object.keys(entry).slice(0, 32) }] : []).slice(0, 64),
      blocks: [...page.blocks].sort((a, b) => Number(selectedIds.includes(b.id)) - Number(selectedIds.includes(a.id)))
        .slice(0, 60).map(({ id, title, componentId, binding, draftExample, x, y }) => ({
          id, title: title?.slice(0, 200), componentId, x, y, sourceId: binding.sourceId,
          mapping: binding.pending && draftExample ? draftExample.mapping : binding.mapping,
          ...(binding.pending && draftExample && { status: 'sample' }),
          calculation: binding.transforms.filter(step => ['ratioOfSums', 'ratio', 'aggregate', 'sort'].includes(step.op)),
        })),
      sources: doc.dataSources.slice(0, 24).map(({ id, name, dataset, fields, rows, classification }) => ({
        id, name, fields: (fields ?? Object.keys(rows[0] ?? {})).slice(0, 128), classification,
        datasetId: dataset?.datasetId ?? docId + ':' + id, version: dataset?.version ?? datasetVersion({ rows, fields }),
        status: dataset?.status, grain: dataset?.grain,
        metrics: dataset?.metrics?.slice(0, 32).map(({ metricId, label, operation }) => ({ metricId, label, operation })),
      })),
    })
    const scope: Scope = { sessionId, token, docId, revision: raw.revision, revisionId, pageId, selectedIds, recentIds, protectedIds, filters, summary }
    if (old?.clientId === clientId && old.scope.docId === docId && old.scope.pageId === pageId && old.scope.focus
      && available.has(old.scope.focus.blockId)) scope.focus = old.scope.focus
    return { doc, commit: (baseCurrent?: () => boolean) => {
      const current = this.editors.get(sessionId)
      if (current) clearTimeout(current.timer)
      if (!reuse || current !== old) current?.wake?.()
      const timer = setTimeout(() => this.release(sessionId, clientId), 120_000)
      timer.unref()
      if (reuse && current === old) {
        old.scope = scope
        old.timer = timer
        old.baseCurrent = baseCurrent
      } else this.editors.set(sessionId, { scope, doc, clientId, documentHash, limit, timer, baseCurrent })
      return token
    } }
  }

  release(sessionId: string, clientId?: string): boolean {
    const editor = this.editors.get(sessionId)
    if (!editor || clientId && editor.clientId !== clientId) return false
    this.editors.delete(sessionId)
    clearTimeout(editor.timer)
    editor.wake?.()
    return true
  }

  capture(sessionId: string) { return this.editors.get(sessionId)?.scope }
  turn(sessionId: string) { return this.turns.get(sessionId) }

  begin(scope: Scope, id: number, text: string, files: CanvasTurn['files'] = []): void {
    const prior = this.turn(scope.sessionId)
    if (prior?.id === id) {
      prior.conflict = true
      return
    }
    // An explicit request for a new work from an imported project source has no edit target.
    const createFromProject = scope.revisionId === 'project' && this.editors.get(scope.sessionId)?.doc.studio?.kind !== 'chart'
      && /(?:已导入|项目|工作台).{0,12}(?:数据源|数据集).{0,8}(?:生成|新建|创建)/u.test(text)
      && !/重新生成|不要|别改|先不|如何|怎么|为什么|修改|替换|调整/u.test(text)
    this.turns.set(scope.sessionId, { scope, id, text, files, requestId: randomUUID(), createFromProject })
  }

  end(sessionId: string, id: number): void {
    if (this.turn(sessionId)?.id === id) this.turns.delete(sessionId)
  }

  private current(turn: CanvasTurn): Editor {
    const { sessionId, token } = turn.scope
    const editor = this.editors.get(sessionId)
    if (!editor || editor.scope.token !== token || this.turn(sessionId) !== turn || turn.conflict || turn.signal?.aborted) throw stale()
    return editor
  }

  context(turn: CanvasTurn, components: CanvasContext['components']): CanvasContext {
    const { pageId, selectedIds, recentIds, protectedIds, filters } = turn.scope
    return { doc: this.current(turn).doc, pageId, selectedIds, recentIds, protectedIds, filters, focus: turn.scope.focus,
      components: components.filter(component => allowsWorkbenchComponent(component.id)) }
  }

  takeLocalResult(turn: CanvasTurn, callId?: string): CanvasResult | undefined {
    const queued = turn.local
    if (!queued || queued.callId !== callId) return
    this.current(turn)
    const result = queued.result
    delete queued.result
    if (!result) throw stale()
    return result
  }

  deliver(turn: CanvasTurn, result: CanvasResult): string {
    if (turn.response) return turn.response
    const editor = this.current(turn)
    if (editor.result) throw new StoreError('conflict', '上一次画布调整尚未接收。请稍后重试。')
    const { revision, docId, pageId } = turn.scope
    if (result.doc.id !== docId || !result.doc.pages.some(page => page.id === pageId)) throw stale()
    if (result.kind === 'edit') {
      if (editor.doc.studio?.kind === 'chart' && result.doc.pages.reduce((count, page) => count + page.blocks.length, 0) > 1) {
        throw new StoreError('bad-request', '当前正在制作一张图。请修改现有图，或在图组中添加更多组件。')
      }
      if (editor.baseCurrent && !editor.baseCurrent()) {
        throw new StoreError('revision-conflict', '作品的保存版本已变化。请打开当前版本重试。')
      }
      checkDocumentSize(readDocument(result.doc), editor.limit)
      if (result.targetIds.length > 24) throw new StoreError('bad-request', '一次修改最多涉及 24 张卡片。')
    }
    if (result.focus) editor.scope.focus = result.focus
    if (result.actions.some(action => action.type === 'metric' || action.type === 'bind')) delete editor.scope.focus
    editor.result = { ...result, requestId: turn.requestId, revision, docId, pageId }
    editor.wake?.()
    turn.response = result.message
    return turn.response
  }

  async result(sessionId: string, clientId: string, token: string, after: unknown, signal: AbortSignal): Promise<CanvasResponse | undefined> {
    const editor = this.editors.get(sessionId)
    if (!editor || editor.scope.token !== token || editor.clientId !== clientId) throw stale()
    editor.timer.refresh()
    if (editor.result && editor.result.requestId === after) delete editor.result
    if (!editor.result && !signal.aborted) {
      editor.wake?.()
      await new Promise<void>(resolve => {
        const finish = () => {
          clearTimeout(timer)
          signal.removeEventListener('abort', finish)
          if (editor.wake === finish) delete editor.wake
          resolve()
        }
        const timer = setTimeout(finish, 12_000)
        editor.wake = finish
        signal.addEventListener('abort', finish, { once: true })
      })
    }
    const current = this.editors.get(sessionId)
    return current?.scope.token === token ? current.result : undefined
  }
}
