import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button, IconEditOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Context, SidebarConversation } from '../context-types.ts'
import { isZh } from './locales.ts'
import { parseFileAddress } from './resource-address.ts'
import { buildOfficeRegionRequest, officeRegionKind, readOfficeSelection, type OfficeSelection } from './office-region-edit.ts'
import css from './office-region-action.module.css'

const dictionaries = {
  zh: {
    label: '指定位置修改',
    original: '原文',
    sheet: '工作表',
    range: '单元格范围',
    rangeExample: '例如 B2:D6',
    slide: '幻灯片页码',
    change: '修改要求',
    changeExample: '例如把提交日期改为 12 月 20 日',
    cancel: '取消',
    submit: '提交修改',
    submitting: '正在提交',
    close: '收起',
    submitted: '修改请求已提交。完成后可从当前对话打开修订副本。',
    rejected: '修改请求提交失败，请重试。',
    invalid: '请检查修改位置和要求。',
    invalidRange: '请输入有效的单元格范围，例如 B2:D6。',
    unavailable: '当前文件或对话已切换，请从当前文件重试。',
  },
  en: {
    label: 'Edit a specific area',
    original: 'Original text',
    sheet: 'Worksheet',
    range: 'Cell range',
    rangeExample: 'e.g. B2:D6',
    slide: 'Slide number',
    change: 'Requested change',
    changeExample: 'e.g. Change the submission date to December 20',
    cancel: 'Cancel',
    submit: 'Submit edit',
    submitting: 'Submitting',
    close: 'Collapse',
    submitted: 'Edit submitted. Open the revised copy from this conversation when it is ready.',
    rejected: 'Could not submit the edit. Try again.',
    invalid: 'Check the edit location and request.',
    invalidRange: 'Enter a valid cell range, such as B2:D6.',
    unavailable: 'The file or conversation has changed. Try again from the current file.',
  },
}

type Props = {
  absolutePath: string
  sessionId: string
  send: (request: string) => Promise<void>
}

type RegionForm = {
  host: HTMLElement
  address: string
  original: string
  page: string
  sheet: string
  range: string
  instruction: string
}

