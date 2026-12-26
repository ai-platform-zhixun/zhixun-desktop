import { memo, useMemo } from 'react'
import { MarkdownText, UserMessageBubble } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { FactoryComponentPropsOf } from '@deepseek-ai/dsh-client-ui-slots/client'
import { markdownLabels } from '../markdown-labels.ts'
import { MessageIconActions } from './MessageIconActions.tsx'
import { ReasoningRow } from './ReasoningRow.tsx'
import { RunningStatus } from './RunningStatus.tsx'
import { TurnUsagePanel } from './TurnUsagePanel.tsx'
import { useDisclosure } from './use-disclosure.ts'
import user from './MessageItem.module.css'
import assistant from './AssistantMarkdown.module.css'
import tail from './TurnTailNodeView.module.css'

/**
 * Render text and public display metadata in a caller-owned transcript. The root
 * Factory never inherits the current Session's file resolver or command actions.
 * @param props - one exchange and the renderer's Chat seats.
 * @returns native user, assistant, progress and action rows.
 */
export const ScopedTurn = memo(function ScopedTurn({
  question, text, running, started, ended, reasoning, interrupted, usage,
  desktopPilot, usePresentation, renderFactorySlot, t,
}: FactoryComponentPropsOf<'conversation.chat.scoped-turn'>) {
  const labels = useMemo(() => markdownLabels(t), [t])
  return (
    <div className={tail.root} data-scoped-turn="">
      <div className={user.userRow} data-actions-reveal="hover">
        <div className={user.userStack}>
          <UserMessageBubble data-message-bubble="">{question}</UserMessageBubble>
        </div>
        <MessageIconActions text={question} time={started} clock="start" className={user.actions} t={t} />
      </div>
      {(reasoning || text || interrupted) && (
        <div className={assistant.root} data-streaming={running || undefined}>
          <div className={assistant.body}>
            {reasoning && <ReasoningRow text={reasoning} running={running && !text}
              useDisclosure={useDisclosure} usePresentation={usePresentation} t={t}
              renderSlot={(_, body) => renderFactorySlot('conversation.chat.reasoning.content',
                { text: body.text, running: body.running })} />}
            {text && <MarkdownText text={text} streaming={running} labels={labels} />}
            {interrupted && <span className={assistant.stopped}>{t('message.stopped')}</span>}
          </div>
        </div>
      )}
      {running && <RunningStatus startTime={started} paused={false} desktopPilot={desktopPilot} t={t} />}
      {!running && text && <MessageIconActions text={text} time={ended} clock="end"
        className={tail.actions} t={t} usageAction={usage && <TurnUsagePanel usage={usage} t={t} />} />}
    </div>
  )
})
