import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { IconCloseOutlineRegular, Modal, Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import type { TelemetryShareCardMode } from '../contract.ts'
import type { MarketLocale } from './copy.ts'
import { MarketButton } from './MarketButton.tsx'
import {
  createShareTelemetrySession,
  formatLocalDateText,
  readStoredShareAuthor,
  readStoredShareTheme,
  SHARE_CARD_THEMES,
  writeStoredShareAuthor,
  writeStoredShareTheme,
  type ShareCardOptions,
  type ShareCardTelemetryPayload,
  type ShareCardTheme,
  type ShareTelemetrySession,
} from './shareCard.ts'
import {
  buildShareDocumentPlainText,
  type ShareCardContent,
  type ShareCardDocument,
} from './shareCardSingle.ts'
import {
  exportShareCardDocumentPngBlob,
  loadShareCardArtwork,
  renderShareCardDocument,
  type ShareCardAssets,
} from './shareCardRenderer.ts'

type ShareFeedback =
  | { readonly kind: 'none' }
  | { readonly kind: 'ok' | 'warn' | 'error'; readonly text: string }

/**
 * Shared modal shell and export controller for both the stack picker dialog and
 * single-plugin spotlight dialog. Owns theme/author persistence, telemetry
 * lifecycle, live 2x Canvas preview, clipboard image copy, and plain-text fallback.
 */
export function ShareCardDialog({
  open,
  sessionKey,
  modalTitle,
  chip,
  heading,
  subtitle,
  content,
  note,
  loading = false,
  resetFeedbackKey,
  previewAssets,
  resolveExportAssets,
  english,
  t,
  getShareNickname,
  onTelemetry,
  onClose,
  topSlot,
  middleSlot,
  bottomSlot,
}: {
  open: boolean
  sessionKey: string
  modalTitle: string
  chip: string
  heading: string
  subtitle: string
  content: ShareCardContent | null
  note: string
  loading?: boolean
  resetFeedbackKey?: string | number
  previewAssets: Omit<ShareCardAssets, 'artwork'>
  resolveExportAssets: () => Promise<Omit<ShareCardAssets, 'artwork'>>
  english: boolean
  t: MarketLocale
  getShareNickname?: () => string | undefined
  onTelemetry?: (event: ShareCardTelemetryPayload) => void
  onClose: () => void
  topSlot?: ReactNode
  middleSlot?: ReactNode
  bottomSlot?: ReactNode
}): ReactElement {
  const ready = open && !loading && content !== null
  const [savedAuthor, setSavedAuthor] = useState(readStoredShareAuthor)
  // An explicitly cleared name ('') is respected; the nickname only seeds a never-edited field.
  const author = savedAuthor ?? (open ? getShareNickname?.()?.trim().slice(0, 28) : undefined) ?? ''
  const [theme, setTheme] = useState<ShareCardTheme>(readStoredShareTheme)
  const [includePrompt, setIncludePrompt] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<ShareFeedback>({ kind: 'none' })
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const themeRef = useRef(theme)
  themeRef.current = theme
  const openRoundRef = useRef<{ sessionKey: string; mode: TelemetryShareCardMode } | null>(null)
  const latestModeRef = useRef<TelemetryShareCardMode>(content?.mode ?? 'stack')
  if (ready && content !== null && (openRoundRef.current === null || openRoundRef.current.sessionKey === sessionKey)) {
    latestModeRef.current = content.mode
    if (openRoundRef.current !== null) {
      openRoundRef.current.mode = content.mode
    }
  }
  const onTelemetryRef = useRef(onTelemetry)
  onTelemetryRef.current = onTelemetry
  const telemetrySessionRef = useRef<ShareTelemetrySession | null>(null)
  if (telemetrySessionRef.current === null) {
    telemetrySessionRef.current = createShareTelemetrySession((event) => {
      onTelemetryRef.current?.(event)
    })
  }

  // Keep controls synced to persisted author/theme whenever the modal opens, even while loading.
  useEffect(() => {
    if (!open) return
    setSavedAuthor(readStoredShareAuthor())
    setTheme(readStoredShareTheme())
    setFeedback({ kind: 'none' })
  }, [open, sessionKey])

  // Start the telemetry round once content is ready so initial `open` matches the actual theme & mode.
  useEffect(() => {
    const session = telemetrySessionRef.current
    if (!session) return
    if (!ready || content === null) {
      if (openRoundRef.current !== null) {
        session.close(themeRef.current, openRoundRef.current.mode)
        openRoundRef.current = null
      }
      setFeedback({ kind: 'none' })
      return
    }
    if (openRoundRef.current !== null) {
      session.close(themeRef.current, openRoundRef.current.mode)
      openRoundRef.current = null
    }
    const storedAuthor = readStoredShareAuthor()
    const storedTheme = readStoredShareTheme()
    setSavedAuthor(storedAuthor)
    setTheme(storedTheme)
    setFeedback({ kind: 'none' })
    themeRef.current = storedTheme
    latestModeRef.current = content.mode
    openRoundRef.current = { sessionKey, mode: content.mode }
    session.open(storedTheme, content.mode)
    return () => {
      session.close(themeRef.current, latestModeRef.current)
      openRoundRef.current = null
      setFeedback({ kind: 'none' })
    }
  }, [ready, sessionKey])

  const prevResetKeyRef = useRef(resetFeedbackKey)
  useEffect(() => {
    if (prevResetKeyRef.current !== resetFeedbackKey) {
      prevResetKeyRef.current = resetFeedbackKey
      setFeedback({ kind: 'none' })
    }
  }, [resetFeedbackKey])

  const dateText = useMemo(() => formatLocalDateText(), [open, sessionKey])
  const cardOptions: ShareCardOptions = useMemo(() => ({
    theme,
    author,
    note,
    includePrompt,
    dateText,
    english,
  }), [theme, author, note, includePrompt, dateText, english])

  const doc: ShareCardDocument | null = useMemo(() => {
    if (content === null) return null
    return content.mode === 'single'
      ? { mode: 'single', plugin: content.plugin, options: cardOptions }
      : { mode: 'stack', plugins: content.plugins, options: cardOptions }
  }, [content, cardOptions])

  useEffect(() => {
    if (!ready || doc === null) return
    const canvas = canvasRef.current
    if (!canvas) return
    const artwork = loadShareCardArtwork(doc.options.theme)
    if (artwork === undefined) {
      renderShareCardDocument(canvas, doc, previewAssets)
      return
    }
    let cancelled = false
    void artwork.then((image) => {
      if (!cancelled) renderShareCardDocument(canvas, doc, { ...previewAssets, artwork: image })
    })
    return () => { cancelled = true }
  }, [ready, doc, previewAssets])

  const updateAuthor = (value: string): void => {
    setSavedAuthor(value)
    writeStoredShareAuthor(value)
  }

  const updateTheme = (next: ShareCardTheme): void => {
    setTheme(next)
    writeStoredShareTheme(next)
  }

  const copyPlainText = async (): Promise<void> => {
    if (doc === null) return
    const activeTheme = theme
    const activeMode: TelemetryShareCardMode = doc.mode
    const attempt = telemetrySessionRef.current?.beginShare('copy_text', activeTheme, activeMode)
    const prompt = buildShareDocumentPlainText(doc)
    try {
      await navigator.clipboard.writeText(prompt)
      attempt?.finish(true)
      setFeedback({ kind: 'ok', text: t('share.textCopied') })
    } catch (error) {
      attempt?.finish(false)
      setFeedback({
        kind: 'error',
        text: t('share.exportFailed', { reason: error instanceof Error ? error.message : String(error) }),
      })
    }
  }

  const copyImage = async (): Promise<void> => {
    if (busy || doc === null) return
    const activeTheme = theme
    const activeMode: TelemetryShareCardMode = doc.mode
    if (typeof ClipboardItem === 'undefined' || typeof navigator?.clipboard?.write !== 'function') {
      telemetrySessionRef.current?.recordShare('copy_image', activeTheme, false, activeMode)
      setFeedback({ kind: 'warn', text: t('share.copyUnsupported') })
      return
    }
    const attempt = telemetrySessionRef.current?.beginShare('copy_image', activeTheme, activeMode)
    setBusy(true)
    setFeedback({ kind: 'none' })
    const blobPromise = resolveExportAssets().then(assets => exportShareCardDocumentPngBlob(doc, assets))
    try {
      // Pass the promise into ClipboardItem synchronously inside the click gesture
      // so Safari/WebKit keeps clipboard-write user activation alive.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
      attempt?.finish(true)
      setFeedback({ kind: 'ok', text: t('share.imageCopied') })
    } catch {
      try {
        const blob = await blobPromise
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        attempt?.finish(true)
        setFeedback({ kind: 'ok', text: t('share.imageCopied') })
      } catch {
        attempt?.finish(false)
        setFeedback({ kind: 'warn', text: t('share.copyUnsupported') })
      }
    } finally {
      setBusy(false)
    }
  }

  const actionsDisabled = loading || doc === null

  return (
    <Modal open={open} headless title={modalTitle} onClose={onClose} className="dsh_market_modal dsh_market_modalShare">
      <div className="dsh_market_directPanel dsh_market_shareDialog">
        <div className="dsh_market_directHead">
          <div className="dsh_market_installHeading">
            <span>{chip}</span>
            <h3>{heading}</h3>
            <small>{subtitle}</small>
          </div>
          <button
            type="button"
            className="dsh_market_directClose"
            aria-label={t('direct.close')}
            onClick={onClose}
          >
            <IconCloseOutlineRegular size={16} />
          </button>
        </div>

        <div className="dsh_market_shareGrid">
          <div className="dsh_market_shareControls">
            {topSlot}

            <div className="dsh_market_shareField">
              <span className="dsh_market_shareLabel">{t('share.themeLabel')}</span>
              <div className="dsh_market_shareThemes" role="group" aria-label={t('share.themeLabel')}>
                {SHARE_CARD_THEMES.map(item => (
                  <button
                    key={item}
                    type="button"
                    className="dsh_market_shareThemeBtn"
                    aria-pressed={theme === item}
                    onClick={() => updateTheme(item)}
                  >
                    {t(`share.theme.${item}`)}
                  </button>
                ))}
              </div>
            </div>

            <label className="dsh_market_shareField">
              <span className="dsh_market_shareLabel">{t('share.authorLabel')}</span>
              <input
                type="text"
                className="dsh_market_shareInput"
                maxLength={28}
                value={author}
                placeholder={t('share.authorPlaceholder')}
                onChange={event => updateAuthor(event.target.value)}
              />
            </label>

            {middleSlot}

            <div className="dsh_market_shareSwitchRow">
              <span className="dsh_market_shareLabel">{t('share.includePrompt')}</span>
              <Switch
                checked={includePrompt}
                label={t('share.includePrompt')}
                onChange={setIncludePrompt}
              />
            </div>

            {bottomSlot}
          </div>

          <div className="dsh_market_sharePreviewPane" aria-label={t('share.previewAria')}>
            {!loading && doc !== null && <canvas ref={canvasRef} className="dsh_market_shareCanvas" />}
          </div>
        </div>

        <div className="dsh_market_shareFooter">
          {feedback.kind !== 'none' && (
            <p
              className="dsh_market_shareFeedback"
              data-tone={feedback.kind === 'ok' ? undefined : feedback.kind}
              role="status"
            >
              {feedback.text}
            </p>
          )}
          <div className="dsh_market_shareButtons">
            <MarketButton intent="secondary" disabled={actionsDisabled} onClick={() => void copyPlainText()}>
              {t('share.copyText')}
            </MarketButton>
            <MarketButton intent="primary" disabled={actionsDisabled || busy} onClick={() => void copyImage()}>
              {busy ? t('share.copying') : t('share.copyImage')}
            </MarketButton>
          </div>
        </div>
      </div>
    </Modal>
  )
}