function OfficeRegionAction({ absolutePath, sessionId, send }: Props): ReactNode {
  const t = dictionaries[isZh() ? 'zh' : 'en']
  const kind = officeRegionKind(absolutePath)
  const panelId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const selection = useRef<OfficeSelection>()
  const firstField = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const instructionField = useRef<HTMLTextAreaElement>(null)
  const receipt = useRef<HTMLParagraphElement>(null)
  const [form, setForm] = useState<RegionForm>()
  const [state, setState] = useState<'editing' | 'submitting' | 'submitted'>('editing')
  const [error, setError] = useState('')
  const isOpen = form !== undefined && form.host.dataset.textpreviewUrl === form.address
  useEffect(() => {
    if (isOpen) (instructionField.current?.dataset.ready === 'true' ? instructionField : firstField).current?.focus()
  }, [isOpen])
  useEffect(() => {
    if (state === 'submitted') receipt.current?.focus()
  }, [state])
  if (kind === undefined) return null

  const preview = (): HTMLElement | null => button.current?.closest<HTMLElement>('[data-textpreview-url]') ?? null
  const capture = (): void => {
    const root = preview()
    selection.current = root === null ? undefined : readOfficeSelection(root, root.ownerDocument.getSelection())
  }
  const close = (): void => {
    selection.current = undefined
    setForm(undefined)
    setState('editing')
    setError('')
    button.current?.focus()
  }
  const toggle = (): void => {
    if (isOpen) {
      close()
      return
    }
    const root = preview()
    const address = root?.dataset.textpreviewUrl
    const parsed = address === undefined ? undefined : parseFileAddress(address)
    if (root === null || address === undefined || parsed?.scope !== 'session' || parsed.sessionId !== sessionId) return
    const selected = selection.current ?? readOfficeSelection(root, root.ownerDocument.getSelection())
    selection.current = undefined
    setForm({ host: root, address, original: selected?.text ?? '', page: selected?.page?.toString() ?? '', sheet: '', range: '', instruction: '' })
    setState('editing')
    setError('')
  }
  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (form === undefined || state !== 'editing') return
    const current = preview()?.dataset.textpreviewUrl
    const path = parseFileAddress(form.address)
    if (current !== form.address || path?.scope !== 'session' || path.sessionId !== sessionId) {
      setError(t.unavailable)
      return
    }
    const request = buildOfficeRegionRequest(path.path, kind, form)
    if (request === undefined) {
      setError(kind === 'xlsx' && form.sheet.trim() && form.instruction.trim() ? t.invalidRange : t.invalid)
      return
    }
    setState('submitting')
    setError('')
    try {
      await send(request)
      setState('submitted')
    } catch {
      setError(t.rejected)
      setState('editing')
    }
  }
  const change = (key: 'original' | 'page' | 'sheet' | 'range' | 'instruction', value: string): void => {
    setForm(previous => previous === undefined ? undefined : { ...previous, [key]: value })
    setError('')
  }

  return <>
    <Tooltip label={t.label} side="bottom" delayMs={500}>
      <button ref={button} type="button" className={css.trigger} aria-label={t.label}
        aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined}
        disabled={state === 'submitting'} data-office-region-action onPointerDown={capture} onClick={toggle}>
        <IconEditOutlineRegular size={16} />
      </button>
    </Tooltip>
    {isOpen && createPortal(
      <section id={panelId} className={css.panel} data-office-region-panel aria-labelledby={panelId + '-title'}
        onKeyDown={event => {
          if (event.key !== 'Escape' || state === 'submitting') return
          event.stopPropagation()
          close()
        }}>
        <h2 id={panelId + '-title'}>{t.label}</h2>
        {state === 'submitted' ? <div className={css.receipt}>
          <p ref={receipt} role="status" tabIndex={-1}>{t.submitted}</p>
          <Button size="sm" type="button" onClick={close}>{t.close}</Button>
        </div> : <form onSubmit={event => { void submit(event) }}>
          <fieldset className={css.form} disabled={state === 'submitting'} aria-busy={state === 'submitting'}>
            {kind === 'xlsx'
              ? <div className={css.fields}>
                <label>{t.sheet}<input ref={element => { firstField.current = element }} value={form.sheet}
                  onChange={event => change('sheet', event.target.value)} maxLength={31} required /></label>
                <label>{t.range}<input value={form.range} placeholder={t.rangeExample}
                  onChange={event => change('range', event.target.value)} maxLength={24} required /></label>
              </div>
              : <>
                {kind === 'pptx' && <label>{t.slide}<input type="number" min="1" max="10000" value={form.page}
                  ref={element => { firstField.current = element }}
                  onChange={event => change('page', event.target.value)} required /></label>}
                <label>{t.original}<textarea aria-label={t.original} rows={2} value={form.original}
                  ref={element => { if (kind === 'docx') firstField.current = element }}
                  onChange={event => change('original', event.target.value)} maxLength={2000} required /></label>
              </>}
            <label>{t.change}<textarea aria-label={t.change} ref={instructionField}
              data-ready={kind === 'docx' ? !!form.original : kind === 'pptx' && !!form.original && !!form.page}
              rows={2} value={form.instruction} placeholder={t.changeExample}
              onChange={event => change('instruction', event.target.value)} maxLength={2000} required /></label>
            {error && <p className={css.error} role="alert">{error}</p>}
            <div className={css.controls}>
              <Button size="sm" type="button" onClick={close}>{t.cancel}</Button>
              <Button size="sm" variant="primary" type="submit">{state === 'submitting' ? t.submitting : t.submit}</Button>
            </div>
          </fieldset>
        </form>}
      </section>,
      form.host,
    )}
  </>
}

/** Add one edit action to the existing editable Office preview toolbar. */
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
