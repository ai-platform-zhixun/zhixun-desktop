import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { CanvasBridge, CanvasSnapshot } from '../shared/canvasResponse'
import type { WorkbenchDoc } from '../shared/types'
import type { Lang } from './i18n'
import { api } from './api'
import { queueGalleryScopeWrite } from './GalleryDraftReview'

export function useCanvasSnapshot(doc?: WorkbenchDoc, bridge?: CanvasBridge): CanvasSnapshot | undefined {
  const [clientId] = useState(() => crypto.randomUUID())
  // The app recomputes filters while rendering. Never stringify all business rows just to compare two scopes.
  const { recentBlockIds, revision, protectedBlockIds, filters } = bridge ?? {}
  const metadata = JSON.stringify({ recentBlockIds, protectedBlockIds, filters })
  return useMemo(() => doc && revision !== undefined
    ? { doc, clientId, revision, ...JSON.parse(metadata) } : undefined,
    [doc, clientId, revision, metadata])
}

/** The editor acknowledges a reply only after forwarding it to the very same working revision. */
export function useCanvasReplies(sessionId: string | undefined, snapshot: CanvasSnapshot | undefined, pageId: string,
  token: string | undefined, bridge: CanvasBridge | undefined) {
  const clientId = snapshot?.clientId
  const [error, setError] = useState('')
  const current = useRef({ snapshot, pageId, bridge, token })
  current.current = { snapshot, pageId, bridge, token }
  const last = useRef<string>()
  useEffect(() => {
    if (!sessionId || !clientId) return
    return () => queueGalleryScopeWrite(`canvas:${sessionId}`, async () => {
      try { await api.releaseCanvas(sessionId, clientId) }
      catch { /* The host also expires disconnected editors. */ }
    })
  }, [sessionId, clientId])
  useEffect(() => {
    setError('')
    if (!sessionId || !clientId || !token) return
    const controller = new AbortController()
    let timer: number | undefined
    const listen = async () => {
      try {
        const result = await api.canvasResult(sessionId, clientId, token, last.current,
          AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]))
        const active = current.current
        if (controller.signal.aborted || active.token !== token) return
        if (result && result.requestId !== last.current && active.snapshot?.revision === result.revision
          && result.pageId === active.pageId && result.docId === active.snapshot.doc.id) {
          active.bridge?.onResult(result)
        }
        if (result) last.current = result.requestId
        if (!controller.signal.aborted) timer = window.setTimeout(listen, result ? 0 : 150)
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason))
      }
    }
    void listen()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [sessionId, clientId, token])
  return error
}

export function CanvasTarget({ lang, ids, doc, pageId, onSelect }: {
  lang: Lang; ids: readonly string[]; doc?: WorkbenchDoc; pageId: string; onSelect?: CanvasBridge['onSelect']
}): ReactElement {
  const page = doc?.pages.find(item => item.id === pageId)
  const targets = page?.blocks.filter(block => ids.includes(block.id)) ?? []
  const names = targets.map(block => block.title || block.componentId)
  const single = names.length === 1 ? names[0] : undefined
  const text = lang === 'zh' ? ids.length ? `作用范围 · 已选 ${ids.length} 张卡片` : '作用范围 · 当前页'
    : ids.length ? `Scope · ${ids.length} selected cards` : 'Scope · Current page'
  return <div className="vw-gallery-chat-state" style={{ display: 'flex', alignItems: 'center', minWidth: 0, padding: '8px 12px', gap: 8, fontSize: 13 }}>
    {onSelect && ids.length ? <>
      <button type="button" className="vw-btn" title={names.join('、')} onClick={() => onSelect([...ids])}
        style={{ minWidth: 0 }}>
        <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{single ? `${text} · ${single}` : text}</span>
      </button>
      <button type="button" className="vw-btn" style={{ flexShrink: 0 }} onClick={() => onSelect([])}>{lang === 'zh' ? '清除' : 'Clear'}</button>
    </> : <span role="status">{text}</span>}
  </div>
}
