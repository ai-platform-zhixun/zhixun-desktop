import { Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import { useEffect, useState } from 'react'
import type { ConfigurationOutcome, ConfigurationPreview } from '../../../zx-market/src/configuration-runtime.ts'
import type { ConfigurationRequest } from '../../../zx-market/src/local-contract.ts'
import type { MarketLocale } from './copy.ts'
import { MarketButton } from './MarketButton.tsx'

export interface EmployeeConfiguration {
  preview(): Promise<ConfigurationPreview | null>
  confirm(request: ConfigurationRequest): Promise<ConfigurationOutcome>
}

/** Show the signed changes the Host can apply after a direct employee confirmation. */
export function ConfigurationButton({ configuration, t, onApplied, marketUnavailable = false }: {
  configuration: EmployeeConfiguration; t: MarketLocale; onApplied(): void; marketUnavailable?: boolean
}) {
  const [preview, setPreview] = useState<ConfigurationPreview | null>()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [outcome, setOutcome] = useState<ConfigurationOutcome>()

  useEffect(() => {
    if (marketUnavailable) return
    let active = true
    let pending = false
    async function check() {
      if (pending || document.visibilityState !== 'visible') return
      pending = true
      try {
        const value = await configuration.preview()
        if (active) { setPreview(value); setUnavailable(false) }
      } catch (error) {
        if (active) setUnavailable(true)
      } finally { pending = false }
    }
    void check()
    const timer = window.setInterval(() => { void check() }, 120_000)
    document.addEventListener('visibilitychange', check)
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [configuration, marketUnavailable])

  async function refresh() {
    setBusy(true)
    setUnavailable(false)
    try { setPreview(await configuration.preview()) }
    catch (error) { setUnavailable(true) }
    finally { setBusy(false) }
  }

  async function decide(decision: ConfigurationRequest['decision']) {
    if (!preview?.confirmation || busy || marketUnavailable) return
    setBusy(true)
    setUnavailable(false)
    try {
      const result = await configuration.confirm({ decision, confirmation: preview.confirmation })
      setOutcome(result)
      if (decision === 'apply') onApplied()
    } catch (error) {
      setUnavailable(true)
    } finally { setBusy(false) }
  }

  const pending = Boolean(preview?.profiles.length && preview.revision > preview.lastAppliedRevision
    && preview.changes.some(change => change.diff.operation !== 'none'))
  const actionable = Boolean(preview?.profiles.length && preview.revision > 0 && (!outcome || outcome.status === 'failed'))
  if (!preview && !open && !unavailable) return null
  return <>
    <MarketButton intent="secondary" disabled={marketUnavailable} onClick={() => { setOpen(true); setOutcome(undefined); void refresh() }}>
      {t(pending ? 'configuration.pending' : 'configuration.title')}
    </MarketButton>
    {open && <Modal open={open} title={t('configuration.title')} closeLabel={t('configuration.close')} onClose={() => { if (!busy) setOpen(false) }}
      footer={<>
        {actionable && !unavailable && !outcome && <MarketButton intent="secondary" disabled={busy || marketUnavailable} onClick={() => { void decide('decline') }}>{t('configuration.defer')}</MarketButton>}
        {actionable && !unavailable && !outcome && <MarketButton intent="primary" disabled={busy || marketUnavailable} onClick={() => { void decide('apply') }}>{t('configuration.apply')}</MarketButton>}
        {(unavailable || outcome?.status === 'failed') && <MarketButton intent="secondary" disabled={busy || marketUnavailable}
          onClick={() => { setOutcome(undefined); void refresh() }}>{t('refresh')}</MarketButton>}
        {(!actionable || outcome || unavailable || marketUnavailable) && <MarketButton intent="secondary" disabled={busy} onClick={() => setOpen(false)}>{t('configuration.close')}</MarketButton>}
      </>}>
      <div className="dsh_market_configuration" aria-busy={busy}>
        {busy && <p role="status">{t('configuration.working')}</p>}
        {(unavailable || marketUnavailable) && <p role="alert">{t('configuration.unavailable')}</p>}
        {outcome && <div role="status">
          <p>{t(`configuration.result.${outcome.status}`)}</p>
          {outcome.failures.length > 0 && <p>{outcome.failures.join(', ')}</p>}
          {outcome.receiptPending && <p>{t('configuration.receiptPending')}</p>}
        </div>}
        {!busy && !unavailable && !outcome && (!preview?.profiles.length ? <p>{t('configuration.empty')}</p> : <>
          <p>{t('configuration.revisions', { current: String(preview.revision), applied: preview.lastAppliedRevision ? String(preview.lastAppliedRevision) : '—' })}</p>
          <p>{preview.profiles.map(profile => profile.name).join(' · ')}</p>
          <ul>
            {preview.changes.map(change => <li key={`${change.kind}/${change.id}`}>
              <span>{change.name}</span>
              <span>{t(`configuration.change.${change.diff.operation}`)} · {change.diff.currentVersion && change.diff.currentVersion !== change.version
                ? `${change.diff.currentVersion} → ${change.version}` : change.version}</span>
            </li>)}
          </ul>
        </>)}
      </div>
    </Modal>}
  </>
}
