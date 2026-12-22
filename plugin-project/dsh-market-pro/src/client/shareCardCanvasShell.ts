/**
 * Pure Canvas 2D shell, illustrated theme backdrops, vector glyphs, hero header,
 * and signature/ticket footer shared by stack and spotlight share cards.
 */
import type { ShareCardOptions, ShareCardTheme } from './shareCard.ts'
import {
  CARD_WIDTH,
  CHIBI_ART_WIDTH,
  CHIBI_HERO_CAPTION,
  CHIBI_HERO_INK,
  CHIBI_HERO_TEXT,
  CONTENT_WIDTH,
  EXPORT_SCALE,
  MONO_FONT,
  PORTRAIT_ART_WIDTH,
  PORTRAIT_FONT,
  RECOMMENDATION_LINE_HEIGHT,
  SANS_FONT,
  STAGE_WIDTH,
  clampWrappedLines,
  fitText,
  pillWidth,
  roundedRectPath,
  wrapTextLines,
  type CardShellGeometry,
  type LogicalCardSize,
  type ThemePalette,
} from './shareCardCanvasPrimitives.ts'

const FOOTER_ACTION_HEIGHT = 44
const FOOTER_INSTRUCTION_GAP = 9
const FOOTER_INSTRUCTION_TEXT_Y = 32
const FOOTER_INSTRUCTION_LINE_HEIGHT = 16

// The Desktop Pro tray glyph from dsh-desktop-pro/resources/icon.svg.
const DESKTOP_WHALE_PATH =
  'M5.655 25.716C5.628 25.738 5.633 25.777 5.645 25.806C8.387 29.707 12.723 32.368 17.358 33.299'
  + 'C17.403 33.310 17.455 33.310 17.492 33.280C16.882 32.477 16.270 31.670 15.659 30.869'
  + 'C12.715 29.877 10.017 28.103 8.004 25.716C7.221 25.716 6.438 25.716 5.655 25.716ZM1.090 25.738'
  + 'C4.770 32.805 12.616 37.426 20.536 37.466C20.584 37.467 20.634 37.452 20.670 37.420'
  + 'C20.179 36.766 19.651 36.117 19.148 35.473C12.732 34.959 6.651 31.272 3.283 25.738'
  + 'C2.560 25.701 1.810 25.701 1.090 25.738ZM38.236 24.150C35.148 27.897 30.732 30.509 25.996 31.422'
  + 'C26.252 31.936 26.710 32.359 27.048 32.832C31.682 31.549 35.863 28.331 38.236 24.150ZM40.228 21.733'
  + 'C38.591 27.195 34.301 31.850 28.972 33.904C28.705 34.046 28.394 34.094 28.144 34.264'
  + 'C28.476 34.703 28.793 35.165 29.151 35.585C34.282 33.360 38.519 28.807 39.970 23.366'
  + 'C40.075 22.826 40.226 22.286 40.228 21.733ZM31.926 10.320C31.918 10.708 31.931 11.128 31.926 11.529'
  + 'C31.926 11.790 31.926 12.051 31.926 12.312C31.907 13.378 32.509 14.394 33.358 15.018'
  + 'C34.764 15.779 36.223 16.446 37.632 17.190C38.423 15.972 39.120 14.699 39.937 13.498'
  + 'C39.295 12.660 38.269 12.196 37.252 11.998C36.084 11.904 34.893 11.977 33.716 11.954'
  + 'C33.090 11.448 32.558 10.797 31.926 10.320ZM47.210 11.954C46.598 11.954 45.986 11.954 45.375 11.954'
  + 'C44.943 11.968 44.504 11.925 44.077 11.977C43.720 11.993 43.368 12.072 43.025 12.171'
  + 'C42.401 12.331 41.840 12.661 41.347 13.072C39.232 15.253 38.626 18.907 35.551 20.116'
  + 'C35.121 20.312 34.654 20.437 34.186 20.479C33.698 20.534 33.203 20.525 32.709 20.524'
  + 'C32.105 20.524 31.501 20.524 30.897 20.524C29.957 20.524 29.016 20.526 28.077 20.523'
  + 'C28.021 20.517 27.978 20.475 27.943 20.435C27.942 19.309 27.943 18.178 27.943 17.056'
  + 'C25.586 18.145 23.279 19.401 20.916 20.518C15.420 20.532 9.921 20.523 4.424 20.522'
  + 'C4.275 20.548 4.126 20.560 3.976 20.576C3.462 20.701 2.957 20.889 2.522 21.198'
  + 'C1.633 21.840 1.066 22.881 1.000 23.971C1.021 23.999 1.057 24.011 1.090 24.018'
  + 'C2.432 24.012 3.775 24.017 5.117 24.015C5.938 24.015 6.759 24.015 7.579 24.015'
  + 'C9.371 23.965 11.262 23.940 12.793 25.015C13.299 25.352 13.737 25.773 14.160 26.208'
  + 'C16.145 28.744 18.027 31.352 20.015 33.884C21.717 36.601 24.402 38.759 27.562 39.440'
  + 'C28.414 39.632 29.312 39.784 30.180 39.680C29.924 39.230 29.537 38.844 29.251 38.404'
  + 'C28.912 37.955 28.548 37.524 28.227 37.062C26.904 35.445 25.743 33.702 24.382 32.119'
  + 'C23.450 31.202 22.274 30.586 21.028 30.236C21.035 30.196 21.078 30.167 21.117 30.167'
  + 'C28.790 30.236 36.802 26.383 40.539 19.450C40.767 19.072 41.058 18.733 41.369 18.420'
  + 'C43.297 16.841 45.757 16.162 47.836 14.829C48.005 14.698 48.132 14.524 48.278 14.371'
  + 'C49.239 13.215 48.900 11.657 49.000 10.276C48.367 10.785 47.829 11.423 47.210 11.954Z'

