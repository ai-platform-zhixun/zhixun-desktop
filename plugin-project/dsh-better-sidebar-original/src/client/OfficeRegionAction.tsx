import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button, IconEditOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Context, SidebarConversation } from '../context-types.ts'
import { isZh } from './locales.ts'
import {
  buildOfficeRegionRequest, clipBox, officeRegionKind, readKeyboardRegion, readPageRegion,
  readSpreadsheetRegion, regionBox, type Box, type PositionedRegion,
} from './office-region-edit.ts'
import { parseFileAddress } from './resource-address.ts'
import css from './office-region-action.module.css'

const dictionaries = {
  zh: {
    label: '框选修改',
    draw: '拖动鼠标，框住要改的文字',
    cells: '拖动鼠标，框住要改的单元格',
    retry: '请框选同一页内一段连续的文字',
    retryCells: '请选择一个连续的单元格范围',
    change: '改成什么',
    cancel: '取消',
    reselect: '重选',
    submit: '提交修改',
    submitting: '提交中',
    close: '收起',
    submitted: '已提交。修订副本将在当前对话中交付。',
    rejected: '提交失败，请重试。',
    unavailable: '文件或选区已切换，请重新框选。',
    page: (number: number) => '第 ' + number + ' 页',
  },
  en: {
    label: 'Edit an area',
    draw: 'Drag a box around the text to edit',
    cells: 'Drag across the cells to edit',
    retry: 'Select contiguous text on one page',
    retryCells: 'Select one contiguous cell range',
    change: 'What should change?',
    cancel: 'Cancel',
    reselect: 'Reselect',
    submit: 'Submit edit',
    submitting: 'Submitting',
    close: 'Collapse',
    submitted: 'Submitted. The revised copy will appear in this conversation.',
    rejected: 'Could not submit. Try again.',
    unavailable: 'The file or selection has changed. Select the area again.',
    page: (number: number) => 'Page ' + number,
  },
}

type Props = {
  absolutePath: string
  sessionId: string
  send: (request: string) => Promise<void>
}

type Preview = { root: HTMLElement; viewport: HTMLElement; address: string }
type Point = { x: number; y: number }
type Drag =
  | { pointer: number; kind: 'xlsx'; workbook: HTMLElement }
  | { pointer: number; kind: 'docx' | 'pptx'; layer: HTMLElement; start: Point }

function dragBox(drag: Extract<Drag, { layer: HTMLElement }>, event: PointerEvent): Box {
  const page = drag.layer.getBoundingClientRect()
  const startX = page.left + drag.start.x * page.width
  const startY = page.top + drag.start.y * page.height
  return clipBox({
    left: Math.min(startX, event.clientX),
    top: Math.min(startY, event.clientY),
    right: Math.max(startX, event.clientX),
    bottom: Math.max(startY, event.clientY),
  }, page)
}

