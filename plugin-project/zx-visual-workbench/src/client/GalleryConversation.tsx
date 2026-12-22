import type { CanvasBridge } from '../shared/canvasResponse'
import { CanvasTarget, useCanvasSnapshot, useCanvasReplies } from './CanvasConversation'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement, SyntheticEvent } from 'react'
import { PROJECT_CONVERSATION_SLOT, type NativeConversationSessions, type NativeSessionReference, type ProjectConversation } from './ProjectConversation'
import { api, type GalleryDraftState } from './api'
import { GalleryDraftContext, GalleryDraftReview, queueGalleryScopeWrite, type GalleryDraftReviewOptions } from './GalleryDraftReview'
import type { WorkbenchReceipt } from './sessionNavigation'
import { makeT, type Lang } from './i18n'
import type { DraftProgress, WorkbenchDoc } from '../shared/types'

type NativeView = Pick<Parameters<typeof ProjectConversation>[0], 'SessionProvider' | 'renderSlot'>

export type GalleryCanvasSelection = Pick<WorkbenchReceipt, 'artifactId' | 'revisionId'> & {
  pageId: string; selectedBlockIds: readonly string[]; dirty: boolean; canvas?: CanvasBridge; doc?: WorkbenchDoc
}

export type UseGalleryRunning = (sessionId: string) => boolean | undefined
const useMissingRunning: UseGalleryRunning = () => undefined

interface Props extends NativeView {
  sessionId: string
  lang: Lang
  sessions: NativeConversationSessions
  canvas?: GalleryCanvasSelection
  draftReview?: GalleryDraftReviewOptions
  useRunning?: UseGalleryRunning
}

export function GalleryConversation({ sessionId, lang, sessions, SessionProvider, renderSlot, canvas, draftReview, useRunning = useMissingRunning }: Props): ReactElement {
  const [session, setSession] = useState<NativeSessionReference>()
  const [error, setError] = useState('')
  const [scopeAttempt, retryScope] = useState(0)
  const snapshot = useCanvasSnapshot(canvas?.doc, canvas?.canvas)
  const scopeKey = JSON.stringify(canvas ? { artifactId: canvas.artifactId, revisionId: canvas.revisionId,
    pageId: canvas.pageId, selectedBlockIds: canvas.selectedBlockIds } : null)
  const scope = useMemo(() => ({ key: scopeKey, attempt: scopeAttempt, snapshot }), [scopeKey, scopeAttempt, snapshot])
  const [scopeSync, setScopeSync] = useState<{ scope: typeof scope; error?: string; token?: string }>()
  const [attempt, setAttempt] = useState(0)
  const [reviewRestored, setReviewRestored] = useState(false)
  const [draftProgress, setDraftProgress] = useState<DraftProgress>()

  useEffect(() => {
    const controller = new AbortController()
    let owned: NativeSessionReference | undefined
    setError('')
    void (async () => {
      try {
        owned = sessions.retain(sessionId, { source: 'workbenchProject', signal: controller.signal })
        await owned.ready
        if (!controller.signal.aborted) setSession(owned)
      } catch (failure) {
        owned?.release()
        owned = undefined
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : String(failure))
      }
    })()
    return () => { controller.abort(); owned?.release() }
  }, [sessionId, sessions, attempt])

  useEffect(() => {
    let superseded = false
    queueGalleryScopeWrite(`canvas:${sessionId}`, async () => {
      if (superseded) return
      try {
        const target = JSON.parse(scope.key)
        const token = await api.setGalleryCanvas(sessionId, target ? { ...target, snapshot: scope.snapshot } : undefined, AbortSignal.timeout(10_000))
        if (!superseded) setScopeSync({ scope, token })
      } catch (error) {
        if (!superseded) setScopeSync({ scope, error: error instanceof Error ? error.message : String(error) })
      }
    })
    return () => { superseded = true }
  }, [sessionId, scope])

  const t = makeT(lang)
  const token = scopeSync?.scope === scope ? scopeSync.token : undefined
  const replyError = useCanvasReplies(sessionId, snapshot, canvas?.pageId ?? '', token, canvas?.canvas)
  const scopeError = scopeSync?.scope === scope ? scopeSync.error || replyError : undefined
  const scopeReady = scopeSync?.scope === scope && !scopeError
  function conversation(targetReady: boolean): ReactElement {
    if (error) return <div className="vw-gallery-chat-state" role="alert">
      <span>{error}</span>
      <button type="button" className="vw-gallery-button" onClick={() => setAttempt(value => value + 1)}>{t('draft.retry')}</button>
    </div>
    if (session?.sessionId !== sessionId) return <p className="vw-gallery-chat-state" role="status">{lang === 'zh' ? '正在打开会话' : 'Opening chat'}</p>
    const requiresSave = canvas?.dirty === true && !token && scopeReady
    const blocked = !targetReady || !scopeReady || requiresSave
    return <div className="vw-project-conversation" data-gallery-conversation={sessionId}>
      {canvas && scopeReady && !requiresSave && <CanvasTarget lang={lang} ids={canvas.selectedBlockIds}
        pageId={canvas.pageId} doc={canvas.doc} onSelect={canvas.canvas?.onSelect} />}
      {(!scopeReady || requiresSave) && <div className="vw-gallery-chat-state" role={scopeError ? 'alert' : 'status'}>
        {requiresSave ? lang === 'zh' ? '请先保存当前修改，再继续用 AI 编辑。' : 'Save your changes to continue editing with AI.'
          : scopeError || t('draft.stageSync')}
        {scopeError && <button type="button" className="vw-gallery-button" onClick={() => retryScope(value => value + 1)}>{t('draft.retry')}</button>}
      </div>}
      <div ref={node => { if (node) node.inert = blocked }}
        onKeyDownCapture={blocked ? blockInteraction : undefined}
        onClickCapture={blocked ? blockInteraction : undefined}
        onSubmitCapture={blocked ? blockInteraction : undefined}
        style={{ display: 'flex', minHeight: 0, flex: '1 1 auto', flexDirection: 'column' }}>
        <SessionProvider session={session}>{renderSlot(PROJECT_CONVERSATION_SLOT, {})}</SessionProvider>
      </div>
    </div>
  }
  const sessionReady = session?.sessionId === sessionId && !error
  return draftReview && !canvas ? <GalleryDraftReview lang={lang} sessionId={sessionId} options={draftReview}
    stageReady={scopeReady && sessionReady && reviewRestored} progress={draftProgress}>
    {ready => <>
      {conversation(ready)}
      {sessionReady && <GalleryDraftStatus sessionId={sessionId} lang={lang} useRunning={useRunning}
        onRestored={setReviewRestored} onProgress={setDraftProgress} />}
    </>}
  </GalleryDraftReview> : conversation(true)
}

