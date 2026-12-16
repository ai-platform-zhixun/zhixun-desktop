import type { Block, DataBinding, DataSource, Page, PageFilter, WorkbenchDoc } from './types'
import type { Interaction } from './events'
import { appendOrigin, canvasBounds, sceneRects } from './canvasGeometry.ts'
import { getDraftComponentGuidance } from './draftComponentGuidance.ts'
import { datasetVersion } from './datasetSnapshot.ts'

export type TemplateScope = 'group' | 'workbench'

type EditResult = { doc: WorkbenchDoc; block: Block }

function documentIds(doc: WorkbenchDoc): string[] {
  return [
    ...doc.dataSources.map(source => source.id),
    ...doc.pages.flatMap(page => [page.id, ...page.blocks.map(block => block.id), ...page.filters.map(filter => filter.id)]),
    ...doc.interactions.map(link => link.id),
  ]
}

function allocateIds(...docs: WorkbenchDoc[]): (kind: string) => string {
  const occupied = new Set(docs.flatMap(documentIds))
  return kind => {
    let id: string
    do { id = `${kind}-${crypto.randomUUID()}` } while (occupied.has(id))
    occupied.add(id)
    return id
  }
}

function replacePage(doc: WorkbenchDoc, page: Page): WorkbenchDoc {
  return { ...doc, pages: doc.pages.map(entry => entry.id === page.id ? page : entry) }
}

function sourceFields(source: DataSource): Set<string> {
  const fields = new Set(source.fields)
  for (const row of source.rows) for (const field of Object.keys(row)) fields.add(field)
  return fields
}

function inputFields({ mapping, transforms }: DataBinding): Set<string> {
  const fields = new Set<string>()
  const produced = new Set<string>()
  const add = (field: string) => { if (!produced.has(field)) fields.add(field) }
  for (const transform of transforms) {
    if (transform.op === 'aggregate') {
      if (transform.groupField) add(transform.groupField)
      add(transform.valueField)
      if (transform.as) produced.add(transform.as)
    } else if (transform.op === 'ratioOfSums') {
      if (transform.groupField) add(transform.groupField)
      add(transform.numerator)
      add(transform.denominator)
      produced.add(transform.as)
    } else if ('field' in transform) {
      add(transform.field)
      if ('as' in transform) produced.add(transform.as)
    }
  }
  for (const field of Object.values(mapping)) if (field) add(field)
  return fields
}

function matchingSource(sources: DataSource[], fields: Set<string>, preferredId: string): DataSource | undefined {
  const candidates = sources.filter(source => {
    if (source.rows.length === 0 || source.dataset?.status === 'unreadable' || source.dataset?.status === 'pending') return false
    if (fields.size === 0) return source.id === preferredId
    const available = sourceFields(source)
    return [...fields].every(field => available.has(field)
      || field.split(',').every(part => available.has(part.trim())))
  })
  return candidates.find(source => source.id === preferredId && source.classification !== 'sample')
    ?? candidates.find(source => source.classification !== 'sample')
    ?? candidates.find(source => source.id === preferredId)
    ?? candidates[0]
}

export function insertComponent(
  doc: WorkbenchDoc,
  pageId: string,
  component: { id: string; kind: string; version: string },
  sample: Pick<DataSource, 'rows'> & { mapping: DataBinding['mapping'] },
  { sampleName, title, props, style = {}, transforms = [], preferredSourceId }: {
    sampleName: string
    title: string
    props: Block['props']
    style?: Block['style']
    transforms?: DataBinding['transforms']
    preferredSourceId?: string
  },
): EditResult {
  const page = doc.pages.find(entry => entry.id === pageId)
  if (page === undefined) throw new Error('Unknown workbench page')
  const allocate = allocateIds(doc)
  const sampleId = `sample-${component.id}`
  const binding = { sourceId: sampleId, mapping: sample.mapping, transforms }
  const available = doc.dataSources.filter(source => source.classification !== 'sample' || source.id === sampleId)
  const fields = inputFields(binding)
  const preferred = doc.dataSources.find(source => source.id === preferredSourceId && source.dataset?.status === 'sample')
  const matched = (preferred && matchingSource([preferred], fields, preferred.id)) ??
    matchingSource(available, fields, preferredSourceId ?? sampleId)
  const sourceId = matched?.id ?? (doc.dataSources.some(source => source.id === sampleId) ? allocate('sample') : sampleId)
  const dataSources = matched ? doc.dataSources
    : [...doc.dataSources, { id: sourceId, name: sampleName, kind: 'inline' as const, rows: sample.rows, classification: 'sample' }]
  const position = page.positioning === 'freeform' ? appendOrigin(sceneRects(page)) : { x: 0, y: 0 }
  const { preferredColumns, preferredRows } = getDraftComponentGuidance(component.id, props).geometry
  const block: Block = {
    id: allocate('block'), componentId: component.id, title,
    ...position, w: preferredColumns, h: preferredRows,
    props, style, binding: { ...binding, sourceId, ...(matched?.dataset
      ? { datasetId: matched.dataset.datasetId, version: matched.dataset.version } : {}) },
  }
  return {
    block,
    doc: {
      ...replacePage(doc, { ...page, blocks: [...page.blocks, block] }),
      dataSources,
      dependencies: { ...doc.dependencies, [component.id]: component.version },
    },
  }
}

