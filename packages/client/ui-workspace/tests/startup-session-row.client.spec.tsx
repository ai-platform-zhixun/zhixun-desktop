// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { bindSnapshotSelector, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { StartupSessionRow, type StartupSessionRowProps } from '../src/client/settings/StartupSessionRow.tsx'
import type { StartupSession } from '../src/client/settings/startup-session.ts'
import { en, zh } from '../src/client/locales.ts'

afterEach(cleanup)

function mount(session: StartupSession, dictionary: typeof en | typeof zh = en) {
  const source = createSnapshotStore<StartupSession>(session)
  const setStartupSession = vi.fn((next: StartupSession) => { source.set(next) })
  const props = {
    useStartupSession: bindSnapshotSelector(source),
    setStartupSession,
    t: makeTranslate(dictionary),
  } as StartupSessionRowProps
  render(<StartupSessionRow {...props} />)
  return { setStartupSession, source }
}

describe('StartupSessionRow', () => {
  it('explains the preference and shows the elected page', () => {
    mount('welcome')
    expect(screen.getByText('Page to open at startup')).toBeDefined()
    expect(screen.getByText('Choose the page the client shows when it starts. The change applies on the next launch.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Welcome page' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('offers both pages and persists the chosen one', () => {
    const b = mount('welcome')
    fireEvent.click(screen.getByRole('button', { name: 'Welcome page' }))
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Welcome page', 'Last session'])

    fireEvent.click(screen.getByRole('menuitem', { name: 'Last session' }))

    expect(b.setStartupSession).toHaveBeenCalledExactlyOnceWith('last-session')
    expect(b.source.getSnapshot()).toBe('last-session')
    expect(screen.getByRole('button', { name: 'Last session' })).toBeDefined()
  })

  it('renders the localized row copy', () => {
    mount('last-session', zh)
    expect(screen.getByText('启动时打开的页面')).toBeDefined()
    expect(screen.getByText('选择客户端启动时显示的页面。设置会在下次启动时生效。')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: '上次的会话' }))
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['欢迎页', '上次的会话'])
  })
})
