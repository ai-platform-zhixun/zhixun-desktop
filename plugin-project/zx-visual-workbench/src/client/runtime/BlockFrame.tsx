import type { ActiveFilterCondition } from '../registry/types'
/**
 * Block runtime: resolves a block's component definition, binds data through
 * the deterministic pipeline, and renders loading/empty/error states around
 * the component. Also hosts the shared compact-dark visual tokens used by the
 * workbench chrome.
 */

import { createElement, useMemo, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { Block, DataSource, WorkbenchDoc } from '../../shared/types'
import { bindRows } from '../../shared/transforms'
import type { FilterState, VizEvent, VizEventType } from '../../shared/events'
import type { ComponentDefinition } from '../registry/types'
import { schemaDefault, schemaMerge } from '../../shared/schema'
import { useElementSize } from './useElementSize'
import type { FilterStore } from './eventBus'
import { THEME } from '../registry/toolkit'
import { COMPACT_CSS, compactClass } from './compactStyle'

/** Compact dark palette tokens matched to the catalog reference design. */
export const VW = {
  canvas: '#19191a',
  surface: '#232324',
  tile: '#2b2b2d',
  tileHover: '#34343a',
  tileActive: '#3a3a41',
  border: '#414144',
  borderHover: '#5c5c62',
  track: '#404043',
  ink: '#f4f4f5',
  muted: '#cecfd3',
  dim: '#94a3b8',
  green: '#00c653',
  blue: '#2879ef',
  blueHover: '#3d8bf5',
  blueActive: '#2269d6',
  amber: '#ff9d00',
  teal: '#00b6a5',
  purple: '#8a4cf0',
  pink: '#ed3a98',
  orange: '#f86b12',
  trend: '#8dbdff',
  /** Selection halo around a selected canvas block. */
  glow: '0 0 0 3px rgba(40, 121, 239, 0.18)',
} as const

/** Series dot color of a block shell: component kind maps to its accent. */
export function kindColor(kind: string): string {
  switch (kind) {
    case 'chart':
      return VW.blue
    case 'ui':
      return VW.teal
    case 'process':
      return VW.amber
    case 'widget':
      return VW.purple
    default:
      return VW.dim
  }
}

export interface BlockFrameProps {
  doc: WorkbenchDoc
  block: Block
  definition: ComponentDefinition<unknown> | undefined
  filterStore: FilterStore
  onEvent: (event: VizEvent) => void
  editing?: boolean
  selected?: boolean
  onSelect?: (blockId: string) => void
  onClearFilter?: () => void
  getActiveFilters?: () => ActiveFilterCondition[]
  inheritTheme?: boolean
}

export function BlockFrame(props: BlockFrameProps): ReactElement {
  const { doc, block, definition, filterStore, onEvent } = props
  const [ref, size] = useElementSize()
  const filter = useSyncExternalStore(
    listener => filterStore.subscribe(() => listener()),
    () => filterStore.of(block.id),
    () => filterStore.of(block.id),
  )
  const selection = useSyncExternalStore(
    listener => filterStore.subscribe(() => listener()),
    () => filterStore.selectionOf(block.id),
    () => filterStore.selectionOf(block.id),
  )
  const filterRevision = useSyncExternalStore(
    listener => props.getActiveFilters ? filterStore.subscribe(listener) : () => {},
    () => props.getActiveFilters ? filterStore.version() : 0,
    () => 0,
  )
  const activeFilters = useMemo(() => props.getActiveFilters?.(), [props.getActiveFilters, filterRevision])
  const source = doc.dataSources.find(entry => entry.id === block.binding.sourceId)
  const data = useMemo(() => prepareBlockData(definition, source, block, filter), [definition, source, block, filter])
  const config = useMemo(
    () => (definition === undefined ? {} : (schemaMerge(definition.propsSchema, block.props) as Record<string, unknown>)),
    [definition, block.props],
  )
  const style = useMemo(
    () => (definition === undefined ? {} : (schemaMerge(definition.styleSchema, block.style) as Record<string, unknown>)),
    [definition, block.style],
  )
  const emit = (type: VizEventType, payload: Record<string, unknown>): void => {
    if (type === 'selection' && (payload['category'] === null || typeof payload['category'] === 'string')) {
      filterStore.setSelection(block.id, payload['category'])
    }
    onEvent({ type, sourceId: block.id, payload })
  }
  const clearFilter = props.onClearFilter ?? (() => filterStore.clearBlock(block.id))
  return (
    <div
      ref={ref}
      className={props.inheritTheme ? undefined : compactClass(doc.theme.mode)}
      onMouseDown={() => props.onSelect?.(block.id)}
      style={{
        position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden',
        cursor: props.editing === true ? 'pointer' : undefined,
      }}
    >
      {!props.inheritTheme && <style>{COMPACT_CSS}</style>}
      {definition === undefined && (
        <MissingComponent componentId={block.componentId} />
      )}
      {definition !== undefined && data.state !== 'ready' && (
        source?.classification === 'pending' || block.binding.pending
          ? <div role="status" style={{ padding: 12, color: THEME.textDim }}>待绑定数据</div>
          : <EmptyData clearFilter={data.state === 'empty' && filterStore.selectionSources(block.id).length > 0 ? clearFilter : undefined} />
      )}
      {definition !== undefined && data.state === 'ready' && (
        <Measured definition={definition} data={data.value} config={config} style={style} width={size.width} height={size.height} emit={emit} filter={filter} activeFilters={activeFilters} selection={selection} clearFilter={clearFilter} />
      )}
    </div>
  )
}

function Measured(props: {
  definition: ComponentDefinition<unknown>
  data: unknown
  config: Record<string, unknown>
  style: Record<string, unknown>
  width: number
  height: number
  emit: (type: VizEventType, payload: Record<string, unknown>) => void
  filter: FilterState
  activeFilters?: readonly ActiveFilterCondition[]
  selection: string | null
  clearFilter: () => void
}): ReactElement | null {
  if (props.width === 0 || props.height === 0) return null
  try {
    return createElement(props.definition.render, {
      data: props.data,
      config: props.config,
      style: props.style,
      width: props.width,
      height: props.height,
      emit: props.emit,
      filter: props.filter,
      activeFilters: props.activeFilters,
      selection: props.selection,
      clearFilter: props.clearFilter,
    })
  } catch (error) {
    return <RenderFailure message={error instanceof Error ? error.message : String(error)} />
  }
}

type Prepared = { state: 'ready'; value: unknown } | { state: 'empty' } | { state: 'missing-source'; name: string }

function prepareBlockData(
  definition: ComponentDefinition<unknown> | undefined,
  source: DataSource | undefined,
  block: Block,
  filter: FilterState,
): Prepared {
  if (definition === undefined) return { state: 'empty' }
  if (block.binding.pending && !definition.dataOptional) return { state: 'empty' }
  if (source === undefined && !definition.dataOptional) return { state: 'missing-source', name: block.binding.sourceId }
  const rows = source?.rows ?? []
  if (rows.length === 0 && !definition.dataOptional) return { state: 'empty' }
  const fields = new Set(rows.flatMap(row => Object.keys(row)))
  const transformed = new Set(block.binding.transforms.flatMap(step => 'as' in step ? [step.as] : []))
  const known = (key: string): boolean => fields.has(key) || transformed.has(key)
  const rowFilters: FilterState = {}
  for (const [key, value] of Object.entries(filter)) {
    if (key.startsWith('__')) continue
    const field = known(key) ? key : block.binding.mapping[key]
    if (field !== undefined && known(field)) rowFilters[field] = value
  }
  const stack = filter['__drilldown']
  const level = Array.isArray(stack) ? stack.at(-1) : undefined
  const timeField = block.binding.mapping.time ?? block.binding.mapping.category
  if (typeof level === 'string' && timeField !== undefined && known(timeField) && definition.id !== 'ui.drill-down') {
    rowFilters[timeField] = level
  }
  const bound = bindRows(rows, block.binding.mapping, block.binding.transforms, rowFilters)
  if (bound.rows.length === 0 && !definition.dataOptional) return { state: 'empty' }
  return { state: 'ready', value: definition.prepare(bound, block.props) }
}

function MissingComponent({ componentId }: { componentId: string }): ReactElement {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', justifyContent: 'center', height: '100%', padding: 8 }}>
      <span style={{ color: THEME.warn, fontSize: 11.5 }}>未找到组件</span>
      <code style={{ color: THEME.textDim, fontSize: 11, maxWidth: '100%', overflowWrap: 'anywhere' }}>{componentId}</code>
    </div>
  )
}

