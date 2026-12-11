import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createStartupSessionStore, defaultStartupSession, startupSessionOf,
} from '../src/client/settings/startup-session.ts'

const KEY = 'dsh.workspace.startupSession'

afterEach(() => { vi.unstubAllGlobals() })

function storage(initial: Record<string, string> = {}): Map<string, string> {
  const backing = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => { backing.set(key, value) },
    removeItem: (key: string) => { backing.delete(key) },
  })
  return backing
}

describe('startup-session preference', () => {
  it('accepts only the shipped startup pages', () => {
    expect(startupSessionOf('welcome')).toBe('welcome')
    expect(startupSessionOf('last-session')).toBe('last-session')
    expect(startupSessionOf('other')).toBeUndefined()
    expect(startupSessionOf(undefined)).toBeUndefined()
  })

  it('defaults the branded Desktop to the welcome page and other clients to the last Session', () => {
    expect(defaultStartupSession(true)).toBe('welcome')
    expect(defaultStartupSession(false)).toBe('last-session')
  })

  it.each([[undefined, 'last-session'], [JSON.stringify('welcome'), 'welcome']] as const)(
    'rehydrates a stored value (%s)', (stored, expected) => {
      storage(stored === undefined ? {} : { [KEY]: stored })
      expect(createStartupSessionStore('last-session').getSnapshot()).toBe(expected)
    },
  )

  it('republishes the fallback over a stored value this client does not accept', () => {
    const backing = storage({ [KEY]: JSON.stringify('legacy') })
    expect(createStartupSessionStore('welcome').getSnapshot()).toBe('welcome')
    expect(JSON.parse(backing.get(KEY)!)).toBe('welcome')
  })
})
