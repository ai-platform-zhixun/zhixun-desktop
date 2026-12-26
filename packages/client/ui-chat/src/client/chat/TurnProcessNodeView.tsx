import { memo } from 'react'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ChatNodeViewProps } from '../contract/slots.ts'
import { turnProcessAlwaysOpen } from '../contract/turn-process.ts'
import { formatRunDuration } from './message-chrome.ts'
import a11yCss from './accessibility.module.css'
import css from './TurnProcessNodeView.module.css'

/** Settled Turn duration and process disclosure above its content. */
export const TurnProcessNodeView = memo(function TurnProcessNodeView({
  node, turnProcess, t,
}: ChatNodeViewProps<'turn-process'>) {
  if (turnProcess === undefined) throw new Error('turn-process node requires Turn process owner state')
  const open = !turnProcess.foldable || turnProcess.open
  const turn = node.location.kind === 'turn' || node.location.kind === 'step'
    ? node.location.turn
    : undefined
  if (turn?.status !== 'closed') return null
  const canCollapse = turnProcess.foldable && turnProcess.hasContent && !turnProcessAlwaysOpen(node)
  const reason = turn.end?.data.reason.kind
  const stopped = reason === 'aborted' || reason === 'interrupted'
  const elapsedMs = turn.start === undefined || turn.end === undefined ? undefined
    : Math.max(1000, turn.end.time - turn.start.time)
  return <TurnProcessControl {...node.data} open={open} canCollapse={canCollapse} hasContent={turnProcess.hasContent}
    setOpen={turnProcess.setOpen} stopped={stopped} failed={reason === 'error'} elapsedMs={elapsedMs} t={t} />
})

/** Shared process disclosure for Session Turns and isolated text-only exchanges. */
export function TurnProcessControl({
  turn, messageCount, toolCallCount, subagentCount, open, hasContent, canCollapse, setOpen,
  elapsedMs, stopped, failed, t,
}: {
  turn: number
  messageCount: number
  toolCallCount: number
  subagentCount: number
  open: boolean
  hasContent: boolean
  canCollapse: boolean
  setOpen: (open: boolean) => void
  elapsedMs: number | undefined
  stopped: boolean
  failed: boolean
  t: ChatNodeViewProps<'turn-process'>['t']
}) {
  const duration = elapsedMs === undefined || stopped || failed ? undefined
    : formatRunDuration(elapsedMs, t)
  // Other end reasons retain elapsed time; only stops and failure replace it.
  const label = stopped ? t('message.stopped')
    : failed ? t('message.turnProcess.failed')
      : duration === undefined ? t('message.turnProcess.worked')
        : t('message.turnProcess.took')
  const announcement = stopped ? t('message.stopped')
    : failed ? t('message.turnProcess.failed')
      : t('message.turnProcess.worked')
  return (
    <>
      <span className={a11yCss.visuallyHidden} role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
      <button
        type="button"
        className={css.root}
        data-open={open || undefined}
        data-turn-process={turn}
        data-turn-process-messages={messageCount}
        data-turn-process-tool-calls={toolCallCount}
        data-turn-process-subagents={subagentCount}
        disabled={!canCollapse}
        aria-expanded={hasContent ? open : undefined}
        onClick={(event) => {
          event.currentTarget.focus()
          setOpen(!open)
        }}
      >
        <span className={css.label}>
          {label}
          {duration?.map((part, index) => (
            <span key={index} className={part.numeric ? css.durationNumber : undefined}>{part.text}</span>
          ))}
        </span>
        {canCollapse && <IconChevronDownOutlineRegular className={css.chevron} />}
      </button>
    </>
  )
}