function OfficeRegionAction({ absolutePath, sessionId, send }: Props): ReactNode {
  const t = dictionaries[isZh() ? 'zh' : 'en']
  const kind = officeRegionKind(absolutePath)
  const panelId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const card = useRef<HTMLElement>(null)
  const selection = useRef<PositionedRegion>()
  const [preview, setPreview] = useState<Preview>()
  const [target, setTarget] = useState<PositionedRegion>()
  const [box, setBox] = useState<Box>()
  const [cardHeight, setCardHeight] = useState(136)
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'editing' | 'submitting' | 'submitted'>('editing')
  const isOpen = preview !== undefined && preview.root.dataset.textpreviewUrl === preview.address
  const drawing = isOpen && target === undefined

  useEffect(() => {
    if (!drawing || preview === undefined || kind === undefined) return
    const { viewport } = preview
    const window = viewport.ownerDocument.defaultView
    if (window === null) return
    let drag: Drag | undefined
    let frame = 0
    const reset = (): void => {
      drag = undefined
      setBox(undefined)
    }
    const finish = (result: PositionedRegion | undefined): void => {
      reset()
      setError(result === undefined ? kind === 'xlsx' ? t.retryCells : t.retry : '')
      setTarget(result)
    }
    const pointerDown = (event: PointerEvent): void => {
      if (event.button !== 0 || !event.isPrimary || event.ctrlKey || event.metaKey || !(event.target instanceof Element)) return
      if (kind === 'xlsx') {
        const area = event.target.closest('.fortune-cell-area')
        const workbook = area?.closest<HTMLElement>('[data-excel-preview]')
        if (workbook !== undefined && workbook !== null) {
          drag = { pointer: event.pointerId, kind, workbook }
          setError('')
        }
        return
      }
      const page = event.target.closest('[data-document-zoom-surface]')
      const layer = page?.querySelector<HTMLElement>('[data-pdf-text]')
      if (layer === undefined || layer === null || !viewport.contains(layer)) return
      const bounds = layer.getBoundingClientRect()
      if (bounds.width === 0 || bounds.height === 0) return
      event.preventDefault()
      viewport.ownerDocument.getSelection()?.removeAllRanges()
      drag = { pointer: event.pointerId, kind, layer, start: {
        x: (event.clientX - bounds.left) / bounds.width,
        y: (event.clientY - bounds.top) / bounds.height,
      } }
      setError('')
    }
    const pointerMove = (event: PointerEvent): void => {
      if (drag !== undefined && drag.pointer === event.pointerId && drag.kind !== 'xlsx') {
        setBox(clipBox(dragBox(drag, event), viewport.getBoundingClientRect()))
      }
    }
    const pointerUp = (event: PointerEvent): void => {
      if (drag === undefined || drag.pointer !== event.pointerId) return
      const completed = drag
      drag = undefined
      if (completed.kind !== 'xlsx') {
        finish(readPageRegion(completed.layer, dragBox(completed, event), completed.kind))
        return
      }
      // The grid finalizes its native selection in the mouse-up handler.
      frame = window.requestAnimationFrame(() => finish(readSpreadsheetRegion(completed.workbook)))
    }
    const keyboard = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        reset()
        setPreview(undefined)
        button.current?.focus()
        return
      }
      if (event.key !== 'Enter' || kind !== 'xlsx' || !(event.target instanceof Element)) return
      const workbook = event.target.closest<HTMLElement>('[data-excel-preview]')
      if (workbook === null) return
      event.preventDefault()
      event.stopPropagation()
      finish(readSpreadsheetRegion(workbook))
    }
    viewport.addEventListener('pointerdown', pointerDown, true)
    viewport.addEventListener('keydown', keyboard, true)
    window.addEventListener('pointermove', pointerMove)
    window.addEventListener('pointerup', pointerUp)
    window.addEventListener('pointercancel', reset)
    window.addEventListener('blur', reset)
    return () => {
      viewport.removeEventListener('pointerdown', pointerDown, true)
      viewport.removeEventListener('keydown', keyboard, true)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', reset)
      window.removeEventListener('blur', reset)
      window.cancelAnimationFrame(frame)
    }
  }, [drawing, preview, kind, t])

  useLayoutEffect(() => {
    if (target === undefined || preview === undefined) return
    const update = (): void => setBox(clipBox(regionBox(target), preview.viewport.getBoundingClientRect()))
    const observer = new ResizeObserver(update)
    const measure = (): void => { if (card.current !== null) setCardHeight(card.current.getBoundingClientRect().height) }
    const cardObserver = new ResizeObserver(measure)
    observer.observe(target.anchor)
    observer.observe(preview.viewport)
    if (card.current !== null) cardObserver.observe(card.current)
    preview.viewport.addEventListener('scroll', update, true)
    update()
    measure()
    input.current?.focus({ preventScroll: true })
    return () => {
      observer.disconnect()
      cardObserver.disconnect()
      preview.viewport.removeEventListener('scroll', update, true)
    }
  }, [preview, target])

  if (kind === undefined) return null

  const resetRegion = (): void => {
    setTarget(undefined)
    setBox(undefined)
    setInstruction('')
    setError('')
    setStatus('editing')
  }
  const close = (): void => {
    setPreview(undefined)
    resetRegion()
    button.current?.focus()
  }
  const open = (): void => {
    if (isOpen) {
      close()
      return
    }
    const root = button.current?.closest<HTMLElement>('[data-textpreview-url]')
    const viewport = root?.querySelector<HTMLElement>('[data-textpreview-content]')
    const address = root?.dataset.textpreviewUrl
    const parsed = address === undefined ? undefined : parseFileAddress(address)
    if (!root || !viewport || !address || parsed?.scope !== 'session' || parsed.sessionId !== sessionId) return
    resetRegion()
    setPreview({ root, viewport, address })
    setTarget(selection.current ?? (kind === 'xlsx' ? undefined : readKeyboardRegion(root, kind)))
    selection.current = undefined
  }
  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (target === undefined || preview === undefined || status !== 'editing') return
    const parsed = parseFileAddress(preview.address)
    const workbook = target.anchor.closest<HTMLElement>('[data-excel-preview]')
    const activeRange = workbook === null ? undefined : readSpreadsheetRegion(workbook)?.region
    const current = target.region.kind !== 'xlsx' || (activeRange?.kind === 'xlsx'
      && activeRange.sheet === target.region.sheet && activeRange.range === target.region.range)
    if (!isOpen || parsed?.scope !== 'session' || parsed.sessionId !== sessionId || !preview.root.contains(target.anchor) || !current) {
      setError(t.unavailable)
      return
    }
    const request = buildOfficeRegionRequest(parsed.path, target.region, instruction)
    if (request === undefined) return
    setStatus('submitting')
    setError('')
    try {
      await send(request)
      setStatus('submitted')
    } catch {
      setError(t.rejected)
      setStatus('editing')
    }
  }

  const view = preview?.viewport.getBoundingClientRect()
  const visibleBox = box !== undefined && view !== undefined && box.left < box.right && box.top < box.bottom ? box : undefined
  const region = target?.region
  const label = region === undefined ? '' : region.kind === 'xlsx' ? region.sheet + ' · ' + region.range : t.page(region.page)
  const clearance = cardHeight + 8
  const placeAbove = view !== undefined && visibleBox !== undefined
    && visibleBox.bottom + clearance > view.bottom && visibleBox.top - clearance >= view.top
  const top = view === undefined || visibleBox === undefined ? 8 : placeAbove
    ? visibleBox.top - view.top - 8
    : Math.max(8, Math.min(visibleBox.bottom - view.top + 8, view.height - clearance))
  const left = view === undefined || visibleBox === undefined ? 8
    : Math.max(8, Math.min(visibleBox.left - view.left, view.width - 312))

  return <>
    <Tooltip label={t.label} side="bottom" delayMs={400}>
      <button ref={button} type="button" className={css.trigger} aria-label={t.label}
        aria-pressed={isOpen} aria-controls={isOpen ? panelId : undefined}
        disabled={status === 'submitting'} data-office-region-action
        onPointerDown={() => {
          const root = button.current?.closest<HTMLElement>('[data-textpreview-url]')
          selection.current = root !== undefined && root !== null && kind !== 'xlsx' ? readKeyboardRegion(root, kind) : undefined
        }}
        onKeyDown={event => { if (event.key === 'Escape' && isOpen) { event.stopPropagation(); close() } }}
        onClick={open}>
        <IconEditOutlineRegular size={16} />
      </button>
    </Tooltip>
    {isOpen && createPortal(
      <div id={panelId} className={css.layer} data-office-region-layer data-drawing={drawing} data-kind={kind}
        onKeyDown={event => {
          if (event.key !== 'Escape' || status === 'submitting') return
          event.stopPropagation()
          close()
        }}>
        {visibleBox !== undefined && view !== undefined && <div className={css.selection} data-office-region-box
          style={{
            left: visibleBox.left - view.left, top: visibleBox.top - view.top,
            width: visibleBox.right - visibleBox.left, height: visibleBox.bottom - visibleBox.top,
          }} />}
        {drawing ? <div className={css.hint}>
          <span role="status">{error || (kind === 'xlsx' ? t.cells : t.draw)}</span>
          <Button size="sm" type="button" onClick={close}>{t.cancel}</Button>
        </div> : <section ref={card} className={css.panel} data-office-region-panel data-above={placeAbove}
          aria-label={t.change} style={{ top, left }}>
          <div className={css.context}>
            <span>{label}</span>
            {region !== undefined && region.kind !== 'xlsx' && <span className={css.quote} title={region.text}>{region.text}</span>}
          </div>
          {status === 'submitted' ? <div className={css.receipt}>
            <p role="status">{t.submitted}</p>
            <Button size="sm" type="button" onClick={close}>{t.close}</Button>
          </div> : <form onSubmit={event => { void submit(event) }}>
            <fieldset className={css.form} disabled={status === 'submitting'} aria-busy={status === 'submitting'}>
              <textarea ref={input} aria-label={t.change} placeholder={t.change} rows={2} value={instruction}
                onChange={event => { setInstruction(event.target.value); setError('') }} maxLength={2000} required />
              {error && <p className={css.error} role="alert">{error}</p>}
              <div className={css.controls}>
                <Button size="sm" type="button" onClick={() => { resetRegion(); button.current?.focus() }}>{t.reselect}</Button>
                <Button size="sm" variant="primary" type="submit" disabled={!instruction.trim()}>
                  {status === 'submitting' ? t.submitting : t.submit}
                </Button>
              </div>
            </fieldset>
          </form>}
        </section>}
      </div>,
      preview.viewport,
    )}
  </>
}

/** Keep the area editor in the file preview that controls the current session. */
export function registerOfficeRegionEdit(ctx: Context): () => void {
  const name = 'sidebar.right.tab.document.actions'
  return ctx.slots.inject(name, () => ctx.slots.register({
    name,
    id: 'better-sidebar-office-region-edit',
    order: 50,
    inject: (sessionId: string) => ({
      send: async (request: string) => {
        const scoped = ctx.sessions.scope(sessionId)
        const conversation = scoped?.get('conversation') as SidebarConversation | undefined
        if (conversation?.send === undefined) throw new Error('The session has no conversation sender')
        await conversation.send(request)
      },
    }),
  }, (props: Props) => <OfficeRegionAction key={props.sessionId + ':' + props.absolutePath} {...props} />))
}
