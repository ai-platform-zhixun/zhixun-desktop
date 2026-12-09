/**
 * Pure Canvas 2D measurement and rendering for detailed single-plugin spotlight cards.
 */
import { formatCompactCount } from './rows.ts'
import type { ShareCardOptions } from './shareCard.ts'
import { buildSingleCardGuidePrompt, defaultSingleShareNote, type SingleSharePlugin } from './shareCardSingle.ts'
import {
  CARD_PAD_X,
  CARD_WIDTH,
  CHIBI_ART_WIDTH,
  CONTENT_WIDTH,
  MONO_FONT,
  PALETTES,
  PORTRAIT_ART_WIDTH,
  PORTRAIT_FONT,
  RECOMMENDATION_LINE_HEIGHT,
  SANS_FONT,
  STAGE_PAD,
  STAGE_WIDTH,
  clampWrappedLines,
  drawMeasuredPills,
  fitText,
  layoutFlowPills,
  measureBalancedDescriptionLines,
  pillWidth,
  roundedRectPath,
  wrapTextLines,
  type CardShellGeometry,
  type LogicalCardSize,
  type MeasuredPillItem,
  type ThemePalette,
} from './shareCardCanvasPrimitives.ts'
import {
  drawCardShellAndBackdrop,
  drawHeroHeader,
  drawSignatureAndTicketFooter,
  measureAuthorAndNotes,
} from './shareCardCanvasShell.ts'

const SPOTLIGHT_ICON_SIZE = 58
const SPOTLIGHT_ICON_GAP = 16
const SPOTLIGHT_TITLE_LINE_HEIGHT = 28
const SPOTLIGHT_DESC_LINE_HEIGHT = 20.5
const SPOTLIGHT_REASON_LINE_HEIGHT = 18
const SPOTLIGHT_TASK_LINE_HEIGHT = 18
const SPOTLIGHT_NOTE_LINE_HEIGHT = 17.5
const SPOTLIGHT_MONO_LINE_HEIGHT = 17
const SPOTLIGHT_FACT_PILL_HEIGHT = 23

interface MeasuredTaskRow {
  readonly lines: readonly string[]
  readonly y: number
}

interface MeasuredSingleLayout extends CardShellGeometry {
  readonly heroTitle: string
  readonly heroCategoryLabel: string
  readonly spotlightTopY: number
  readonly titleLines: readonly string[]
  readonly titleFont: string
  readonly identifierLine: string
  readonly identifierY: number
  readonly inlineBadges: readonly MeasuredPillItem[]
  readonly badgeRowsBottomY: number
  readonly factPills: readonly MeasuredPillItem[]
  readonly factsBottomY: number
  readonly dividerY: number
  readonly descriptionLines: readonly string[]
  readonly descriptionStartY: number
  readonly reasonBox?: {
    readonly y: number
    readonly height: number
    readonly lines: readonly string[]
  }
  readonly tasksBlock?: {
    readonly labelY: number
    readonly rows: readonly MeasuredTaskRow[]
    readonly bottomY: number
  }
  readonly keywordPills: readonly MeasuredPillItem[]
  readonly keywordsBottomY: number
  readonly requirementsBlock?: {
    readonly labelY: number
    readonly lines: readonly string[]
    readonly bottomY: number
  }
  readonly infoBox: {
    readonly y: number
    readonly height: number
    readonly installLabel: string
    readonly installLines: readonly string[]
    readonly installIsCode: boolean
    readonly urlDividerY?: number
    readonly urlLabel?: string
    readonly urlLines: readonly string[]
  }
  readonly recommendationY: number
  readonly footerTopY: number
  readonly footerBoxHeight: number
  readonly authorLine: string
  readonly noteLines: readonly string[]
  readonly promptLines: readonly string[]
}

