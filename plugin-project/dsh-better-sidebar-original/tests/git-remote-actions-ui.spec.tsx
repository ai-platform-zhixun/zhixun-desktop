/**
 * The More Actions menu's Push / Pull affordances (the AI commit-message
 * suggestion is pinned by `git-suggest.spec.tsx`).
 *
 * These pin the WIRING the host routes cannot see — which args each action
 * sends (scope, selected checkout) and that its failure lands on the footer's
 * ONE status line, the same channel commit / stage failures use
 * (`changes-tab.spec.tsx` pins that placement).
 *
 * The copy assertions go through `t()`, so they follow the active locale
 * rather than pinning one language's strings.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { GitLens } from '../src/client/changes/GitLens.tsx'
import { api, type GitStatusResult, type GitWorktree } from '../src/client/api.ts'
import { t } from '../src/client/locales.ts'

import { setupReactAct } from './test-utils.ts'
setupReactAct()

const MAIN = 'C:/repo/main'

/** Install one inventory whose status carries `entries`. */
function mockGit(entries: Array<{ path: string; xy: string }>): void {
  vi.spyOn(api, 'gitWorktrees').mockResolvedValue([
    { path: MAIN, branch: 'main', current: true, changes: entries.length },
  ] as GitWorktree[])
  vi.spyOn(api, 'gitStatus').mockResolvedValue({ isRepo: true, branch: 'main', entries } as GitStatusResult)
  vi.spyOn(api, 'gitBranch').mockResolvedValue({ current: 'main', names: ['main'] })
  // The lens's history surface is the Graph section (#969): a quiet page.
  vi.spyOn(api, 'gitGraph').mockResolvedValue({
    isRepo: true, root: MAIN, entries: [], branches: [], hasMore: false, snapshot: 'one',
  })
}

function mountGit(root: Root): void {
  act(() => {
    root.render(createElement(GitLens, {
      scope: { sessionId: 'session', cwd: MAIN },
      onOpenFile: () => {},
      onPreview: () => {},
      selectedRef: null,
      visible: true,
    }))
  })
}

async function flushEffects(): Promise<void> {
  // The refresh chain (inventory → branches/log → state) is several promise
  // hops deep, so a shallow flush asserts on rows still in flight.
  for (let round = 0; round < 5; round += 1) await act(async () => { await Promise.resolve() })
}

function makeRoot(): { container: HTMLDivElement; root: Root } {
  const container = document.createElement('div')
  document.body.append(container)
  return { container, root: createRoot(container) }
}

beforeEach(() => {
  Object.defineProperty(globalThis.navigator, 'language', { value: 'zh-CN', configurable: true })
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

it('does not offer remote Git operations in the sidebar', async () => {
  mockGit([{ path: 'src/a.ts', xy: ' M' }])
  const { container, root } = makeRoot()
  try {
    mountGit(root)
    await flushEffects()
    const trigger = container.querySelector<HTMLButtonElement>(`button[aria-label="${t('gitMoreActions')}"]`)
    if (trigger !== null) act(() => { trigger.click() })
    const labels = [...document.querySelectorAll('[role="menuitem"]')].map(item => item.textContent)
    expect(labels).not.toContain(t('pull'))
    expect(labels).not.toContain(t('push'))
  } finally {
    act(() => { root.unmount() })
    container.remove()
  }
})
