/** General Settings row for the page the client opens at startup. */

import { PreferenceRow } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { WorkspaceKey } from '../locales.ts'
import type { StartupSession } from './startup-session.ts'

/** Registration-side startup-page preference face. */
export interface StartupSessionRowInjected {
  /** The page startup selection will open on the next launch. */
  hooks: { startupSession: SnapshotStore<StartupSession> }
  /**
   * Persist the elected startup page.
   * @param session - page to open on the next launch.
   */
  setStartupSession(session: StartupSession): void
}

/** Full Settings-row props. */
export type StartupSessionRowProps =
  PropsRuntime<'settings.general.item'>
  & PropsLocale<'workspace'>
  & InjectFace<StartupSessionRowInjected>

const OPTIONS: readonly { id: StartupSession; label: WorkspaceKey }[] = [
  { id: 'welcome', label: 'settings.startup.welcome' },
  { id: 'last-session', label: 'settings.startup.lastSession' },
]

/**
 * Render the startup-page preference.
 * @param props - accepted startup page, writer, and localized copy.
 * @returns the Settings row.
 */
export function StartupSessionRow({ useStartupSession, setStartupSession, t }: StartupSessionRowProps) {
  const session = useStartupSession(value => value)
  return <PreferenceRow
    title={t('settings.startup.title')}
    description={t('settings.startup.description')}
    value={session}
    selectedLabel={t(session === 'welcome' ? 'settings.startup.welcome' : 'settings.startup.lastSession')}
    options={OPTIONS.map(option => ({ id: option.id, label: t(option.label) }))}
    onSelect={(value) => { setStartupSession(value as StartupSession) }}
  />
}
