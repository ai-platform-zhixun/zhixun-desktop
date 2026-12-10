import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { PROJECT_CONVERSATION_SLOT, type NativeConversationSessions, type NativeSessionReference, type ProjectConversation } from './ProjectConversation'
import { api } from './api'
import { GalleryDraftReview, type GalleryDraftReviewOptions } from './GalleryDraftReview'
import type { WorkbenchReceipt } from './sessionNavigation'
import type { Lang } from './i18n'

type NativeView = Pick<Parameters<typeof ProjectConversation>[0], 'SessionProvider' | 'renderSlot'>

export type GalleryCanvasSelection = Pick<WorkbenchReceipt, 'artifactId' | 'revisionId'> & {
  pageId: string; selectedBlockIds: readonly string[]; dirty: boolean
}

interface Props extends NativeView {
  sessionId: string
  lang: Lang
  sessions: NativeConversationSessions
  canvas?: GalleryCanvasSelection
  draftReview?: GalleryDraftReviewOptions
}

export function GalleryConversation({ sessionId, lang, sessions, SessionProvider, renderSlot, canvas, draftReview }: Props): ReactElement {
  const [session, setSession] = useState<NativeSessionReference>()
  const [error, setError] = useState('')
  const [synced, setSynced] = useState('')
  const [scopeError, setScopeError] = useState('')
  const scopeKey = JSON.stringify(canvas ? { artifactId: canvas.artifactId, revisionId: canvas.revisionId,
    pageId: canvas.pageId, selectedBlockIds: canvas.selectedBlockIds } : null)
  const [attempt, setAttempt] = useState(0)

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
    const controller = new AbortController()
    setScopeError('')
    void api.setGalleryCanvas(sessionId, JSON.parse(scopeKey) ?? undefined, controller.signal)
      .then(() => { if (!controller.signal.aborted) setSynced(scopeKey) })
      .catch(error => { if (!controller.signal.aborted) setScopeError(error instanceof Error ? error.message : String(error)) })
    return () => controller.abort()
  }, [sessionId, scopeKey, attempt])

  if (error) return <div className="vw-gallery-chat-state" role="alert">
    <span>{error}</span>
    <button type="button" className="vw-gallery-button" onClick={() => setAttempt(value => value + 1)}>{lang === 'zh' ? '重试' : 'Retry'}</button>
  </div>
  if (!session) return <p className="vw-gallery-chat-state" role="status">{lang === 'zh' ? '正在打开会话' : 'Opening chat'}</p>
  const conversation = <div className="vw-project-conversation" data-gallery-conversation={sessionId}>
    {canvas && <p className="vw-gallery-chat-state" role="status">
      {canvas.dirty ? lang === 'zh' ? '保存当前修改后即可继续用 AI 编辑。' : 'Save your changes to continue editing with AI.'
        : scopeError || (lang === 'zh' ? canvas.selectedBlockIds.length ? `作用范围 · 已选 ${canvas.selectedBlockIds.length} 张卡片` : '作用范围 · 当前页' :
          canvas.selectedBlockIds.length ? `Scope · ${canvas.selectedBlockIds.length} selected cards` : 'Scope · Current page')}
      {scopeError && <button type="button" className="vw-gallery-button" onClick={() => setAttempt(value => value + 1)}>{lang === 'zh' ? '重试' : 'Retry'}</button>}
    </p>}
    <div style={{ display: canvas && (canvas.dirty || synced !== scopeKey || Boolean(scopeError)) ? 'none' : 'flex',
      minHeight: 0, flex: '1 1 auto', flexDirection: 'column' }}>
      <SessionProvider session={session}>{renderSlot(PROJECT_CONVERSATION_SLOT, {})}</SessionProvider>
    </div>
  </div>
  return draftReview && !canvas ? <GalleryDraftReview lang={lang} sessionId={sessionId} options={draftReview}>
    {conversation}
  </GalleryDraftReview> : conversation
}
