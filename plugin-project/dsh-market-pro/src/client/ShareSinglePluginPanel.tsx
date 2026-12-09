import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { MarketLocale } from './copy.ts'
import { PluginLogo } from './PluginLogo.tsx'
import { ShareCardDialog } from './ShareCardDialog.tsx'
import type { ShareCardTelemetryPayload } from './shareCard.ts'
import { loadSinglePluginIcon, type ShareCardAssets } from './shareCardRenderer.ts'
import {
  defaultSingleShareNote,
  type ShareCardContent,
  type SingleSharePlugin,
} from './shareCardSingle.ts'

/**
 * Interactive single-plugin spotlight share-card builder.
 * Displays a compact plugin summary + editable recommendation note and
 * delegates modal chrome, telemetry, Canvas preview, and exports to `ShareCardDialog`.
 */
export function ShareSinglePluginPanel({
  open,
  plugin,
  english,
  t,
  getShareNickname,
  onTelemetry,
  onClose,
}: {
  open: boolean
  plugin: SingleSharePlugin | null
  english: boolean
  t: MarketLocale
  getShareNickname?: () => string | undefined
  onTelemetry?: (event: ShareCardTelemetryPayload) => void
  onClose: () => void
}): ReactElement {
  const active = open && plugin !== null
  const [note, setNote] = useState('')
  const [icon, setIcon] = useState<HTMLImageElement | undefined>(undefined)
  const iconLoadRef = useRef<Promise<HTMLImageElement | undefined> | null>(null)

  useEffect(() => {
    setNote('')
  }, [active, plugin?.id])

  const pluginId = plugin?.id
  const pluginIcon = plugin?.icon
  const pluginAvatar = plugin?.avatarUrl

  useEffect(() => {
    if (!active || pluginId === undefined) {
      setIcon(undefined)
      iconLoadRef.current = null
      return
    }
    let cancelled = false
    setIcon(undefined)
    const iconLoad = loadSinglePluginIcon({
      id: pluginId,
      ...(pluginIcon !== undefined ? { icon: pluginIcon } : {}),
      ...(pluginAvatar !== undefined ? { avatarUrl: pluginAvatar } : {}),
    })
    iconLoadRef.current = iconLoad
    void iconLoad.then((loaded) => {
      if (!cancelled) setIcon(loaded)
    })
    return () => {
      cancelled = true
      iconLoadRef.current = null
    }
  }, [active, pluginId, pluginIcon, pluginAvatar])

  const content: ShareCardContent | null = useMemo(
    () => (plugin !== null ? { mode: 'single', plugin } : null),
    [plugin],
  )
  const defaultNote = useMemo(
    () => (plugin !== null ? defaultSingleShareNote(plugin, english) : ''),
    [plugin, english],
  )
  const effectiveNote = note.trim() !== '' ? note : defaultNote

  const previewAssets: Omit<ShareCardAssets, 'artwork'> = useMemo(
    () => ({ singleIcon: icon }),
    [icon],
  )
  const resolveExportAssets = useCallback(async (): Promise<Omit<ShareCardAssets, 'artwork'>> => {
    if (plugin === null) return {}
    const singleIcon = await (iconLoadRef.current ?? loadSinglePluginIcon(plugin))
    return { singleIcon }
  }, [plugin])

  const topSlot = plugin !== null ? (
    <div className="dsh_market_shareSingleSummary">
      <PluginLogo src={plugin.icon} name={plugin.title} fullName={plugin.repositorySlug} />
      <div className="dsh_market_shareSingleSummaryText">
        <span className="dsh_market_shareSingleSummaryTitle" title={plugin.title}>{plugin.title}</span>
        <span className="dsh_market_shareSingleSummaryId" title={plugin.identifier}>{plugin.identifier}</span>
        {(plugin.category !== '' || plugin.version !== undefined || plugin.badges.length > 0) && (
          <div className="dsh_market_shareSingleBadges">
            {plugin.category !== '' && <span className="dsh_market_categoryTag">{plugin.category}</span>}
            {plugin.version !== undefined && <span className="dsh_market_categoryTag">{`v${plugin.version}`}</span>}
            {plugin.badges.map(badge => (
              <span key={badge} className="dsh_market_categoryTag">{badge}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  ) : undefined

  const middleSlot = (
    <label className="dsh_market_shareField">
      <span className="dsh_market_shareLabel">{t('share.single.noteLabel')}</span>
      <input
        type="text"
        className="dsh_market_shareInput"
        maxLength={80}
        value={note}
        placeholder={defaultNote}
        onChange={event => setNote(event.target.value)}
      />
    </label>
  )

  const bottomSlot = plugin !== null && (plugin.installKind === 'official-builtin' || plugin.installKind === 'manual' || plugin.installKind === 'repo-only') ? (
    <div className="dsh_market_shareHintStack">
      {plugin.installKind === 'official-builtin' && (
        <p className="dsh_market_shareHint">{t('share.single.officialHint')}</p>
      )}
      {(plugin.installKind === 'manual' || plugin.installKind === 'repo-only') && (
        <p className="dsh_market_shareHint">{t('share.single.manualHint')}</p>
      )}
    </div>
  ) : undefined

  return (
    <ShareCardDialog
      open={active}
      sessionKey={plugin?.id ?? ''}
      modalTitle={t('share.single.title')}
      chip={t('share.single.chip')}
      heading={t('share.single.title')}
      subtitle={t('share.single.subtitle')}
      content={content}
      note={effectiveNote}
      previewAssets={previewAssets}
      resolveExportAssets={resolveExportAssets}
      english={english}
      t={t}
      getShareNickname={getShareNickname}
      onTelemetry={onTelemetry}
      onClose={onClose}
      topSlot={topSlot}
      middleSlot={middleSlot}
      bottomSlot={bottomSlot}
    />
  )
}
