/**
 * Workbench document renderer: draws one page as a responsive grid of blocks,
 * wires the interaction table through the filter store, and exposes the page
 * filter bar. Used both in preview and on the builder canvas.
 */

import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import type { Block, Page, WorkbenchDoc } from '../../shared/types'
import type { VizEvent, VizEventType } from '../../shared/events'
import { componentSizeLimits, sceneRects } from '../../shared/canvasGeometry'
import type { BlockPosition } from '../../shared/canvasGeometry'
import type { Lang } from '../i18n'
import { routeEvent, FilterStore } from './eventBus'
import { BlockFrame } from './BlockFrame'
import type { ActiveFilterCondition } from '../registry/types'
import type { BlockFrameProps } from './BlockFrame'
import { registry } from '../registry'
import { THEME } from '../registry/toolkit'
import { COMPACT_CSS, compactClass } from './compactStyle'
import { InfiniteCanvas, StaticCanvas, type CanvasHandle } from './infiniteCanvas'
import { INFINITE_CSS } from './infiniteStyle'

export interface WorkbenchPageProps {
  doc: WorkbenchDoc
  page: Page
  editing?: boolean
  selectedBlockId?: string
  selectedBlockIds?: readonly string[]
  onSelectBlock?: (blockId: string) => void
  onSelectBlocks?: (blockIds: readonly string[]) => void
  onNavigatePage?: (pageId: string) => void
  filterStore?: FilterStore
  infinite?: boolean
  lang?: Lang
  onBlockPositionsChange?: (positions: readonly BlockPosition[]) => void
  fixedFrame?: { width: number; height: number }
}

