import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { DataSource, WorkbenchDoc } from '../../shared/types'
import { applyTemplate, insertComponent } from '../../shared/editing'
import { createSampleDataset } from '../../shared/sampleDatasets'
import type { TemplateScope } from '../../shared/editing'
import type { Lang } from '../i18n'
import { api } from '../api'
import { registry } from '../registry'
import { defaultPropsOf, defaultStyleOf } from '../runtime/BlockFrame'
import { FilterStore } from '../runtime/eventBus'
import { getWorkbenchOpen, loadSessionWorkbench, subscribeWorkbenchOpen } from '../sessionNavigation'
import type { WorkbenchOpen, WorkbenchReceipt } from '../sessionNavigation'
import type { GalleryCanvasSelection } from '../GalleryConversation'
import { CatalogPage } from './CatalogPage'
import { DetailPage } from './DetailPage'
import type { ComponentSettings } from './DetailPage'
import { BuilderPage } from './BuilderPage'
import { ProjectsPage } from './ProjectsPage'
import { blankWorkbench } from './workbenchDocument'
import { InsertToolbar } from './InsertToolbar'
import { FloatingLibrary } from './FloatingLibrary'
import { recommendComponentBinding } from './componentRecommendations'
import type { ComponentBindingRecommendation } from './componentRecommendations'
import type { CanvasBridge } from '../../shared/canvasResponse'
import { runCanvasCommand } from '../../shared/canvasOperations'
import { createHistory } from './canvasHistory'
import { applyCanvasResult, changeCanvas, receiveCanvasResult, selectCanvasTargets, stepCanvas } from './canvasSession'
import type { CanvasDraft as Draft } from './canvasSession'

type PageId = 'builder' | 'projects'
type Translate = (key: string) => string

export interface ProjectConversationContext {
  canvas?: CanvasBridge
  id: string
  name: string
  doc: WorkbenchDoc
  pageId: string
  selectedBlockId?: string
  selectedBlockIds?: readonly string[]
}

export interface AppProps {
  lang: Lang
  makeT: (lang: Lang) => Translate
  onReturnToSession?: () => void
  onOpenGallery?: () => void
  currentSessionId?: string
  sessionContextKnown?: boolean
  launch?: { doc?: WorkbenchDoc }
  renderGalleryConversation?: (sessionId: string, canvas: GalleryCanvasSelection) => ReactElement
  renderProjectConversation?: (project: ProjectConversationContext, onSessionBound: (sessionId: string | undefined) => void) => ReactElement
}

// The host unmounts the main panel when returning to the conversation.
const sessionDrafts = new Map<string, Draft>()
let standaloneDraft: Draft | undefined
let lastDraft: Draft | undefined
let draftVersion = 0
let consumedRequest: WorkbenchOpen | undefined
const draftListeners = new Set<() => void>()
function subscribeDraft(listener: () => void): () => void {
  draftListeners.add(listener)
  return () => { draftListeners.delete(listener) }
}
function setDraft(draft: Draft): void {
  lastDraft = draft
  if (draft.receipt) sessionDrafts.set(draft.receipt.sessionId, draft)
  else standaloneDraft = draft
  for (const listener of draftListeners) listener()
}

type OpenRequest = { doc: WorkbenchDoc; receipt?: WorkbenchReceipt; preview?: WorkbenchOpen; pageId?: string }

function newDraft({ doc, receipt, pageId }: OpenRequest): Draft {
  return {
    doc, savedDoc: doc, receipt,
    key: ++draftVersion,
    revision: 0, history: createHistory(), received: [],
    pageId: doc.pages.find(page => page.id === pageId)?.id ?? doc.pages[0]?.id ?? '',
    filterStore: new FilterStore(),
  }
}

function rememberProject(id: string): void {
  try { localStorage.setItem('zx-visual-workbench:last-project', id) } catch {}
}

