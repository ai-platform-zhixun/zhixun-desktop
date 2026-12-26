import { memo, useId, useMemo, useRef, useState } from 'react'
import { deriveScopedTokenUsage } from '@deepseek-ai/dsh-token-meter/client'
import { UserMessageBubble } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { FactoryComponentPropsOf } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { AssistantBlock } from '../contract/snapshot.ts'
import { AssistantMarkdown, type AssistantMarkdownProps } from './AssistantMarkdown.tsx'
import { MessageIconActions } from './MessageIconActions.tsx'
import { ProcessHeader } from './ProcessHeader.tsx'
import { stepRunsGrouped } from './step-process.ts'
import { RunningStatus } from './RunningStatus.tsx'
import { TurnProcessControl } from './TurnProcessNodeView.tsx'
import { TurnUsagePanel } from './TurnUsagePanel.tsx'
import { useDisclosure } from './use-disclosure.ts'
import user from './MessageItem.module.css'
import tail from './TurnTailNodeView.module.css'

function useScopedGroup() {
  return useRef<HTMLDivElement>(null)
}

/**
 * Render text and public display metadata in a caller-owned transcript. The root
 * Factory never inherits the current Session's file resolver or command actions.
 * @param props - one exchange and the renderer's Chat seats.
 * @returns native user, assistant, progress and action rows.
 */
export const ScopedTurn = memo(function ScopedTurn({
  question, text, running, started, ended, reasoning, interrupted, usage: legacyUsage, attempts,
  turnId, historical, failed, desktopPilot, usePresentation, renderFactorySlot, t,
}: FactoryComponentPropsOf<'conversation.chat.scoped-turn'>) {
  const usage = useMemo(() => attempts ? deriveScopedTokenUsage(attempts) : legacyUsage, [attempts, legacyUsage])
  const [override, setOpen] = useState<boolean>()
  const fold = usePresentation(policy => policy.foldCompletedTurns)
  const immediate = usePresentation(policy => policy.collapseTiming === 'completion')
  const settled = turnId !== undefined && !running && ended !== undefined
  const canCollapse = settled && !!reasoning && fold && !interrupted && !failed
  const open = !canCollapse || (override ?? (!immediate && !historical))
  const bodyId = useId()
  const step = useDisclosure()
  const grouped = usePresentation(policy =>
    stepRunsGrouped(policy.stepGrouping, running, !immediate && !historical))
  const showGroup = open && !!reasoning && turnId !== undefined && grouped
  const showThought = open && (!showGroup || step.expanded)
  const blocks = useMemo(() => {
    const parts: AssistantBlock[] = []
    if (reasoning) parts.push({ kind: 'reasoning', text: reasoning })
    if (text) parts.push({ kind: 'text', text })
    return parts
  }, [reasoning, text])
  const shared: AssistantMarkdownProps = {
    blocks, streaming: running, useDisclosure, usePresentation, useGroupAction: useScopedGroup, t,
    renderSlot: (_, body) => 'text' in body && typeof body.text === 'string'
      && 'running' in body && typeof body.running === 'boolean'
      ? renderFactorySlot('conversation.chat.reasoning.content', { text: body.text, running: body.running })
      : null,
  }
  return (
    <div className={tail.root} data-scoped-turn="">
      <div className={user.userRow} data-actions-reveal="hover">
        <div className={user.userStack}>
          <UserMessageBubble data-message-bubble="">{question}</UserMessageBubble>
        </div>
        <MessageIconActions text={question} time={started} clock="start" className={user.actions} t={t} />
      </div>
      {settled && <TurnProcessControl turn={turnId} messageCount={0} toolCallCount={0} subagentCount={0}
        open={open} hasContent={!!reasoning} canCollapse={canCollapse} setOpen={setOpen}
        elapsedMs={started === undefined ? undefined : Math.max(1000, ended - started)}
        stopped={!!interrupted} failed={!!failed} t={t} />}
      {showGroup && <ProcessHeader data={{ turn: turnId, closed: !running || !!text,
        summary: { counts: [], running: undefined, runningDetail: reasoning.trim().split('\n').at(-1) ?? '' } }}
        usePresentation={usePresentation} t={t} open={step.expanded} bodyId={bodyId} toggle={step.toggle} />}
      {reasoning && <div id={bodyId} hidden={!showThought}>
        {showThought && <AssistantMarkdown {...shared} groupPart="reasoning" />}
      </div>}
      {(text || (interrupted && !settled)) && (
        <AssistantMarkdown {...shared} groupPart="response" interrupted={interrupted && !settled} />
      )}
      {running && <RunningStatus startTime={started} paused={false} desktopPilot={desktopPilot} t={t} />}
      {!running && text && <MessageIconActions text={text} time={ended} clock="end"
        className={tail.actions} t={t} usageAction={usage && <TurnUsagePanel usage={usage} t={t} />} />}
    </div>
  )
})
