import { Component, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { canvasBounds, fitCanvas, sceneRects, zoomAround } from '../../shared/canvasGeometry'
import { getDraftComponentGuidance } from '../../shared/draftComponentGuidance'
import type { Page, WorkbenchDoc } from '../../shared/types'
import { api } from '../api'
import { makeT, type Lang } from '../i18n'
import { registry } from '../registry'
import { WorkbenchPage } from '../runtime/WorkbenchPage'
import { loadSessionWorkbench, type WorkbenchReceipt } from '../sessionNavigation'
import { draftPreviewDocument, type DraftPresentation } from './draftPreview'
import { inspectDraftRender, positionDraftPreview } from './draftPreviewLayout'
import { draftComponentVariants } from './galleryComponentCatalog'

export type GalleryWork = { kind: 'project' | 'template'; id: string } | { kind: 'session'; receipt: WorkbenchReceipt }

export function GalleryWorkPreview({ work, title, lang, theme, expanded = false, natural = false }: {
  work: GalleryWork; title: string; lang: Lang; theme: 'light' | 'dark'; expanded?: boolean; natural?: boolean
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [pageIndex, setPageIndex] = useState(0)
  const [entered, setEntered] = useState(expanded)
  const [doc, setDoc] = useState<WorkbenchDoc>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const kind = work.kind
  const id = kind === 'session' ? work.receipt.artifactId : work.id
  const session = kind === 'session' ? work.receipt.sessionId : ''
  const revision = kind === 'session' ? work.receipt.revisionId : ''
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const intersection = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setEntered(true)
        intersection.disconnect()
      }
    }, { rootMargin: '160px' })
    intersection.observe(node)
    return () => intersection.disconnect()
  }, [])
  useEffect(() => {
    if (!entered) return
    const controller = new AbortController()
    setPageIndex(0)
    setFailed(false)
    setDoc(undefined)
    const load = kind === 'project' ? api.getProject(id, controller.signal)
      : kind === 'template' ? api.getTemplate(id, controller.signal)
      : loadSessionWorkbench({ sessionId: session, artifactId: id, revisionId: revision, title }, fetch, controller.signal).then(result => result.doc)
    void load.then(loaded => { if (!controller.signal.aborted) setDoc(loaded) }, () => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [entered, kind, id, session, revision, title, attempt])
  const displayDoc = useMemo(() => doc && kind === 'template' && doc.pages[pageIndex]?.blocks.some(block => block.draftExample)
    ? draftPreviewDocument(doc, pageIndex, lang).doc : doc, [doc, kind, pageIndex, lang])
  return <div ref={ref}>
    {expanded && kind === 'template' && doc && doc.pages.length > 1 && (
      <div className="vw-gallery-segment" role="group" aria-label={lang === 'zh' ? '模板页面' : 'Template pages'}>
        {doc.pages.map((page, index) => <button key={page.id} type="button"
          aria-pressed={index === pageIndex} onClick={() => setPageIndex(index)}>{page.name}</button>)}
      </div>
    )}
    <WorkbenchDocumentPreview doc={displayDoc} pageIndex={pageIndex} title={title} lang={lang} theme={theme} expanded={expanded} natural={natural}
      failure={failed ? { retry: () => retry(value => value + 1) } : undefined} />
  </div>
}

export function WorkbenchDocumentPreview({ doc, pageIndex = 0, title, lang, theme, expanded = false, natural = false, failure }: {
  doc?: WorkbenchDoc | undefined; pageIndex?: number; title: string; lang: Lang; theme: 'light' | 'dark'
  expanded?: boolean; natural?: boolean; failure?: { message?: string; retry: () => void } | undefined
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const page = doc?.pages[pageIndex]
  const rows = doc?.dataSources.some(source => source.rows.length > 0)
  const rects = page ? sceneRects(page) : []
  const bounds = canvasBounds(rects)
  const width = Math.max(560, bounds.width + 24)
  const height = Math.max(245, bounds.height + 24)
  const scale = Math.min(size.width / width, expanded || natural ? 1 : size.height / height)
  const label = lang === 'zh' ? `${title}预览` : `${title} preview`
  return <div ref={ref} className="vw-gallery-live-preview" data-expanded={expanded}
    data-natural={natural && rects.length > 0}
    style={natural && rects.length > 0 ? { aspectRatio: width / height } : undefined}
    data-preview-state={failure ? 'error' : !doc ? 'loading' : rects.length ? 'ready' : 'empty'} aria-label={label}>
    {failure ? <div className="vw-gallery-preview-message">{failure.message || (lang === 'zh' ? '预览加载失败' : 'Could not load preview')}
      <button type="button" className="vw-gallery-button" onClick={failure.retry}>{lang === 'zh' ? '重试' : 'Retry'}</button>
    </div> : !doc || !page || rects.length === 0 ? <span className="vw-gallery-preview-message">
      {doc ? lang === 'zh' ? '空白画布' : 'Blank canvas' : lang === 'zh' ? '正在加载预览' : 'Loading preview'}
    </span> : rows && doc && scale > 0 ? <div className="vw-gallery-preview-viewport" style={{ width: width * scale, height: height * scale }}>
      <div className="vw-gallery-preview-stage" style={{ width, transform: `scale(${scale})` }} ref={node => { if (node) node.inert = true }}>
        <WorkbenchPage doc={{ ...doc, theme: { ...doc.theme, mode: theme } }} page={page} lang={lang} />
      </div>
    </div> : <svg className="vw-gallery-layout-preview" role="img" aria-label={label}
      viewBox={`0 0 ${bounds.width + 24} ${bounds.height + 24}`}>
      {rects.map((rect, index) => {
        const block = page.blocks[index]
        const x = rect.x - bounds.x + 12
        const y = rect.y - bounds.y + 12
        const name = block.title || registry.get(block.componentId)?.name[lang] || block.componentId
        const titleLength = Math.max(2, Math.floor((rect.width - 16) / 15))
        return <g key={rect.id}>
          <rect x={x} y={y} width={rect.width} height={rect.height} rx={8} />
          <path d={`M ${x + 1} ${y + 38} h ${rect.width - 2}`} />
          <text x={x + 8} y={y + 26} fontSize={16}>{name.length > titleLength ? name.slice(0, titleLength) + '…' : name}</text>
        </g>
      })}
    </svg>}
  </div>
}

export function DraftDocumentPreview({ presentation, pageIndex, lang, failure }: {
  presentation?: DraftPresentation; pageIndex: number; lang: Lang; failure?: { message: string; retry: () => void }
}): ReactElement {
  const t = makeT(lang)
  const [attempt, retry] = useState(0)
  const page = presentation?.doc.pages[pageIndex]
  if (failure || !presentation || !page?.blocks.length) return <div className="vw-gallery-live-preview"
    data-expanded="true" data-draft="true" data-preview-state={failure ? 'error' : !presentation ? 'loading' : 'empty'}>
    <div className="vw-gallery-preview-message" role={failure ? 'alert' : 'status'}>
      <span>{failure ? failure.message || t('draft.previewFailed') : t(presentation ? 'draft.blank' : 'draft.previewLoading')}</span>
      {failure && <button type="button" className="vw-gallery-button" onClick={failure.retry}>{t('draft.retry')}</button>}
    </div>
  </div>
  return <PreviewRenderBoundary key={`${page.id}:${attempt}`} fallback={
    <div className="vw-gallery-live-preview" data-expanded="true" data-draft="true" data-preview-state="ready" data-preview-review="outline">
      <div className="vw-gallery-draft-review-status" role="status">
        {t('draft.reviewFailed')}
        <button type="button" className="vw-gallery-button" onClick={() => retry(value => value + 1)}>{t('draft.retry')}</button>
      </div>
      <DraftOutline page={presentation.sourcePage ?? page} lang={lang} />
    </div>
  }>
    <DraftRender presentation={presentation} pageIndex={pageIndex} lang={lang} />
  </PreviewRenderBoundary>
}

class PreviewRenderBoundary extends Component<{ children: ReactElement; fallback: ReactElement }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError(): { failed: true } { return { failed: true } }
  override render(): ReactElement {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function DraftOutline({ page, lang }: { page: Page; lang: Lang }): ReactElement {
  const t = makeT(lang)
  return <ol className="vw-gallery-draft-outline" aria-label={t('draft.layoutOutline')}>
    {page.blocks.map(block => {
      const definition = registry.get(block.componentId)
      const variant = definition && draftComponentVariants(block.componentId)
        .sort((left, right) => Object.keys(right.props).length - Object.keys(left.props).length
          || Number(right.props.mode !== undefined) - Number(left.props.mode !== undefined))
        .find(choice => Object.entries(choice.props).every(([key, value]) => block.props[key] === value))
      const name = variant?.name[lang] ?? definition?.name[lang] ?? block.componentId
      const guidance = definition && getDraftComponentGuidance(block.componentId, block.props)
      const note = ['ui.text-block', 'ui.annotation'].includes(block.componentId) && typeof block.props.text === 'string'
        ? block.props.text : undefined
      return <li key={block.id}>
        <h4>{block.title || name}</h4>
        {(block.title || !definition) && <span>{name}</span>}
        <p>{note || guidance?.question[lang] || t('draft.unavailableComponent')}</p>
        {guidance && <p className="vw-gallery-draft-outline-detail">{guidance.limits[lang]}</p>}
      </li>
    })}
  </ol>
}

function DraftRender({ presentation, pageIndex, lang }: { presentation: DraftPresentation; pageIndex: number; lang: Lang }): ReactElement {
  const t = makeT(lang)
  const { doc, substituted } = presentation
  const page = doc.pages[pageIndex]
  const frame = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const viewportHeader = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState(0)
  const [availableHeight, setAvailableHeight] = useState(0)
  const [view, setView] = useState<'width' | 'page' | number>('width')
  const [stageHeight, setStageHeight] = useState(0)
  const [repair, setRepair] = useState<0 | 1 | 2>(0)
  const [paneWidth, setPaneWidth] = useState(0)
  const [minTableWidth, setMinTableWidth] = useState(0)
  const [requiredHeights, setRequiredHeights] = useState<ReadonlyMap<number, number>>(() => new Map())
  const [checked, setChecked] = useState(false)
  const [limitedWidth, setLimitedWidth] = useState(0)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const pane = element.closest<HTMLElement>('.vw-gallery-draft-scroll')
    const resize = new ResizeObserver(() => {
      setAvailable(element.clientWidth)
      // Scrollbars change the inner width during repair, even when the pane hasn't resized.
      setPaneWidth(pane?.offsetWidth ?? element.clientWidth)
      if (!pane) return
      const start = element.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop
      const padding = Number.parseFloat(getComputedStyle(pane).paddingBottom) || 0
      setAvailableHeight(Math.max(1, pane.clientHeight - start - padding - (viewportHeader.current?.offsetHeight ?? 0)))
    })
    resize.observe(element)
    if (pane) resize.observe(pane)
    if (viewportHeader.current) resize.observe(viewportHeader.current)
    return () => resize.disconnect()
  }, [])

  useEffect(() => {
    setRepair(0)
    setRequiredHeights(new Map())
    setMinTableWidth(0)
    setChecked(false)
    setLimitedWidth(0)
  }, [paneWidth, page])

  const originWidth = useMemo(() => canvasBounds(sceneRects(page)).width + 16, [page])
  const narrow = available / originWidth < 0.67
  const columns = repair === 2 ? 1 : narrow || repair === 1 ? available < 410 ? 1 : 2 : 0
  const width = columns === 0 ? Math.max(340, originWidth) : Math.max(340, available, minTableWidth)
  const pageForPreview = useMemo(() => positionDraftPreview(page, width, columns, requiredHeights), [columns, page, requiredHeights, width])
  const height = useMemo(() => canvasBounds(sceneRects(pageForPreview)).height + 16, [pageForPreview])
  const contentHeight = Math.max(height, stageHeight)
  const widthScale = Math.min(1, available / width)
  const scale = typeof view === 'number' ? view : view === 'page' && available && availableHeight
    ? fitCanvas([{ x: 0, y: 0, width, height: contentHeight }], { width: available, height: availableHeight }, 0).scale : widthScale
  const setFit = (next: 'width' | 'page' | 1) => {
    setView(next)
    frame.current?.closest('.vw-gallery-draft-scroll')?.scrollTo(0, 0)
  }
  const zoom = (factor: number) => setView(zoomAround({ x: 0, y: 0, scale }, { x: 0, y: 0 }, scale * factor).scale)
  const limited = limitedWidth > 0 && limitedWidth === paneWidth
  useEffect(() => {
    const root = stage.current
    if (!root || available <= 0) return
    root.inert = true
    let pending = 0
    const schedule = () => {
      cancelAnimationFrame(pending)
      pending = requestAnimationFrame(() => {
        pending = requestAnimationFrame(() => {
          const audit = inspectDraftRender(root, pageForPreview.blocks.length)
          if (audit.defect && repair < 2) {
            if (audit.minTableWidth && audit.minTableWidth <= originWidth) {
              setMinTableWidth(previous => Math.max(previous, audit.minTableWidth))
            }
            setRequiredHeights(previous => new Map([...previous, ...audit.requiredHeights]))
            setRepair(repair === 0 ? 1 : 2)
            setChecked(false)
          } else {
            setChecked(true)
            setLimitedWidth(audit.defect || substituted ? paneWidth : 0)
          }
        })
      })
    }
    const resize = new ResizeObserver(([entry]) => {
      if (entry) setStageHeight(entry.contentRect.height)
      schedule()
    })
    resize.observe(root)
    const mutation = new MutationObserver(schedule)
    mutation.observe(root, { childList: true, subtree: true, characterData: true })
    schedule()
    return () => {
      cancelAnimationFrame(pending)
      resize.disconnect()
      mutation.disconnect()
    }
  }, [available, limited, originWidth, pageForPreview, paneWidth, repair, substituted])
  const status = limited ? 'outline' : !checked ? 'checking' : repair === 2 ? 'fallback' : columns ? 'reflowed' : 'checked'
  const label = [page.name, ...page.blocks.map(block => block.title || registry.get(block.componentId)?.name[lang] || block.componentId)].join(' · ')
  return <div ref={frame} className="vw-gallery-live-preview" data-expanded="true" data-draft="true"
    data-preview-state={available > 0 ? 'ready' : 'loading'} data-preview-review={status} data-preview-repair={repair}>
    <div ref={viewportHeader} className="vw-gallery-draft-viewport-header">
      <div className="vw-gallery-draft-toolbar" role="toolbar" aria-label={t('draft.viewTools')}>
        <button className="vw-gallery-button" type="button" disabled={limited || !scale || scale <= .16}
          aria-label={t('draft.zoomOut')} title={t('draft.zoomOut')} onClick={() => zoom(0.8)}>−</button>
        <output aria-label={t('draft.zoomLevel')}>{scale > 0 ? `${Math.round(scale * 100)}%` : '—'}</output>
        <button className="vw-gallery-button" type="button" disabled={limited || !scale || scale >= 3}
          aria-label={t('draft.zoomIn')} title={t('draft.zoomIn')} onClick={() => zoom(1.25)}>+</button>
        <button className="vw-gallery-button" type="button" disabled={limited} aria-pressed={view === 'width'}
          onClick={() => setFit('width')}>{t('draft.fitWidth')}</button>
        <button className="vw-gallery-button" type="button" disabled={limited} aria-pressed={view === 'page'}
          onClick={() => setFit('page')}>{t('draft.fitPage')}</button>
        <button className="vw-gallery-button" type="button" disabled={limited} aria-label={t('draft.resetZoom')}
          title={t('draft.resetZoom')} onClick={() => setFit(1)}>100%</button>
      </div>
      {checked && status !== 'checked' && <p className="vw-gallery-draft-review-status" role="status">
        {t(limited ? 'draft.reviewFailed' : repair === 2 ? 'draft.compactLayout' : 'draft.readableLayout')}
      </p>}
    </div>
    {limited ? <DraftOutline page={presentation.sourcePage ?? page} lang={lang} /> : available > 0 && <div className="vw-gallery-preview-viewport" style={{ width: width * scale, height: contentHeight * scale }}
      role="img" aria-label={label}>
      <div ref={stage} className="vw-gallery-preview-stage" style={{ width, transform: `scale(${scale})` }}>
        <WorkbenchPage doc={doc} page={pageForPreview} lang={lang} />
      </div>
    </div>}
  </div>
}
