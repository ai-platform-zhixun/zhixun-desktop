import type { ActiveFilterCondition } from '../registry/types'
/**
 * Block runtime: resolves a block's component definition, binds data through
 * the deterministic pipeline, and renders loading/empty/error states around
 * the component. Also hosts the shared compact-dark visual tokens used by the
 * workbench chrome.
 */

import { createContext, createElement, useContext, useMemo, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import type { Block, WorkbenchDoc } from '../../shared/types'
import { queryBlock } from '../../shared/datasetQuery'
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

export const InspectDataset = createContext<((blockId: string, category?: string) => void) | undefined>(undefined)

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
  const inspect = useContext(InspectDataset)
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
  const data = useMemo(() => prepareBlockData(definition, doc, block, filter), [definition, doc, block, filter])
  const config = useMemo(
    () => (definition === undefined ? {} : { ...(schemaMerge(definition.propsSchema, block.props) as Record<string, unknown>),
      ...(data.percent ? { percent: true } : {}) }),
    [definition, block.props, data.percent],
  )
  const style = useMemo(
    () => (definition === undefined ? {} : (schemaMerge(definition.styleSchema, block.style) as Record<string, unknown>)),
    [definition, block.style],
  )
  const emit = (type: VizEventType, payload: Record<string, unknown>): void => {
    if (inspect && type === 'click' && data.percent && !doc.interactions.some(link => link.enabled && link.source === block.id)) {
      inspect(block.id, typeof payload.category === 'string' ? payload.category : undefined)
    }
    if (type === 'selection' && (payload['category'] === null || typeof payload['category'] === 'string')) {
      filterStore.setSelection(block.id, payload['category'])
    }
    onEvent({ type, sourceId: block.id, payload })
  }
  const clearFilter = props.onClearFilter ?? (() => filterStore.clearBlock(block.id))
  const scope = filterStore.scopeOf(block.id)
  const visibleFilters = Object.keys(scope).length
    ? Object.fromEntries(Object.entries(filter).filter(([field]) => !Object.hasOwn(scope, field))) : filter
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
      {definition !== undefined && data.state !== 'ready' && (data.message
        ? <div role="status" style={{ padding: 12, color: THEME.textDim }}><span>{data.message}</span>{data.requirements}</div>
        : <EmptyData clearFilter={filterStore.selectionSources(block.id).length > 0 ? clearFilter : undefined} />
      )}
      {definition !== undefined && data.state === 'ready' && (
        <Measured definition={definition} data={data.value} config={config} style={style} width={size.width} height={size.height} emit={emit} filter={visibleFilters} activeFilters={activeFilters} selection={selection} clearFilter={clearFilter} />
      )}
      {(data.sample || data.warning) && <div role="status" style={{ position: 'absolute', top: 2, right: 4, pointerEvents: 'none',
        background: THEME.bg, color: data.warning ? THEME.warn : THEME.textDim, fontSize: 11, padding: '2px 4px' }}>
        {data.sample && <span>效果示意</span>} {data.warning}
      </div>}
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

type Prepared = {
  state: 'ready' | 'empty'
  value?: unknown
  message?: string
  requirements?: string
  percent?: boolean
  sample?: boolean
  warning?: string
}

function prepareBlockData(
  definition: ComponentDefinition<unknown> | undefined,
  doc: WorkbenchDoc,
  block: Block,
  filter: FilterState,
): Prepared {
  if (!definition) return { state: 'empty' }
  const result = queryBlock(doc, block, filter, { limit: 0 })
  const required = definition.fields.filter(role => role.required && !result.mapping[role.key]).map(role => role.label.zh)
  const sample = result.snapshot.status === 'sample' && !definition.dataOptional
  if (!definition.dataOptional && result.status !== 'ok') {
    return { state: 'empty', sample, message: result.status === 'empty' ? undefined : result.diagnostics.join('、'),
      requirements: result.status === 'pending' && required.length ? ' · 缺少' + required.join('、') : undefined }
  }
  const percent = result.snapshot.transforms.some(step => step.op === 'ratioOfSums' && step.as === result.mapping.value)
  const rows = percent && result.mapping.value ? result.rows.filter(row => row[result.mapping.value!] != null) : result.rows
  if (percent && !rows.length) return { state: 'empty', sample, message: result.diagnostics[0] }
  try {
    const prepared = definition.prepare({ rows, fields: result.fields, mapping: result.mapping }, block.props)
    return { state: 'ready', value: prepared, sample, percent, warning: result.status === 'ok' ? result.diagnostics[0] : undefined }
  } catch (error) {
    return { state: 'empty', sample, message: error instanceof Error ? error.message : String(error) }
  }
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
