// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PreferenceRow } from '@deepseek-ai/dsh-client-ui-primitives/client'

afterEach(cleanup)

const OPTIONS = [
  { id: 'welcome', label: 'Welcome page' },
  { id: 'last-session', label: 'Last session' },
] as const

function mount(value: string = 'welcome') {
  const onSelect = vi.fn()
  render(
    <PreferenceRow
      title="Startup page"
      description="Choose the page shown at startup"
      value={value}
      selectedLabel={OPTIONS.find(option => option.id === value)!.label}
      options={OPTIONS}
      onSelect={onSelect}
    />,
  )
  return { onSelect }
}

describe('PreferenceRow', () => {
  it('renders the localized copy over the selected option', () => {
    mount()
    expect(screen.getByText('Startup page')).toBeDefined()
    expect(screen.getByText('Choose the page shown at startup')).toBeDefined()
    const trigger = screen.getByRole('button', { name: 'Welcome page' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('publishes the chosen option, closes the menu, and restores selector focus', () => {
    const b = mount()
    const trigger = screen.getByRole('button', { name: 'Welcome page' })
    fireEvent.click(trigger)
    expect(screen.getByRole('button', { name: 'Welcome page' }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Welcome page', 'Last session'])

    fireEvent.click(screen.getByRole('menuitem', { name: 'Last session' }))

    expect(b.onSelect).toHaveBeenCalledExactlyOnceWith('last-session')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps the current option when the menu is dismissed', () => {
    const b = mount('last-session')
    const trigger = screen.getByRole('button', { name: 'Last session' })
    fireEvent.click(trigger)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(b.onSelect).not.toHaveBeenCalled()
  })
})
