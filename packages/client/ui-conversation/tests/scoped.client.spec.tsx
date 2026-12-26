// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ScopedConversation } from '../src/client/skeleton/ScopedConversation.tsx'

it('mounts one embedded composer without a workspace, attachments, session or global send', () => {
  const input = { transcript: <div role="log">answer</div>, editor: <textarea />, tools: <span>model</span>,
    busy: false, disabled: true, sendLabel: 'send', stopLabel: 'stop', send: vi.fn(), stop: vi.fn() }
  const view = render(<ScopedConversation {...input} />)
  const editor = view.getByRole('textbox')
  expect(view.container.querySelector('[data-conversation-variant="embedded"] [data-composer-card] textarea')).toBe(editor)
  expect(view.getByRole('log').textContent).toBe('answer')
  fireEvent.click(view.getByLabelText('send'))
  expect(input.send).not.toHaveBeenCalled()
  view.rerender(<ScopedConversation {...input} disabled={false} />)
  fireEvent.click(view.getByLabelText('send'))
  expect(input.send).toHaveBeenCalledOnce()
  view.rerender(<ScopedConversation {...input} busy />)
  fireEvent.click(view.getByLabelText('stop'))
  expect(input.stop).toHaveBeenCalledOnce()
  expect(view.getByRole('textbox')).toBe(editor)
})

it('uses an isolated native editor when the caller supplies a plain draft', () => {
  const props = { transcript: null, editor: <textarea />, tools: null, busy: false, disabled: false,
    sendLabel: 'send', stopLabel: 'stop', send: vi.fn(), stop: vi.fn(),
    draft: { value: 'hello', edit: vi.fn(), label: 'Ask', placeholder: 'Question', limit: 240 } }
  const view = render(<ScopedConversation {...props} />)
  const editor = view.getByRole('textbox', { name: 'Ask' })
  expect(editor.hasAttribute('data-composer-input')).toBe(true)
  expect(editor.textContent).toBe('hello')
  fireEvent.keyDown(editor, { key: 'Enter', isComposing: true, keyCode: 229 })
  expect(props.send).not.toHaveBeenCalled()
  fireEvent.keyDown(editor, { key: 'Enter' })
  expect(props.send).toHaveBeenCalledOnce()
  view.rerender(<ScopedConversation {...props} draft={{ ...props.draft, value: '' }} busy />)
  expect(editor.textContent).toBe('')
  fireEvent.keyDown(editor, { key: 'Escape' })
  expect(props.stop).toHaveBeenCalledOnce()
  view.unmount()
})