export function moveBlock(doc: WorkbenchDoc, pageId: string, blockId: string, offset: -1 | 1): WorkbenchDoc {
  const page = doc.pages.find(entry => entry.id === pageId)
  if (page === undefined) return doc
  const index = page.blocks.findIndex(block => block.id === blockId)
  const adjacent = index + offset
  if (index === -1 || adjacent < 0 || adjacent >= page.blocks.length) return doc
  const blocks = [...page.blocks]
  blocks[index] = page.blocks[adjacent]
  blocks[adjacent] = page.blocks[index]
  return replacePage(doc, { ...page, blocks })
}

export function duplicateBlock(doc: WorkbenchDoc, pageId: string, blockId: string): EditResult | undefined {
  const page = doc.pages.find(entry => entry.id === pageId)
  const index = page?.blocks.findIndex(block => block.id === blockId) ?? -1
  if (page === undefined || index === -1) return undefined
  const source = structuredClone(page.blocks[index])
  const move = page.positioning === 'freeform' ? appendOrigin(sceneRects(page)) : { x: source.x, y: source.y }
  const block = { ...source, ...move, id: allocateIds(doc)('block') }
  const blocks = [...page.blocks]
  blocks.splice(index + 1, 0, block)
  return { doc: replacePage(doc, { ...page, blocks }), block }
}

export function removeBlock(doc: WorkbenchDoc, pageId: string, blockId: string): WorkbenchDoc {
  const page = doc.pages.find(entry => entry.id === pageId)
  if (!page?.blocks.some(block => block.id === blockId)) return doc
  return {
    ...replacePage(doc, { ...page, blocks: page.blocks.filter(block => block.id !== blockId) }),
    interactions: doc.interactions.filter(link => link.source !== blockId && link.target !== blockId),
  }
}

export function pageTemplate(doc: WorkbenchDoc, pageId: string): WorkbenchDoc {
  const page = doc.pages.find(entry => entry.id === pageId)
  if (page === undefined) throw new Error('Unknown workbench page')
  const blocks = new Set(page.blocks.map(block => block.id))
  const sources = new Set(page.blocks.map(block => block.binding.sourceId))
  const components = new Set(page.blocks.map(block => block.componentId))
  return {
    ...doc, name: page.name, pages: [page],
    dataSources: doc.dataSources.filter(source => sources.has(source.id)),
    interactions: doc.interactions.filter(link => blocks.has(link.source) && (blocks.has(link.target) || link.target === '*')),
    dependencies: Object.fromEntries(Object.entries(doc.dependencies).filter(([id]) => components.has(id))),
  }
}

