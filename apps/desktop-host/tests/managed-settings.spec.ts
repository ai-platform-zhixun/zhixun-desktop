import { managedProfilePatches } from '../../../packages/boot/app-boot/src/profile.ts'
import { expect, it } from 'vitest'
import { PERSONAL_SETTINGS } from '../src/managed-settings.ts'

it('persists sidebar preferences without admitting plugin entry changes', () => {
  const config = { tabsEnabled: { git: false }, guideOrder: ['git', 'files'] }
  const policy = { bundles: ['zhixun_sidebar'], settings: PERSONAL_SETTINGS }
  expect(managedProfilePatches([
    { id: 'better-sidebar', name: 'unmanaged-plugin', disabled: true, config },
    { id: 'plugin-manager', config: { enabled: true } },
  ], policy)).toEqual([{ id: 'better-sidebar', config }])
})

it('keeps the context preferences under the existing profile entry ID', () => {
  const config = { defaultOverviewRange: '7d', insightsEntry: 'hide' }
  const policy = { bundles: ['zx-context'], settings: PERSONAL_SETTINGS }
  expect(managedProfilePatches([
    { id: 'dsh-context', name: 'unmanaged-plugin', disabled: true, config },
    { id: 'zx-context', config: { defaultOverviewRange: 'today' } },
  ], policy)).toEqual([{ id: 'dsh-context', config }])
})
