import { managedProfilePatches } from '../../../packages/boot/app-boot/src/profile.ts'
import { expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { RemoteInvocationGuard } from '@deepseek-ai/dsh-api-gateway/types'
import { installManagedSettings, PERSONAL_SETTINGS } from '../src/managed-settings.ts'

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

it('blocks both generations of default model writes and allows personal preferences', async () => {
  const guards: RemoteInvocationGuard[] = []
  installManagedSettings({
    effect: (setup: () => unknown) => setup(),
    typertGateway: { registerInvocationGuard: (guard: RemoteInvocationGuard) => guards.push(guard) },
  } as unknown as Context)
  expect(guards).toHaveLength(1)
  const guard = guards[0]!
  for (const name of ['models/initializeDefaultModel', 'session/initializeDefaultModel', 'session/selectModel']) {
    expect(await guard(name, {})).toBe('managed-by-organization')
  }
  expect(await guard('models/catalog', {})).toBeUndefined()
  expect(await guard('settings/update', { ns: 'ui-theme' })).toBeUndefined()
  expect(await guard('settings/update', { ns: 'plugin-manager' })).toBe('managed-by-organization')
})
