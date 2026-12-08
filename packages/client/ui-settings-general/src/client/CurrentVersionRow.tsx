/** Installed release version in General Settings for Web and Desktop. */
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import css from './CurrentVersionRow.module.css'

/**
 * Render a product display version or the release embedded by the client build.
 * @param props - runtime share, localized copy, and optional product version.
 * @returns the current release label, or nothing when build metadata is absent.
 */
export function CurrentVersionRow({ t, displayVersion }: PropsRuntime<'settings.general.item'> & PropsLocale<'settings'> & {
  readonly displayVersion?: string
}) {
  const version = displayVersion ?? process.env.DSH_CLIENT_VERSION
  if (version === undefined) return null
  return <div className={css.row}>{t('general.currentVersion', { version })}</div>
}