export function measureSingleLayout(
  ctx: CanvasRenderingContext2D,
  plugin: SingleSharePlugin,
  options: ShareCardOptions,
): MeasuredSingleLayout {
  const cardX = STAGE_PAD
  const cardY = STAGE_PAD
  const contentX = cardX + CARD_PAD_X
  const headerY = cardY + 30
  const portrait = options.theme === 'whale-portrait'
  const illustrated = portrait || options.theme === 'whale-chibi'
  const heroHeight = options.theme === 'light' ? 114 : 172

  const heroTitle = plugin.installKind === 'official-builtin'
    ? (options.english ? 'DSH official plugin' : 'DSH 官方插件')
    : (options.english ? 'DSH plugin pick' : 'DSH 插件推荐')

  ctx.font = `700 ${illustrated ? 34 : 30}px ${portrait ? PORTRAIT_FONT : SANS_FONT}`
  const heroTitleWidth = ctx.measureText(heroTitle).width
  const heroPillX = contentX + heroTitleWidth + 14
  const maxHeroRightX = illustrated
    ? (cardX + CARD_WIDTH - (portrait ? PORTRAIT_ART_WIDTH : CHIBI_ART_WIDTH) - 22)
    : (contentX + 320)
  const heroPillAvail = maxHeroRightX - heroPillX - 18
  let heroCategoryLabel = ''
  if (plugin.category !== '' && heroPillAvail >= 44) {
    ctx.font = `500 11.5px ${SANS_FONT}`
    heroCategoryLabel = fitText(ctx, plugin.category, heroPillAvail)
  }

  const spotlightTopY = headerY + heroHeight + 22
  const textX = contentX + SPOTLIGHT_ICON_SIZE + SPOTLIGHT_ICON_GAP
  const textWidth = CONTENT_WIDTH - SPOTLIGHT_ICON_SIZE - SPOTLIGHT_ICON_GAP
  const titleFont = `700 22px ${portrait ? PORTRAIT_FONT : SANS_FONT}`
  ctx.font = titleFont
  const titleLines = clampWrappedLines(ctx, plugin.title, textWidth, 2, true)
  const titleLastBaselineY = spotlightTopY + 22 + Math.max(0, titleLines.length - 1) * SPOTLIGHT_TITLE_LINE_HEIGHT
  const identifierY = titleLastBaselineY + 24

  const idFont = `500 12px ${MONO_FONT}`
  ctx.font = idFont
  const identifierLine = fitText(ctx, plugin.identifier, textWidth)
  const idWidth = ctx.measureText(identifierLine).width

  const rawBadges: string[] = [
    ...(plugin.version ? [`v${plugin.version}`] : []),
    ...plugin.badges,
  ]
  const badgeFont = `500 10.5px ${SANS_FONT}`
  const badgeItems = rawBadges.map(label => ({ label, highlight: label === (options.english ? 'Featured' : '精选') }))
  ctx.font = badgeFont
  const firstBadgeWidth = badgeItems.length > 0 ? pillWidth(ctx, badgeItems[0]!.label, badgeFont, 7) : 0
  const fitsInline = badgeItems.length > 0 && idWidth + 10 + firstBadgeWidth <= textWidth

  let inlineBadges: readonly MeasuredPillItem[] = []
  let badgeRowsBottomY = identifierY + 8
  if (badgeItems.length > 0) {
    const badgeStartX = fitsInline ? textX + idWidth + 10 : textX
    const badgeStartY = fitsInline ? identifierY - 12.5 : identifierY + 10
    const badgeMaxW = fitsInline ? textWidth - idWidth - 10 : textWidth
    const laid = layoutFlowPills(ctx, badgeItems, badgeStartX, badgeStartY, badgeMaxW, badgeFont, 7, 6, 6, 19)
    inlineBadges = laid.pills
    badgeRowsBottomY = Math.max(badgeRowsBottomY, laid.bottomY)
  }

  const spotlightHeaderBottomY = Math.max(spotlightTopY + SPOTLIGHT_ICON_SIZE, badgeRowsBottomY)

  const facts: { label: string; highlight?: boolean }[] = []
  if (heroCategoryLabel === '' && plugin.category !== '') {
    facts.push({ label: plugin.category })
  }
  if (plugin.author) {
    facts.push({ label: options.english ? `by ${plugin.author}` : `作者 ${plugin.author}` })
  }
  if (plugin.stars !== undefined && plugin.stars > 0) {
    facts.push({ label: `★ ${formatCompactCount(plugin.stars)}`, highlight: true })
  }
  if (plugin.npmWeeklyDownloads !== undefined && plugin.npmWeeklyDownloads > 0) {
    facts.push({
      label: options.english
        ? `↓ ${formatCompactCount(plugin.npmWeeklyDownloads)}/wk`
        : `↓ ${formatCompactCount(plugin.npmWeeklyDownloads)}/周`,
    })
  }
  if (plugin.language) facts.push({ label: plugin.language })
  if (plugin.license) facts.push({ label: plugin.license })
  if (plugin.updatedAt) {
    facts.push({ label: options.english ? `Updated ${plugin.updatedAt}` : `更新 ${plugin.updatedAt}` })
  }
  if (plugin.dshEngine) {
    facts.push({ label: `DSH ${plugin.dshEngine}` })
  }

  const factFont = `500 11px ${SANS_FONT}`
  const laidFacts = layoutFlowPills(
    ctx,
    facts,
    contentX,
    spotlightHeaderBottomY + 14,
    CONTENT_WIDTH,
    factFont,
    9,
    7,
    7,
    SPOTLIGHT_FACT_PILL_HEIGHT,
  )

  const dividerY = (laidFacts.pills.length > 0 ? laidFacts.bottomY : spotlightHeaderBottomY) + 14
  let cursorY = dividerY + 18

  ctx.font = `400 13.2px ${SANS_FONT}`
  const descriptionLines = measureBalancedDescriptionLines(ctx, plugin.description, CONTENT_WIDTH, 6)
  const descriptionStartY = cursorY
  if (descriptionLines.length > 0) {
    cursorY += descriptionLines.length * SPOTLIGHT_DESC_LINE_HEIGHT + 6
  }

  let reasonBox: MeasuredSingleLayout['reasonBox']
  if (plugin.editorialReason) {
    ctx.font = `400 12px ${SANS_FONT}`
    const reasonLines = clampWrappedLines(ctx, plugin.editorialReason, CONTENT_WIDTH - 30, 3, true)
    if (reasonLines.length > 0) {
      const boxY = cursorY + 4
      const boxH = 28 + reasonLines.length * SPOTLIGHT_REASON_LINE_HEIGHT + 8
      reasonBox = { y: boxY, height: boxH, lines: reasonLines }
      cursorY = boxY + boxH + 12
    }
  }

  let tasksBlock: MeasuredSingleLayout['tasksBlock']
  if (plugin.tasks.length > 0) {
    const labelY = cursorY + 10
    let taskY = labelY + 18
    const rows: MeasuredTaskRow[] = []
    ctx.font = `400 12.2px ${SANS_FONT}`
    for (const task of plugin.tasks.slice(0, 4)) {
      const lines = clampWrappedLines(ctx, task, CONTENT_WIDTH - 16, 2, true)
      if (lines.length === 0) continue
      rows.push({ lines, y: taskY })
      taskY += lines.length * SPOTLIGHT_TASK_LINE_HEIGHT + 4
    }
    if (rows.length > 0) {
      tasksBlock = { labelY, rows, bottomY: taskY + 2 }
      cursorY = tasksBlock.bottomY + 6
    }
  }

  let keywordPills: readonly MeasuredPillItem[] = []
  let keywordsBottomY = cursorY
  if (plugin.keywords.length > 0) {
    const laidKw = layoutFlowPills(
      ctx,
      plugin.keywords.map(kw => ({ label: `#${kw}` })),
      contentX,
      cursorY + 2,
      CONTENT_WIDTH,
      `400 11px ${SANS_FONT}`,
      8,
      6,
      6,
      21,
    )
    keywordPills = laidKw.pills
    keywordsBottomY = laidKw.bottomY
    cursorY = keywordsBottomY + 12
  }

  let requirementsBlock: MeasuredSingleLayout['requirementsBlock']
  const reqTextParts = [
    ...plugin.requirements,
    ...(plugin.installNote ? [plugin.installNote] : []),
  ].filter(Boolean)
  if (reqTextParts.length > 0) {
    const labelY = cursorY + 10
    ctx.font = `400 11.8px ${SANS_FONT}`
    const lines = clampWrappedLines(ctx, reqTextParts.join(' · '), CONTENT_WIDTH, 3, true)
    if (lines.length > 0) {
      const bottomY = labelY + 16 + (lines.length - 1) * SPOTLIGHT_NOTE_LINE_HEIGHT + 8
      requirementsBlock = { labelY, lines, bottomY }
      cursorY = bottomY + 8
    }
  }

  const infoBoxXWidth = CONTENT_WIDTH - 28
  const infoBoxY = cursorY + 10
  const installLabel = plugin.installKind === 'command'
    ? (plugin.installTargets.length > 1
        ? (options.english ? `Install targets (${plugin.installTargets.length})` : `安装目标 (${plugin.installTargets.length})`)
        : (options.english ? 'Install target' : '安装目标'))
    : plugin.installKind === 'official-builtin'
      ? (options.english ? 'Built-in official plugin ID' : '官方内置插件 ID')
      : (options.english ? 'Installation method' : '安装方式')

  let installLines: string[] = []
  let installIsCode = false
  if (plugin.installKind === 'command' || plugin.installKind === 'official-builtin') {
    installIsCode = true
    ctx.font = `500 11.5px ${MONO_FONT}`
    const shownTargets = plugin.installTargets.slice(0, 4)
    for (const target of shownTargets) {
      const displayTarget = target.replace(/^https:\/\//i, '')
      installLines.push(...wrapTextLines(ctx, displayTarget, infoBoxXWidth))
    }
    if (plugin.installTargets.length > 4) {
      const extra = plugin.installTargets.length - 4
      installLines.push(options.english ? `+ ${extra} more targets` : `+ 另有 ${extra} 个组件目标`)
    }
  } else {
    ctx.font = `400 12px ${SANS_FONT}`
    const msg = options.english
      ? 'No direct install command indexed yet — send to DSH to verify the repo and install.'
      : '暂无目录直装目标 — 发给 DSH 对话框，让 AI 核对仓库后协助安装。'
    installLines = clampWrappedLines(ctx, msg, infoBoxXWidth, 2, true)
  }

  let infoContentHeight = 12 + 16 + installLines.length * SPOTLIGHT_MONO_LINE_HEIGHT
  let urlDividerY: number | undefined
  let urlLabel: string | undefined
  let urlLines: string[] = []
  if (plugin.url) {
    urlDividerY = infoBoxY + infoContentHeight + 6
    urlLabel = plugin.repositorySlug
      ? (options.english ? 'Repository' : '项目地址')
      : (options.english ? 'Package page' : '包主页')
    ctx.font = `400 11.2px ${MONO_FONT}`
    urlLines = clampWrappedLines(ctx, plugin.url.replace(/^https?:\/\//i, ''), infoBoxXWidth, 2, false)
    infoContentHeight += 12 + 18 + urlLines.length * 16
  }
  const infoBoxHeight = infoContentHeight + 10
  const infoBoxBottomY = infoBoxY + infoBoxHeight

  const resolvedNote = options.note.trim() || defaultSingleShareNote(plugin, options.english)
  const { authorLine, noteLines, promptLines, footerBoxHeight } = measureAuthorAndNotes(
    ctx,
    { ...options, note: resolvedNote },
    buildSingleCardGuidePrompt(plugin, options.english),
    options.includePrompt,
    3,
  )
  const recommendationY = infoBoxBottomY + 22
  const footerTopY = recommendationY + 33 + noteLines.length * RECOMMENDATION_LINE_HEIGHT
  const cardBottomPad = 24
  const cardHeight = (footerTopY - cardY) + footerBoxHeight + cardBottomPad
  const totalHeight = cardY + cardHeight + STAGE_PAD

  return {
    cardX,
    cardY,
    cardHeight,
    contentX,
    headerY,
    heroHeight,
    totalHeight,
    heroTitle,
    heroCategoryLabel,
    spotlightTopY,
    titleLines,
    titleFont,
    identifierLine,
    identifierY,
    inlineBadges,
    badgeRowsBottomY,
    factPills: laidFacts.pills,
    factsBottomY: laidFacts.bottomY,
    dividerY,
    descriptionLines,
    descriptionStartY,
    ...(reasonBox !== undefined ? { reasonBox } : {}),
    ...(tasksBlock !== undefined ? { tasksBlock } : {}),
    keywordPills,
    keywordsBottomY,
    ...(requirementsBlock !== undefined ? { requirementsBlock } : {}),
    infoBox: {
      y: infoBoxY,
      height: infoBoxHeight,
      installLabel,
      installLines,
      installIsCode,
      ...(urlDividerY !== undefined ? { urlDividerY } : {}),
      ...(urlLabel !== undefined ? { urlLabel } : {}),
      urlLines,
    },
    recommendationY,
    footerTopY,
    footerBoxHeight,
    authorLine,
    noteLines,
    promptLines,
  }
}

function drawSpotlightIconTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  palette: ThemePalette,
  portrait: boolean,
  fallbackTitle: string,
  img?: HTMLImageElement,
): void {
  ctx.save()
  ctx.fillStyle = palette.iconBg
  roundedRectPath(ctx, x, y, size, size, 14)
  ctx.fill()
  ctx.strokeStyle = palette.iconBorder
  ctx.lineWidth = 0.85
  ctx.stroke()

  const inset = 8
  const innerSize = size - inset * 2
  if (img !== undefined && img.complete && img.naturalWidth > 0) {
    roundedRectPath(ctx, x + inset, y + inset, innerSize, innerSize, 8)
    ctx.clip()
    ctx.drawImage(img, x + inset, y + inset, innerSize, innerSize)
    ctx.restore()
    return
  }

  ctx.fillStyle = palette.accentPillBg
  roundedRectPath(ctx, x + inset, y + inset, innerSize, innerSize, 10)
  ctx.fill()
  const cleanChar = fallbackTitle.replace(/^@+/, '').trim().slice(0, 1).toUpperCase() || 'P'
  ctx.fillStyle = palette.accentBlue
  ctx.font = `700 21px ${portrait ? PORTRAIT_FONT : SANS_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(cleanChar, x + size / 2, y + size / 2 + 1)
  ctx.restore()
}

/** Render a detailed single-plugin spotlight share card onto `<canvas>` at 2x Retina resolution. */
export function renderSpotlightShareCard(
  canvas: HTMLCanvasElement,
  plugin: SingleSharePlugin,
  options: ShareCardOptions,
  icon?: HTMLImageElement,
  artwork?: HTMLImageElement,
): LogicalCardSize {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { logicalWidth: STAGE_WIDTH, logicalHeight: 600 }

  const palette = PALETTES[options.theme]
  const portrait = options.theme === 'whale-portrait'
  const layout = measureSingleLayout(ctx, plugin, options)
  const { logicalWidth, logicalHeight } = drawCardShellAndBackdrop(canvas, ctx, options.theme, palette, layout, artwork)
  const rightEdgeX = layout.contentX + CONTENT_WIDTH

  drawHeroHeader(
    ctx,
    options,
    palette,
    layout.contentX,
    layout.headerY,
    'DEEPSEEK HARNESS · PLUGIN SPOTLIGHT',
    layout.heroTitle,
    layout.heroCategoryLabel,
  )

  drawSpotlightIconTile(
    ctx,
    layout.contentX,
    layout.spotlightTopY,
    SPOTLIGHT_ICON_SIZE,
    palette,
    portrait,
    plugin.title || plugin.identifier,
    icon,
  )

  const textX = layout.contentX + SPOTLIGHT_ICON_SIZE + SPOTLIGHT_ICON_GAP
  ctx.fillStyle = palette.inkPrimary
  ctx.font = layout.titleFont
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  let titleY = layout.spotlightTopY + 22
  for (const line of layout.titleLines) {
    ctx.fillText(line, textX, titleY)
    titleY += SPOTLIGHT_TITLE_LINE_HEIGHT
  }

  ctx.fillStyle = palette.targetInk
  ctx.font = `500 12px ${MONO_FONT}`
  ctx.fillText(layout.identifierLine, textX, layout.identifierY)

  drawMeasuredPills(ctx, layout.inlineBadges, {
    height: 19,
    radius: portrait ? 4 : 9.5,
    padX: 7,
    font: `500 10.5px ${SANS_FONT}`,
    bg: palette.iconBg,
    border: palette.divider,
    ink: palette.inkSecondary,
    highlightBg: palette.accentPillBg,
    highlightBorder: palette.accentPillBg,
    highlightInk: palette.accentBlue,
  })

  drawMeasuredPills(ctx, layout.factPills, {
    height: SPOTLIGHT_FACT_PILL_HEIGHT,
    radius: portrait ? 5 : 11.5,
    padX: 9,
    font: `500 11px ${SANS_FONT}`,
    bg: palette.iconBg,
    border: palette.divider,
    ink: palette.inkSecondary,
    highlightBg: palette.accentPillBg,
    highlightBorder: palette.accentPillBg,
    highlightInk: palette.accentBlue,
  })

  ctx.save()
  ctx.strokeStyle = palette.divider
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(layout.contentX, layout.dividerY)
  ctx.lineTo(rightEdgeX, layout.dividerY)
  ctx.stroke()
  ctx.restore()

  if (layout.descriptionLines.length > 0) {
    ctx.fillStyle = palette.inkSecondary
    ctx.font = `400 13.2px ${SANS_FONT}`
    let descY = layout.descriptionStartY
    for (const line of layout.descriptionLines) {
      ctx.fillText(line, layout.contentX, descY)
      descY += SPOTLIGHT_DESC_LINE_HEIGHT
    }
  }

  if (layout.reasonBox !== undefined) {
    const rb = layout.reasonBox
    const boxRadius = portrait ? 6 : 10
    ctx.fillStyle = palette.iconBg
    roundedRectPath(ctx, layout.contentX, rb.y, CONTENT_WIDTH, rb.height, boxRadius)
    ctx.fill()
    ctx.save()
    roundedRectPath(ctx, layout.contentX, rb.y, CONTENT_WIDTH, rb.height, boxRadius)
    ctx.clip()
    ctx.fillStyle = palette.accentBlue
    ctx.fillRect(layout.contentX, rb.y, 3.5, rb.height)
    ctx.restore()

    ctx.fillStyle = palette.accentBlue
    ctx.font = `600 10.5px ${SANS_FONT}`
    ctx.fillText(options.english ? "Editor's pick" : '编辑推荐', layout.contentX + 14, rb.y + 17)

    ctx.fillStyle = palette.inkSecondary
    ctx.font = `400 12px ${SANS_FONT}`
    let rY = rb.y + 34
    for (const line of rb.lines) {
      ctx.fillText(line, layout.contentX + 14, rY)
      rY += SPOTLIGHT_REASON_LINE_HEIGHT
    }
  }

  if (layout.tasksBlock !== undefined) {
    ctx.fillStyle = palette.inkCaption
    ctx.font = `600 11px ${SANS_FONT}`
    ctx.fillText(options.english ? 'Highlights' : '核心能力', layout.contentX, layout.tasksBlock.labelY)
    for (const row of layout.tasksBlock.rows) {
      ctx.fillStyle = palette.accentBlue
      ctx.beginPath()
      ctx.arc(layout.contentX + 4, row.y - 4, 2.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = palette.inkTertiary
      ctx.font = `400 12.2px ${SANS_FONT}`
      let lineY = row.y
      for (const line of row.lines) {
        ctx.fillText(line, layout.contentX + 14, lineY)
        lineY += SPOTLIGHT_TASK_LINE_HEIGHT
      }
    }
  }

  drawMeasuredPills(ctx, layout.keywordPills, {
    height: 21,
    radius: portrait ? 4 : 10.5,
    padX: 8,
    font: `400 11px ${SANS_FONT}`,
    bg: palette.cardBg,
    border: palette.divider,
    ink: palette.inkCaption,
  })

  if (layout.requirementsBlock !== undefined) {
    ctx.fillStyle = palette.inkCaption
    ctx.font = `600 11px ${SANS_FONT}`
    ctx.fillText(options.english ? 'Requirements & notes' : '环境与说明', layout.contentX, layout.requirementsBlock.labelY)
    ctx.fillStyle = palette.inkTertiary
    ctx.font = `400 11.8px ${SANS_FONT}`
    let reqY = layout.requirementsBlock.labelY + 17
    for (const line of layout.requirementsBlock.lines) {
      ctx.fillText(line, layout.contentX, reqY)
      reqY += SPOTLIGHT_NOTE_LINE_HEIGHT
    }
  }

  const ib = layout.infoBox
  roundedRectPath(ctx, layout.contentX, ib.y, CONTENT_WIDTH, ib.height, portrait ? 8 : 12)
  ctx.fillStyle = palette.iconBg
  ctx.fill()
  ctx.strokeStyle = palette.divider
  ctx.lineWidth = 0.75
  ctx.stroke()

  const ibTextX = layout.contentX + 14
  ctx.fillStyle = palette.inkCaption
  ctx.font = `600 10.5px ${SANS_FONT}`
  ctx.fillText(ib.installLabel, ibTextX, ib.y + 17)

  ctx.fillStyle = ib.installIsCode ? palette.accentBlue : palette.inkSecondary
  ctx.font = ib.installIsCode ? `500 11.5px ${MONO_FONT}` : `400 12px ${SANS_FONT}`
  let ibCursorY = ib.y + 34
  for (const line of ib.installLines) {
    ctx.fillText(line, ibTextX, ibCursorY)
    ibCursorY += SPOTLIGHT_MONO_LINE_HEIGHT
  }

  if (ib.urlDividerY !== undefined && ib.urlLabel !== undefined) {
    ctx.save()
    ctx.strokeStyle = palette.divider
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.moveTo(ibTextX, ib.urlDividerY)
    ctx.lineTo(layout.contentX + CONTENT_WIDTH - 14, ib.urlDividerY)
    ctx.stroke()
    ctx.restore()

    ctx.fillStyle = palette.inkCaption
    ctx.font = `600 10.5px ${SANS_FONT}`
    ctx.fillText(ib.urlLabel, ibTextX, ib.urlDividerY + 16)

    ctx.fillStyle = palette.targetInk
    ctx.font = `400 11.2px ${MONO_FONT}`
    let uY = ib.urlDividerY + 32
    for (const line of ib.urlLines) {
      ctx.fillText(line, ibTextX, uY)
      uY += 16
    }
  }

  const actionText = options.includePrompt
    ? (plugin.installKind === 'official-builtin'
        ? (options.english ? 'Send this card to DSH chat to enable it.' : '把整张图发到 DSH 对话框，即可直接开启。')
        : plugin.installKind === 'manual' || plugin.installKind === 'repo-only'
          ? (options.english ? 'Send this card to DSH chat to verify & install.' : '把整张图发到 DSH 对话框，让 AI 核对并安装。')
          : (options.english ? 'Send this card to DSH chat to install it.' : '把整张图发到 DSH 对话框，就能装同款。'))
    : (options.english ? 'Created with DSH Market Pro' : '由 DSH 插件市场 Pro 生成')
  drawSignatureAndTicketFooter(ctx, options, palette, layout, actionText)

  return { logicalWidth, logicalHeight }
}
