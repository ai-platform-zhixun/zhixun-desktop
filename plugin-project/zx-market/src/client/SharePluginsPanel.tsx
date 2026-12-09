import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { MarketCatalog, MarketInstalledPackage } from '../contract.ts'
import type { MarketLocale } from './copy.ts'
import { ShareCardDialog } from './ShareCardDialog.tsx'
import {
  collectShareablePlugins,
  defaultShareNote,
  defaultShareSelection,
  filterShareablePlugins,
  SHARE_RECOMMENDED_LIMIT,
  type ShareCardTelemetryPayload,
} from './shareCard.ts'
import { loadSafePluginIcons, type ShareCardAssets } from './shareCardRenderer.ts'
import {
  defaultSingleShareNote,
  resolveSingleSharePluginForPackage,
  type ShareCardContent,
} from './shareCardSingle.ts'

/**
 * Interactive share-card builder opened from the marketplace header.
 * Defaults to selecting every catalog-installable installed plugin, automatically
 * switches to the spotlight single-plugin card when 1 plugin is selected, and
 * delegates modal chrome, telemetry, Canvas preview, and exports to `ShareCardDialog`.
 */
export function SharePluginsPanel({ open, packages, catalog, catalogLoading, english, t, getShareNickname, onTelemetry, onClose }: {
  open: boolean
  packages: readonly MarketInstalledPackage[]
  catalog: MarketCatalog | null
  catalogLoading: boolean
  english: boolean
  t: MarketLocale
  getShareNickname?: () => string | undefined
  onTelemetry?: (event: ShareCardTelemetryPayload) => void
  onClose: () => void
}): ReactElement {
  const inventory = useMemo(
    () => collectShareablePlugins(open ? packages : [], catalog, english),
    [open, packages, catalog, english],
  )
  const shareable = inventory.shareable

  // Until the user edits the selection, `defaultShareSelection` picks all
  // shareable plugins (up to SHARE_RECOMMENDED_LIMIT, enabled plugins first).
  const [selected, setSelected] = useState<readonly string[] | null>(null)
  const [query, setQuery] = useState('')
  const [selectedOnly, setSelectedOnly] = useState(false)
  const [icons, setIcons] = useState<ReadonlyMap<string, HTMLImageElement>>(() => new Map())
  const iconLoadRef = useRef<Promise<ReadonlyMap<string, HTMLImageElement>> | null>(null)

  useEffect(() => {
    if (open) return
    setSelected(null)
    setQuery('')
    setSelectedOnly(false)
  }, [open])

  useEffect(() => {
    if (!open || shareable.length === 0) return
    let cancelled = false
    const iconLoad = loadSafePluginIcons(shareable)
    iconLoadRef.current = iconLoad
    void iconLoad.then((loaded) => {
      if (!cancelled) setIcons(loaded)
    })
    return () => {
      cancelled = true
      iconLoadRef.current = null
    }
  }, [open, shareable])

  const defaultSelectedNames = useMemo(() => defaultShareSelection(shareable), [shareable])
  const selectedSet = useMemo(
    () => new Set(selected ?? defaultSelectedNames),
    [selected, defaultSelectedNames],
  )
  const selectedPlugins = useMemo(
    () => shareable.filter(item => selectedSet.has(item.packageName)),
    [shareable, selectedSet],
  )
  const singlePackageName = open && selectedPlugins.length === 1 ? selectedPlugins[0]?.packageName : undefined
  const singlePlugin = useMemo(() => {
    if (singlePackageName === undefined) return null
    return resolveSingleSharePluginForPackage(singlePackageName, packages, catalog, english)
  }, [singlePackageName, packages, catalog, english])

  const content: ShareCardContent = useMemo(() => (
    singlePlugin !== null
      ? { mode: 'single', plugin: singlePlugin }
      : { mode: 'stack', plugins: selectedPlugins }
  ), [singlePlugin, selectedPlugins])

  const note = useMemo(() => (
    singlePlugin !== null
      ? defaultSingleShareNote(singlePlugin, english)
      : defaultShareNote(english)
  ), [singlePlugin, english])

  const previewAssets: Omit<ShareCardAssets, 'artwork'> = useMemo(() => ({
    icons,
    ...(singlePackageName !== undefined ? { singleIcon: icons.get(singlePackageName) } : {}),
  }), [icons, singlePackageName])

  const resolveExportAssets = useCallback(async (): Promise<Omit<ShareCardAssets, 'artwork'>> => {
    const loaded = await (iconLoadRef.current ?? loadSafePluginIcons(selectedPlugins))
    return {
      icons: loaded,
      ...(singlePackageName !== undefined ? { singleIcon: loaded.get(singlePackageName) } : {}),
    }
  }, [selectedPlugins, singlePackageName])

  const visiblePlugins = useMemo(
    () => filterShareablePlugins(shareable, query, selectedOnly, selectedSet),
    [shareable, query, selectedOnly, selectedSet],
  )

  const togglePackage = (packageName: string): void => {
    setSelected((previous) => {
      const current = previous ?? defaultSelectedNames
      return current.includes(packageName)
        ? current.filter(name => name !== packageName)
        : [...current, packageName]
    })
  }

  const selectVisibleOrAll = (): void => {
    if (query.trim() === '' && !selectedOnly) {
      setSelected(shareable.map(item => item.packageName))
      return
    }
    setSelected((previous) => {
      const merged = new Set(previous ?? defaultSelectedNames)
      for (const item of visiblePlugins) merged.add(item.packageName)
      return [...merged]
    })
  }

  const allVisibleSelected = visiblePlugins.length > 0 && visiblePlugins.every(item => selectedSet.has(item.packageName))
  const isRecommendedSelection = selected === null
    || (selectedPlugins.length === defaultSelectedNames.length
      && defaultSelectedNames.every(name => selectedSet.has(name)))
  const showFilterBar = shareable.length > 6
  const resetFeedbackKey = useMemo(
    () => selectedPlugins.map(item => item.packageName).join(','),
    [selectedPlugins],
  )

  const bottomSlot = (
    <>
      <div className="dsh_market_sharePicker">
        <div className="dsh_market_shareListHead">
          <span className="dsh_market_shareLabel">
            {t('share.listTitle')} · {t('share.selectedCount', {
              selected: String(selectedPlugins.length),
              total: String(shareable.length),
            })}
          </span>
          {shareable.length > 0 && (
            <span className="dsh_market_shareListActions">
              {shareable.length > SHARE_RECOMMENDED_LIMIT && (
                <button
                  type="button"
                  className="dsh_market_shareTextBtn"
                  disabled={isRecommendedSelection}
                  onClick={() => setSelected(defaultSelectedNames)}
                >
                  {t('share.pickRecommended', { limit: String(SHARE_RECOMMENDED_LIMIT) })}
                </button>
              )}
              <button
                type="button"
                className="dsh_market_shareTextBtn"
                disabled={allVisibleSelected}
                onClick={selectVisibleOrAll}
              >
                {t('share.selectAll')}
              </button>
              <button
                type="button"
                className="dsh_market_shareTextBtn"
                disabled={selectedPlugins.length === 0}
                onClick={() => setSelected([])}
              >
                {t('share.clearAll')}
              </button>
            </span>
          )}
        </div>

        {!catalogLoading && showFilterBar && (
          <div className="dsh_market_shareFilterRow">
            <input
              type="search"
              className="dsh_market_shareSearchInput"
              value={query}
              aria-label={t('share.searchPlaceholder')}
              placeholder={t('share.searchPlaceholder')}
              onChange={event => setQuery(event.target.value)}
            />
            <button
              type="button"
              className="dsh_market_shareFilterBtn"
              aria-pressed={selectedOnly}
              onClick={() => setSelectedOnly(current => !current)}
            >
              {selectedOnly
                ? t('share.filterAll')
                : t('share.filterSelected', { count: String(selectedPlugins.length) })}
            </button>
          </div>
        )}

        {catalogLoading ? (
          <p className="dsh_market_shareHint" role="status">{t('loading.title')}</p>
        ) : shareable.length === 0 ? (
          <p className="dsh_market_shareHint">{t('share.emptyNotice')}</p>
        ) : visiblePlugins.length === 0 ? (
          <p className="dsh_market_shareHint">{t('share.noMatches')}</p>
        ) : (
          <ul className="dsh_market_shareList">
            {visiblePlugins.map(item => (
              <li key={item.packageName}>
                <label className="dsh_market_shareItem">
                  <input
                    type="checkbox"
                    checked={selectedSet.has(item.packageName)}
                    onChange={() => togglePackage(item.packageName)}
                  />
                  <span className="dsh_market_shareItemText">
                    <span className="dsh_market_shareItemHead">
                      <span className="dsh_market_shareItemTitle">{item.title}</span>
                      {item.enabled === false && (
                        <span className="dsh_market_shareDisabledBadge">{t('share.disabledBadge')}</span>
                      )}
                    </span>
                    <span className="dsh_market_shareItemTarget">{item.installTarget}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="dsh_market_shareHintStack">
        {!catalogLoading && shareable.length > SHARE_RECOMMENDED_LIMIT && selected === null && (
          <p className="dsh_market_shareHint">
            {t('share.autoCappedNotice', {
              limit: String(SHARE_RECOMMENDED_LIMIT),
              total: String(shareable.length),
            })}
          </p>
        )}
        {!catalogLoading && inventory.skippedCount > 0 && (
          <p className="dsh_market_shareHint">
            {t('share.skippedNotice', { count: String(inventory.skippedCount) })}
          </p>
        )}
        {shareable.length > 0 && selectedPlugins.length === 0 && (
          <p className="dsh_market_shareHint">{t('share.emptySelection')}</p>
        )}
        {singlePlugin !== null && (
          <p className="dsh_market_shareHint">{t('share.singleAutoSwitchNotice')}</p>
        )}
        {selectedPlugins.length > SHARE_RECOMMENDED_LIMIT && (
          <p className="dsh_market_shareHint">
            {t('share.tooManyNotice', { limit: String(SHARE_RECOMMENDED_LIMIT) })}
          </p>
        )}
      </div>
    </>
  )

  return (
    <ShareCardDialog
      open={open}
      sessionKey="stack"
      modalTitle={t('share.title')}
      chip={t('installed.chip')}
      heading={t('share.title')}
      subtitle={t('share.subtitle')}
      content={content}
      note={note}
      loading={catalogLoading}
      resetFeedbackKey={resetFeedbackKey}
      previewAssets={previewAssets}
      resolveExportAssets={resolveExportAssets}
      english={english}
      t={t}
      getShareNickname={getShareNickname}
      onTelemetry={onTelemetry}
      onClose={onClose}
      bottomSlot={bottomSlot}
    />
  )
}
