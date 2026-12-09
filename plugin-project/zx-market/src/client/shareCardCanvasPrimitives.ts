/**
 * Pure Canvas 2D palettes, typography, text wrapping, pill measurement/drawing,
 * and shared geometry constants used across stack and spotlight share cards.
 */
import type { ShareCardTheme } from './shareCard.ts'

export const STAGE_WIDTH = 736
export const STAGE_PAD = 32
export const CARD_WIDTH = STAGE_WIDTH - STAGE_PAD * 2 // 672
export const CARD_PAD_X = 30
export const CONTENT_WIDTH = CARD_WIDTH - CARD_PAD_X * 2 // 612
export const EXPORT_SCALE = 2

export const SANS_FONT = "'PingFang SC', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
export const MONO_FONT = "'SF Mono', 'JetBrains Mono', 'Menlo', 'Monaco', 'Consolas', monospace"
export const PORTRAIT_FONT = "'Songti SC', 'Noto Serif CJK SC', Georgia, serif"
export const CHIBI_ART_WIDTH = 266
export const CHIBI_HERO_INK = '#23284D'
export const CHIBI_HERO_TEXT = '#FAF7FF'
export const CHIBI_HERO_CAPTION = '#D8D1F1'
export const PORTRAIT_ART_WIDTH = 256
export const RECOMMENDATION_LINE_HEIGHT = 18

export interface ThemePalette {
  readonly mat: string
  readonly cardBg: string
  readonly cardRadius: number
  readonly cardBorder: string
  readonly shadowColor: string
  readonly innerRim?: string
  readonly grainAlpha: number
  readonly inkPrimary: string
  readonly inkSecondary: string
  readonly inkTertiary: string
  readonly inkCaption: string
  readonly accentBlue: string
  readonly accentPillBg: string
  readonly pkgBadgeBg: string
  readonly pkgBadgeInk: string
  readonly divider: string
  readonly iconBg: string
  readonly iconBorder: string
  readonly targetInk: string
  readonly composerBg: string
  readonly composerBorder: string
  readonly sendBg: string
  readonly sendInk: string
}

const LIGHT_PALETTE: ThemePalette = {
  mat: '#E8EDF4',
  cardBg: '#FDFEFF',
  cardRadius: 22,
  cardBorder: '#CDD8E7',
  shadowColor: 'rgba(31, 55, 86, 0.13)',
  grainAlpha: 0,
  inkPrimary: '#17263B',
  inkSecondary: '#485972',
  inkTertiary: '#43566F',
  inkCaption: '#58708D',
  accentBlue: '#23518F',
  accentPillBg: '#E6EDF9',
  pkgBadgeBg: '#EDF2F9',
  pkgBadgeInk: '#365987',
  divider: '#DCE5F1',
  iconBg: '#F3F6FB',
  iconBorder: '#DDE7F3',
  targetInk: '#5B6E87',
  composerBg: '#EEF4FB',
  composerBorder: '#C5D4E9',
  sendBg: '#244C85',
  sendInk: '#F9FBFF',
}

export const PALETTES: Record<ShareCardTheme, ThemePalette> = {
  light: LIGHT_PALETTE,
  'whale-chibi': {
    ...LIGHT_PALETTE,
    cardRadius: 20,
    grainAlpha: 0.024,
    mat: '#E8E7F4',
    cardBg: '#FBF9FF',
    cardBorder: '#9693BA',
    innerRim: 'rgba(174, 167, 205, 0.45)',
    shadowColor: 'rgba(42, 41, 86, 0.18)',
    inkPrimary: '#25284A',
    inkSecondary: '#4D4C6A',
    inkTertiary: '#565573',
    inkCaption: '#686183',
    accentBlue: '#47467E',
    accentPillBg: '#E8DDFD',
    pkgBadgeBg: 'rgba(232, 221, 253, 0.17)',
    pkgBadgeInk: '#F0E8FF',
    targetInk: '#716A89',
    divider: '#DED7EF',
    iconBg: '#F2ECFC',
    iconBorder: '#E8DFF5',
    composerBg: '#F3EEFC',
    composerBorder: '#C8BDE4',
    sendBg: '#49477E',
    sendInk: '#FBF9FF',
  },
  'whale-portrait': {
    ...LIGHT_PALETTE,
    grainAlpha: 0.017,
    mat: '#EFE9E1',
    cardBg: '#FCF9F2',
    cardRadius: 15,
    cardBorder: '#BBA78C',
    innerRim: '#E3D7C5',
    shadowColor: 'rgba(65, 50, 37, 0.16)',
    inkPrimary: '#26324C',
    inkSecondary: '#504B43',
    inkTertiary: '#57544A',
    inkCaption: '#6E5C48',
    accentBlue: '#735634',
    accentPillBg: '#F0E5D4',
    pkgBadgeBg: '#F1E8DA',
    pkgBadgeInk: '#624E35',
    targetInk: '#686057',
    divider: '#E8DDCA',
    iconBg: '#F4ECE0',
    iconBorder: '#E5D8C5',
    composerBg: '#F4EDDF',
    composerBorder: '#CDB99B',
    sendBg: '#34425E',
    sendInk: '#FCF7ED',
  },
}

export interface LogicalCardSize {
  readonly logicalWidth: number
  readonly logicalHeight: number
}

export interface CardShellGeometry {
  readonly cardX: number
  readonly cardY: number
  readonly cardHeight: number
  readonly contentX: number
  readonly headerY: number
  readonly heroHeight: number
  readonly totalHeight: number
}

