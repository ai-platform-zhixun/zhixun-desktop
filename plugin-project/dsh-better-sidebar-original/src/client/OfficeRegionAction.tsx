import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button, IconEditOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Context } from '../context-types.ts'
import { appendToDraft } from './conversation-draft.ts'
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
    queue: '加入对话',
    invalid: '请确认修改位置和要求。工作表范围示例为 B2:D6。',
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
    queue: 'Add to chat',
    invalid: 'Check the edit location and the request. An example cell range is B2:D6.',
    unavailable: 'The file or conversation has changed. Try again from the current file.',
  },
}

type Props = {
  absolutePath: string
  sessionId: string
  queue: (draft: string) => boolean
}

function OfficeRegionAction({ absolutePath, sessionId, queue }: Props): ReactNode {
  const t = dictionaries[isZh() ? 'zh' : 'en']
  const kind = officeRegionKind(absolutePath)
  const button = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const selection = useRef<OfficeSelection>()
  const initial = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const [form, setForm] = useState<{ address: string; original: string; page: string; sheet: string; range: string; instruction: string }>()
  const [error, setError] = useState('')
  if (kind === undefined) return null

  const preview = (): HTMLElement | null => button.current?.closest<HTMLElement>('[data-textpreview-url]') ?? null
  const capture = (): void => {
    const root = preview()
    selection.current = root === null ? undefined : readOfficeSelection(root, root.ownerDocument.getSelection())
  }
  const show = (): void => {
    const root = preview()
    const address = root?.dataset.textpreviewUrl
    const parsed = address === undefined ? undefined : parseFileAddress(address)
    if (dialog.current === null || address === undefined || parsed?.scope !== 'session' || parsed.sessionId !== sessionId) return
    const selected = selection.current ?? (root === null ? undefined : readOfficeSelection(root, root.ownerDocument.getSelection()))
    selection.current = undefined
    setForm({ address, original: selected?.text ?? '', page: selected?.page?.toString() ?? '', sheet: '', range: '', instruction: '' })
    setError('')
    dialog.current.showModal()
    requestAnimationFrame(() => initial.current?.focus())
  }
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (form === undefined) return
    const current = preview()?.dataset.textpreviewUrl
    const path = parseFileAddress(form.address)
    if (current !== form.address || path?.scope !== 'session' || path.sessionId !== sessionId) {
      setError(t.unavailable)
      return
    }
    const request = buildOfficeRegionRequest(path.path, kind, form)
    if (request === undefined) {
      setError(t.invalid)
      return
    }
    if (queue(request)) dialog.current?.close()
    else setError(t.unavailable)
  }
  const change = (key: 'original' | 'page' | 'sheet' | 'range' | 'instruction', value: string): void => {
    setForm(previous => previous === undefined ? undefined : { ...previous, [key]: value })
    setError('')
  }

  return <>
    <Tooltip label={t.label} side="bottom" delayMs={500}>
      <button ref={button} type="button" className={css.trigger} aria-label={t.label}
        data-office-region-action onPointerDown={capture} onClick={show}>
        <IconEditOutlineRegular size={16} />
      </button>
    </Tooltip>
    <dialog ref={dialog} className={css.dialog} aria-label={t.label} data-office-region-dialog onClose={() => { setForm(undefined); setError('') }}>
      {form !== undefined && <form className={css.form} onSubmit={submit}>
        <h2>{t.label}</h2>
        {kind === 'xlsx'
          ? <div className={css.fields}>
            <label>{t.sheet}<input ref={element => { initial.current = element }} value={form.sheet}
              onChange={event => change('sheet', event.target.value)} maxLength={31} required /></label>
            <label>{t.range}<input value={form.range} placeholder={t.rangeExample}
              onChange={event => change('range', event.target.value)} maxLength={24} required /></label>
          </div>
          : <>
            {kind === 'pptx' && <label>{t.slide}<input type="number" min="1" max="10000" value={form.page}
              onChange={event => change('page', event.target.value)} required /></label>}
            <label>{t.original}<textarea aria-label={t.original} ref={element => { initial.current = element }} rows={3}
              value={form.original} onChange={event => change('original', event.target.value)} maxLength={2000} required /></label>
          </>}
        <label>{t.change}<textarea aria-label={t.change} rows={2} value={form.instruction} placeholder={t.changeExample}
          onChange={event => change('instruction', event.target.value)} maxLength={2000} required /></label>
        {error && <p className={css.error} role="alert">{error}</p>}
        <div className={css.controls}>
          <Button size="sm" type="button" onClick={() => dialog.current?.close()}>{t.cancel}</Button>
          <Button size="sm" variant="primary" type="submit">{t.queue}</Button>
        </div>
      </form>}
    </dialog>
  </>
}

/** Add one edit action to the existing editable Office preview toolbar. */
export function registerOfficeRegionEdit(ctx: Context): () => void {
  const name = 'sidebar.right.tab.document.actions'
  return ctx.slots.inject(name, () => ctx.slots.register({
    name,
    id: 'better-sidebar-office-region-edit',
    order: 50,
    inject: (sessionId: string) => ({ queue: (draft: string) => appendToDraft(ctx, sessionId, draft) }),
  }, OfficeRegionAction))
}
