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
