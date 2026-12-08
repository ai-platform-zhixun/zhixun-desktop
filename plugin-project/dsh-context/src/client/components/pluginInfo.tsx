import type { ReactElement } from 'react'
import { IconPlugin } from '../primitives'
import { PLUGIN_NAME, PLUGIN_VERSION } from '../meta'
import type { ViewKit } from '../viewkit'

export function makePluginInfo(kit: ViewKit): () => ReactElement {
  const { t } = kit
  return function PluginInfo(): ReactElement {
    return (
      <div className="lc-card">
        <div className="lc-card-title">
          <span className="lc-card-title-text"><IconPlugin size={14} />{t('plugin.title')}</span>
        </div>
        <div className="lc-pi-grid">
          <div className="lc-pi-row">
            <div className="lc-pi-label">{t('plugin.name')}</div>
            <div className="lc-pi-value">{PLUGIN_NAME} (v{PLUGIN_VERSION})</div>
          </div>
        </div>
      </div>
    )
  }
}
