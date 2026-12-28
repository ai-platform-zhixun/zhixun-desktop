import { createElement as h, useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { App } from './client/app/App'
import { WorkbenchGallery } from './client/app/WorkbenchGallery'
import { VW_CSS } from './client/app/vw.css'
import { makeT, detectLang, type Lang } from './client/i18n'
import { WORKBENCH_CARD_CSS, WorkbenchToolCard } from './client/WorkbenchToolCard'
import { getWorkbenchOpen, publishWorkbenchOpen, selectActiveWorkbenchSession, subscribeWorkbenchOpen, type UseWorkbenchSessions, type WorkbenchOpen } from './client/sessionNavigation'
import { PROJECT_CONVERSATION_SLOT, ProjectConversation, ProjectConversationSlot, type NativeConversationSessions, type ProjectConversationInput } from './client/ProjectConversation'
import { GalleryConversation, type UseGalleryRunning } from './client/GalleryConversation'
import { WorkbenchIcon } from './client/WorkbenchIcon'

const NS = 'zx-visual-workbench'
const PANEL_ID = 'zx-visual-workbench'

const NO_SESSIONS = { byId: {} }
const useAbsentWorkbenchSessions: UseWorkbenchSessions = select => select(NO_SESSIONS)
const useAbsentWorkspaceHistory = () => undefined
type UseSessionStatus = (select: (status: ReadonlyMap<string, { running?: boolean }>) => boolean | undefined) => boolean | undefined
const useAbsentSessionStatus: UseSessionStatus = () => undefined

interface LocaleFace {
  getSnapshot?(): { active?: string }
  subscribe?(fn: () => void): () => void
}

interface ClientCtx {
  slots: {
    inject(key: string, callback: () => unknown): unknown
    register(options: Record<string, unknown>, component: (props: Record<string, unknown>) => ReactElement | null): () => void
  }
  locale?: LocaleFace
  sessions: NativeConversationSessions & { binding?(id: string): unknown }
  layout: { selectPanel(id: string | null): void }
  effect(effect: () => () => void, hint?: string): unknown
  get?(key: string): unknown
  on?(event: 'internal/service', listener: (name: string) => void): () => void
}

interface WorktableDrawer {
  hasPanel?(id: string): boolean
}

/** Injects the app-shell stylesheet once and removes it when the plugin unloads. */
function injectStyles(): () => void {
  const style = document.createElement('style')
  style.setAttribute('data-zx-visual-workbench', 'vw-css')
  style.textContent = VW_CSS + WORKBENCH_CARD_CSS
  document.head.appendChild(style)
  return () => { style.remove() }
}

function apply(ctx: ClientCtx): void {
  const langOf = (): Lang => detectLang(ctx.locale?.getSnapshot?.().active)
  const galleryNavigation = ctx.get?.('uiWorkspace') as Parameters<typeof WorkbenchGallery>[0]['navigation']
  const returnToSession = (): void => ctx.layout.selectPanel(null)
  const embedded = new Map<string, string>()
  const unconfirmedDraftTargets = new Set<string>()
  let previousEditorRequest: WorkbenchOpen | undefined
  const openSessionArtifact = (artifact: WorkbenchOpen): void => {
    if (artifact.projectId === undefined || embedded.get(artifact.projectId) !== artifact.sessionId) ctx.layout.selectPanel(PANEL_ID)
    publishWorkbenchOpen({ ...artifact })
  }
  function insertCreationPrompt(sessionId: string, prompt: string): boolean {
    const binding = ctx.sessions.binding?.(sessionId)
    const conversation = ctx.get?.('conversation') as { input?: {
      requestDraftInitialization(binding: unknown, options: { prompt: string; whenDraftExists: 'append' }): 'applied' | 'blocked' | 'preserved'
    } } | undefined
    if (!binding) return false
    const result = conversation?.input?.requestDraftInitialization(binding, { prompt, whenDraftExists: 'append' })
    return result === 'applied'
  }
  interface ComposerSnapshot { draft: string; draftRev: number; attachmentIds?: readonly string[]; occurrences?: readonly unknown[]; phase?: string }
  function creationInput(sessionId: string) {
    const binding = ctx.sessions.binding?.(sessionId) as { ctx?: unknown; session?: unknown } | undefined
    const conversation = ctx.get?.('conversation') as {
      sendSession?(session: unknown, text: string, attachments: readonly never[], mode: 'queue', signal: AbortSignal): Promise<{ kind: string }>
      input?: {
        requestDraftInitialization(binding: unknown, options: { prompt: string; whenDraftExists: 'keep' | 'replace' }): 'applied' | 'blocked' | 'preserved'
        for?(scope: unknown): { state?: { getSnapshot(): ComposerSnapshot }; submit(mode: 'queue', source: 'click'): void; notify?(level: 'error', text: string): void }
      }
    } | undefined
    const input = conversation?.input
    if (binding?.ctx && input?.for) return { binding, input, facade: input.for(binding.ctx), conversation }
  }
  function readCreationDraft(sessionId: string): ComposerSnapshot | undefined {
    return creationInput(sessionId)?.facade.state?.getSnapshot()
  }
  function submitCreationPrompt(sessionId: string, prompt: string, expectedDraftRev?: number): boolean {
    if (unconfirmedDraftTargets.has(sessionId)) return false
    const current = creationInput(sessionId)
    if (!current) return expectedDraftRev === undefined && insertCreationPrompt(sessionId, prompt)
    const { binding, input, facade, conversation } = current
    if (expectedDraftRev !== undefined) {
      const snapshot = facade.state?.getSnapshot()
      if (snapshot?.draftRev !== expectedDraftRev || snapshot.attachmentIds?.length || snapshot.occurrences?.length
        || snapshot.phase !== undefined && snapshot.phase !== 'plain') return false
    }
    const result = input.requestDraftInitialization(binding, { prompt, whenDraftExists: expectedDraftRev === undefined ? 'keep' : 'replace' })
    if (result === 'preserved') {
      if (!binding.session || !conversation?.sendSession) return false
      const report = () => facade.notify?.('error', langOf() === 'zh' ? '快捷出稿请求发送失败，请重试。' : 'The quick draft request could not be sent. Try again.')
      void conversation.sendSession(binding.session, prompt, [], 'queue', AbortSignal.timeout(12_000))
        .then(outcome => { if (outcome.kind !== 'success') report() }, report)
      return true
    }
    if (result !== 'applied') return false
    facade.submit('queue', 'click')
    return true
  }
  async function prepareTemplatePrompt(sessionId: string, prompt: string): Promise<boolean> {
    const reference = ctx.sessions.retain(sessionId, { source: 'workbenchProject', signal: AbortSignal.timeout(10000) })
    try {
      await reference.ready
      return insertCreationPrompt(sessionId, prompt)
    } finally {
      reference.release()
    }
  }
  function WorkbenchPanel(props: Record<string, unknown>): ReactElement {
    const [editing, setEditing] = useState(false)
    const [launch, setLaunch] = useState<Parameters<typeof App>[0]['launch']>()
    const [blockedTargets, setBlockedTargets] = useState<ReadonlySet<string>>(() => new Set(unconfirmedDraftTargets))
    const handleDraftTargetReady = useCallback((sessionId: string, ready: boolean) => {
      if (ready === !unconfirmedDraftTargets.has(sessionId)) return
      if (ready) unconfirmedDraftTargets.delete(sessionId)
      else unconfirmedDraftTargets.add(sessionId)
      setBlockedTargets(new Set(unconfirmedDraftTargets))
    }, [])
    const request = useSyncExternalStore(subscribeWorkbenchOpen, getWorkbenchOpen, getWorkbenchOpen)
    const openResult = request !== undefined && request !== previousEditorRequest
    useEffect(() => {
      if (openResult) {
        previousEditorRequest = request
        setEditing(true)
      }
    }, [openResult, request])
    const sessionContextKnown = typeof props['useSessions'] === 'function'
    const useSessions = sessionContextKnown ? props['useSessions'] as UseWorkbenchSessions : useAbsentWorkbenchSessions
    const currentSessionId = useSessions(selectActiveWorkbenchSession)
    const Provider = props['SessionProvider'] as Parameters<typeof ProjectConversation>[0]['SessionProvider'] | undefined
    const renderSlot = props['renderSlot'] as Parameters<typeof ProjectConversation>[0]['renderSlot'] | undefined
    const useSessionStatus = typeof props['useSessionStatus'] === 'function' ? props['useSessionStatus'] as UseSessionStatus : useAbsentSessionStatus
    const useRunning: UseGalleryRunning = sessionId => useSessionStatus(status => status.get(sessionId)?.running)
    const renderProjectConversation = Provider === undefined || renderSlot === undefined ? undefined
      : (project: ProjectConversationInput, onSessionBound: (sessionId: string | undefined) => void): ReactElement => h(ProjectConversation, {
        key: project.id, project, lang: langOf(), sessions: ctx.sessions, SessionProvider: Provider, renderSlot,
        onBound: sessionId => {
          if (sessionId === undefined) embedded.delete(project.id)
          else embedded.set(project.id, sessionId)
          onSessionBound(sessionId)
        },
      })
    const renderGalleryConversation = Provider && renderSlot
      ? (sessionId: string, canvas?: Parameters<typeof GalleryConversation>[0]['canvas'],
        draftReview?: Parameters<typeof GalleryConversation>[0]['draftReview']): ReactElement => h(GalleryConversation, {
        key: sessionId, sessionId, lang: langOf(), sessions: ctx.sessions, SessionProvider: Provider, renderSlot, canvas, draftReview, useRunning,
      }) : undefined
    if (!editing && !openResult) return h(WorkbenchGallery, {
      onReturn: returnToSession,
      lang: langOf(), onInsertPrompt: insertCreationPrompt, onSubmitPrompt: submitCreationPrompt, onReadPrompt: readCreationDraft,
      blockedDraftTargets: blockedTargets,
      onPrepareTemplatePrompt: prepareTemplatePrompt,
      onOpenCanvas: doc => { setLaunch({ doc }); setEditing(true) },
      useWorkspaceHistory: typeof props['useWorkspaceHistory'] === 'function'
        ? props['useWorkspaceHistory'] as Parameters<typeof WorkbenchGallery>[0]['useWorkspaceHistory'] : useAbsentWorkspaceHistory,
      ...(galleryNavigation === undefined ? {} : { navigation: galleryNavigation }),
      ...(renderProjectConversation === undefined ? {} : { renderStudioConversation: (project: ProjectConversationInput) =>
        renderProjectConversation(project, () => {}) }),
      ...(renderGalleryConversation ? { renderConversation: (sessionId: string, theme: 'light' | 'dark', composerActions: ReactElement) =>
        renderGalleryConversation(sessionId, undefined, { theme, onOpenCanvas: openSessionArtifact,
          onDraftTargetReady: handleDraftTargetReady, composerActions,
          regionAction: (session, prompt, send) => {
            const current = readCreationDraft(session)
            if (!current || current.draft.trim() || current.attachmentIds?.length || current.occurrences?.length) return false
            return send ? submitCreationPrompt(session, prompt, current.draftRev) : insertCreationPrompt(session, prompt)
          } }) } : {}),
    })
    return h(App, {
      lang: langOf(), makeT, onReturnToSession: returnToSession, sessionContextKnown,
      launch,
      onOpenGallery: () => { setLaunch(undefined); setEditing(false) },
      ...(currentSessionId === undefined ? {} : { currentSessionId }),
      ...(renderProjectConversation === undefined ? {} : { renderProjectConversation }),
      ...(renderGalleryConversation === undefined ? {} : { renderGalleryConversation }),
    })
  }
  const registerPanel = (): (() => void) => {
    const disposeMain = ctx.slots.inject('main', () => {
      const stopMain = ctx.slots.register(
        { name: 'main', key: PANEL_ID, children: { [PROJECT_CONVERSATION_SLOT]: { kind: 'single', scope: 'session' } } },
        WorkbenchPanel,
      )
      const stopConversation = ctx.slots.inject(PROJECT_CONVERSATION_SLOT, () => ctx.slots.register(
        { name: PROJECT_CONVERSATION_SLOT },
        props => h(ProjectConversationSlot, props as unknown as Parameters<typeof ProjectConversationSlot>[0]),
      ))
      return () => {
        if (typeof stopConversation === 'function') stopConversation()
        stopMain()
      }
    })
    return typeof disposeMain === 'function' ? disposeMain as () => void : () => {}
  }
  ctx.effect(injectStyles, 'zx-visual-workbench: app styles')
  ctx.effect(registerPanel, 'zx-visual-workbench: main panel')
  ctx.effect(() => {
    const dispose = ctx.slots.inject('sidebar.panellist', () => {
      let stopIcon: (() => void) | undefined
      const sync = () => {
        const drawer = ctx.get?.('worktableDrawer') as WorktableDrawer | undefined
        if (drawer?.hasPanel?.(PANEL_ID)) {
          stopIcon?.()
          stopIcon = undefined
          return
        }
        stopIcon ??= ctx.slots.register(
          { name: 'sidebar.panellist', id: PANEL_ID, order: 42, label: () => makeT(langOf())('app.title'), locale: NS },
          props => h(WorkbenchIcon, typeof props['size'] === 'number' ? { size: props['size'] } : {}),
        )
      }
      const stopWatch = ctx.on?.('internal/service', name => { if (name === 'worktableDrawer') sync() })
      sync()
      return () => { stopWatch?.(); stopIcon?.() }
    })
    return typeof dispose === 'function' ? dispose as () => void : () => {}
  }, 'zx-visual-workbench: fallback sidebar launcher')
  ctx.effect(() => {
    const dispose = ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
      {
        name: 'tool.call.toolview', key: 'visual_workbench', locale: NS,
        inject: (sessionId: string) => ({ ownerSessionId: sessionId }),
      },
      props => h(WorkbenchToolCard, {
        phase: props['phase'], block: props['block'], lang: langOf(), onOpen: openSessionArtifact,
        ...(typeof props['ownerSessionId'] === 'string' ? { ownerSessionId: props['ownerSessionId'] } : {}),
      }),
    ))
    return () => {
      if (typeof dispose === 'function') dispose()
      publishWorkbenchOpen(undefined)
    }
  }, 'zx-visual-workbench: conversation result card')
}

export const name = NS
export const inject = ['slots', 'locale', 'layout', 'sessions', 'uiWorkspace']
export { apply }
