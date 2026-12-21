// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PersonalSection } from '../src/client/PersonalSection.tsx'
import type { PersonalBridge, PersonalSnapshot } from '../src/types.ts'

afterEach(cleanup)
const initial: PersonalSnapshot = { version: '1', temporary: false, soul: '老周', agents: '给来源' }
function setup() {
  let change = () => {}
  const bridge: PersonalBridge = {
    read: vi.fn(async () => initial),
    save: vi.fn(async edit => ({ ...initial, version: '2', [edit.file === 'SOUL.md' ? 'soul' : 'agents']: edit.text })),
    onIdentityChange: listener => { change = listener; return () => { change = () => {} } },
  }
  render(<PersonalSection personal={bridge} />)
  return { bridge, switchAccount: () => change() }
}

it('saves only the chosen document, preserves another draft, and confirms deletion', async () => {
  const { bridge } = setup()
  const soul = await screen.findByLabelText('人格偏好')
  const agents = screen.getByLabelText('工作规范') as HTMLTextAreaElement
  fireEvent.change(agents, { target: { value: '先复核' } })
  fireEvent.change(soul, { target: { value: '小林' } })
  fireEvent.click(screen.getByRole('button', { name: '保存人格偏好' }))
  await screen.findByText('已保存，下次提问生效')
  expect(bridge.save).toHaveBeenCalledWith({ version: '1', file: 'SOUL.md', text: '小林' })
  expect(agents.value).toBe('先复核')
  fireEvent.click(screen.getByRole('button', { name: '撤销工作规范修改' }))
  expect(agents.value).toBe('给来源')
  fireEvent.click(screen.getByRole('button', { name: '清除工作规范' }))
  expect(bridge.save).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: '确认清除' }))
  await screen.findByDisplayValue('')
  expect(bridge.save).toHaveBeenLastCalledWith({ version: '2', file: 'AGENTS.md', text: '' })
})

it('drops old drafts on identity changes and retries a failed read', async () => {
  const { bridge, switchAccount } = setup()
  await screen.findByDisplayValue('老周')
  vi.mocked(bridge.read).mockRejectedValueOnce(new Error('offline'))
  await act(async () => switchAccount())
  expect(screen.queryByDisplayValue('老周')).toBeNull()
  fireEvent.click(await screen.findByText('重新加载'))
  await screen.findByDisplayValue('老周')
})