function EmptyData({ clearFilter }: { clearFilter?: () => void }): ReactElement {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', justifyContent: 'center', height: '100%', color: THEME.text, fontSize: 12 }}>
      <svg width={36} height={36} viewBox="0 0 36 36" aria-hidden>
        <rect x={6} y={10} width={24} height={18} rx={3} fill="none" stroke={THEME.cardBorder} strokeWidth={2} />
        <path d="M6 16h24" stroke={THEME.cardBorder} strokeWidth={2} />
      </svg>
      <span>暂无数据</span>
      {clearFilter !== undefined && <button type="button" className="zx-compact-control" onClick={clearFilter}>清除筛选</button>}
    </div>
  )
}

function RenderFailure({ message }: { message: string }): ReactElement {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', justifyContent: 'center', height: '100%', padding: 12 }}>
      <span style={{ color: THEME.warn, fontSize: 11.5 }}>组件渲染失败</span>
      <code style={{ color: THEME.text, fontSize: 11, maxWidth: '100%', overflowWrap: 'anywhere' }}>{message}</code>
    </div>
  )
}

/** Returns the default props object of a definition for a fresh block. */
export function defaultPropsOf(definition: ComponentDefinition<unknown>): Record<string, unknown> {
  return (schemaDefault(definition.propsSchema) ?? {}) as Record<string, unknown>
}

/** Returns the default style object of a definition for a fresh block. */
export function defaultStyleOf(definition: ComponentDefinition<unknown>): Record<string, unknown> {
  return (schemaDefault(definition.styleSchema) ?? {}) as Record<string, unknown>
}
