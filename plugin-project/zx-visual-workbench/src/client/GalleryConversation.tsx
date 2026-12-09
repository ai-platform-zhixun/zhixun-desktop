import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { PROJECT_CONVERSATION_SLOT, type NativeConversationSessions, type NativeSessionReference, type ProjectConversation } from './ProjectConversation'
import type { Lang } from './i18n'

type NativeView = Pick<Parameters<typeof ProjectConversation>[0], 'SessionProvider' | 'renderSlot'>

interface Props extends NativeView {
  sessionId: string
  lang: Lang
  sessions: NativeConversationSessions
}

export function GalleryConversation({ sessionId, lang, sessions, SessionProvider, renderSlot }: Props): ReactElement {
  const [session, setSession] = useState<NativeSessionReference>()
  const [error, setError] = useState('')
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

  if (error) return <div className="vw-gallery-chat-state" role="alert">
    <span>{error}</span>
    <button type="button" className="vw-gallery-button" onClick={() => setAttempt(value => value + 1)}>{lang === 'zh' ? '重试' : 'Retry'}</button>
  </div>
  if (!session) return <p className="vw-gallery-chat-state" role="status">{lang === 'zh' ? '正在打开会话' : 'Opening chat'}</p>
  return <div className="vw-project-conversation" data-gallery-conversation={sessionId}>
    <SessionProvider session={session}>{renderSlot(PROJECT_CONVERSATION_SLOT, {})}</SessionProvider>
  </div>
}
