import { createContext, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { WorkbenchDocumentPreview } from './app/GalleryWorkPreview'
import type { Lang } from './i18n'
import { loadSessionWorkbench, type WorkbenchOpen, type WorkbenchReceipt } from './sessionNavigation'

type ResultEvent = { time: number; seq: number }

export interface GalleryDraftReviewOptions {
  theme: 'light' | 'dark'
  onOpenCanvas: (open: WorkbenchOpen) => void
}

export const GalleryDraftContext = createContext<((receipt: WorkbenchReceipt, event?: ResultEvent) => void) | undefined>(undefined)

/** Keep the original conversation mounted while reviewing a recorded draft. */
export function GalleryDraftReview({ lang, sessionId, options, children }: {
  lang: Lang; sessionId: string; options: GalleryDraftReviewOptions; children: ReactNode
}): ReactElement {
  const started = useRef(Date.now())
  const newest = useRef(-1)
  const [receipt, setReceipt] = useState<WorkbenchReceipt>()
  const [open, setOpen] = useState(true)
  const show = useCallback((next: WorkbenchReceipt, event?: ResultEvent): void => {
    if (next.sessionId !== sessionId) return
    if (event) {
      if (event.time < started.current || event.seq <= newest.current) return
      newest.current = event.seq
    } else {
      setOpen(true)
    }
    setReceipt(next)
  }, [sessionId])
  const guidance = lang === 'zh' ? '构图方向可以继续和 AI 沟通。拖拽、调整大小或修改样式，请进入画布编辑。'
    : 'Use this chat to refine the layout. Open the canvas to move or resize components and edit their styling.'
  return <GalleryDraftContext.Provider value={show}>
    <div className="vw-gallery-draft-review" data-has-draft={Boolean(receipt)} data-draft-open={Boolean(receipt && open)}>
      <div className="vw-gallery-draft-chat">
        {children}
        {receipt && <div className="vw-gallery-draft-guide">
          <p>{guidance}</p>
          {!open && <button type="button" className="vw-gallery-button" onClick={() => setOpen(true)}>
            {lang === 'zh' ? '查看草稿' : 'View draft'}
          </button>}
        </div>}
      </div>
      {receipt && open && <DraftPreview key={receipt.revisionId} receipt={receipt} lang={lang} options={options} onClose={() => setOpen(false)} />}
    </div>
  </GalleryDraftContext.Provider>
}

function DraftPreview({ receipt, lang, options, onClose }: {
  receipt: WorkbenchReceipt; lang: Lang; options: GalleryDraftReviewOptions; onClose: () => void
}): ReactElement {
  const [loaded, setLoaded] = useState<WorkbenchOpen>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [pageIndex, setPageIndex] = useState(0)
  useEffect(() => {
    const control = new AbortController()
    setError('')
    void loadSessionWorkbench(receipt, fetch, control.signal)
      .then(result => { if (!control.signal.aborted) setLoaded(result) })
      .catch(failure => { if (!control.signal.aborted) setError(failure instanceof Error ? failure.message : String(failure)) })
    return () => control.abort()
  }, [receipt, attempt])
  const heading = lang === 'zh' ? '草稿预览' : 'Draft preview'
  const close = lang === 'zh' ? '收起草稿预览' : 'Hide draft preview'
  const edit = lang === 'zh' ? '进入画布编辑' : 'Edit in canvas'
  return <aside className="vw-gallery-draft-preview" aria-label={heading} data-draft-revision={receipt.revisionId}>
    <header>
      <div><h3>{heading}</h3><p title={receipt.title}>{receipt.title}</p></div>
      <button type="button" className="vw-gallery-button" aria-label={close} title={close} onClick={onClose}>×</button>
    </header>
    <div className="vw-gallery-draft-scroll">
      {loaded && loaded.doc.pages.length > 1 && <select className="vw-gallery-select"
        aria-label={lang === 'zh' ? '预览页面' : 'Preview page'} value={pageIndex}
        onChange={event => setPageIndex(Number(event.target.value))}>
        {loaded.doc.pages.map((page, index) => <option key={page.id} value={index}>{page.name}</option>)}
      </select>}
      <WorkbenchDocumentPreview doc={loaded?.doc} title={receipt.title} lang={lang} theme={options.theme}
        pageIndex={pageIndex} expanded draft failure={error ? { message: error, retry: () => setAttempt(value => value + 1) } : undefined} />
    </div>
    <footer>
      <button type="button" className="vw-gallery-button" disabled={!loaded} onClick={() => { if (loaded) options.onOpenCanvas(loaded) }}>
        {edit}
      </button>
    </footer>
  </aside>
}
