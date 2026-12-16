import type { WorkbenchDoc } from '../../shared/types'
import type { Lang } from '../i18n'
import { draftPreviewDocument } from './draftPreview'

/** Resolve legacy draft examples for display only. Never replace the user's original block or binding on save. */
export function datasetPresentation(doc: WorkbenchDoc, pageId: string, lang: Lang): WorkbenchDoc {
  const index = doc.pages.findIndex(page => page.id === pageId)
  const page = doc.pages[index]
  if (!page) return doc
  const pending = new Set(doc.dataSources.filter(source => source.classification === 'pending' && !source.rows.length).map(source => source.id))
  const legacy = page.blocks.filter(block => pending.has(block.binding.sourceId) && block.draftExample === undefined
    && (block.binding.pending || block.previewSample === 'component') && !block.binding.version && !block.binding.datasetId)
  if (!legacy.length) return doc
  const preview = draftPreviewDocument(doc, index, lang).doc
  const blocks = page.blocks.map((block, position) => {
    if (!legacy.includes(block)) return block
    const display = preview.pages[index].blocks[position]
    if (block.componentId !== display.componentId || display.binding.sourceId === block.binding.sourceId) return block
    const source = preview.dataSources.find(item => item.id === display.binding.sourceId)
    if (!source?.rows.length) return block
    return { ...block, props: display.props, draftExample: {
      rows: source.rows as Record<string, string | number | boolean | null>[], mapping: display.binding.mapping,
    } }
  })
  return { ...doc, pages: doc.pages.map(entry => entry === page ? { ...page, blocks } : entry) }
}
