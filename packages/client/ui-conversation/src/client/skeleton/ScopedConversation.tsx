import { ScopedDraft } from './ScopedDraft.tsx'
import type { ScopedConversationInput } from '../contract/slots.ts'
import { ComposerGlyph } from './ComposerGlyph.tsx'
import bar from './InputBar.module.css'
import css from './ConversationRoot.module.css'

/** The same composer layout, with only caller-owned input and actions. Never bind the active main Session. */
export function ScopedConversation(props: ScopedConversationInput) {
  const { busy, disabled, transcript, editor, tools, sendLabel, stopLabel, send, stop } = props
  return (
    <div className={css.body + ' ' + css.embeddedBody} data-conversation-content="" data-conversation-variant="embedded"
      data-conversation-region="chat" data-content-phase="active" data-scoped-conversation="">
      {transcript}
      <div className={css.composerSeat} data-composer-seat="" data-conversation-region="composer">
        <div className={css.composerStack}>
          <div className={bar.root}>
            <div className={bar.card} data-composer-card="">
              {props.draft ? <ScopedDraft draft={props.draft} busy={busy} disabled={disabled} send={send} stop={stop} /> : editor}
              <div className={bar.row}>
                {tools}
                <button type="button" className={bar.primary} aria-label={busy ? stopLabel : sendLabel}
                  disabled={!busy && disabled} onMouseDown={e => e.preventDefault()} onClick={busy ? stop : send}>
                  <ComposerGlyph stop={busy} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