function filterWithSources(filter: PageFilter, sources: DataSource[]): PageFilter {
  const values = sources.flatMap(source => source.rows.map(row => row[filter.field]))
    .filter(value => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
  const options = values.length > 0 ? [...new Set(values.map(String))] : filter.options
  return {
    ...filter, options,
    defaultValue: filter.defaultValue !== undefined && options.includes(filter.defaultValue) ? filter.defaultValue : undefined,
  }
}

export function replaceSourceRows(doc: WorkbenchDoc, sourceId: string, json: string): WorkbenchDoc {
  const rows: unknown = JSON.parse(json)
  if (!Array.isArray(rows) || rows.some(row => typeof row !== 'object' || row === null || Array.isArray(row))) {
    throw new Error('Expected a JSON array of rows')
  }
  const source = doc.dataSources.find(entry => entry.id === sourceId)
  if (source === undefined || source.kind !== 'inline') throw new Error('Expected an inline data source')
  const fields = [...sourceFields({ ...source, rows, fields: [] })]
  const version = datasetVersion({ fields, rows })
  const dataSources = doc.dataSources.map(entry => entry.id === sourceId
    ? { ...source, rows, fields, provenance: undefined, classification: 'internal', updatedAt: new Date().toISOString(),
        ...(source.dataset ? { dataset: { ...source.dataset, version, status: 'ready' as const } } : {}) }
    : entry)
  const pages = doc.pages.map(page => {
    const ids = new Set(page.blocks.map(block => block.binding.sourceId))
    if (!ids.has(sourceId)) return page
    const sources = dataSources.filter(entry => ids.has(entry.id))
    return { ...page, filters: page.filters.map(filter => filterWithSources(filter, sources)),
      blocks: page.blocks.map(block => block.binding.sourceId === sourceId && block.binding.version
        ? { ...block, binding: { ...block.binding, version } } : block) }
  })
  return { ...doc, dataSources, pages }
}

function mergeTemplatePage(page: Page, imported: Page): Page {
  const merged = { ...page, layout: imported.layout, filters: [...page.filters, ...imported.filters] }
  if (page.positioning !== 'freeform' && imported.positioning !== 'freeform') {
    return { ...merged, blocks: [...page.blocks, ...imported.blocks] }
  }
  if (page.blocks.length === 0 && imported.positioning === 'freeform') {
    return { ...merged, positioning: 'freeform', blocks: imported.blocks }
  }
  const before = sceneRects(page)
  const incoming = sceneRects(imported)
  const offset = appendOrigin(before)
  const bounds = canvasBounds(incoming)
  const existing = page.blocks.map((block, index) => ({ ...block, x: before[index].x, y: before[index].y }))
  const added = imported.blocks.map((block, index) => ({
    ...block, x: incoming[index].x - bounds.x + offset.x, y: incoming[index].y - bounds.y + offset.y,
  }))
  return { ...merged, positioning: 'freeform', blocks: [...existing, ...added] }
}

export function applyTemplate(doc: WorkbenchDoc, template: WorkbenchDoc, scope: TemplateScope, pageId: string): WorkbenchDoc {
  const allocate = allocateIds(doc, template)
  const dataSources = [...doc.dataSources]
  const ids = new Map<string, string>()
  const bindings = new Map<string, Set<string>>()
  for (const page of template.pages) {
    for (const block of page.blocks) {
      const fields = bindings.get(block.binding.sourceId) ?? new Set<string>()
      for (const field of inputFields(block.binding)) fields.add(field)
      bindings.set(block.binding.sourceId, fields)
    }
  }
  const sourceIds = new Map<string, string>()
  for (const source of template.dataSources) {
    const snapshot = source.dataset
    const match = snapshot ? dataSources.find(candidate => candidate.dataset?.datasetId === snapshot.datasetId &&
      candidate.dataset.version === snapshot.version) : matchingSource(doc.dataSources, bindings.get(source.id) ?? new Set(), source.id)
    const id = match?.id ?? allocate('source')
    if (match === undefined) dataSources.push({ ...structuredClone(source), id })
    sourceIds.set(source.id, id)
  }
  const target = scope === 'group'
    ? doc.pages.find(page => page.id === pageId && (page.blocks.length === 0 || page.layout === template.pages[0]?.layout))
    : undefined
  const imported = template.pages.map((page, index) => {
    const id = index === 0 && target ? target.id : allocate('page')
    ids.set(page.id, id)
    const blocks = page.blocks.map(block => {
      const id = allocate('block')
      ids.set(block.id, id)
      const sourceId = sourceIds.get(block.binding.sourceId) ?? block.binding.sourceId
      return { ...structuredClone(block), id, binding: { ...structuredClone(block.binding), sourceId } }
    })
    const usedSources = new Set(blocks.map(block => block.binding.sourceId))
    const sources = dataSources.filter(source => usedSources.has(source.id))
    return { ...page, id, blocks, filters: page.filters.map(filter => ({ ...filterWithSources(filter, sources), id: allocate('filter') })) }
  })
  const links = template.interactions.flatMap((link): Interaction[] => {
    const source = ids.get(link.source)
    const targetId = link.target === '*' ? '*' : ids.get(link.target)
    return source && targetId ? [{ ...link, id: allocate('link'), source, target: targetId }] : []
  })
  const pages = target === undefined || imported.length === 0
    ? [...doc.pages, ...imported]
    : [
        ...doc.pages.map(page => page.id === target.id ? mergeTemplatePage(page, imported[0]) : page),
        ...imported.slice(1),
      ]
  return { ...doc, pages, dataSources, interactions: [...doc.interactions, ...links], dependencies: { ...template.dependencies, ...doc.dependencies } }
}