export function WorkbenchPage(props: WorkbenchPageProps): ReactElement {
  const { doc, page } = props
  const storeRef = useRef<FilterStore | undefined>(undefined)
  if (storeRef.current === undefined) storeRef.current = new FilterStore()
  const filterStore = props.filterStore ?? storeRef.current
  const initializedFilters = useRef(new WeakMap<FilterStore, Set<string>>())
  useLayoutEffect(() => {
    const pageTarget = `page:${page.id}`
    const initialized = initializedFilters.current.get(filterStore) ?? new Set<string>()
    initializedFilters.current.set(filterStore, initialized)
    const values = filterStore.of(pageTarget)
    const defaults = Object.fromEntries(page.filters.flatMap(filter => {
      const current = values[filter.field]
      const key = pageTarget + ':' + filter.id
      const useDefault = filter.required || !initialized.has(key)
      initialized.add(key)
      const fallback = useDefault && filter.defaultValue && filter.options.includes(filter.defaultValue)
        ? filter.defaultValue : filter.required ? filter.options[0] : undefined
      const value = typeof current === 'string' && filter.options.includes(current) ? current : fallback
      return value ? [[filter.field, value]] : []
    }))
    applyPageFilters(page, filterStore, defaults)
  }, [page, filterStore])
  const onNavigatePage = props.onNavigatePage
  const onEvent = useCallback((event: VizEvent) => {
    const result = routeEvent(event, doc.interactions)
    filterStore.apply(result)
    if (result.navigatePage !== undefined) onNavigatePage?.(result.navigatePage)
  }, [doc.interactions, filterStore, onNavigatePage])
  const clearLinked = (id: string): void => {
    const linked = filterStore.selectionSources(id)
    filterStore.clearBlock(id)
    for (const sourceId of linked) {
      if (filterStore.selectionOf(sourceId) === null) continue
      filterStore.setSelection(sourceId, null)
      for (const type of ['click', 'selection'] as const) {
        filterStore.apply(routeEvent({ type, sourceId, payload: { category: null, series: null, value: null } }, doc.interactions))
      }
    }
  }
  const getActiveFilters = (): ActiveFilterCondition[] => {
    const pageTarget = `page:${page.id}`
    const all = [pageTarget, ...page.blocks.map(block => block.id)]
    const conditions = filterStore.conditions(['*', ...all])
    const combined = new Map<string, { entry: (typeof conditions)[number]; targets: string[] }>()
    for (const entry of conditions) {
      const key = JSON.stringify([entry.origin, entry.field, entry.value])
      const existing = combined.get(key)
      if (existing) existing.targets.push(entry.target)
      else combined.set(key, { entry, targets: [entry.target] })
    }
    return [...combined].map(([key, { entry, targets }]) => {
      const targetNames = targets.map(id => page.blocks.find(block => block.id === id)?.title ?? id)
      const origin = entry.origin && page.blocks.find(block => block.id === entry.origin)
      const scope = targets.includes('*') || targets.includes(pageTarget) ? '本页' : targetNames.join('、')
      return { key, field: entry.field, value: entry.value, scope,
        source: origin ? origin.title ?? origin.id : '页面筛选',
        clear: () => filterStore.clearCondition(targets, entry.field, entry.origin) }
    })
  }
  const renderBlock = (block: Block, handle?: CanvasHandle) => (
    <BlockPanel
      doc={doc}
      block={block}
      filterStore={filterStore}
      onEvent={onEvent}
      editing={props.editing}
      selected={props.selectedBlockId === block.id || props.selectedBlockIds?.includes(block.id)}
      onSelect={props.onSelectBlock}
      onClearFilter={() => clearLinked(block.id)}
      getActiveFilters={block.componentId === 'ui.filter-status' ? getActiveFilters : undefined}
      handle={handle}
      inheritTheme
    />
  )
  const canvas = props.infinite || page.positioning === 'freeform'
  const blocksById = canvas ? new Map(page.blocks.map(block => [block.id, block])) : undefined
  const renderPositioned = (id: string, handle?: CanvasHandle) => {
    const block = blocksById?.get(id)
    return block && renderBlock(block, handle)
  }
  return (
    <div className={compactClass(doc.theme.mode)} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--zx-gap)', width: '100%',
      height: props.infinite ? '100%' : undefined, minHeight: props.infinite ? 0 : undefined, boxSizing: 'border-box',
      padding: (props.infinite || props.fixedFrame) && !page.filters.length ? 0 : 'var(--zx-gap)', borderRadius: props.infinite ? 0 : 10,
      background: props.infinite ? 'var(--vw-workarea, ' + THEME.bg + ')' : THEME.bg, container: 'zx-workbench / inline-size' }}>
      <style>{canvas ? COMPACT_CSS + INFINITE_CSS : COMPACT_CSS}</style>
      {page.filters.length > 0 && (
        <PageFilterBar page={page} filterStore={filterStore} />
      )}
      {props.infinite ? (
        <InfiniteCanvas key={page.id} rects={sceneRects(page)} lang={props.lang ?? 'zh'} render={renderPositioned}
          sizeLimits={id => { const block = blocksById?.get(id); return componentSizeLimits(block?.componentId ?? '', block?.props) }}
          selectedIds={props.selectedBlockIds ?? (props.selectedBlockId ? [props.selectedBlockId] : [])}
          isLocked={id => blocksById?.get(id)?.studioLocked === true}
          onSelect={props.onSelectBlock} onSelectMany={props.onSelectBlocks} onCommit={props.editing ? props.onBlockPositionsChange : undefined} />
      ) : page.positioning === 'freeform' ? (
        <StaticCanvas rects={sceneRects(page)} render={renderPositioned} fixedFrame={props.fixedFrame} />
      ) : (
        <div className="zx-panel-grid" data-layout={page.layout}>
          {page.blocks.map(block => (
            <div key={block.id} className="zx-panel-slot"
              style={{ '--zx-columns': Math.max(1, Math.min(12, block.w)), '--zx-rows': Math.max(3, Math.min(24, block.h)),
                maxWidth: componentSizeLimits(block.componentId, block.props).maxWidth } as CSSProperties}>
              {renderBlock(block)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function BlockPanel({ handle, ...props }: Omit<BlockFrameProps, 'definition'> & { handle?: CanvasHandle }): ReactElement {
  const definition = registry.get(props.block.componentId)
  const kind = definition?.kind ?? props.block.componentId.split('.')[0] ?? ''
  const title = props.block.title || definition?.name.zh || '未命名组件'
  const id = props.block.id
  const store = props.filterStore
  const path = useSyncExternalStore(
    listener => store.subscribe(listener),
    () => store.of(id)['__drilldown'],
    () => store.of(id)['__drilldown'],
  )
  const current = Array.isArray(path) ? String(path.at(-1) ?? '') : ''
  const heading = <>
    <PanelIcon kind={kind} donut={props.block.componentId === 'dsh-context.donut'} />
    <span className="zx-panel-title" title={title}>{title}</span>
  </>
  return (
    <section className="zx-panel" data-selected={props.selected === true} aria-label={title}>
      <div className="zx-panel-heading" data-canvas-handle={handle ? '' : undefined} onPointerDown={handle?.onPointerDown}>
        {handle ? (
          <button type="button" className="zx-infinite-grip" data-canvas-grip=""
            aria-label={`${handle.label} · ${title}`} onKeyDown={handle.onKeyDown} onClick={() => props.onSelect?.(id)}>
            {heading}
          </button>
        ) : heading}
        {current !== '' && (
          <button type="button" className="zx-compact-control" style={{ marginLeft: 'auto', flex: 'none' }} title={current} onClick={() => store.back(id)}>
            返回上层
          </button>
        )}
      </div>
      <div className="zx-panel-body">
        <BlockFrame {...props} definition={definition} />
      </div>
    </section>
  )
}

function PanelIcon({ kind, donut }: { kind: string; donut: boolean }): ReactElement {
  const shape = donut ? 'M6 1.5a4.5 4.5 0 1 0 4.5 4.5M7.5 1.5A3 3 0 0 1 10.5 4.5h-3z'
    : kind === 'chart' ? 'M2 10h8M3 8V5m3 3V2m3 6V4'
      : kind === 'process' ? 'M2 7h3V3h5M8 1l2 2-2 2' : 'M2 2.5h8v7H2zM2 5h8m-6 2h4'
  return (
    <svg aria-hidden="true" width={12} height={12} viewBox="0 0 12 12" style={{ flex: 'none', color: THEME.text }}>
      <path d={shape} fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinejoin="round" />
    </svg>
  )
}

function applyPageFilters(page: Page, filterStore: FilterStore, values: Record<string, string>): void {
  const pageTarget = `page:${page.id}`
  const targets = [pageTarget, ...page.blocks.map(block => block.id)]
  const required = new Set(page.filters.filter(filter => filter.required).map(filter => filter.field))
  const scope = Object.fromEntries([...required].flatMap(field => {
    const value = values[field] ?? filterStore.scopeOf(pageTarget)[field]
    return typeof value === 'string' && value ? [[field, value]] : []
  }))
  for (const id of targets) filterStore.setScope(id, scope)
  const ordinary = Object.fromEntries(Object.entries(values).filter(([field]) => !required.has(field)))
  if (Object.keys(ordinary).length) {
    filterStore.apply({ filters: Object.fromEntries(targets.map(id => [id, ordinary])), refresh: [], drilldowns: {} })
  }
}

function PageFilterBar({ page, filterStore }: { page: Page; filterStore: FilterStore }): ReactElement {
  const pageFilterId = `page:${page.id}`
  const values = useSyncExternalStore(
    listener => filterStore.subscribe(listener),
    () => filterStore.of(pageFilterId),
    () => filterStore.of(pageFilterId),
  )
  return (
    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center', padding: 'var(--zx-inset)', border: `1px solid ${THEME.cardBorder}`, borderRadius: 10, background: THEME.card }}>
      {page.filters.map(filter => (
        <label key={filter.id} style={{ display: 'flex', gap: 6, alignItems: 'center', color: THEME.text, fontSize: 12 }}>
          {filter.label}
          <select className="zx-compact-control" style={{ height: 28, boxSizing: 'border-box' }}
            value={String(values[filter.field] ?? '')} onChange={event => applyPageFilters(page, filterStore, { [filter.field]: event.target.value })}>
            {!filter.required && <option value="">全部</option>}
            {filter.options.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
      ))}
    </div>
  )
}

/** Interaction wiring helper used by the builder's interaction panel. */
export function defaultInteraction(source: Block, target: Block, event: VizEventType): {
  id: string
  source: string
  event: VizEventType
  target: string
  enabled: boolean
  action: { kind: 'filter'; field: string; valueFrom: string }
} {
  return {
    id: `${source.id}-${target.id}-${event}`,
    source: source.id,
    event,
    target: target.id,
    enabled: true,
    action: { kind: 'filter', field: 'category', valueFrom: 'category' },
  }
}