const WHALE_CODE_LINES = [
  "// Everything is a plugin · DeepSeek Harness runtime",
  "const market = ctx.plugin(MarketPro, { profile: 'default' })",
  "await runtime.start(); ctx.on('turn/end', next)",
  "ctx.effect(() => dispose); const { skills } = ctx.useSession()",
  "const result = await plugin_manager.install_bundle({ target })",
  "yield tool.result({ application: 'applied', enabled: true })",
  "export function registerMarketPlugin(ctx: Context) {",
  "  ctx.provide('dshMarketPro', catalogService)",
  "  ctx.on('session/ready', () => syncInstalledInventory())",
  "  return () => registry.dispose()",
  "} // Creator Mode · await runtime.connect(workspace)",
  "const targets = resolveCatalogInstallTargets(installed)",
  "for (const pkg of targets) await verifyCompatibility(pkg)",
  "ctx.tools.register('dsh_market_pro', marketToolHandler)",
  "const [snapshot] = await Promise.all([readManifest(dir)])",
  "if (entry.enabled && !entry.disabled) yield entry.id",
  "// DeepSeek Harness · Explore the uncharted frontier",
  "ctx.effect(() => { window.addEventListener('message', onMsg) })",
  "const manifest = encodeShareStack({ source: 'dsh-market-pro' })",
]

let cachedGrainPatternCanvas: HTMLCanvasElement | null = null

function grainPatternCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  if (cachedGrainPatternCanvas !== null) return cachedGrainPatternCanvas
  const size = 96
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')
  if (!g) return null
  const imgData = g.createImageData(size, size)
  const data = imgData.data
  let seed = 0x9e3779b9
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const v = seed & 0xff
    data[i] = v
    data[i + 1] = v
    data[i + 2] = v
    data[i + 3] = 255
  }
  g.putImageData(imgData, 0, 0)
  cachedGrainPatternCanvas = c
  return c
}

function drawMarketLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = size / 36
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)

  const blueGrad = ctx.createLinearGradient(18, 5, 18, 31)
  blueGrad.addColorStop(0, '#69B9FF')
  blueGrad.addColorStop(1, '#324DE2')

  ctx.fillStyle = blueGrad
  roundedRectPath(ctx, 5, 5, 11, 11, 3)
  ctx.fill()

  ctx.save()
  ctx.globalAlpha = 0.88
  roundedRectPath(ctx, 20, 5, 11, 11, 3)
  ctx.fill()
  roundedRectPath(ctx, 5, 20, 11, 11, 3)
  ctx.fill()
  ctx.restore()

  const tealGrad = ctx.createLinearGradient(25.5, 18.2, 25.5, 32.04)
  tealGrad.addColorStop(0, '#45E7A4')
  tealGrad.addColorStop(1, '#05909D')
  ctx.fillStyle = tealGrad
  if (typeof Path2D !== 'undefined') {
    const sparkle = new Path2D(
      'M25.5 18.2C25.8 18.2 26.06 18.4 26.14 18.69L26.98 21.75C27.23 22.67 27.95 23.39 28.87 23.64L31.93 24.48C32.22 24.56 32.42 24.82 32.42 25.12C32.42 25.42 32.22 25.68 31.93 25.76L28.87 26.6C27.95 26.85 27.23 27.57 26.98 28.49L26.14 31.55C26.06 31.84 25.8 32.04 25.5 32.04C25.2 32.04 24.94 31.84 24.86 31.55L24.02 28.49C23.77 27.57 23.05 26.85 22.13 26.6L19.07 25.76C18.78 25.68 18.58 25.42 18.58 25.12C18.58 24.82 18.78 24.56 19.07 24.48L22.13 23.64C23.05 23.39 23.77 22.67 24.02 21.75L24.86 18.69C24.94 18.4 25.2 18.2 25.5 18.2Z',
    )
    ctx.fill(sparkle)
  } else {
    ctx.beginPath()
    ctx.arc(25.5, 25.1, 5.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawCodeWhale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  if (typeof Path2D === 'undefined') return
  ctx.save()
  const glyphWidth = 48
  const glyphHeight = 30
  const scale = Math.min(width / glyphWidth, height / glyphHeight)
  const drawnWidth = glyphWidth * scale
  const drawnHeight = glyphHeight * scale
  ctx.translate(x + (width - drawnWidth) / 2, y + (height - drawnHeight) / 2)
  const textTransform = ctx.getTransform()
  ctx.scale(scale, scale)
  ctx.translate(-1, -10)
  const silhouette = new Path2D(DESKTOP_WHALE_PATH)
  const wash = ctx.createLinearGradient(1, 10, 49, 40)
  wash.addColorStop(0, '#D8E5F7')
  wash.addColorStop(1, '#EDF3FA')
  ctx.fillStyle = wash
  ctx.fill(silhouette)
  ctx.clip(silhouette)
  ctx.setTransform(textTransform)
  const codeInk = ctx.createLinearGradient(0, 0, drawnWidth, drawnHeight)
  codeInk.addColorStop(0, '#28518E')
  codeInk.addColorStop(0.65, '#5075A5')
  codeInk.addColorStop(1, '#708AAC')
  ctx.fillStyle = codeInk
  ctx.font = `500 4.4px ${MONO_FONT}`
  ctx.textBaseline = 'alphabetic'
  let lineY = 5
  for (const [i, line] of WHALE_CODE_LINES.entries()) {
    const lineX = -((i * 17) % 48)
    ctx.fillText(`${line}   ${line}`, lineX, lineY)
    lineY += 5.8
  }
  ctx.restore()
}

function drawSendButton(ctx: CanvasRenderingContext2D, cx: number, cy: number, bg: string, ink: string): void {
  ctx.save()
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.arc(cx, cy, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.65
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(cx, cy + 5)
  ctx.lineTo(cx, cy - 5)
  ctx.moveTo(cx - 4.2, cy - 0.8)
  ctx.lineTo(cx, cy - 5)
  ctx.lineTo(cx + 4.2, cy - 0.8)
  ctx.stroke()
  ctx.restore()
}

export function measureAuthorAndNotes(
  ctx: CanvasRenderingContext2D,
  options: Pick<ShareCardOptions, 'author' | 'note' | 'dateText' | 'english'>,
  promptText: string,
  includePrompt: boolean,
  maxNoteLines?: number,
): {
  readonly authorLine: string
  readonly noteLines: readonly string[]
  readonly promptLines: readonly string[]
  readonly footerBoxHeight: number
} {
  ctx.font = `400 11.6px ${SANS_FONT}`
  const promptLines = includePrompt
    ? wrapTextLines(ctx, promptText, CONTENT_WIDTH, true)
    : []
  const footerBoxHeight = FOOTER_ACTION_HEIGHT + (includePrompt
    ? FOOTER_INSTRUCTION_GAP + FOOTER_INSTRUCTION_TEXT_Y + (promptLines.length - 1) * FOOTER_INSTRUCTION_LINE_HEIGHT + 12
    : 0)
  const author = options.author.trim()
  let authorLine = author === '' ? '' : options.english ? `Recommended by ${author}` : `推荐者 · ${author}`
  if (authorLine !== '') {
    ctx.font = `400 11px ${MONO_FONT}`
    const dateWidth = ctx.measureText(`dsh-market-pro.com · ${options.dateText}`).width
    ctx.font = `500 12px ${SANS_FONT}`
    authorLine = fitText(ctx, authorLine, CONTENT_WIDTH - dateWidth - 18)
  }
  ctx.font = `400 12px ${SANS_FONT}`
  const noteLines = maxNoteLines !== undefined
    ? clampWrappedLines(ctx, options.note, CONTENT_WIDTH, maxNoteLines, true)
    : wrapTextLines(ctx, options.note, CONTENT_WIDTH, true)
  return { authorLine, noteLines, promptLines, footerBoxHeight }
}

function drawIllustratedCardBackdrop(
  ctx: CanvasRenderingContext2D,
  geometry: Pick<CardShellGeometry, 'cardX' | 'cardY' | 'headerY' | 'heroHeight'>,
  portrait: boolean,
  artwork?: HTMLImageElement,
): void {
  const cardRight = geometry.cardX + CARD_WIDTH
  const headerBottom = geometry.headerY + geometry.heroHeight
  const artWidth = portrait ? PORTRAIT_ART_WIDTH : CHIBI_ART_WIDTH
  const artX = cardRight - artWidth - 14
  if (portrait) {
    ctx.save()
    const artTop = geometry.cardY + 10
    const wash = ctx.createLinearGradient(geometry.cardX, geometry.cardY, cardRight, headerBottom)
    wash.addColorStop(0, '#FBF7EF')
    wash.addColorStop(1, '#EADEC9')
    ctx.fillStyle = wash
    ctx.fillRect(geometry.cardX, geometry.cardY, CARD_WIDTH, headerBottom - geometry.cardY)
    const archLeft = artX + 30
    const archRight = artX + artWidth - 30
    const archTop = artTop + 3
    const archCenter = (archLeft + archRight) / 2
    ctx.beginPath()
    ctx.moveTo(archLeft, headerBottom)
    ctx.lineTo(archLeft, archTop + 94)
    ctx.bezierCurveTo(archLeft, archTop + 30, archCenter - 45, archTop, archCenter, archTop)
    ctx.bezierCurveTo(archCenter + 45, archTop, archRight, archTop + 30, archRight, archTop + 94)
    ctx.lineTo(archRight, headerBottom)
    ctx.fillStyle = '#E7DAC3'
    ctx.fill()
    ctx.strokeStyle = '#BEA783'
    ctx.lineWidth = 0.75
    ctx.stroke()
    if (artwork !== undefined) {
      ctx.beginPath()
      ctx.rect(artX, geometry.cardY, artWidth, headerBottom - geometry.cardY)
      ctx.clip()
      const artHeight = artwork.naturalHeight * artWidth / artwork.naturalWidth
      ctx.drawImage(artwork, artX, artTop + 8, artWidth, artHeight)
    }
    ctx.restore()
    return
  }

  const wash = ctx.createLinearGradient(geometry.cardX, geometry.cardY, cardRight, headerBottom)
  wash.addColorStop(0, CHIBI_HERO_INK)
  wash.addColorStop(0.56, '#333A69')
  wash.addColorStop(1, '#8378AC')
  ctx.fillStyle = wash
  ctx.fillRect(geometry.cardX, geometry.cardY, CARD_WIDTH, headerBottom - geometry.cardY)

  const glow = ctx.createRadialGradient(cardRight - 135, headerBottom - 118, 10, cardRight - 135, headerBottom - 118, 178)
  glow.addColorStop(0, 'rgba(239, 222, 255, 0.8)')
  glow.addColorStop(1, 'rgba(206, 190, 252, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(artX - 58, geometry.cardY, cardRight - artX + 58, headerBottom - geometry.cardY)

  const wave = ctx.createLinearGradient(geometry.cardX, headerBottom, cardRight, headerBottom)
  wave.addColorStop(0, '#56547F')
  wave.addColorStop(1, '#ADA1D1')
  ctx.beginPath()
  ctx.moveTo(geometry.cardX, headerBottom - 21)
  ctx.bezierCurveTo(geometry.cardX + 180, headerBottom - 50, artX - 16, headerBottom + 25, cardRight, headerBottom - 47)
  ctx.lineTo(cardRight, headerBottom)
  ctx.lineTo(geometry.cardX, headerBottom)
  ctx.closePath()
  ctx.fillStyle = wave
  ctx.fill()
  ctx.strokeStyle = 'rgba(235, 222, 252, 0.36)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(geometry.cardX, headerBottom - 21)
  ctx.bezierCurveTo(geometry.cardX + 180, headerBottom - 50, artX - 16, headerBottom + 25, cardRight, headerBottom - 47)
  ctx.stroke()
  if (artwork !== undefined) {
    const scale = Math.min(artWidth / artwork.naturalWidth, 198 / artwork.naturalHeight)
    const width = artwork.naturalWidth * scale
    const height = artwork.naturalHeight * scale
    ctx.drawImage(artwork, artX + (artWidth - width) / 2, headerBottom - height, width, height)
  }
}

export function drawCardShellAndBackdrop(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  theme: ShareCardTheme,
  palette: ThemePalette,
  layout: CardShellGeometry,
  artwork?: HTMLImageElement,
): LogicalCardSize {
  const portrait = theme === 'whale-portrait'
  const chibi = theme === 'whale-chibi'
  const illustrated = portrait || chibi
  const logicalWidth = STAGE_WIDTH
  const logicalHeight = Math.ceil(layout.totalHeight)

  canvas.width = logicalWidth * EXPORT_SCALE
  canvas.height = logicalHeight * EXPORT_SCALE
  ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0)

  // 1. Studio mat
  ctx.fillStyle = palette.mat
  ctx.fillRect(0, 0, logicalWidth, logicalHeight)

  // 2. Main tactile card body
  ctx.save()
  ctx.shadowColor = palette.shadowColor
  ctx.shadowBlur = 32
  ctx.shadowOffsetY = 14
  ctx.fillStyle = palette.cardBg
  roundedRectPath(ctx, layout.cardX, layout.cardY, CARD_WIDTH, layout.cardHeight, palette.cardRadius)
  ctx.fill()
  ctx.restore()

  // Card interior clip for grain, sheen, and rim
  ctx.save()
  roundedRectPath(ctx, layout.cardX, layout.cardY, CARD_WIDTH, layout.cardHeight, palette.cardRadius)
  ctx.clip()

  if (palette.grainAlpha > 0) {
    const grain = grainPatternCanvas()
    if (grain !== null) {
      const pattern = ctx.createPattern(grain, 'repeat')
      if (pattern !== null) {
        ctx.save()
        ctx.globalAlpha = palette.grainAlpha
        ctx.fillStyle = pattern
        ctx.fillRect(layout.cardX, layout.cardY, CARD_WIDTH, layout.cardHeight)
        ctx.restore()
      }
    }
  }

  if (illustrated) {
    drawIllustratedCardBackdrop(ctx, layout, portrait, artwork)
  } else {
    const wash = ctx.createLinearGradient(layout.cardX + 260, layout.cardY, layout.cardX + CARD_WIDTH, layout.headerY + layout.heroHeight)
    wash.addColorStop(0, palette.cardBg)
    wash.addColorStop(1, '#E9F1FB')
    ctx.fillStyle = wash
    ctx.fillRect(layout.cardX, layout.cardY, CARD_WIDTH, layout.headerY + layout.heroHeight - layout.cardY)
    drawCodeWhale(ctx, layout.contentX + 326, layout.headerY - 5, 282, 111)
  }
  ctx.restore()

  // Card outer border & top highlight rim
  ctx.save()
  ctx.strokeStyle = palette.cardBorder
  ctx.lineWidth = 1
  roundedRectPath(ctx, layout.cardX + 0.5, layout.cardY + 0.5, CARD_WIDTH - 1, layout.cardHeight - 1, palette.cardRadius)
  ctx.stroke()
  if (palette.innerRim) {
    ctx.strokeStyle = palette.innerRim
    ctx.lineWidth = 0.6
    roundedRectPath(ctx, layout.cardX + 10, layout.cardY + 10, CARD_WIDTH - 20, layout.cardHeight - 20, 13)
    ctx.stroke()
  }
  ctx.restore()

  return { logicalWidth, logicalHeight }
}

export function drawHeroHeader(
  ctx: CanvasRenderingContext2D,
  options: Pick<ShareCardOptions, 'theme' | 'english'>,
  palette: ThemePalette,
  contentX: number,
  headerY: number,
  kicker: string,
  title: string,
  pillText: string,
): void {
  const portrait = options.theme === 'whale-portrait'
  const chibi = options.theme === 'whale-chibi'
  const illustrated = portrait || chibi

  let cursorY = headerY + (illustrated ? 21 : 8)
  ctx.fillStyle = chibi ? CHIBI_HERO_CAPTION : palette.inkCaption
  ctx.font = `400 10.5px ${MONO_FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(kicker, contentX, cursorY)

  cursorY += illustrated ? 40 : 35
  ctx.fillStyle = chibi ? CHIBI_HERO_TEXT : palette.inkPrimary
  ctx.font = `700 ${illustrated ? 34 : 30}px ${portrait ? PORTRAIT_FONT : SANS_FONT}`
  ctx.fillText(title, contentX, cursorY)
  const titleWidth = ctx.measureText(title).width

  if (pillText !== '') {
    const countFont = `500 11.5px ${SANS_FONT}`
    const cWidth = pillWidth(ctx, pillText, countFont, 9)
    const pillX = contentX + titleWidth + 14
    const pillY = cursorY - (illustrated ? 22 : 20)
    ctx.fillStyle = palette.accentPillBg
    roundedRectPath(ctx, pillX, pillY, cWidth, 22, 11)
    ctx.fill()
    ctx.fillStyle = palette.accentBlue
    ctx.font = countFont
    ctx.textBaseline = 'middle'
    ctx.fillText(pillText, pillX + 9, pillY + 11.2)
    ctx.textBaseline = 'alphabetic'
  }

  cursorY += illustrated ? 33 : 28
  drawMarketLogo(ctx, contentX, cursorY - 13, 17)
  let attrX = contentX + 23
  const prefixText = options.english ? 'Shared from ' : '分享自 '
  ctx.fillStyle = chibi ? CHIBI_HERO_CAPTION : palette.inkSecondary
  ctx.font = `400 12px ${SANS_FONT}`
  ctx.fillText(prefixText, attrX, cursorY)
  attrX += ctx.measureText(prefixText).width

  const marketTitle = options.english ? 'DSH Market Pro' : 'DSH 插件市场 Pro'
  ctx.fillStyle = chibi ? CHIBI_HERO_TEXT : palette.inkPrimary
  ctx.font = `500 12px ${SANS_FONT}`
  ctx.fillText(marketTitle, attrX, cursorY)
  attrX += ctx.measureText(marketTitle).width + 7

  const pkgFont = `500 11px ${MONO_FONT}`
  const pkgW = pillWidth(ctx, 'dsh-market-pro', pkgFont, 7)
  ctx.fillStyle = palette.pkgBadgeBg
  roundedRectPath(ctx, attrX, cursorY - 13, pkgW, 18, 5)
  ctx.fill()
  ctx.fillStyle = palette.pkgBadgeInk
  ctx.font = pkgFont
  ctx.textBaseline = 'middle'
  ctx.fillText('dsh-market-pro', attrX + 7, cursorY - 3.8)
  ctx.textBaseline = 'alphabetic'
}

export function drawSignatureAndTicketFooter(
  ctx: CanvasRenderingContext2D,
  options: Pick<ShareCardOptions, 'theme' | 'includePrompt' | 'dateText' | 'english'>,
  palette: ThemePalette,
  layout: {
    readonly cardX: number
    readonly contentX: number
    readonly recommendationY: number
    readonly footerTopY: number
    readonly footerBoxHeight: number
    readonly authorLine: string
    readonly noteLines: readonly string[]
    readonly promptLines: readonly string[]
  },
  actionText: string,
): void {
  const portrait = options.theme === 'whale-portrait'
  const chibi = options.theme === 'whale-chibi'
  const rightEdgeX = layout.contentX + CONTENT_WIDTH
  const recommendationX = layout.contentX
  let recommendationY = layout.recommendationY

  if (layout.authorLine !== '') {
    ctx.fillStyle = palette.inkPrimary
    ctx.font = `500 12px ${SANS_FONT}`
    ctx.fillText(layout.authorLine, recommendationX, recommendationY)
  }
  ctx.fillStyle = palette.inkCaption
  ctx.font = `400 11px ${MONO_FONT}`
  ctx.textAlign = 'right'
  ctx.fillText(`dsh-market-pro.com · ${options.dateText}`, rightEdgeX, recommendationY)
  ctx.textAlign = 'left'
  recommendationY += RECOMMENDATION_LINE_HEIGHT
  ctx.fillStyle = palette.inkSecondary
  ctx.font = `400 12px ${SANS_FONT}`
  for (const line of layout.noteLines) {
    ctx.fillText(line, recommendationX, recommendationY)
    recommendationY += RECOMMENDATION_LINE_HEIGHT
  }

  const footY = layout.footerTopY
  const tearY = footY - 12
  ctx.save()
  ctx.strokeStyle = palette.composerBorder
  ctx.lineWidth = 0.8
  ctx.setLineDash(portrait ? [1.5, 3.5] : [3, 4])
  ctx.beginPath()
  ctx.moveTo(chibi ? layout.cardX + 12 : layout.contentX, tearY)
  ctx.lineTo(chibi ? layout.cardX + CARD_WIDTH - 12 : rightEdgeX, tearY)
  ctx.stroke()
  if (chibi) {
    ctx.beginPath()
    ctx.rect(layout.cardX, tearY - 6, CARD_WIDTH, 12)
    ctx.clip()
    ctx.fillStyle = palette.mat
    for (const x of [layout.cardX, layout.cardX + CARD_WIDTH]) {
      ctx.beginPath()
      ctx.arc(x, tearY, 6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()

  const frameInset = 13
  const radius = portrait ? 8 : 14
  const frameX = layout.contentX - frameInset
  const frameWidth = CONTENT_WIDTH + frameInset * 2
  roundedRectPath(ctx, frameX, footY, frameWidth, FOOTER_ACTION_HEIGHT, radius)
  ctx.fillStyle = palette.composerBg
  ctx.fill()
  ctx.strokeStyle = palette.composerBorder
  ctx.lineWidth = 0.75
  ctx.stroke()

  const actionCenterY = footY + FOOTER_ACTION_HEIGHT / 2
  ctx.fillStyle = palette.accentBlue
  ctx.font = `${options.includePrompt ? '650 16px' : '500 12px'} ${SANS_FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(actionText, layout.contentX, actionCenterY)
  ctx.textBaseline = 'alphabetic'

  if (options.includePrompt) {
    drawSendButton(ctx, rightEdgeX - 14, actionCenterY, palette.sendBg, palette.sendInk)

    const instructionY = footY + FOOTER_ACTION_HEIGHT + FOOTER_INSTRUCTION_GAP
    const instructionHeight = layout.footerBoxHeight - FOOTER_ACTION_HEIGHT - FOOTER_INSTRUCTION_GAP
    ctx.save()
    ctx.globalAlpha = 0.42
    ctx.fillStyle = palette.composerBg
    roundedRectPath(ctx, frameX, instructionY, frameWidth, instructionHeight, radius)
    ctx.fill()
    ctx.restore()

    ctx.fillStyle = palette.inkCaption
    ctx.font = `500 10px ${SANS_FONT}`
    ctx.fillText(options.english ? 'Installation instructions for DSH' : '给 DSH 的安装指令', layout.contentX, instructionY + 16)

    let promptY = instructionY + FOOTER_INSTRUCTION_TEXT_Y
    ctx.fillStyle = palette.inkSecondary
    ctx.font = `400 11.6px ${SANS_FONT}`
    for (const line of layout.promptLines) {
      ctx.fillText(line, layout.contentX, promptY)
      promptY += FOOTER_INSTRUCTION_LINE_HEIGHT
    }
  }
}