export function App({ lang, makeT, onReturnToSession, onOpenGallery, currentSessionId, sessionContextKnown, renderProjectConversation, renderGalleryConversation, launch }: AppProps): ReactElement {
  const t = useMemo(() => makeT(lang), [lang, makeT])
  const [standalone, setStandalone] = useState(false)
  const getDraft = () => sessionContextKnown
    ? (!standalone && currentSessionId ? sessionDrafts.get(currentSessionId) : undefined) ?? standaloneDraft
    : lastDraft
  const draft = useSyncExternalStore(subscribeDraft, getDraft, getDraft)
  const request = useSyncExternalStore(subscribeWorkbenchOpen, getWorkbenchOpen, getWorkbenchOpen)
  const [page, setPage] = useState<PageId>('builder')
  const [toolbar, setToolbar] = useState(() => {
    try { return localStorage.getItem('zx-visual-workbench:insert-bar') !== 'collapsed' } catch { return true }
  })
  const [library, setLibrary] = useState(false)
  const libraryId = useId()
  const chatId = useId()
  const [left, setLeft] = useState<{ key: number; pane: 'chat' | 'closed'; visited: boolean }>()
  const defaultPane = draft?.receipt?.gallerySession && renderGalleryConversation ? 'chat' : 'closed'
  const side = draft && left?.key === draft.key ? left.pane : defaultPane
  const chatOpen = side === 'chat'
  const visited = chatOpen || !!(draft && left?.key === draft.key && left.visited)
  const chooseSide = (pane: 'chat' | 'closed') => {
    if (draft) setLeft({ key: draft.key, pane, visited: visited || pane === 'chat' })
  }
  const libraryContent = useRef<HTMLDivElement>(null)
  const toolbarButton = useRef<HTMLButtonElement>(null)
  const toolbarId = useId()
  const expandLibraryButton = useRef<HTMLButtonElement>(null)
  const toggleToolbar = (open: boolean) => {
    setToolbar(open)
    if (!open) setLibrary(false)
    try { localStorage.setItem('zx-visual-workbench:insert-bar', open ? 'expanded' : 'collapsed') } catch {}
  }
  useEffect(() => {
    setLibrary(false)
    setSelectedComponentId(undefined)
  }, [draft?.key, page])
  useEffect(() => {
    if (!library) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('.vw-library-dock')) setLibrary(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [library])
  const [selectedComponentId, setSelectedComponentId] = useState<string>()
  const [pending, setPending] = useState<OpenRequest>()
  const [boundChat, setBoundChat] = useState<{ projectId: string; sessionId: string }>()
  const [chatStart, setChatStart] = useState<{ projectId: string; state: 'busy' | 'ready' | 'error'; error?: string }>()
  const [candidate, setCandidate] = useState<WorkbenchOpen>()
  const [beforeGeneration, setBeforeGeneration] = useState<{ previous: Draft; applied: WorkbenchDoc }>()
  const handledLaunch = useRef<typeof launch>()

  useEffect(() => {
    if (launch || getDraft()) return
    let canceled = false
    const restore = async () => {
      let doc: WorkbenchDoc | undefined
      try {
        const id = localStorage.getItem('zx-visual-workbench:last-project')
        if (id) doc = await api.getProject(id)
      } catch {}
      if (!canceled && !getDraft() && getWorkbenchOpen() === consumedRequest) setDraft(newDraft({ doc: doc ?? blankWorkbench(t) }))
    }
    void restore()
    return () => { canceled = true }
  }, [currentSessionId, sessionContextKnown, standalone])

  const activate = (next: OpenRequest): void => {
    setDraft(newDraft(next))
    setStandalone(next.receipt === undefined)
    setCandidate(next.preview)
    setPage('builder')
    setSelectedComponentId(undefined)
    if (!next.receipt && next.doc.updatedAt) rememberProject(next.doc.id)
  }
  const openDoc = (next: OpenRequest): void => {
    if (sessionContextKnown && next.receipt && next.receipt.sessionId !== currentSessionId) return
    const activeDraft = getDraft()
    if (activeDraft && (activeDraft.saving || activeDraft.doc !== activeDraft.savedDoc)) {
      setPending(next)
      return
    }
    activate(next)
  }
  useEffect(() => {
    if (!launch || handledLaunch.current === launch) return
    handledLaunch.current = launch
    const doc = launch.doc ?? blankWorkbench(t)
    if (getDraft()?.doc.id !== doc.id) openDoc({ doc })
  }, [launch, t])
  useEffect(() => {
    if (request === undefined || request === consumedRequest) return
    if (request.canvasPageId !== undefined) {
      if (sessionContextKnown && request.sessionId !== currentSessionId) return
      consumedRequest = request
      const { canvasPageId, projectId: _projectId, doc, ...receipt } = request
      openDoc({ doc, receipt, pageId: canvasPageId })
      return
    }
    if (request.projectId !== undefined) {
      if (boundChat && boundChat.projectId === request.projectId && request.sessionId !== boundChat.sessionId) return
      if (request.projectId === draft?.doc.id) {
        consumedRequest = request
        setCandidate(request)
        setPage('builder')
        return
      }
      let canceled = false
      void api.getProject(request.projectId).then(doc => {
        if (canceled || consumedRequest === request) return
        consumedRequest = request
        openDoc({ doc, preview: request })
      }, () => {
        if (canceled || consumedRequest === request) return
        consumedRequest = request
        const { projectId: _projectId, doc, ...receipt } = request
        if (receipt.sessionId === currentSessionId || !sessionContextKnown) openDoc({ doc, receipt })
      })
      return () => { canceled = true }
    }
    if (sessionContextKnown && request.sessionId !== currentSessionId) return
    consumedRequest = request
    const { doc, ...receipt } = request
    if (receipt.baseRevisionId && draft?.receipt?.artifactId === receipt.artifactId) {
      setCandidate(request)
      setPage('builder')
      return
    }
    if (receipt.baseRevisionId) {
      let canceled = false
      void loadSessionWorkbench({ ...receipt, revisionId: receipt.baseRevisionId, baseRevisionId: undefined }).then(base => {
        if (canceled) return
        const { doc: baseDoc, ...baseReceipt } = base
        openDoc({ doc: baseDoc, receipt: baseReceipt, preview: request })
      }).catch(error => console.warn('Could not load the canvas edit base.', error))
      return () => { canceled = true }
    }
    openDoc({ doc, receipt })
  }, [request, currentSessionId, sessionContextKnown, draft?.doc.id, boundChat])

  const openComponent = (componentId: string) => {
    setSelectedComponentId(componentId)
  }
  const addToCanvas = (componentId: string, settings?: ComponentSettings, suggested?: ComponentBindingRecommendation) => {
    const definition = registry.get(componentId)
    if (definition === undefined) return
    const current = getDraft() ?? newDraft({ doc: blankWorkbench(t) })
    const sample = definition.sample()
    const binding = suggested ?? (!settings ? recommendComponentBinding(definition, current.doc.dataSources) : undefined)
    const source = binding && current.doc.dataSources.find(item => item.id === binding.sourceId)
    const defaults = defaultPropsOf(definition)
    if (!settings && binding && source?.classification !== 'sample') {
      if (componentId === 'dsh-context.donut') defaults.unit = ''
      if (componentId === 'ui.metric-card' && binding.mapping.value) defaults.label = binding.mapping.value
    }
    const result = insertComponent(
      current.doc, current.pageId, definition,
      { rows: source ? source.rows : sample.rows, mapping: settings?.mapping ?? binding?.mapping ?? sample.mapping },
      {
        title: definition.name[lang],
        sampleName: `${definition.name[lang]} · ${t('builder.sampleData')}`,
        props: settings?.props ?? defaults,
        style: settings?.style ?? defaultStyleOf(definition),
        transforms: settings?.transforms,
        preferredSourceId: source?.id,
      },
    )
    setDraft(selectCanvasTargets(changeCanvas(current, result.doc), [result.block.id]))
    setSelectedComponentId(undefined)
    setPage('builder')
  }
  const applyToCanvas = (template: WorkbenchDoc, scope: TemplateScope) => {
    const current = getDraft()
    if (current === undefined) return
    const doc = applyTemplate(current.doc, template, scope, current.pageId)
    const appended = doc.pages[current.doc.pages.length]
    setDraft({ ...changeCanvas(current, doc), pageId: appended?.id ?? current.pageId, selectedBlockId: undefined, selectedBlockIds: undefined })
    setPage('builder')
  }
  const saveDraft = async (fork = false): Promise<void> => {
    const saving = getDraft()
    if (saving === undefined || saving.saving || saving.pendingEdit) return
    setDraft({ ...saving, saving: true })
    try {
      const result = saving.receipt
        ? await api.saveSessionWorkbench(saving.doc, saving.receipt, fork)
        : await api.saveProject(saving.doc, 'builder save').then(() => ({ doc: saving.doc, receipt: undefined }))
      if (!saving.receipt) rememberProject(saving.doc.id)
      const current = saving.receipt ? sessionDrafts.get(saving.receipt.sessionId) : standaloneDraft
      if (current?.key === saving.key) {
        setDraft({
          ...current, saving: false, revision: current.revision + 1, doc: current.doc === saving.doc ? result.doc : current.doc,
          savedDoc: result.doc, receipt: result.receipt ? { ...result.receipt, gallerySession: saving.receipt?.gallerySession } : undefined,
        })
      }
    } finally {
      const current = saving.receipt ? sessionDrafts.get(saving.receipt.sessionId) : standaloneDraft
      if (current?.key === saving.key && current.saving) setDraft({ ...current, saving: false })
    }
  }
  const navigate = (id: PageId) => {
    if (id === 'builder' && getDraft() === undefined) setDraft(newDraft({ doc: blankWorkbench(t) }))
    setPage(id)
  }
  const openLatest = async () => {
    const receipt = getDraft()?.receipt
    if (!receipt) return
    const latest = (await api.listSessionWorkbenches(receipt.sessionId)).find(item => item.artifactId === receipt.artifactId)
    if (!latest) throw new Error(t('projects.noSessionResults'))
    const { doc, ...nextReceipt } = await loadSessionWorkbench(latest)
    openDoc({ doc, receipt: nextReceipt })
  }
  const chatReady = (id: string): boolean => {
    if (chatStart?.projectId === id && chatStart.state === 'ready') return true
    try { return localStorage.getItem(`zx-visual-workbench:chat:${id}`) === '1' } catch { return false }
  }
  const startChat = async () => {
    const active = getDraft()
    if (!active || chatStart?.state === 'busy' || active.saving) return
    const projectId = active.doc.id
    setChatStart({ projectId, state: 'busy' })
    try {
      await api.saveProject(active.doc, 'open project conversation')
      rememberProject(projectId)
      try { localStorage.setItem(`zx-visual-workbench:chat:${projectId}`, '1') } catch {}
      const current = active.receipt ? sessionDrafts.get(active.receipt.sessionId) : standaloneDraft
      if (current?.key === active.key && !current.receipt) setDraft({ ...current, savedDoc: active.doc })
      setChatStart({ projectId, state: 'ready' })
    } catch (cause) {
      setChatStart({ projectId, state: 'error', error: cause instanceof Error ? cause.message : String(cause) })
    }
  }
  const importData = async (file: File) => {
    const active = getDraft()
    if (!active || active.saving) throw new Error(t('builder.waitForSave'))
    const table = await api.importData(file)
    const current = getDraft()
    if (current?.key !== active.key) return
    const source: DataSource = {
      id: `source-${crypto.randomUUID()}`, name: file.name, kind: 'inline', rows: table.rows, fields: table.fields, classification: 'internal',
    }
    const doc = { ...current.doc, dataSources: [source, ...current.doc.dataSources] }
    const persisted = chatReady(doc.id)
    if (persisted) {
      await api.saveProject(doc, 'import data')
      rememberProject(doc.id)
    }
    const latest = getDraft()
    if (latest?.key !== active.key) return
    setDraft({
      ...changeCanvas(latest, latest === current ? doc : { ...latest.doc, dataSources: [source, ...latest.doc.dataSources] }),
      savedDoc: !latest.receipt && persisted ? doc : latest.savedDoc,
    })
  }
  const addSampleDataset = (id: string): string => {
    const active = getDraft()
    if (!active || active.saving) throw new Error(t('builder.waitForSave'))
    const source = createSampleDataset(id)
    if (!source?.dataset) throw new Error(t('workspace.sampleUnavailable'))
    const version = source.dataset
    const existing = active.doc.dataSources.find(item => item.dataset?.datasetId === version.datasetId && item.dataset.version === version.version)
    if (existing) return existing.id
    if (active.doc.dataSources.some(item => item.id === source.id)) source.id = `source-${crypto.randomUUID()}`
    const doc = { ...active.doc, dataSources: [...active.doc.dataSources, source] }
    setDraft(changeCanvas(active, doc))
    return source.id
  }
  const activeCandidate = candidate && (candidate.projectId === draft?.doc.id && candidate.projectId !== undefined
    || candidate.baseRevisionId !== undefined && candidate.artifactId === draft?.receipt?.artifactId) ? candidate : undefined
  const canApplyCandidate = !activeCandidate?.baseRevisionId
    || draft?.receipt?.revisionId === activeCandidate.baseRevisionId && draft?.doc === draft?.savedDoc
  const applyCandidate = () => {
    const active = getDraft()
    if (!activeCandidate || !active || active.saving || !canApplyCandidate
      || active.doc.id !== (activeCandidate.projectId ?? activeCandidate.artifactId)) return
    const applied = { ...activeCandidate.doc, id: active.doc.id, name: active.doc.name }
    setBeforeGeneration({ previous: active, applied })
    setDraft({
      ...changeCanvas(active, applied, 'assistant'),
      pageId: activeCandidate.pageId ?? activeCandidate.doc.pages[0]?.id ?? '', selectedBlockId: undefined,
      selectedBlockIds: undefined,
    })
    setCandidate(undefined)
  }
  const undoCandidate = beforeGeneration && beforeGeneration.applied === draft?.doc ? () => {
    const active = getDraft()
    if (!active || active.doc !== beforeGeneration.applied || active.saving) return
    setDraft(stepCanvas(active, 'undo'))
    setBeforeGeneration(undefined)
  } : undefined
  const showLibrary = () => {
    setPage('builder')
    toggleToolbar(true)
    if (chatOpen && (libraryContent.current?.closest('.vw-canvas-shell')?.clientWidth ?? Infinity) <= 820) chooseSide('closed')
    setLibrary(true)
    requestAnimationFrame(() => {
      const panel = libraryContent.current
      const first = panel?.querySelector<HTMLElement>('input[type="search"]') ?? panel?.querySelector<HTMLElement>('button')
      first?.focus()
    })
  }
  const hideLibrary = () => {
    setLibrary(false)
    requestAnimationFrame(() => expandLibraryButton.current?.focus())
  }
  const projectId = draft?.doc.id
  const updateActive = (mutate: (active: Draft) => Draft) => {
    const current = getDraft()
    if (current && current.key === draft?.key) {
      const updated = mutate(current)
      if (updated !== current) setDraft(updated)
    }
  }
  const step = (direction: 'undo' | 'redo') => updateActive(active => stepCanvas(active, direction))
  const cancelEdit = () => updateActive(active => ({ ...active, pendingEdit: undefined, feedback: undefined, revision: active.revision + 1 }))
  const store = draft?.filterStore
  const targets = useMemo(() => ['*', ...(draft?.doc.pages.find(p => p.id === draft.pageId)?.blocks ?? []).map(b => b.id)],
    [draft?.doc, draft?.pageId])
  const conditions = useSyncExternalStore(listener => store?.subscribe(listener) ?? (() => {}),
    () => JSON.stringify(store?.conditions(targets) ?? []), () => '[]')
  const filters = useMemo(() => {
    const active: ReturnType<FilterStore['conditions']> = JSON.parse(conditions)
    return Object.fromEntries(targets.slice(1).map(id => [id, Object.fromEntries(active
      .filter(c => c.target === '*' || c.target === id).map(c => [c.field, c.value]))]))
  }, [targets, conditions])
  const bridge: CanvasBridge | undefined = draft && page === 'builder' ? {
    revision: draft.revision, recentBlockIds: draft.recentIds, protectedBlockIds: draft.protectedIds,
    filters,
    onResult: response => updateActive(active => receiveCanvasResult(active, response, lang === 'zh')),
    onSelect: ids => updateActive(active => selectCanvasTargets(active, ids)),
  } : undefined
  const chatStatus = chatStart && chatStart.projectId === projectId ? chatStart : undefined
  const galleryChat = draft?.receipt?.gallerySession === true && renderGalleryConversation
    ? renderGalleryConversation(draft.receipt.sessionId, {
      artifactId: draft.receipt.artifactId, revisionId: draft.receipt.revisionId, pageId: draft.pageId,
      selectedBlockIds: draft.selectedBlockIds ?? (draft.selectedBlockId ? [draft.selectedBlockId] : []),
      dirty: draft.doc !== draft.savedDoc, doc: draft.doc, canvas: bridge,
    }) : undefined
  const chat = galleryChat ?? (draft && renderProjectConversation && (
    chatReady(draft.doc.id)
      ? renderProjectConversation({ id: draft.doc.id, name: draft.doc.name, doc: draft.doc, pageId: draft.pageId,
          selectedBlockId: draft.selectedBlockId, selectedBlockIds: draft.selectedBlockIds, canvas: bridge },
          sessionId => setBoundChat(current => {
            const id = draft.doc.id
            if (!sessionId) return current?.projectId === id ? undefined : current
            return current?.projectId === id && current.sessionId === sessionId ? current : { projectId: id, sessionId }
          }))
      : <div className="vw-chat-start">
          <p>{t('workspace.chatIntro')}</p>
          <button type="button" className="vw-btn vw-btn-primary" onClick={() => void startChat()}
            disabled={chatStatus?.state === 'busy' || draft.saving}>{t(chatStatus?.state === 'busy' ? 'workspace.chatStarting' : 'workspace.chatStart')}</button>
          {chatStatus?.error && <p role="alert">{chatStatus.error}</p>}
        </div>
  ))
  return (
    <div className="vw-root vw-shell vw-canvas-shell" data-left={page === 'builder' ? side : 'closed'} style={{ height: '100%' }} onKeyDown={event => {
      if (!draft || page !== 'builder' || event.defaultPrevented || event.nativeEvent.isComposing) return
      if ((event.target as HTMLElement).closest('input,textarea,select,[contenteditable=true],.vw-chat-overlay')) return
      if (event.key === 'Escape' && draft.pendingEdit) { event.preventDefault(); cancelEdit(); return }
      if (!(event.ctrlKey || event.metaKey) || event.altKey || !['z', 'y'].includes(event.key.toLowerCase())) return
      event.preventDefault()
      step(event.shiftKey || event.key.toLowerCase() === 'y' ? 'redo' : 'undo')
    }}>
      <nav className="vw-workspace-header" aria-label={t('app.title')}>
        <div className="vw-left-switch">
          {chat && page === 'builder' && <button type="button" className="vw-btn vw-btn-ghost" aria-controls={chatId}
            aria-pressed={chatOpen} onClick={() => chooseSide(chatOpen ? 'closed' : 'chat')}>
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M3 3h14v11H8l-5 3zM6 7h8M6 10h5"/></svg>{t('workspace.chat')}
          </button>}
          {page === 'builder' && <button type="button" className="vw-btn vw-btn-ghost vw-insert-toggle"
            ref={toolbarButton} aria-controls={toolbarId} aria-expanded={toolbar}
            onClick={() => toggleToolbar(!toolbar)} title={lang === 'zh' ? '显示或收起组件栏' : 'Toggle insert toolbar'}>
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z"/></svg>
            {lang === 'zh' ? '组件栏' : 'Insert'}
          </button>}
          {chatOpen && page === 'builder' && <button type="button" className="vw-btn vw-btn-ghost vw-fold-chat"
            aria-label={t('workspace.closePanel')} title={t('workspace.closePanel')} onClick={() => chooseSide('closed')}>
            <svg aria-hidden="true" viewBox="0 0 20 20"><rect x="2" y="3" width="16" height="14" rx="2"/><path d="M8 3v14m6-10-3 3 3 3"/></svg>
          </button>}
        </div>
        {draft && page === 'builder' && <>
          <button type="button" className="vw-btn vw-btn-ghost" disabled={draft.saving || !!draft.pendingEdit || !draft.history.past.length}
            aria-keyshortcuts="Control+z" title="Ctrl+Z" onClick={() => step('undo')}>{lang === 'zh' ? '撤销' : 'Undo'}</button>
          <button type="button" className="vw-btn vw-btn-ghost" disabled={draft.saving || !!draft.pendingEdit || !draft.history.future.length}
            aria-keyshortcuts="Control+y" title="Ctrl+Y" onClick={() => step('redo')}>{lang === 'zh' ? '重做' : 'Redo'}</button>
          <span className="vw-faint">{draft.saving ? (lang === 'zh' ? '保存中' : 'Saving')
            : draft.doc !== draft.savedDoc ? (lang === 'zh' ? '未保存' : 'Unsaved') : ''}</span>
          {draft.feedback && <span role="status" className="vw-edit-feedback" title={draft.feedback}>{draft.feedback}</span>}
          {draft.suggestions?.map(option => <button key={option.label} type="button" className="vw-btn"
            disabled={draft.saving} onClick={() => updateActive(active => {
              if (!active.suggestions?.includes(option)) return active
              const result = runCanvasCommand(option.text, { doc: active.doc, pageId: active.pageId,
                selectedIds: option.targetIds, protectedIds: active.protectedIds, components: registry.all(), filters })
              return receiveCanvasResult(active, { ...result, requestId: crypto.randomUUID(), docId: active.doc.id,
                pageId: active.pageId, revision: active.revision }, lang === 'zh')
            })}>{option.label}</button>)}
        </>}
        <div className="vw-canvas-nav">
          <button type="button" className="vw-btn vw-btn-ghost" aria-current={page === 'builder' ? 'page' : undefined}
            onClick={() => navigate('builder')}>{t('nav.builder')}</button>
          <button type="button" className="vw-btn vw-btn-ghost" aria-current={page === 'projects' ? 'page' : undefined}
            onClick={() => navigate('projects')}>{t('nav.projects')}</button>
          {onOpenGallery && <button type="button" className="vw-btn vw-btn-ghost" onClick={onOpenGallery}>{t('workspace.backToGallery')}</button>}
        </div>
      </nav>
      <main className="vw-main vw-workspace-main" data-page={page}>
        {draft !== undefined && (
          <div className="vw-workspace-view" hidden={page !== 'builder'} data-left={side}>
            <div className="vw-chat-rail" hidden={!chatOpen}>
              {visited && chat && <aside key={draft.key} id={chatId} className="vw-chat-overlay" aria-label={t('workspace.chat')}
                hidden={!chatOpen} aria-hidden={!chatOpen} onKeyDown={event => {
                  if (event.key === 'Escape' && !event.nativeEvent.isComposing && !event.defaultPrevented) chooseSide('closed')
                }}>
                <div className="vw-chat-mount">{chat}</div>
              </aside>}
            </div>
            <BuilderPage key={draft.key} lang={lang} t={t} doc={draft.doc} pageId={draft.pageId} selectedBlockId={draft.selectedBlockId}
              selectedBlockIds={draft.selectedBlockIds}
              insertBar={<div id={toolbarId} className="vw-library-dock" hidden={!toolbar}>
                <button type="button" ref={expandLibraryButton} className="vw-btn vw-btn-ghost vw-all-components"
                  aria-label={t('workspace.expandLibrary')} title={t('workspace.expandLibrary')}
                  aria-controls={libraryId} aria-expanded={library} onClick={library ? hideLibrary : showLibrary}>
                  <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12M10 4v12"/></svg>
                  {lang === 'zh' ? '全部组件' : 'All components'}
                </button>
                <InsertToolbar lang={lang} disabled={!!draft.pendingEdit || !!draft.saving} onInsert={id => {
                  setLibrary(false)
                  addToCanvas(id)
                }} onCollapse={() => {
                  toggleToolbar(false)
                  toolbarButton.current?.focus()
                }} />
                <div id={libraryId} ref={libraryContent} className="vw-library-content" hidden={!library}>
                  <FloatingLibrary t={t} onClose={hideLibrary} onApplyTemplate={applyToCanvas}
                    onBack={selectedComponentId ? () => setSelectedComponentId(undefined) : undefined}>
                    {selectedComponentId
                      ? <DetailPage key={selectedComponentId} lang={lang} t={t} componentId={selectedComponentId} onAdd={addToCanvas} />
                      : <CatalogPage lang={lang} t={t} sources={draft.doc.dataSources} onOpen={openComponent}
                          onAdd={(id, binding) => addToCanvas(id, undefined, binding)} />}
                  </FloatingLibrary>
                </div>
              </div>}
              receipt={draft.receipt} saving={draft.saving} filterStore={draft.filterStore}
              onReturnToSession={onReturnToSession} onSave={saveDraft} onOpenLatest={openLatest} onAddComponent={addToCanvas}
              onOpenLibrary={showLibrary} onImport={importData} onAddSampleDataset={addSampleDataset} chatOpen={chatOpen} onChatOpen={open => {
                if (open && chat) chooseSide('chat')
                else if (chatOpen) chooseSide('closed')
              }}
              evidence={draft.evidence}
              generation={draft.pendingEdit ? { doc: draft.pendingEdit.doc, pageId: draft.pageId, message: draft.pendingEdit.message,
                canApply: !draft.saving, onApply: () => updateActive(active => active.pendingEdit && active.pendingEdit === draft.pendingEdit
                  ? applyCanvasResult(active, active.pendingEdit) : active), onDismiss: cancelEdit }
                : activeCandidate && { doc: activeCandidate.doc, pageId: activeCandidate.pageId, canApply: canApplyCandidate, onApply: applyCandidate, onDismiss: () => setCandidate(undefined) }}
              onUndoGeneration={undoCandidate}
              onDocChange={mutate => {
                const activeDraft = getDraft()
                if (activeDraft?.key !== draft.key) return
                const doc = mutate(activeDraft.doc)
                if (doc !== activeDraft.doc) setDraft(changeCanvas(activeDraft, doc))
              }}
              onPageChange={pageId => {
                const activeDraft = getDraft()
                if (activeDraft?.key === draft.key) setDraft({ ...activeDraft, pageId, selectedBlockId: undefined, selectedBlockIds: undefined,
                  revision: activeDraft.revision + 1, recentIds: undefined, recentActions: undefined, protectedIds: undefined,
                  pendingEdit: undefined, feedback: undefined, evidence: undefined, suggestions: undefined })
              }}
              onBlockChange={selectedBlockId => {
                const activeDraft = getDraft()
                if (activeDraft?.key === draft.key) setDraft({ ...activeDraft, selectedBlockId, selectedBlockIds: undefined, suggestions: undefined })
              }}
              onBlocksChange={selectedBlockIds => {
                const activeDraft = getDraft()
                if (activeDraft?.key === draft.key) setDraft({ ...activeDraft, selectedBlockIds, suggestions: undefined,
                  selectedBlockId: selectedBlockIds.length === 1 ? selectedBlockIds[0] : undefined })
              }}
            />
          </div>
        )}
        {page === 'projects' && <ProjectsPage lang={lang} t={t} canApplyTemplate={draft !== undefined}
          onNew={() => openDoc({ doc: blankWorkbench(t) })}
          sessionId={boundChat?.projectId === projectId ? boundChat?.sessionId : draft?.receipt?.sessionId}
          onOpenSessionDoc={next => {
            if (boundChat && boundChat.projectId === projectId && boundChat.sessionId === next.sessionId) {
              setCandidate({ ...next, projectId })
              setPage('builder')
              return
            }
            const { doc, ...receipt } = next
            openDoc({ doc, receipt })
          }}
          onOpenDoc={doc => openDoc({ doc })} onApplyTemplate={applyToCanvas} />}
      </main>
      {pending && (!sessionContextKnown || !pending.receipt || pending.receipt.sessionId === currentSessionId) && <SwitchDraftDialog t={t} next={pending.doc.name} saving={draft?.saving === true}
        onKeep={() => { setPending(undefined); setPage('builder') }}
        onOpen={() => { activate(pending); setPending(undefined) }} />}
    </div>
  )
}

function SwitchDraftDialog({ t, next, saving, onKeep, onOpen }: {
  t: Translate
  next: string
  saving: boolean
  onKeep: () => void
  onOpen: () => void
}): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])
  return (
    <dialog ref={dialog} className="vw-switch-dialog" aria-labelledby="vw-switch-title" onCancel={onKeep}>
      <h2 id="vw-switch-title" className="vw-h1">{t('builder.replaceDraft')}</h2>
      <p>{t(saving ? 'builder.waitForSave' : 'builder.unsavedDraft')} <strong>{next}</strong></p>
      <div className="vw-editor-actions">
        <button type="button" className="vw-btn vw-btn-primary" autoFocus onClick={onKeep}>{t('builder.keepEditing')}</button>
        <button type="button" className="vw-btn vw-btn-ghost" disabled={saving} onClick={onOpen}>{t('builder.openRequested')}</button>
      </div>
    </dialog>
  )
}
