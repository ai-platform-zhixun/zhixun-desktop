import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { Lang } from './i18n'
import { WorkbenchPage } from './runtime/WorkbenchPage'
import { loadSessionWorkbench, readWorkbenchReceipt, type WorkbenchOpen } from './sessionNavigation'
import { GalleryDraftContext } from './GalleryDraftReview'

interface WorkbenchToolCardProps {
  phase?: unknown
  block?: unknown
  ownerSessionId?: string
  lang: Lang
  onOpen: (open: WorkbenchOpen) => void
}

const copy = {
  zh: {
    generate: '生成数图', generating: '正在准备图表', noResult: '成果暂不可用',
    preview: '预览', close: '收起预览', open: '打开画布', loading: '正在读取成果',
    failed: '读取成果失败', page: '成果页面', draft: '查看草稿',
  },
  en: {
    generate: 'Create visualization', generating: 'Preparing visualization', noResult: 'Result unavailable',
    preview: 'Preview', close: 'Hide preview', open: 'Open canvas', loading: 'Loading result',
    failed: 'Could not load result', page: 'Result pages', draft: 'View draft',
  },
}

function fields(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

/** Project recorded tool results into a compact, interactive Session card. */
export function WorkbenchToolCard({ phase, block, ownerSessionId, lang, onOpen }: WorkbenchToolCardProps): ReactElement {
  const t = copy[lang]
  const tool = fields(block)
  const receipt = useMemo(() => phase === 'result' && tool.isError !== true
    ? readWorkbenchReceipt(tool.meta, ownerSessionId)
    : undefined, [phase, tool.isError, tool.meta, ownerSessionId])
  const showDraft = useContext(GalleryDraftContext)
  const { seq, time } = tool
  useEffect(() => {
    if (receipt && typeof seq === 'number' && typeof time === 'number') showDraft?.(receipt, { seq, time })
  }, [receipt, seq, time, showDraft])
  const [loaded, setLoaded] = useState<WorkbenchOpen>()
  const [preview, setPreview] = useState(false)
  const [pageIndex, setPageIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef<AbortController>()
  useEffect(() => () => inFlight.current?.abort(), [])

  const read = async (openCanvas: boolean): Promise<void> => {
    if (receipt === undefined || inFlight.current !== undefined) return
    const control = new AbortController()
    inFlight.current = control
    setLoading(true)
    setError('')
    try {
      const result = loaded ?? await loadSessionWorkbench(receipt, fetch, control.signal)
      if (control.signal.aborted) return
      setLoaded(result)
      if (openCanvas) onOpen(result)
      else setPreview(true)
    } catch (failure) {
      if (!control.signal.aborted) setError(failure instanceof Error ? failure.message : t.failed)
    } finally {
      if (inFlight.current === control) inFlight.current = undefined
      if (!control.signal.aborted) setLoading(false)
    }
  }
  const toolError = fields(tool.error)
  const reason = typeof toolError.reason === 'string' ? toolError.reason : undefined
  const page = loaded?.doc.pages[pageIndex]

  const meta = fields(tool.meta)
  if (phase === 'result' && !tool.isError && typeof meta.canvasMessage === 'string' && meta.sessionId === ownerSessionId) {
    return <div role="status" className="vw-result-heading">{meta.canvasMessage}</div>
  }
  return (
    <div className="vw-result-card" aria-busy={loading}>
      <div className="vw-result-heading">
        <strong>{receipt?.title ?? t.generate}</strong>
        {receipt !== undefined && (
          <div className="vw-result-actions">{showDraft
            ? <button type="button" onClick={() => showDraft(receipt)}>{t.draft}</button>
            : <>
            <button type="button" disabled={loading} aria-expanded={preview} onClick={() => { if (preview) setPreview(false); else void read(false) }}>
              {preview ? t.close : t.preview}
            </button>
            <button type="button" disabled={loading} onClick={() => void read(true)}>{t.open}</button>
            </>}
          </div>
        )}
      </div>
      {phase !== 'result' && <div role="status">{t.generating}</div>}
      {phase === 'result' && receipt === undefined && <div role={tool.isError === true ? 'alert' : 'status'}>{reason ?? t.noResult}</div>}
      {loading && <div role="status">{t.loading}</div>}
      {error !== '' && <div role="alert">{error}</div>}
      {preview && loaded !== undefined && page !== undefined && (
        <div className="vw-result-body">
          {loaded.doc.pages.length > 1 && (
            <select aria-label={t.page} value={pageIndex} onChange={event => setPageIndex(Number(event.target.value))}>
              {loaded.doc.pages.map((item, index) => <option key={item.id} value={index}>{item.name}</option>)}
            </select>
          )}
          <WorkbenchPage doc={loaded.doc} page={page} editing={false} onNavigatePage={target => {
            const index = loaded.doc.pages.findIndex(item => item.id === target)
            if (index >= 0) setPageIndex(index)
          }} />
        </div>
      )}
    </div>
  )
}

/** Scope receipt styles to the workbench card instead of the surrounding transcript. */
export const WORKBENCH_CARD_CSS = `
.vw-result-card{display:grid;gap:7px;padding:7px 8px;border:1px solid var(--vw-border,#414144);border-radius:8px;font-size:13px;color:inherit}
.vw-result-heading{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.vw-result-heading strong{font-weight:500;min-width:0;overflow-wrap:anywhere}
.vw-result-actions{display:flex;gap:4px}
.vw-result-actions button,.vw-result-body select{font:inherit;color:inherit;background:transparent;border:1px solid var(--vw-border,#414144);border-radius:5px;padding:3px 7px}
.vw-result-actions button:not(:disabled){cursor:pointer}
.vw-result-actions button:focus-visible,.vw-result-body select:focus-visible{outline:2px solid #2879ef;outline-offset:1px}
.vw-result-actions button:disabled{opacity:.55}
.vw-result-body{display:grid;gap:7px;min-width:0}
`