function blockInteraction(event: SyntheticEvent): void {
  event.preventDefault()
  event.stopPropagation()
}

function GalleryDraftStatus({ sessionId, lang, useRunning, onRestored, onProgress }: {
  sessionId: string; lang: Lang; useRunning: UseGalleryRunning; onRestored: (ready: boolean) => void
  onProgress: (progress: DraftProgress | undefined) => void
}): ReactElement | null {
  const running = useRunning(sessionId)
  const t = makeT(lang)
  const show = useContext(GalleryDraftContext)
  const shown = useRef<string>()
  const request = useRef<AbortController>()
  const [state, setState] = useState<GalleryDraftState>()
  const [restoreError, setRestoreError] = useState(false)
  const [restoreAttempt, retryRestore] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let reading = false
    const refresh = () => {
      if (reading) return
      reading = true
      void api.galleryDraftState(sessionId, controller.signal).then(next => {
        if (!controller.signal.aborted) { setState(next); setRestoreError(false) }
      }).catch(() => {
        if (!controller.signal.aborted) setRestoreError(true)
      }).finally(() => { reading = false })
    }
    refresh()
    const interval = running ? window.setInterval(refresh, 750) : window.setTimeout(refresh, 180)
    return () => { controller.abort(); window.clearInterval(interval) }
  }, [sessionId, running, restoreAttempt])
  useEffect(() => () => request.current?.abort(), [sessionId])
  useLayoutEffect(() => {
    if (!state) return
    onProgress(state.progress)
    const receipt = state?.request?.receipt ?? state?.latest
    if (receipt?.sessionId === sessionId && shown.current !== receipt.revisionId && show) {
      shown.current = receipt.revisionId
      show(receipt)
    }
    onRestored(true)
  }, [sessionId, show, state, onProgress, onRestored])

  function retry(requestId: number): void {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setRetrying(true)
    setRetryError('')
    void api.retryGalleryDraft(sessionId, requestId, controller.signal).then(next => {
      if (!controller.signal.aborted) setState(next)
    }).catch(error => { if (!controller.signal.aborted) setRetryError(error instanceof Error ? error.message : String(error)) })
      .finally(() => {
        if (request.current !== controller) return
        request.current = undefined
        setRetrying(false)
      })
  }

  const active = state?.request
  if (!state && restoreError) return <div className="vw-gallery-chat-state" role="alert">
    <span>{t('draft.failed')}</span>
    <button type="button" className="vw-gallery-button" onClick={() => { setRestoreError(false); retryRestore(value => value + 1) }}>{t('draft.retry')}</button>
  </div>
  if (retrying || running && active?.state === 'running') return <div className="vw-gallery-chat-state" role="status">
    <span>{t('draft.generating')}</span>
    {retrying && <button type="button" className="vw-gallery-button" onClick={() => request.current?.abort()}>{t('draft.cancel')}</button>}
  </div>
  if (running || (active?.state !== 'failed' && active?.state !== 'cancelled' && !retryError)) return null
  return <div className="vw-gallery-chat-state" role={active?.state === 'cancelled' ? 'status' : 'alert'}>
    <span>{retryError || active?.error || t(active?.state === 'cancelled' ? 'draft.cancelled' : 'draft.failed')}</span>
    {active?.retry && <button type="button" className="vw-gallery-button" onClick={() => retry(active.requestId)}>{t('draft.retry')}</button>}
  </div>
}
