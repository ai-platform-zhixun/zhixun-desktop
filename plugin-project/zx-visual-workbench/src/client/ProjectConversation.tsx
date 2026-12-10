import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { ProjectCanvasContext, ProjectConversationBinding } from '../shared/project-conversation'
import type { WorkbenchDoc } from '../shared/types'
import type { Lang } from './i18n'

export const PROJECT_CONVERSATION_SLOT = 'zx-visual-workbench.conversation'

export interface ProjectConversationInput {
  id: string
  name: string
  doc: WorkbenchDoc
  pageId: string
  selectedBlockId?: string | undefined
  selectedBlockIds?: readonly string[] | undefined
}

export interface NativeSessionReference {
  readonly sessionId: string
  readonly ready: Promise<unknown>
  release(): void
}

export interface NativeConversationSessions {
  retain(id: string, options: { source: 'workbenchProject'; signal: AbortSignal }): NativeSessionReference
}

type SessionProvider = (props: { session: NativeSessionReference; children: ReactNode }) => ReactNode
type RenderProjectSlot = (key: typeof PROJECT_CONVERSATION_SLOT, props: object) => ReactNode

interface ProjectConversationProps {
  project: ProjectConversationInput
  lang: Lang
  sessions: NativeConversationSessions
  SessionProvider: SessionProvider
  renderSlot: RenderProjectSlot
  onBound: (sessionId: string | undefined) => void
}

async function hostRequest(action: string, value: object, signal: AbortSignal): Promise<Record<string, unknown>> {
  const response = await fetch(`api/zx-visual-workbench/project-conversation-${action}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value), signal,
  })
  const result = await response.json() as Record<string, unknown>
  if (!response.ok || result['ok'] !== true) {
    const failure = result['error'] as { message?: string } | undefined
    throw new Error(failure?.message ?? '工作台对话服务暂不可用')
  }
  return result
}

function canvasContext(project: ProjectConversationInput): ProjectCanvasContext {
  const page = project.doc.pages.find(item => item.id === project.pageId)
  const selected = page?.blocks.find(block => block.id === project.selectedBlockId)
  return {
    pageId: project.pageId,
    ...(page ? { pageName: page.name, componentIds: page.blocks.slice(0, 24).map(block => block.componentId) } : {}),
    selectedBlockIds: [...project.selectedBlockIds ?? (selected ? [selected.id] : [])],
    blocks: page?.blocks.slice(0, 60).map(block => ({ id: block.id, componentId: block.componentId, title: block.title })),
    ...(selected ? { selectedComponentId: selected.componentId } : {}),
    sources: project.doc.dataSources.slice(0, 24).map(source => {
      const fields = new Set(source.fields ?? [])
      for (const row of source.rows) {
        for (const field of Object.keys(row)) fields.add(field)
        if (fields.size >= 128) break
      }
      return { id: source.id, name: source.name, fields: [...fields].slice(0, 128) }
    }),
  }
}

/** One native Session reference, owned by the mounted project conversation pane. */
export function ProjectConversation({ project, lang, sessions, SessionProvider, renderSlot, onBound }: ProjectConversationProps): ReactElement {
  const [reference, setReference] = useState<NativeSessionReference>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const context = useMemo(() => canvasContext(project), [project.doc, project.pageId, project.selectedBlockId, project.selectedBlockIds])
  const latest = useRef({ context, onBound })
  latest.current = { context, onBound }
  const lastPublished = useRef('')
  const contextKey = JSON.stringify(context)

  useEffect(() => {
    const controller = new AbortController()
    let owned: NativeSessionReference | undefined
    let reported: string | undefined
    setReference(undefined)
    setError('')
    void (async () => {
      try {
        const initial = latest.current.context
        const result = await hostRequest('open', { projectId: project.id, context: initial }, controller.signal)
        const binding = result['binding'] as ProjectConversationBinding | undefined
        if (binding?.projectId !== project.id || typeof binding.sessionId !== 'string' || binding.sessionId === '') {
          throw new Error('工作台对话与项目绑定不一致')
        }
        if (controller.signal.aborted) return
        lastPublished.current = JSON.stringify(initial)
        owned = sessions.retain(binding.sessionId, { source: 'workbenchProject', signal: controller.signal })
        await owned.ready
        if (controller.signal.aborted) return
        reported = binding.sessionId
        latest.current.onBound(reported)
        setReference(owned)
      } catch (failure) {
        if (!controller.signal.aborted) {
          owned?.release()
          owned = undefined
          setError(failure instanceof Error ? failure.message : String(failure))
        }
      }
    })()
    return () => {
      controller.abort()
      owned?.release()
      if (reported !== undefined) latest.current.onBound(undefined)
    }
  }, [project.id, sessions, attempt])

  useEffect(() => {
    if (reference === undefined || contextKey === lastPublished.current) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void hostRequest('context', { projectId: project.id, sessionId: reference.sessionId, context: JSON.parse(contextKey) }, controller.signal)
        .then(() => { lastPublished.current = contextKey }, failure => {
          if (!controller.signal.aborted) console.warn('Workbench conversation context was not updated.', failure)
        })
    }, 120)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [contextKey, project.id, reference])

  if (error) return <div className="vw-chat-status" role="alert">
    <span>{error}</span><button type="button" onClick={() => setAttempt(value => value + 1)}>{lang === 'zh' ? '重试' : 'Retry'}</button>
  </div>
  if (!reference) return <div className="vw-chat-status" role="status">{lang === 'zh' ? '正在连接项目对话' : 'Opening project conversation'}</div>
  return <div className="vw-project-conversation" data-project-conversation={project.id}>
    <SessionProvider session={reference}>{renderSlot(PROJECT_CONVERSATION_SLOT, {})}</SessionProvider>
  </div>
}

interface ConversationSlotProps {
  useSession: <T>(select: (state: { openState: string }) => T) => T
  renderFactorySlot: (name: string, input: object, options: object) => ReactNode
}

interface ConversationViewsProps {
  renderSlot: (slot: string, props: object) => ReactNode
}

function NativeTranscript({ renderSlot }: ConversationViewsProps): ReactElement {
  return <>{renderSlot('conversation.session', { view: 'chat' })}</>
}

/** Reuse the native Chat view and its full composer and attachment shell. */
export function ProjectConversationSlot({ useSession, renderFactorySlot }: ConversationSlotProps): ReactElement {
  const openState = useSession(state => state.openState)
  return <>{renderFactorySlot('conversation.content', { variant: 'embedded', phase: openState === 'loading' ? 'settling' : 'active', hero: false }, {
    slots: { views: NativeTranscript },
    fallback: <div className="vw-chat-status" role="status">智询会话组件暂不可用</div>,
  })}</>
}
