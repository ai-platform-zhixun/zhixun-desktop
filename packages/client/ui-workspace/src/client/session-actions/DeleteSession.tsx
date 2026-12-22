/** Confirmation for permanently deleting the captured Session. */
import { useState } from 'react'
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { HostObservable, InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import css from '../rows/WorkspaceBrowser.module.css'

/** Captured identity and title used in the deletion confirmation. */
export interface SessionDeleteTarget {
  readonly sessionId: SessionId
  readonly displayTitle: string
}

/** Host-backed deletion state and actions. */
export interface SessionDeleteInjected {
  readonly hooks: { readonly deleteTarget: HostObservable<SessionDeleteTarget | null> }
  close(): void
  deleteSession(sessionId: SessionId): Promise<'deleted' | 'active' | 'failed' | 'cleanup'>
}

type Props = InjectFace<SessionDeleteInjected> & PropsLocale<'workspace'>

/**
 * Present a destructive confirmation with Cancel focused by default.
 * @param props - selected Session and deletion actions.
 * @returns the confirmation, or null when no Session is selected for deletion.
 */
export function SessionDeleteDialog(props: Props) {
  const request = props.useDeleteTarget(target => target)
  return request === null ? null : <ConfirmDelete key={request.sessionId} {...props} request={request} />
}

function ConfirmDelete({ request, close, deleteSession, t }: Pick<Props, 'close' | 'deleteSession' | 't'> & {
  readonly request: SessionDeleteTarget
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<'active' | 'failed' | 'cleanup' | null>(null)
  const cancel = () => { if (!pending) close() }
  const confirm = async () => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const result = await deleteSession(request.sessionId)
      if (result === 'deleted') close()
      else setError(result)
    } catch {
      setError('failed')
    } finally {
      setPending(false)
    }
  }
  return <Modal open onClose={cancel} closeLabel={t('close')}
    title={t('menu.deleteSession')} description={t('sessionDelete.description', { title: request.displayTitle })}
    footer={<>
      <Button variant="outline" disabled={pending} data-modal-autofocus onClick={cancel}>{t('cancel')}</Button>
      <Button variant="outline" className={css.deleteAction} disabled={pending} onClick={() => { void confirm() }}>
        {t('sessionDelete.confirm')}
      </Button>
    </>}
  >
    {pending && <div className={css.deleteStatus} role="status">{t('sessionDelete.pending')}</div>}
    {error !== null && <div className={css.renameError} role="alert">{t(`sessionDelete.${error}`)}</div>}
  </Modal>
}
