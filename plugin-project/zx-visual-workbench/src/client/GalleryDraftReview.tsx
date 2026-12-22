import { DesignFlowPreview, DesignProgress } from './app/DesignFlowPreview'
import { regionsFor } from '../shared/draftRegions'
import { DraftRegionOutline } from './app/DraftOutline'
import { createContext, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { draftWorkTitle } from '../shared/draftTitles'
import type { DraftProgress } from '../shared/types'
import { api } from './api'
import { DraftDocumentPreview } from './app/GalleryWorkPreview'
import { draftPreviewDocument } from './app/draftPreview'
import { makeT, type Lang } from './i18n'
import { loadSessionWorkbench, openWorkbenchPreviewPage, type WorkbenchOpen, type WorkbenchReceipt } from './sessionNavigation'

type ResultEvent = { time: number; seq: number }
type DraftLocation = { artifactId: string; revisionId: string; pageId: string; pending: boolean }

function DraftPanelTitle({ lang, title }: { lang: Lang; title: string | undefined }) {
  return <div className="vw-gallery-draft-heading">
    <h1 className="vw-gallery-draft-title">{lang === 'zh' ? '数图草稿' : 'Visual draft'}</h1>
    {title && <h3>{title}</h3>}
  </div>
}

export interface GalleryDraftReviewOptions {
  theme: 'light' | 'dark'
  onOpenCanvas: (open: WorkbenchOpen) => void
  onDraftTargetReady?: (sessionId: string, ready: boolean) => void
  composerActions?: ReactElement
  regionAction?: (session: string, prompt: string, send: boolean) => boolean
}

export const GalleryDraftContext = createContext<((receipt: WorkbenchReceipt, event?: ResultEvent) => void) | undefined>(undefined)

const scopeWrites = new Map<string, Promise<void>>()

/** Serialize context writes even when the native conversation is unmounted and reopened. */
export function queueGalleryScopeWrite(key: string, write: () => Promise<void>): void {
  const running = (scopeWrites.get(key) ?? Promise.resolve()).then(write).finally(() => {
    if (scopeWrites.get(key) === running) scopeWrites.delete(key)
  })
  scopeWrites.set(key, running)
}

/** Keep the original conversation mounted while reviewing a recorded draft. */
export function GalleryDraftReview({ lang, sessionId, options, stageReady, progress, children }: {
  lang: Lang; sessionId: string; options: GalleryDraftReviewOptions; stageReady: boolean; progress?: DraftProgress
  children: (ready: boolean) => ReactNode
}): ReactElement {
  const started = useRef(Date.now())
  const newest = useRef(-1)
  const shown = useRef<string>()
  const lastViewed = useRef<DraftLocation>()
  const t = makeT(lang)
  const [receipt, setReceipt] = useState<WorkbenchReceipt>()
  const [open, setOpen] = useState(true)
  const [target, setTarget] = useState<DraftLocation>()
  const [targetAttempt, retryTarget] = useState(0)
  const [sync, setSync] = useState<{ target: DraftLocation; attempt: number; failed: boolean }>()
  const current = sync?.target === target && sync?.attempt === targetAttempt ? sync : undefined
  const draftReady = !receipt || current?.failed === false
  const ready = stageReady && draftReady
  const { onDraftTargetReady } = options
  useLayoutEffect(() => { onDraftTargetReady?.(sessionId, ready) }, [onDraftTargetReady, ready, sessionId])
  useLayoutEffect(() => () => { onDraftTargetReady?.(sessionId, true) }, [onDraftTargetReady, sessionId])
  useEffect(() => {
    if (!target) return
    let superseded = false
    queueGalleryScopeWrite(`draft:${sessionId}`, async () => {
      if (superseded) return
      try {
        const { artifactId, revisionId, pageId } = target
        await api.setGalleryDraftTarget(sessionId, target.pending ? { artifactId, revisionId, pageId } : undefined, AbortSignal.timeout(10_000))
        if (!superseded) setSync({ target, attempt: targetAttempt, failed: false })
      } catch {
        if (!superseded) setSync({ target, attempt: targetAttempt, failed: true })
      }
    })
    return () => { superseded = true }
  }, [sessionId, target, targetAttempt])
  const show = useCallback((next: WorkbenchReceipt, event?: ResultEvent): void => {
    if (next.sessionId !== sessionId) return
    if (event) {
      if (event.time < started.current || event.seq <= newest.current) return
      newest.current = event.seq
    }
    setOpen(true)
    const key = JSON.stringify([next.artifactId, next.revisionId])
    if (shown.current !== key) {
      shown.current = key
      onDraftTargetReady?.(sessionId, false)
      setTarget(undefined)
      setReceipt(next)
    }
  }, [onDraftTargetReady, sessionId])
  const onView = useCallback((next: DraftLocation) => {
    const previous = lastViewed.current
    if (previous?.artifactId !== next.artifactId || previous.revisionId !== next.revisionId || previous.pageId !== next.pageId
      || previous.pending !== next.pending) {
      lastViewed.current = next
      setTarget(next)
    }
  }, [])
  const previousPage = lastViewed.current?.artifactId === receipt?.artifactId ? lastViewed.current?.pageId : undefined
  const planning = !receipt && progress
  return <GalleryDraftContext.Provider value={show}>
    <div className="vw-gallery-draft-review" data-has-draft={Boolean(receipt)} data-draft-open={Boolean(receipt && open || planning)}>
      {planning && <aside className="vw-gallery-draft-preview" data-draft-planning="true" aria-label={t('draft.planning')}>
        <header>
          <DraftPanelTitle lang={lang} title={planning.subject} />
          <div className="vw-gallery-draft-tools"><span>{t('draft.planning')}</span></div>
        </header>
        <div className="vw-gallery-draft-scroll">
          {planning.progressive ? <DesignProgress lang={lang} focus={planning.focus} />
            : <div className="vw-gallery-draft-planning-layout">
            <section><h4>{t('draft.mainRegion')}</h4><p>{planning.focus || planning.subject || t('draft.waitingForGoal')}</p></section>
            {planning.supporting && <section><h4>{t('draft.supportRegion')}</h4><p>{planning.supporting}</p></section>}
          </div>}
          {planning.question && !planning.progressive && <p className="vw-gallery-draft-review-status" role="status">{planning.question}</p>}
        </div>
      </aside>}
      {receipt && open && <DraftPreview key={`${receipt.artifactId}:${receipt.revisionId}`} receipt={receipt} lang={lang} theme={options.theme}
        initialPageId={target?.pageId ?? receipt.pageId ?? previousPage}
        action={ready && target?.pending && target.artifactId === receipt.artifactId && target.revisionId === receipt.revisionId
          ? { pageId: target.pageId, run: options.regionAction } : undefined}
        onView={onView} onOpenCanvas={options.onOpenCanvas} onClose={() => setOpen(false)} progress={progress} />}
      <div className="vw-gallery-draft-chat">
        {children(ready)}
        {!receipt && !planning && options.composerActions}
        {receipt && (!open || !draftReady || current?.failed) && <div className="vw-gallery-draft-guide">
          {!open && <button type="button" className="vw-gallery-button" onClick={() => setOpen(true)}>
            {t('draft.show')}
          </button>}
          {!draftReady && !current?.failed && <p role="status">{t('draft.targetSync')}</p>}
          {current?.failed && <div role="alert" className="vw-gallery-draft-target-error">{t('draft.targetFailed')}
            <button type="button" className="vw-gallery-button" onClick={() => retryTarget(value => value + 1)}>{t('draft.retry')}</button>
          </div>}
        </div>}
      </div>
    </div>
  </GalleryDraftContext.Provider>
}

function DraftPreview({ receipt, lang, theme, initialPageId, onView, onOpenCanvas, onClose, progress, action }: {
  action?: { pageId: string; run?: GalleryDraftReviewOptions['regionAction'] }
  receipt: WorkbenchReceipt; lang: Lang; theme: GalleryDraftReviewOptions['theme']; initialPageId?: string; onView: (target: DraftLocation) => void
  onOpenCanvas: GalleryDraftReviewOptions['onOpenCanvas']; onClose: () => void
  progress?: DraftProgress
}): ReactElement {
  const t = makeT(lang)
  const labelId = useId()
  const [loaded, setLoaded] = useState<WorkbenchOpen>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [pageId, setPageId] = useState(initialPageId)
  useEffect(() => {
    const control = new AbortController()
    setError('')
    void loadSessionWorkbench(receipt, fetch, control.signal)
      .then(result => { if (!control.signal.aborted) setLoaded(result) })
      .catch(failure => { if (!control.signal.aborted) setError(failure instanceof Error ? failure.message : String(failure)) })
    return () => control.abort()
  }, [receipt, attempt])
  const pageIndex = Math.max(0, loaded?.doc.pages.findIndex(page => page.id === pageId) ?? 0)
  const viewedPageId = loaded?.doc.pages[pageIndex]?.id
  const page = loaded?.doc.pages[pageIndex]
  const context = page?.draftContext
  const regions = useMemo(() => page ? page.draftContext?.regions ?? regionsFor(page.blocks, [], '') : [], [page])
  const pending = loaded?.doc.dataSources.every(source => source.rows.length === 0) === true
  const title = useMemo(() => pending && loaded && !context?.design ? draftWorkTitle(receipt.title,
    [loaded.doc.name, ...loaded.doc.pages.flatMap(page => [page.name, ...page.blocks.map(block => block.title ?? '')])].join(' '), lang)
    : receipt.title, [pending, loaded, receipt.title, lang, context?.design])
  const presentation = useMemo(() => loaded
    ? draftPreviewDocument({ ...loaded.doc, theme: { ...loaded.doc.theme, mode: context?.design ? loaded.doc.theme.mode : theme } }, pageIndex, lang)
    : undefined, [loaded, pageIndex, lang, theme, context?.design])
  useLayoutEffect(() => {
    if (viewedPageId) onView({ artifactId: receipt.artifactId, revisionId: receipt.revisionId, pageId: viewedPageId, pending })
  }, [onView, pending, receipt.artifactId, receipt.revisionId, viewedPageId])
  return <aside className="vw-gallery-draft-preview" aria-labelledby={labelId} data-draft-revision={receipt.revisionId}>
    <header>
      <span className="vw-gallery-draft-accessible-label" id={labelId}>{t('draft.heading')}</span>
      <DraftPanelTitle lang={lang} title={title} />
      <div className="vw-gallery-draft-tools">
          {presentation?.illustrative ? <span>{t('draft.sample')}</span> : pending && !context?.design && <span>{t('draft.awaitingData')}</span>}
          <button type="button" className="vw-gallery-button vw-gallery-draft-close" aria-label={t('draft.hide')} title={t('draft.hide')} onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <rect x="1.5" y="2" width="13" height="12" rx="2" /><path d="M10.5 2v12M5 5.5 7.5 8 5 10.5" />
            </svg>
          </button>
      </div>
    </header>
    <div className="vw-gallery-draft-scroll">
      {loaded && loaded.doc.pages.length > 1 && <select className="vw-gallery-select"
        aria-label={t('draft.page')} value={viewedPageId}
        onChange={event => setPageId(event.target.value)}>
        {loaded.doc.pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
      </select>}
      {!context?.design && pending && page && regions.length > 0 && <DraftRegionOutline key={viewedPageId} blocks={page.blocks} regions={regions} lang={lang} population={context?.travel?.population}
        submit={action?.run && action.pageId === viewedPageId ? prompt => action.run!(receipt.sessionId, prompt, true) : undefined}
        insert={action?.run && action.pageId === viewedPageId ? prompt => action.run!(receipt.sessionId, prompt, false) : undefined} />}
      {progress?.question && !context?.design && <p className="vw-gallery-draft-review-status" role="status">{progress.question}</p>}
      {context && !context.design && (context.goal || context.confirmedFocus || context.assumptions?.length) && <details className="vw-gallery-draft-context">
        <summary>{t('draft.context')}</summary>
        {context.goal && <p>{context.goal}</p>}
        {context.confirmedFocus && <p><strong>{t('draft.confirmedFocus')}</strong> {context.confirmedFocus}</p>}
        {context.assumptions?.length ? <><strong>{t('draft.assumptions')}</strong>
          <ul>{context.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul></> : null}
      </details>}
      {presentation?.nonAdditiveShare && <p className="vw-gallery-draft-review-status">{t('draft.nonAdditiveShare')}</p>}
      {context?.design && presentation ? <DesignFlowPreview key={viewedPageId} design={context.design} presentation={presentation}
        pageIndex={pageIndex} lang={lang} run={action?.run && action.pageId === viewedPageId ? (prompt, send) => action.run!(receipt.sessionId, prompt, send) : undefined} />
        : <DraftDocumentPreview presentation={presentation} lang={lang} pageIndex={pageIndex}
        failure={error ? { message: error, retry: () => setAttempt(value => value + 1) } : undefined} />}
    </div>
    <footer>
      <button type="button" className="vw-gallery-button" disabled={!loaded || !viewedPageId || Boolean(context?.design && !page?.blocks.length)} onClick={() => {
        if (!loaded || !viewedPageId) return
        const request = openWorkbenchPreviewPage(loaded, viewedPageId)
        if (request) onOpenCanvas(request)
      }}>
        {t('draft.edit')}
      </button>
    </footer>
  </aside>
}
