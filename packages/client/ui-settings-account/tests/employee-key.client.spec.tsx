// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { EmployeeKeySection } from '../src/client/EmployeeKeySection.tsx'
import { zh } from '../src/client/locales.ts'

afterEach(cleanup)
const translate = (key: string) => zh[key as keyof typeof zh] ?? key

it('fetches the full key only after clicking the eye and removes it when hidden', async () => {
  const read = vi.fn().mockResolvedValue({ configured: true, writable: true, masked: '••••old1' })
  const reveal = vi.fn().mockResolvedValue('employee-key-fixture-old1')
  const employeeKey = { read, reveal, save: vi.fn() }
  const view = render(<EmployeeKeySection employeeKey={employeeKey} t={translate} />)
  await screen.findByText('••••old1')
  expect(reveal).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyReveal }))
  await screen.findByText('employee-key-fixture-old1')
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyHide }))
  expect(screen.queryByText('employee-key-fixture-old1')).toBeNull()
  await screen.findByText('••••old1')
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyReveal }))
  await screen.findByText('employee-key-fixture-old1')
  view.unmount()
  render(<EmployeeKeySection employeeKey={employeeKey} t={translate} />)
  await screen.findByText('••••old1')
  expect(screen.queryByText('employee-key-fixture-old1')).toBeNull()
  expect(reveal).toHaveBeenCalledTimes(2)
})

it('ignores a full-key response that arrives after the user hides it', async () => {
  const pending = Promise.withResolvers<string>()
  const employeeKey = {
    read: vi.fn().mockResolvedValue({ configured: true, writable: true, masked: '••••old1' }),
    reveal: vi.fn().mockReturnValue(pending.promise), save: vi.fn(),
  }
  render(<EmployeeKeySection employeeKey={employeeKey} t={translate} />)
  await screen.findByText('••••old1')
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyReveal }))
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyHide }))
  await act(async () => { pending.resolve('employee-key-fixture-old1') })
  expect(screen.queryByText('employee-key-fixture-old1')).toBeNull()
  expect(screen.getByText('••••old1')).toBeDefined()
})

it('shows a masked key, keeps it when a replacement fails, and refreshes after saving', async () => {
  const read = vi.fn()
    .mockResolvedValueOnce({ configured: true, writable: true, masked: '••••old1' })
    .mockResolvedValueOnce({ configured: true, writable: true, masked: '••••new2' })
  const save = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true })
  render(<EmployeeKeySection employeeKey={{ read, reveal: vi.fn(), save }} t={translate} />)
  await screen.findByText('••••old1')
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyChange }))
  const input = screen.getByLabelText(zh.employeeKeyNew)
  expect(input).toHaveProperty('type', 'password')
  expect(input).toHaveProperty('value', '')
  expect(document.activeElement).toBe(input)
  fireEvent.change(input, { target: { value: 'first-fixture-key' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: zh.employeeKeySave })) })
  expect(screen.getByRole('alert').textContent).toBe(zh.employeeKeySaveFailed)
  expect(screen.getByText('••••old1')).toBeDefined()

  fireEvent.change(input, { target: { value: '  second-fixture-key  ' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: zh.employeeKeySave })) })
  expect(save.mock.calls).toEqual([['first-fixture-key'], ['second-fixture-key']])
  expect(await screen.findByText('••••new2')).toBeDefined()
  expect(screen.queryByLabelText(zh.employeeKeyNew)).toBeNull()
})

it('can retry a failed read and cancel a draft without saving', async () => {
  const read = vi.fn()
    .mockRejectedValueOnce(new Error('private transport details'))
    .mockResolvedValueOnce({ configured: true, writable: true })
  const save = vi.fn()
  render(<EmployeeKeySection employeeKey={{ read, reveal: vi.fn(), save }} t={translate} />)
  expect((await screen.findByRole('alert')).textContent).toBe(zh.employeeKeyReadFailed)
  fireEvent.click(screen.getByRole('button', { name: zh.platformRetry }))
  await screen.findByText(zh.employeeKeyConfigured)
  fireEvent.click(screen.getByRole('button', { name: zh.employeeKeyChange }))
  fireEvent.change(screen.getByLabelText(zh.employeeKeyNew), { target: { value: 'draft-fixture-key' } })
  fireEvent.click(screen.getByRole('button', { name: zh.cancel }))
  expect(screen.queryByLabelText(zh.employeeKeyNew)).toBeNull()
  expect(save).not.toHaveBeenCalled()
})