export interface MeasuredPillItem {
  readonly label: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly highlight?: boolean
}

export interface PillRenderStyle {
  readonly height: number
  readonly radius: number
  readonly padX: number
  readonly font: string
  readonly bg: string
  readonly border: string
  readonly ink: string
  readonly highlightBg?: string
  readonly highlightBorder?: string
  readonly highlightInk?: string
}

export function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

export function proseUnits(text: string): string[] {
  return text.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*|./gu) ?? []
}

export function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, keepWords = false): string[] {
  const normalized = text.replace(/\r?\n/g, ' ').trim()
  if (normalized === '') return []
  const units = keepWords
    ? proseUnits(normalized).flatMap(unit => ctx.measureText(unit).width > maxWidth ? Array.from(unit) : [unit])
    : normalized
  const lines: string[] = []
  let current = ''
  for (const unit of units) {
    const candidate = current + unit
    if (ctx.measureText(candidate).width <= maxWidth || current === '') {
      current = candidate
    } else {
      lines.push(current.trimEnd())
      current = unit === ' ' ? '' : unit
    }
  }
  if (current !== '') lines.push(current.trimEnd())
  return lines
}

export function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  const characters = Array.from(text)
  while (ctx.measureText(`${characters.join('').trimEnd()}…`).width > maxWidth && characters.length > 0) {
    characters.pop()
  }
  return `${characters.join('').trimEnd()}…`
}

export function pillWidth(ctx: CanvasRenderingContext2D, text: string, font: string, padX: number): number {
  ctx.font = font
  return Math.ceil(ctx.measureText(text).width) + padX * 2
}

export function clampWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  keepWords = true,
): string[] {
  const all = wrapTextLines(ctx, text, maxWidth, keepWords)
  if (all.length === 0) return []
  const clamped = all.slice(0, maxLines)
  if (all.length > maxLines) {
    const last = maxLines - 1
    clamped[last] = fitText(ctx, `${clamped[last]}…`, maxWidth)
  }
  return clamped
}

/** Wrap description text and pull a trailing words segment onto a 1-2 char CJK orphan last line. */
export function measureBalancedDescriptionLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  if (text === '') return []
  const all = wrapTextLines(ctx, text, maxWidth, true)
  if (all.length === 0) return []
  if (all.length > maxLines) {
    return clampWrappedLines(ctx, text, maxWidth, maxLines, true)
  }
  const lines = [...all]
  if (lines.length >= 2) {
    const lastIdx = lines.length - 1
    const lastLine = lines[lastIdx]!
    if (/^\p{Script=Han}{0,2}\p{Punctuation}?$/u.test(lastLine)) {
      const prev = lines[lastIdx - 1]!
      const tail = proseUnits(prev).slice(-6).join('')
      const merged = tail.trimStart() + lastLine
      if (tail.length < prev.length && ctx.measureText(merged).width <= maxWidth) {
        lines[lastIdx - 1] = prev.slice(0, -tail.length).trimEnd()
        lines[lastIdx] = merged
      }
    }
  }
  return lines
}

export function layoutFlowPills(
  ctx: CanvasRenderingContext2D,
  items: readonly { readonly label: string; readonly highlight?: boolean }[],
  startX: number,
  startY: number,
  maxWidth: number,
  font: string,
  padX: number,
  gapX: number,
  gapY: number,
  pillHeight: number,
): { readonly pills: readonly MeasuredPillItem[]; readonly bottomY: number } {
  if (items.length === 0) return { pills: [], bottomY: startY }
  ctx.font = font
  const maxLabelWidth = Math.max(0, maxWidth - padX * 2)
  const pills: MeasuredPillItem[] = []
  let cursorX = startX
  let cursorY = startY
  for (const item of items) {
    const rawW = pillWidth(ctx, item.label, font, padX)
    const label = rawW > maxWidth ? fitText(ctx, item.label, maxLabelWidth) : item.label
    const w = Math.min(maxWidth, pillWidth(ctx, label, font, padX))
    if (cursorX > startX && cursorX + w > startX + maxWidth) {
      cursorX = startX
      cursorY += pillHeight + gapY
    }
    pills.push({
      label,
      x: cursorX,
      y: cursorY,
      width: w,
      ...(item.highlight ? { highlight: true } : {}),
    })
    cursorX += w + gapX
  }
  return { pills, bottomY: cursorY + pillHeight }
}

export function drawMeasuredPills(
  ctx: CanvasRenderingContext2D,
  pills: readonly MeasuredPillItem[],
  style: PillRenderStyle,
): void {
  if (pills.length === 0) return
  ctx.font = style.font
  ctx.textBaseline = 'middle'
  const textMidOffset = style.height / 2 + 0.3
  for (const pill of pills) {
    const highlighted = Boolean(pill.highlight)
    ctx.fillStyle = highlighted && style.highlightBg !== undefined ? style.highlightBg : style.bg
    roundedRectPath(ctx, pill.x, pill.y, pill.width, style.height, style.radius)
    ctx.fill()
    ctx.strokeStyle = highlighted && style.highlightBorder !== undefined ? style.highlightBorder : style.border
    ctx.lineWidth = 0.65
    ctx.stroke()
    ctx.fillStyle = highlighted && style.highlightInk !== undefined ? style.highlightInk : style.ink
    ctx.fillText(pill.label, pill.x + style.padX, pill.y + textMidOffset)
  }
  ctx.textBaseline = 'alphabetic'
}
