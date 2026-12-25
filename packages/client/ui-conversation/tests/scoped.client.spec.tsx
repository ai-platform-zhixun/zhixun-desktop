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
