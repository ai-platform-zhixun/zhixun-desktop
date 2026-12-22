import type { WorkbenchDoc } from '../../shared/types'
import { executeCanvasActions, retargetCanvasActions } from '../../shared/canvasOperations'
import type { CanvasAction, CanvasResult } from '../../shared/canvasOperations'
import type { CanvasResponse } from '../../shared/canvasResponse'
import type { WorkbenchReceipt } from '../sessionNavigation'
import { registry } from '../registry'
import type { FilterStore } from '../runtime/eventBus'
import { moveHistory, recordChange, restoreColors } from './canvasHistory'
import type { CanvasHistory } from './canvasHistory'

/** This object stays local to the editor. Only the current snapshot is sent to the Host. */
export interface CanvasDraft {
  key: number
  doc: WorkbenchDoc
  savedDoc: WorkbenchDoc
  pageId: string
  selectedBlockId?: string
  selectedBlockIds?: readonly string[]
  receipt?: WorkbenchReceipt
  filterStore: FilterStore
  saving?: boolean
  history: CanvasHistory
  revision: number
  recentIds?: readonly string[]
  protectedIds?: readonly string[]
  recentActions?: readonly CanvasAction[]
  evidence?: { blockId: string; category?: string; requestId: string }
  feedback?: string
  suggestions?: CanvasResult['options']
  pendingEdit?: CanvasResult
  received: readonly string[]
}

export function selectCanvasTargets(draft: CanvasDraft, ids: readonly string[]): CanvasDraft {
  const blocks = draft.doc.pages.find(page => page.id === draft.pageId)?.blocks ?? []
  const selected = ids.filter(id => blocks.some(block => block.id === id))
  return { ...draft, suggestions: undefined, selectedBlockId: selected.length === 1 ? selected[0] : undefined, selectedBlockIds: selected }
}

/** Remove only conditions invalidated by deleted cards or changed links. */
function reconcileFilters(draft: CanvasDraft, doc: WorkbenchDoc): void {
  const ids = new Set(doc.pages.flatMap(page => page.blocks.map(block => block.id)))
  const store = draft.filterStore
  for (const block of draft.doc.pages.flatMap(page => page.blocks)) {
    if (!ids.has(block.id)) {
      store.clearBlock(block.id)
      store.setSelection(block.id, null)
    }
  }
  if (draft.doc.interactions === doc.interactions) return
  for (const condition of store.conditions([...ids, '*'])) {
    if (!condition.origin) continue
    const matches = (link: WorkbenchDoc['interactions'][number]) => link.enabled && link.target === condition.target
      && link.source === condition.origin && link.action.kind === 'filter' && link.action.field === condition.field
    if (draft.doc.interactions.some(matches) && !doc.interactions.some(matches)) {
      store.clearCondition([condition.target], condition.field, condition.origin)
    }
  }
}

export function changeCanvas(draft: CanvasDraft, doc: WorkbenchDoc,
  source: 'manual' | 'assistant' | 'restore' | 'history' = 'manual'): CanvasDraft {
  if (doc === draft.doc || doc.id !== draft.doc.id) return draft
  reconcileFilters(draft, doc)
  const history = source === 'history' ? draft.history : recordChange(draft.history, draft.doc, doc, source)
  const pageId = doc.pages.some(p => p.id === draft.pageId) ? draft.pageId : doc.pages[0]?.id ?? ''
  return selectCanvasTargets({ ...draft, doc, history, pageId, revision: draft.revision + 1,
    feedback: undefined, evidence: undefined, pendingEdit: undefined, recentActions: undefined },
  draft.selectedBlockIds ?? (draft.selectedBlockId ? [draft.selectedBlockId] : []))
}

export function stepCanvas(draft: CanvasDraft, direction: 'undo' | 'redo'): CanvasDraft {
  const next = moveHistory(draft.history, direction)
  if (!next || draft.saving || draft.pendingEdit) return draft
  return { ...changeCanvas(draft, next.doc, 'history'), history: next.history, recentIds: undefined, protectedIds: undefined }
}

export function applyCanvasResult(draft: CanvasDraft, result: CanvasResult): CanvasDraft {
  const doc = result.doc
  if (doc.id !== draft.doc.id || draft.saving) return draft
  // Keep the shared, immutable dataset rows across ordinary attribute changes.
  const sameSources = doc.dataSources === draft.doc.dataSources ||
    JSON.stringify(doc.dataSources) === JSON.stringify(draft.doc.dataSources)
  const next = changeCanvas(draft, sameSources ? { ...doc, dataSources: draft.doc.dataSources } : doc,
    result.kind === 'restoreColor' ? 'restore' : 'assistant')
  return { ...next, recentIds: result.targetIds, recentActions: result.actions, protectedIds: result.protectedIds,
    feedback: result.message, pendingEdit: undefined }
}

/** Recheck identity after the model returns. Selection alone does not invalidate a turn. */
export function receiveCanvasResult(draft: CanvasDraft, response: CanvasResponse, zh: boolean): CanvasDraft {
  if (response.docId !== draft.doc.id || response.pageId !== draft.pageId || draft.received.includes(response.requestId)) return draft
  const active = { ...draft, suggestions: undefined, received: [...draft.received.slice(-63), response.requestId] }
  const tell = (cn: string, en: string): CanvasDraft => ({ ...active, feedback: zh ? cn : en })
  if (draft.revision !== response.revision || draft.saving) return tell('画布已更新，请按当前内容重试。', 'Canvas changed. Retry on this version.')
  if (draft.pendingEdit) return tell('请先应用或取消当前预览。', 'Apply or dismiss the preview first.')
  let result: CanvasResult = response
  switch (response.kind) {
    case 'undo':
    case 'redo': return stepCanvas(active, response.kind)
    case 'explain':
      return { ...active, feedback: response.message, evidence: response.targetIds[0]
        ? { blockId: response.targetIds[0], category: response.category, requestId: response.requestId } : undefined }
    case 'select': return selectCanvasTargets(active, response.targetIds)
    case 'review': return { ...active, feedback: response.message, suggestions: response.options }
    case 'restoreColor': {
      const restore = restoreColors(active.history, active.doc, active.pageId, response.targetIds)
      if (!restore.doc) return tell('未找到可恢复的颜色修改。', 'No previous color change.')
      result = { ...response, doc: restore.doc, targetIds: restore.targetIds ?? [], preview: !!restore.conflict,
        message: restore.conflict ? (zh ? '颜色后来改过，请确认恢复效果。' : 'Color changed again. Review before restoring.')
          : (zh ? '已恢复颜色，保留其他修改。' : 'Previous colors restored.') }
      break
    }
    case 'correct': {
      const last = active.history.past.at(-1)
      const target = response.targetIds[0]
      const actions = target && retargetCanvasActions(active.recentActions ?? [], target)
      if (!actions?.length || last?.origin !== 'assistant') return tell('请指定要重新执行的修改。', 'Specify the edit to repeat.')
      result = executeCanvasActions(actions, { doc: last.before, pageId: active.pageId, selectedIds: [target],
        components: registry.all(), protectedIds: active.protectedIds })
      if (result.kind !== 'edit') return { ...active, feedback: result.message }
      break
    }
    case 'edit': break
    default: return { ...active, feedback: response.message }
  }
  return result.preview ? { ...active, pendingEdit: result, feedback: undefined } : applyCanvasResult(active, result)
}
