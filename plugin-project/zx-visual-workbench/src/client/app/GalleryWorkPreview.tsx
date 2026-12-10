import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { canvasBounds, sceneRects } from '../../shared/canvasGeometry'
import type { WorkbenchDoc } from '../../shared/types'
import { api } from '../api'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import { WorkbenchPage } from '../runtime/WorkbenchPage'
import { loadSessionWorkbench, type WorkbenchReceipt } from '../sessionNavigation'

export type GalleryWork = { kind: 'project' | 'template'; id: string } | { kind: 'session'; receipt: WorkbenchReceipt }

export function GalleryWorkPreview({ work, title, lang, theme, expanded = false, natural = false }: {
  work: GalleryWork; title: string; lang: Lang; theme: 'light' | 'dark'; expanded?: boolean; natural?: boolean
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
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
  return <div ref={ref}>
    <WorkbenchDocumentPreview doc={doc} title={title} lang={lang} theme={theme} expanded={expanded} natural={natural}
      failure={failed ? { retry: () => retry(value => value + 1) } : undefined} />
  </div>
}

export function WorkbenchDocumentPreview({ doc, pageIndex = 0, title, lang, theme, expanded = false, natural = false,
  draft = false, failure }: {
  doc?: WorkbenchDoc | undefined; pageIndex?: number; title: string; lang: Lang; theme: 'light' | 'dark'
  expanded?: boolean; natural?: boolean; draft?: boolean; failure?: { message?: string; retry: () => void } | undefined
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
  const positionedPage = page && draft ? { ...page, positioning: 'freeform' as const,
    blocks: page.blocks.map((block, index) => ({ ...block, ...rects[index] })) } : page
  const label = lang === 'zh' ? `${title}预览` : `${title} preview`
  return <div ref={ref} className="vw-gallery-live-preview" data-expanded={expanded}
    data-natural={natural && rects.length > 0} data-draft={draft}
    style={natural && rects.length > 0 ? { aspectRatio: width / height } : undefined}
    data-preview-state={failure ? 'error' : !doc ? 'loading' : rects.length ? 'ready' : 'empty'} aria-label={label}>
    {failure ? <div className="vw-gallery-preview-message">{failure.message || (lang === 'zh' ? '预览加载失败' : 'Could not load preview')}
      <button type="button" className="vw-gallery-button" onClick={failure.retry}>{lang === 'zh' ? '重试' : 'Retry'}</button>
    </div> : !doc || !page || rects.length === 0 ? <span className="vw-gallery-preview-message">
      {doc ? lang === 'zh' ? '空白画布' : 'Blank canvas' : lang === 'zh' ? '正在加载预览' : 'Loading preview'}
    </span> : (rows || draft) && positionedPage && scale > 0 ? <div className="vw-gallery-preview-viewport" style={{ width: width * scale, height: height * scale }}>
      <div className="vw-gallery-preview-stage" style={{ width, transform: `scale(${scale})` }} ref={node => { if (node) node.inert = true }}>
        <WorkbenchPage doc={{ ...doc, theme: { ...doc.theme, mode: theme } }} page={positionedPage} lang={lang} />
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
