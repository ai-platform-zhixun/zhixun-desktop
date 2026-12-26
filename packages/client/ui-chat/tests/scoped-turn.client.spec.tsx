// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent } from '@testing-library/react'
import { createReasoningRenderFixture } from './reasoning-render-fixture.tsx'

afterEach(cleanup)

it('uses native Chat chrome without binding a Session, retaining an open thought while the answer streams', async () => {
  const b = await createReasoningRenderFixture('en')
  const turn = { question: 'Which team?', started: 1000, reasoning: 'Compare **hours**', text: '', running: true }
  const name = 'conversation.chat.scoped-turn'
  const view = b.render(b.renderFactorySlot(name, turn))
  expect(view.container.querySelector('[data-message-bubble]')?.textContent).toBe(turn.question)
  expect(view.container.querySelector('[data-chat-running]')).toBeTruthy()
  const think = view.container.querySelector('[data-variant="think"] [role="button"]')!
  fireEvent.click(think)
  view.rerender(b.renderFactorySlot(name, { ...turn, text: '**One**' }))
  expect(view.container.querySelector('[data-markdown-variant="compact"] strong')?.textContent).toBe('hours')
  expect(view.getByText('One').tagName).toBe('STRONG')
  view.rerender(b.renderFactorySlot(name, { ...turn, text: 'One team', ended: 3000, running: false,
    usage: { totalTokens: 12, uncachedInputTokens: 7, outputTokens: 5 } }))
  expect(view.container.querySelector('[data-chat-running]')).toBeNull()
  expect(view.getAllByRole('button', { name: 'Copy' })).toHaveLength(2)
  fireEvent.click(view.container.querySelector('[aria-haspopup="dialog"]')!)
  expect(view.getByRole('dialog').textContent).toContain('12')
  view.rerender(b.renderFactorySlot(name, { question: 'Local', text: 'No model', running: false }))
  expect(view.container.querySelector('[data-variant="think"],[aria-haspopup="dialog"]')).toBeNull()
  expect(view.container.querySelectorAll('button')).toHaveLength(2)
})
