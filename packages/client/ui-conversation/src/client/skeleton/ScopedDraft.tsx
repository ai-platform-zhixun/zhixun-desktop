import { useLayoutEffect, useRef, useState } from 'react'
import { createEmptyHistoryState, registerHistory } from '@lexical/history'
import { registerPlainText } from '@lexical/plain-text'
import { mergeRegister } from '@lexical/utils'
import {
  $createParagraphNode, $createTextNode, $getRoot, CLEAR_HISTORY_COMMAND, COMMAND_PRIORITY_HIGH,
  createEditor, KEY_ENTER_COMMAND, KEY_ESCAPE_COMMAND, SKIP_DOM_SELECTION_TAG,
} from 'lexical'
import type { ScopedConversationInput } from '../contract/slots.ts'
import { DraftEditor } from '../input/editor/DraftEditor.tsx'
import css from './InputBar.module.css'

type Props = Pick<ScopedConversationInput, 'busy' | 'disabled' | 'send' | 'stop'>
  & { draft: NonNullable<ScopedConversationInput['draft']> }

/**
 * Reuse the main editor surface and Lexical plain text commands with a private
 * undo stack. Do not bind Session commands, chips, attachments or history.
 * @param props - caller-owned draft and request actions.
 * @returns the native editor in the embedded input card.
 */
export function ScopedDraft(props: Props) {
  const { draft } = props
  const [editor] = useState(() => createEditor({ namespace: 'dsh-scoped', onError(error) { throw error } }))
  const scroll = useRef<HTMLDivElement>(null)
  const current = useRef(props)
  useLayoutEffect(() => { current.current = props })
  useLayoutEffect(() => mergeRegister(
    registerPlainText(editor),
    registerHistory(editor, createEmptyHistoryState(), 300),
    editor.registerCommand(KEY_ENTER_COMMAND, event => {
      if (event?.isComposing || event?.keyCode === 229 || editor.isComposing()) return true
      if (event?.shiftKey) return false
      event?.preventDefault()
      const { busy, disabled, send } = current.current
      if (!event?.repeat && !busy && !disabled) send()
      return true
    }, COMMAND_PRIORITY_HIGH),
    editor.registerCommand(KEY_ESCAPE_COMMAND, event => {
      if (!current.current.busy || event.isComposing || editor.isComposing()) return false
      event.preventDefault()
      event.stopPropagation()
      current.current.stop()
      return true
    }, COMMAND_PRIORITY_HIGH),
    editor.registerTextContentListener(text => {
      const { edit, limit, value } = current.current.draft
      const next = text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '')
      if (next !== value) edit(next)
      if (next !== text) editor.update(() => {
        $getRoot().clear().append($createParagraphNode().append($createTextNode(next))).selectEnd()
      })
    }),
  ), [editor])
  useLayoutEffect(() => {
    if (editor.getEditorState().read(() => !$getRoot().isEmpty() && $getRoot().getTextContent() === draft.value)) return
    editor.update(() => {
      const root = $getRoot().clear()
      const paragraph = $createParagraphNode()
      if (draft.value) paragraph.append($createTextNode(draft.value))
      root.append(paragraph)
      if (editor.getRootElement() === document.activeElement) root.selectEnd()
    }, { discrete: true, tag: SKIP_DOM_SELECTION_TAG })
    editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined)
  }, [editor, draft.value])
  return <DraftEditor classNames={css} editor={editor} scrollRef={scroll} editable editorDisabled={false}
    phase="plain" placeholderText={draft.placeholder} ariaLabel={draft.label} hint={null}
    placeholderSessionId={undefined} renderSlotChain={() => null} showPlaceholder={!draft.value}
    workspaceTrigger={false} workspacePickerOpen={false} onWorkspaceKeyDown={() => {}} />
}
