// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { PanelDocumentPreview } from '../src/client/PanelDocumentPreview.tsx'
import { zh as pdf } from '../src/client/pdf/locales.ts'
import { zh as image } from '../src/client/image/locales.ts'
import { zh as office } from '../src/client/office/locales.ts'

it('keeps a visible, labeled close action while loading and after an attachment error', async () => {
  const close = vi.fn()
  const preview = { id: 1, name: 'weekly.docx', panel: 'office', signal: new AbortController().signal, close,
    read: async () => ({ kind: 'unavailable' as const, message: 'File changed' }) }
  const view = render(<PanelDocumentPreview useDocumentPortal={() => ({ children }) => <>{children}</>} preview={preview} closeLabel="关闭" t={makeTranslate(pdf)}
    officeText={makeTranslate(office)} imageText={makeTranslate(image)} />)
  const button = screen.getByRole('button', { name: '关闭' })
  expect(button.textContent).toBe('关闭')
  expect(button.querySelector('svg')).toBeTruthy()
  await screen.findByRole('alert')
  fireEvent.click(button)
  expect(close).toHaveBeenCalledOnce()
  fireEvent.keyDown(button, { key: 'Escape' })
  expect(close).toHaveBeenCalledTimes(2)
  view.unmount()
})
