import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { DataSource, WorkbenchDoc } from '../../shared/types'
import { applyTemplate, insertComponent } from '../../shared/editing'
import type { TemplateScope } from '../../shared/editing'
import type { Lang } from '../i18n'
import { api } from '../api'
import { registry } from '../registry'
import { VW, defaultPropsOf, defaultStyleOf } from '../runtime/BlockFrame'
import { FilterStore } from '../runtime/eventBus'
import { getWorkbenchOpen, loadSessionWorkbench, subscribeWorkbenchOpen } from '../sessionNavigation'
import type { WorkbenchOpen, WorkbenchReceipt } from '../sessionNavigation'
import type { GalleryCanvasSelection } from '../GalleryConversation'
import { CatalogPage } from './CatalogPage'
import { DetailPage } from './DetailPage'
import type { ComponentSettings } from './DetailPage'
import { BuilderPage } from './BuilderPage'
import { ProjectsPage } from './ProjectsPage'
import { FloatingLibrary } from './FloatingLibrary'
import { recommendComponentBinding } from './componentRecommendations'
import type { ComponentBindingRecommendation } from './componentRecommendations'

type PageId = 'builder' | 'projects'
type Translate = (key: string) => string

export interface ProjectConversationContext {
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

interface Draft {
  key: number
  doc: WorkbenchDoc
  savedDoc: WorkbenchDoc
  pageId: string
  selectedBlockId?: string
  selectedBlockIds?: readonly string[]
  receipt?: WorkbenchReceipt
  filterStore: FilterStore
  saving?: boolean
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

function blankWorkbench(t: Translate): WorkbenchDoc {
  return {
    id: `wb-${crypto.randomUUID()}`,
    name: t('builder.untitled'),
    description: '',
    version: '1.0.0',
    theme: { mode: 'dark', accent: VW.blue, density: 'compact' },
    pages: [{ id: 'page-1', name: `${t('builder.page')} 1`, layout: 'grid', blocks: [], filters: [] }],
    dataSources: [], interactions: [], dependencies: {}, updatedAt: '',
  }
}

type OpenRequest = { doc: WorkbenchDoc; receipt?: WorkbenchReceipt; preview?: WorkbenchOpen; pageId?: string }

function newDraft({ doc, receipt, pageId }: OpenRequest): Draft {
  return {
    doc, savedDoc: doc, receipt,
    key: ++draftVersion,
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
  const [library, setLibraryExpanded] = useState(() => {
    try { return localStorage.getItem('zx-visual-workbench:library') !== 'collapsed' } catch { return true }
  })
  const libraryId = useId()
  const libraryContent = useRef<HTMLDivElement>(null)
  const expandLibraryButton = useRef<HTMLButtonElement>(null)
  const setLibrary = (expanded: boolean): void => {
    setLibraryExpanded(expanded)
    try { localStorage.setItem('zx-visual-workbench:library', expanded ? 'expanded' : 'collapsed') } catch {}
  }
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
    setDraft({ ...current, doc: result.doc, selectedBlockId: result.block.id })
    setSelectedComponentId(undefined)
    setPage('builder')
  }
  const applyToCanvas = (template: WorkbenchDoc, scope: TemplateScope) => {
    const current = getDraft()
    if (current === undefined) return
    const doc = applyTemplate(current.doc, template, scope, current.pageId)
    const appended = doc.pages[current.doc.pages.length]
    setDraft({ ...current, doc, pageId: appended?.id ?? current.pageId, selectedBlockId: undefined })
    setPage('builder')
  }
  const saveDraft = async (fork = false): Promise<void> => {
    const saving = getDraft()
    if (saving === undefined || saving.saving) return
    setDraft({ ...saving, saving: true })
    try {
      const result = saving.receipt
        ? await api.saveSessionWorkbench(saving.doc, saving.receipt, fork)
        : await api.saveProject(saving.doc, 'builder save').then(() => ({ doc: saving.doc, receipt: undefined }))
      if (!saving.receipt) rememberProject(saving.doc.id)
      const current = saving.receipt ? sessionDrafts.get(saving.receipt.sessionId) : standaloneDraft
      if (current?.key === saving.key) {
        setDraft({
          ...current, saving: false, doc: current.doc === saving.doc ? result.doc : current.doc,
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
      id: `source-${crypto.randomUUID()}`, name: file.name, kind: 'inline', rows: table.rows, fields: table.fields,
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
      ...latest, doc: latest === current ? doc : { ...latest.doc, dataSources: [source, ...latest.doc.dataSources] },
      savedDoc: !latest.receipt && persisted ? doc : latest.savedDoc,
    })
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
      ...active, doc: applied,
      pageId: activeCandidate.pageId ?? activeCandidate.doc.pages[0]?.id ?? '', selectedBlockId: undefined,
      selectedBlockIds: undefined, filterStore: new FilterStore(),
    })
    setCandidate(undefined)
  }
  const undoCandidate = beforeGeneration && beforeGeneration.applied === draft?.doc ? () => {
    const active = getDraft()
    if (!active || active.doc !== beforeGeneration.applied || active.saving) return
    setDraft({ ...beforeGeneration.previous, receipt: active.receipt, savedDoc: active.savedDoc })
    setBeforeGeneration(undefined)
  } : undefined
  const showLibrary = () => {
    setPage('builder')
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
  const chatStatus = chatStart && chatStart.projectId === projectId ? chatStart : undefined
  const galleryChat = draft?.receipt?.gallerySession === true && renderGalleryConversation
    ? renderGalleryConversation(draft.receipt.sessionId, {
      artifactId: draft.receipt.artifactId, revisionId: draft.receipt.revisionId, pageId: draft.pageId,
      selectedBlockIds: draft.selectedBlockIds ?? (draft.selectedBlockId ? [draft.selectedBlockId] : []),
      dirty: draft.doc !== draft.savedDoc,
    }) : undefined
  const chat = galleryChat ?? (draft && renderProjectConversation && (
    chatReady(draft.doc.id)
      ? renderProjectConversation({ id: draft.doc.id, name: draft.doc.name, doc: draft.doc, pageId: draft.pageId,
          selectedBlockId: draft.selectedBlockId, selectedBlockIds: draft.selectedBlockIds },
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
    <div className="vw-root vw-shell vw-canvas-shell" style={{ height: '100%' }}>
      <nav className="vw-workspace-header" aria-label={t('app.title')}>
        <div className="vw-workspace-brand">
          {t('app.title')}
        </div>
        <button type="button" className="vw-btn vw-btn-ghost" aria-controls={libraryId} aria-expanded={page === 'builder' && library}
          onClick={page === 'builder' && library ? hideLibrary : showLibrary}>{t('workspace.library')}</button>
        <button type="button" className="vw-btn vw-btn-ghost vw-canvas-nav" aria-current={page === 'builder' ? 'page' : undefined}
          onClick={() => navigate('builder')}>{t('nav.builder')}</button>
        <button type="button" className="vw-btn vw-btn-ghost" aria-current={page === 'projects' ? 'page' : undefined}
          onClick={() => navigate('projects')}>{t('nav.projects')}</button>
        {onOpenGallery && <button type="button" className="vw-btn vw-btn-ghost" onClick={onOpenGallery}>{t('workspace.backToGallery')}</button>}
      </nav>
      <main className="vw-main vw-workspace-main" data-page={page}>
        {draft !== undefined && (
          <div className="vw-workspace-view" hidden={page !== 'builder'} data-library-expanded={library}>
            <div className="vw-library-dock">
              {!library && <button type="button" ref={expandLibraryButton} className="vw-btn vw-btn-ghost vw-library-expand"
                aria-label={t('workspace.expandLibrary')} title={t('workspace.expandLibrary')}
                aria-controls={libraryId} aria-expanded={false} onClick={showLibrary}>›</button>}
              <div id={libraryId} ref={libraryContent} className="vw-library-content" hidden={!library}>
                <FloatingLibrary t={t} onClose={hideLibrary} onApplyTemplate={applyToCanvas}
                  onBack={selectedComponentId ? () => setSelectedComponentId(undefined) : undefined}>
                  {selectedComponentId
                    ? <DetailPage key={selectedComponentId} lang={lang} t={t} componentId={selectedComponentId} onAdd={addToCanvas} />
                    : <CatalogPage lang={lang} t={t} sources={draft.doc.dataSources} onOpen={openComponent}
                        onAdd={(id, binding) => addToCanvas(id, undefined, binding)} />}
                </FloatingLibrary>
              </div>
            </div>
            <BuilderPage key={draft.key} lang={lang} t={t} doc={draft.doc} pageId={draft.pageId} selectedBlockId={draft.selectedBlockId}
              selectedBlockIds={draft.selectedBlockIds}
              receipt={draft.receipt} saving={draft.saving} filterStore={draft.filterStore}
              onReturnToSession={onReturnToSession} onSave={saveDraft} onOpenLatest={openLatest} onAddComponent={addToCanvas}
              onOpenLibrary={showLibrary} onImport={importData} chat={chat} initialChatOpen={galleryChat !== undefined}
              generation={activeCandidate && { doc: activeCandidate.doc, pageId: activeCandidate.pageId, canApply: canApplyCandidate, onApply: applyCandidate, onDismiss: () => setCandidate(undefined) }}
              onUndoGeneration={undoCandidate}
              onDocChange={mutate => {
                const activeDraft = getDraft()
                if (activeDraft?.key !== draft.key) return
                const doc = mutate(activeDraft.doc)
                if (doc !== activeDraft.doc) setDraft({ ...activeDraft, doc })
              }}
              onPageChange={pageId => {
                const activeDraft = getDraft()
                if (activeDraft?.key === draft.key) setDraft({ ...activeDraft, pageId, selectedBlockId: undefined, selectedBlockIds: undefined })
              }}
              onBlockChange={selectedBlockId => {
                const activeDraft = getDraft()
                if (activeDraft?.key === draft.key) setDraft({ ...activeDraft, selectedBlockId, selectedBlockIds: undefined })
              }}
              onBlocksChange={selectedBlockIds => {
                const activeDraft = getDraft()
                if (activeDraft?.key === draft.key) setDraft({ ...activeDraft, selectedBlockIds,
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
