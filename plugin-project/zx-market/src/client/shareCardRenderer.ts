/**
 * Thin browser facade for share-card artwork loading, plugin icon preloading,
 * polymorphic Canvas rendering, and 2x Retina PNG export with `iTXt` metadata.
 */
import { logoSourceChainOf } from './iconMirrors.ts'
import { SHARE_ITXT_KEYWORD, type ShareCardPlugin, type ShareCardTheme } from './shareCard.ts'
import { injectPngITextChunk } from './shareCardPng.ts'
import { buildShareDocumentMetadata, type ShareCardDocument, type SingleSharePlugin } from './shareCardSingle.ts'
import type { LogicalCardSize } from './shareCardCanvasPrimitives.ts'
import { renderSpotlightShareCard } from './shareCardSpotlightLayout.ts'
import { renderStackShareCard } from './shareCardStackLayout.ts'
import whaleChibi from './share-card-art/whale-chibi.webp'
import whalePortrait from './share-card-art/whale-portrait.webp'

export interface ShareCardAssets {
  readonly icons?: ReadonlyMap<string, HTMLImageElement>
  readonly singleIcon?: HTMLImageElement
  readonly artwork?: HTMLImageElement
}

const ARTWORK = { 'whale-chibi': whaleChibi, 'whale-portrait': whalePortrait }
const artworkLoads = new Map<ShareCardTheme, Promise<HTMLImageElement | undefined>>()

export function loadShareCardArtwork(theme: ShareCardTheme): Promise<HTMLImageElement | undefined> | undefined {
  if ((theme !== 'whale-chibi' && theme !== 'whale-portrait') || typeof Image === 'undefined') return
  let load = artworkLoads.get(theme)
  if (load === undefined) {
    const image = new Image()
    image.src = ARTWORK[theme]
    load = image.decode().then(() => image, () => undefined)
    artworkLoads.set(theme, load)
  }
  return load
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const el = new Image()
    let settled = false
    const done = (result: HTMLImageElement | null): void => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve(result)
    }
    const timer = window.setTimeout(() => done(null), 2500)
    if (!src.startsWith('data:')) {
      el.crossOrigin = 'anonymous'
      el.referrerPolicy = 'no-referrer'
    }
    el.onload = () => done(el.naturalWidth > 0 ? el : null)
    el.onerror = () => done(null)
    el.src = src
  })
}

async function loadIconFromChain(icon?: string, avatarUrl?: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return null
  const { sources } = logoSourceChainOf(icon, avatarUrl)
  for (const src of sources) {
    if (!src.startsWith('data:') && !src.startsWith('https://')) continue
    const image = await loadCanvasImage(src)
    if (image !== null) return image
  }
  return null
}

/**
 * Follow the marketplace's logo fallback order using canvas-safe image loads.
 * If every source fails, the renderer keeps the numbered tile fallback.
 */
export async function loadSafePluginIcons(
  plugins: readonly ShareCardPlugin[],
): Promise<ReadonlyMap<string, HTMLImageElement>> {
  const loaded = new Map<string, HTMLImageElement>()
  if (typeof Image === 'undefined') return loaded

  await Promise.all(plugins.map(async (plugin) => {
    const image = await loadIconFromChain(plugin.icon, plugin.avatarUrl)
    if (image !== null) loaded.set(plugin.packageName, image)
  }))
  return loaded
}

/** Load one plugin's icon/avatar safely for the single-plugin spotlight card. */
export async function loadSinglePluginIcon(
  plugin: Pick<SingleSharePlugin, 'id' | 'icon' | 'avatarUrl'>,
): Promise<HTMLImageElement | undefined> {
  return (await loadIconFromChain(plugin.icon, plugin.avatarUrl)) ?? undefined
}

async function canvasToPngBlobWithIText(canvas: HTMLCanvasElement, metadata: string): Promise<Blob> {
  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) reject(new Error('canvas export returned null'))
      else resolve(blob)
    }, 'image/png')
  })
  const rawBytes = new Uint8Array(await rawBlob.arrayBuffer())
  const withMeta = injectPngITextChunk(rawBytes, SHARE_ITXT_KEYWORD, metadata)
  const buffer = withMeta.buffer.slice(withMeta.byteOffset, withMeta.byteOffset + withMeta.byteLength) as ArrayBuffer
  return new Blob([buffer], { type: 'image/png' })
}

/** Polymorphic 2x Retina Canvas renderer for both stack and single-plugin documents. */
export function renderShareCardDocument(
  canvas: HTMLCanvasElement,
  doc: ShareCardDocument,
  assets: ShareCardAssets = {},
): LogicalCardSize {
  return doc.mode === 'single'
    ? renderSpotlightShareCard(canvas, doc.plugin, doc.options, assets.singleIcon, assets.artwork)
    : renderStackShareCard(canvas, doc.plugins, doc.options, assets.icons, assets.artwork)
}

/** Polymorphic 2x Retina PNG exporter with embedded `iTXt` JSON metadata. */
export async function exportShareCardDocumentPngBlob(
  doc: ShareCardDocument,
  assets: Omit<ShareCardAssets, 'artwork'> = {},
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  const artwork = await loadShareCardArtwork(doc.options.theme)
  renderShareCardDocument(canvas, doc, { ...assets, artwork })
  return canvasToPngBlobWithIText(canvas, buildShareDocumentMetadata(doc))
}
