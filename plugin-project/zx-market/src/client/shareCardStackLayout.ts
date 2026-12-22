/**
 * Pure Canvas 2D measurement and rendering for multi-plugin stack share cards.
 */
import { buildCardGuidePrompt, type ShareCardOptions, type ShareCardPlugin } from './shareCard.ts'
import {
  CARD_PAD_X,
  CONTENT_WIDTH,
  MONO_FONT,
  PALETTES,
  PORTRAIT_FONT,
  RECOMMENDATION_LINE_HEIGHT,
  SANS_FONT,
  STAGE_PAD,
  STAGE_WIDTH,
  fitText,
  measureBalancedDescriptionLines,
  roundedRectPath,
  wrapTextLines,
  type CardShellGeometry,
  type LogicalCardSize,
  type ThemePalette,
} from './shareCardCanvasPrimitives.ts'
import {
  drawCardShellAndBackdrop,
  drawHeroHeader,
  drawSignatureAndTicketFooter,
  measureAuthorAndNotes,
} from './shareCardCanvasShell.ts'

const PLUGIN_DESCRIPTION_LINES = 2
const PLUGIN_DESCRIPTION_LINE_HEIGHT = 16

interface MeasuredColumnCell {
  readonly plugin: ShareCardPlugin
  readonly title: string
  readonly category: string
  readonly descriptionLines: readonly string[]
  readonly targetLines: readonly string[]
  readonly contentHeight: number
}

interface MeasuredRow {
  readonly left: MeasuredColumnCell
  readonly right?: MeasuredColumnCell
  readonly rowHeight: number
}

interface MeasuredStackLayout extends CardShellGeometry {
  readonly rows: readonly MeasuredRow[]
  readonly iconSize: number
  readonly rowPadY: number
  readonly footerTopY: number
  readonly promptLines: readonly string[]
  readonly footerBoxHeight: number
  readonly authorLine: string
  readonly noteLines: readonly string[]
  readonly recommendationY: number
  readonly colWidth: number
  readonly colGap: number
  readonly textGap: number
  readonly titleFont: string
  readonly descriptionFont: string
  readonly categoryFont: string
  readonly targetFont: string
  readonly targetLineHeight: number
}

function drawRowIconTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  palette: ThemePalette,
  index: number,
  img?: HTMLImageElement,
): void {
  ctx.save()
  if (img === undefined || !img.complete || img.naturalWidth === 0) {
    ctx.fillStyle = palette.accentBlue
    ctx.font = `500 ${size >= 34 ? 12 : 10}px ${MONO_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(index).padStart(2, '0'), x, y + size / 2)
    ctx.restore()
    return
  }
  ctx.fillStyle = palette.iconBg
  roundedRectPath(ctx, x, y, size, size, 9)
  ctx.fill()
  ctx.strokeStyle = palette.iconBorder
  ctx.lineWidth = 0.75
  ctx.stroke()

  const inset = 6
  const innerSize = size - inset * 2
  roundedRectPath(ctx, x + inset, y + inset, innerSize, innerSize, 5)
  ctx.clip()
  ctx.drawImage(img, x + inset, y + inset, innerSize, innerSize)
  ctx.restore()
}

function measureStackLayout(
  ctx: CanvasRenderingContext2D,
  plugins: readonly ShareCardPlugin[],
  options: ShareCardOptions,
): MeasuredStackLayout {
  const cardX = STAGE_PAD
  const cardY = STAGE_PAD
  const contentX = cardX + CARD_PAD_X
  const headerY = cardY + 30
  const portrait = options.theme === 'whale-portrait'
  const twoColumn = plugins.length > 12
  const colGap = twoColumn ? 16 : 0
  const colWidth = twoColumn ? (CONTENT_WIDTH - colGap) / 2 : CONTENT_WIDTH
  const iconSize = twoColumn ? 24 : 34
  const rowPadY = twoColumn ? 8 : 11
  const heroHeight = options.theme === 'light' ? 114 : 172

  const displayPlugins: readonly ShareCardPlugin[] = plugins.length > 0
    ? plugins
    : [{
        packageName: 'dsh-market-pro',
        title: options.english ? 'DSH Market Pro' : 'DSH 插件市场 Pro',
        tagline: options.english ? '30,000+ plugins · 100 skills · 200 MCPs' : '30,000+ 已核实插件 · 100 技能 · 200 MCP',
        category: options.english ? 'Professional Plugin Market' : '专业插件市场',
        installTarget: 'dsh-market-pro',
      }]

  const textGap = twoColumn ? 10 : 13
  const textColWidth = colWidth - iconSize - textGap
  const titleFont = `650 ${twoColumn ? 13 : 16}px ${portrait ? PORTRAIT_FONT : SANS_FONT}`
  const descriptionFont = `400 ${twoColumn ? 10.8 : 12}px ${SANS_FONT}`
  const categoryFont = `400 11px ${SANS_FONT}`
  const targetFont = `400 ${twoColumn ? 10 : 10.5}px ${MONO_FONT}`
  const targetLineHeight = twoColumn ? 14.5 : 17

  const measureCell = (plugin: ShareCardPlugin): MeasuredColumnCell => {
    ctx.font = categoryFont
    const category = twoColumn ? '' : fitText(ctx, plugin.category, textColWidth * 0.27)
    const categoryWidth = category === '' ? 0 : ctx.measureText(category).width + 26
    ctx.font = titleFont
    const title = fitText(ctx, plugin.title, textColWidth - categoryWidth)
    ctx.font = descriptionFont
    const descriptionLines = measureBalancedDescriptionLines(
      ctx,
      plugin.tagline,
      textColWidth,
      PLUGIN_DESCRIPTION_LINES,
    )
    ctx.font = targetFont
    const displayTarget = plugin.installTarget.replace(/^https:\/\//i, '')
    const targetLines = wrapTextLines(ctx, displayTarget, textColWidth)
    const textHeight = 22 + descriptionLines.length * PLUGIN_DESCRIPTION_LINE_HEIGHT + targetLines.length * targetLineHeight
    return {
      plugin,
      title,
      category,
      descriptionLines,
      targetLines,
      contentHeight: Math.max(iconSize, textHeight),
    }
  }

  const rows: MeasuredRow[] = []
  if (twoColumn) {
    for (let i = 0; i < displayPlugins.length; i += 2) {
      const left = measureCell(displayPlugins[i]!)
      const rightPlugin = displayPlugins[i + 1]
      const right = rightPlugin !== undefined ? measureCell(rightPlugin) : undefined
      const innerHeight = Math.max(left.contentHeight, right?.contentHeight ?? 0)
      rows.push({
        left,
        ...(right !== undefined ? { right } : {}),
        rowHeight: innerHeight + rowPadY * 2,
      })
    }
  } else {
    for (const plugin of displayPlugins) {
      const left = measureCell(plugin)
      rows.push({
        left,
        rowHeight: left.contentHeight + rowPadY * 2,
      })
    }
  }

  const listHeight = rows.reduce((sum, row) => sum + row.rowHeight, 0)
  const listEndY = headerY + heroHeight + listHeight + 6

  const { authorLine, noteLines, promptLines, footerBoxHeight } = measureAuthorAndNotes(
    ctx,
    options,
    buildCardGuidePrompt(plugins.length, options.english),
    options.includePrompt,
  )
  const recommendationY = listEndY + 16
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
    rows,
    iconSize,
    rowPadY,
    footerTopY,
    promptLines,
    footerBoxHeight,
    authorLine,
    noteLines,
    recommendationY,
    totalHeight,
    colWidth,
    colGap,
    textGap,
    titleFont,
    descriptionFont,
    categoryFont,
    targetFont,
    targetLineHeight,
  }
}

/** Render a multi-plugin stack share card onto `<canvas>` at 2x Retina resolution. */
export function renderStackShareCard(
  canvas: HTMLCanvasElement,
  plugins: readonly ShareCardPlugin[],
  options: ShareCardOptions,
  icons?: ReadonlyMap<string, HTMLImageElement>,
  artwork?: HTMLImageElement,
): LogicalCardSize {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { logicalWidth: STAGE_WIDTH, logicalHeight: 600 }

  const palette = PALETTES[options.theme]
  const layout = measureStackLayout(ctx, plugins, options)
  const portrait = options.theme === 'whale-portrait'
  const chibi = options.theme === 'whale-chibi'
  const illustrated = portrait || chibi
  const { logicalWidth, logicalHeight } = drawCardShellAndBackdrop(canvas, ctx, options.theme, palette, layout, artwork)
  const rightEdgeX = layout.contentX + CONTENT_WIDTH

  const kicker = illustrated ? 'DEEPSEEK HARNESS · PLUGIN POSTCARD' : 'DEEPSEEK HARNESS · PLUGIN STACK'
  const title = options.english ? 'DSH plugin stack' : 'DSH 插件装备'
  const countText = plugins.length > 0
    ? (options.english ? `${plugins.length} picks` : `${plugins.length} 款推荐`)
    : (options.english ? 'Market Pro' : '插件市场 Pro')
  drawHeroHeader(ctx, options, palette, layout.contentX, layout.headerY, kicker, title, countText)

  const drawCell = (cell: MeasuredColumnCell, cellX: number, rowTopY: number, rowHeight: number, index: number): void => {
    const iconX = cellX
    const iconY = rowTopY + Math.round((rowHeight - layout.iconSize) / 2)
    drawRowIconTile(
      ctx,
      iconX,
      iconY,
      layout.iconSize,
      palette,
      index,
      icons?.get(cell.plugin.packageName),
    )

    const textX = iconX + layout.iconSize + layout.textGap
    const headY = rowTopY + layout.rowPadY + 14
    if (cell.category !== '') {
      ctx.font = layout.categoryFont
      const badgeWidth = ctx.measureText(cell.category).width + 14
      roundedRectPath(ctx, cellX + layout.colWidth - badgeWidth, headY - 12, badgeWidth, 17, portrait ? 4 : 8)
      ctx.strokeStyle = palette.divider
      ctx.lineWidth = 0.75
      ctx.stroke()
      ctx.fillStyle = palette.inkCaption
      ctx.textAlign = 'right'
      ctx.fillText(cell.category, cellX + layout.colWidth - 7, headY)
      ctx.textAlign = 'left'
    }

    ctx.font = layout.titleFont
    ctx.fillStyle = palette.inkPrimary
    ctx.fillText(cell.title, textX, headY)

    let lineY = headY + 17
    ctx.fillStyle = palette.inkTertiary
    ctx.font = layout.descriptionFont
    for (const line of cell.descriptionLines) {
      ctx.fillText(line, textX, lineY)
      lineY += PLUGIN_DESCRIPTION_LINE_HEIGHT
    }

    ctx.fillStyle = palette.targetInk
    ctx.font = layout.targetFont
    for (const line of cell.targetLines) {
      ctx.fillText(line, textX, lineY)
      lineY += layout.targetLineHeight
    }
  }

  let rowTopY = layout.headerY + layout.heroHeight
  let index = 1
  for (const row of layout.rows) {
    ctx.save()
    ctx.strokeStyle = palette.divider
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.moveTo(layout.contentX, rowTopY)
    ctx.lineTo(rightEdgeX, rowTopY)
    ctx.stroke()
    ctx.restore()

    drawCell(row.left, layout.contentX, rowTopY, row.rowHeight, index++)
    if (row.right !== undefined) {
      const dividerX = layout.contentX + layout.colWidth + layout.colGap / 2
      ctx.save()
      ctx.strokeStyle = palette.divider
      ctx.lineWidth = 0.6
      ctx.beginPath()
      ctx.moveTo(dividerX, rowTopY + 8)
      ctx.lineTo(dividerX, rowTopY + row.rowHeight - 8)
      ctx.stroke()
      ctx.restore()

      drawCell(row.right, layout.contentX + layout.colWidth + layout.colGap, rowTopY, row.rowHeight, index++)
    }

    rowTopY += row.rowHeight
  }

  const actionText = options.includePrompt
    ? (options.english
        ? 'Send this whole image to DSH chat to install the plugins.'
        : '把整张图发到 DSH 对话框，就能装同款。')
    : (options.english
        ? 'Created with DSH Market Pro'
        : '由 DSH 插件市场 Pro 生成')
  drawSignatureAndTicketFooter(ctx, options, palette, layout, actionText)

  return { logicalWidth, logicalHeight }
}
