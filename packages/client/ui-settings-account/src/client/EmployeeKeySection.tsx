/** Employee gateway credential settings for the desktop pilot. */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button, IconEyeOffOutlineRegular, IconEyeOutlineRegular, Input, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './AccountSection.module.css'

interface EmployeeKeyInfo {
  readonly configured: boolean
  readonly writable: boolean
  readonly masked?: string
}

/** Mirror of the pilot-only desktop credential bridge. */
export interface EmployeeKeyBridge {
  read(): Promise<EmployeeKeyInfo>
  reveal(): Promise<string | null>
  save(value: string): Promise<{ ok: boolean }>
}

type Props = PropsLocale<'settings.account'> & InjectFace<{ employeeKey: EmployeeKeyBridge }>

/** Display the current credential's safe preview and validate a replacement through the desktop Host. */
export function EmployeeKeySection({ t, employeeKey }: Props) {
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [info, setInfo] = useState<EmployeeKeyInfo>()
  const [readFailed, setReadFailed] = useState(false)
  const [readRevision, setReadRevision] = useState(0)
  const [revealing, setRevealing] = useState(false)
  const [fullKey, setFullKey] = useState<string>()
  const [revealFailed, setRevealFailed] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'failed' | 'saved'>('idle')
  const editing = draft !== null
  const saving = saveState === 'saving'

  useEffect(() => {
    let active = true
    void employeeKey.read().then(result => {
      if (active) setInfo(result)
    }).catch(() => {
      if (active) setReadFailed(true)
    })
    return () => { active = false }
  }, [employeeKey, readRevision])
  useEffect(() => { if (editing) input.current?.focus() }, [editing])
  useEffect(() => {
    if (!revealing) return
    let active = true
    void employeeKey.reveal().then(result => {
      if (!active) return
      if (result === null) throw new Error('employee key unavailable')
      setFullKey(result)
    }).catch(() => {
      if (!active) return
      setRevealing(false)
      setRevealFailed(true)
    })
    return () => { active = false }
  }, [employeeKey, revealing])

  const hideKey = () => {
    setRevealing(false)
    setFullKey(undefined)
    setRevealFailed(false)
  }
  const toggleKey = () => {
    if (revealing) hideKey()
    else {
      setRevealFailed(false)
      setRevealing(true)
    }
  }
  const eyeLabel = t(revealing ? 'employeeKeyHide' : 'employeeKeyReveal')

  const reload = () => {
    setReadFailed(false)
    setInfo(undefined)
    setReadRevision(revision => revision + 1)
  }
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = draft?.trim()
    if (saving || !value || info?.writable !== true) return
    setSaveState('saving')
    try {
      if (!(await employeeKey.save(value)).ok) {
        setSaveState('failed')
        return
      }
      setDraft(null)
      setSaveState('saved')
      reload()
    } catch {
      setSaveState('failed')
    }
  }

  return (
    <section className={css.section} aria-label={t('employeeKeyNav')}>
      <div className={css.balanceCard}>
        <div className={css.keyRow}>
          <div className={css.identityCopy}>
            <div className={css.keyLabel}>
              <span className={css.name}>{t('employeeKeyCurrent')}</span>
              {info?.configured === true && <Tooltip label={eyeLabel} portal>
                <Button variant="toolbar" size="sm" className={css.keyEye} aria-label={eyeLabel} disabled={editing}
                  onClick={toggleKey}>
                  {revealing ? <IconEyeOffOutlineRegular size={16} /> : <IconEyeOutlineRegular size={16} />}
                </Button>
              </Tooltip>}
            </div>
            {readFailed
              ? <span role="alert">{t('employeeKeyReadFailed')}</span>
              : <span className={css.keyPreview} role={fullKey === undefined ? 'status' : undefined}>
                {fullKey ?? (info === undefined ? t('loading') : info.configured
                  ? info.masked ?? t('employeeKeyConfigured') : t('employeeKeyMissing'))}
              </span>}
            {revealFailed && <span role="alert">{t('employeeKeyRevealFailed')}</span>}
          </div>
          {readFailed
            ? <Button variant="outline" onClick={reload}>{t('platformRetry')}</Button>
            : <Button variant="outline" disabled={editing || info?.writable !== true}
              onClick={() => { hideKey(); setDraft(''); setSaveState('idle') }}>{t('employeeKeyChange')}</Button>}
        </div>
        {editing && <form className={css.keyForm} onSubmit={event => { void save(event) }}>
          <label htmlFor={inputId}>{t('employeeKeyNew')}</label>
          <Input ref={input} id={inputId} type="password" autoComplete="off" spellCheck={false}
            value={draft} onChange={event => setDraft(event.currentTarget.value)} disabled={saving} />
          {saveState === 'failed' && <div role="alert">{t('employeeKeySaveFailed')}</div>}
          <div className={css.actions}>
            <Button variant="outline" disabled={saving} onClick={() => { setDraft(null); setSaveState('idle') }}>{t('cancel')}</Button>
            <Button variant="primary" type="submit" disabled={saving || draft.trim() === ''}>
              {t(saving ? 'employeeKeySaving' : 'employeeKeySave')}
            </Button>
          </div>
        </form>}
        {saveState === 'saved' && <div role="status">{t('employeeKeySaved')}</div>}
      </div>
    </section>
  )
}
