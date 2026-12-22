/**
 * Workbench event bus: routes component events through the interaction table
 * to target blocks and the page filter bar. Pure routing logic is separated
 * from React state so it can be unit-tested.
 */

import type { FilterState, Interaction, VizEvent } from '../../shared/events'
import { isRecord } from '../../shared/schema'

export interface EventRouteResult {
  /** Filter states per target block id (`'*'` keys merge into every block). */
  filters: Record<string, FilterState>
  /** Block ids that should refresh (action kind `refresh`). */
  refresh: string[]
  /** Requested navigation target page id, if any. */
  navigatePage?: string
  /** Drilldown stacks per block id. */
  drilldowns: Record<string, string[]>
  /** Source of an explicit selection that may be cleared from a linked block. */
  selectionSource?: string
  /** Hover patches temporarily override durable filters. */
  transient?: true
}

const EMPTY: EventRouteResult = { filters: {}, refresh: [], drilldowns: {} }

/** Resolves one event against the interaction table into per-block state changes. */
export function routeEvent(event: VizEvent, interactions: Interaction[]): EventRouteResult {
  const result: EventRouteResult = { filters: {}, refresh: [], drilldowns: {},
    selectionSource: event.type === 'hover' ? undefined : event.sourceId,
    transient: event.type === 'hover' ? true : undefined,
  }
  let matched = false
  for (const link of interactions) {
    if (!link.enabled) continue
    if (link.source !== event.sourceId && link.source !== '*') continue
    if (link.event !== event.type) continue
    matched = true
    const action = link.action
    switch (action.kind) {
      case 'filter': {
        const value = event.payload['selected'] === false ? null : readValue(event.payload, action.valueFrom)
        result.filters[link.target] = { ...result.filters[link.target], [action.field]: value }
        break
      }
      case 'selection': {
        const value = event.payload['selected'] === false ? null : readValue(event.payload, action.valueFrom)
        const field = event.type === 'hover' ? '__hoverSelection' : '__selection'
        result.filters[link.target] = { ...result.filters[link.target], [field]: value }
        break
      }
      case 'drilldown': {
        if (event.payload['selected'] === false) break
        const value = readValue(event.payload, action.dimensionFrom)
        if (typeof value === 'number' || (typeof value === 'string' && value !== '')) {
          const stack = result.drilldowns[link.target] ?? []
          stack.push(String(value))
          result.drilldowns[link.target] = stack
        }
        break
      }
      case 'refresh':
        result.refresh.push(link.target)
        break
      case 'navigate': {
        if (event.payload['selected'] === false) break
        const value = readValue(event.payload, action.pageFrom)
        if (typeof value === 'string' && value !== '') result.navigatePage = value
        break
      }
    }
  }
  return matched ? result : EMPTY
}

function readValue(payload: Record<string, unknown>, path: string): unknown {
  if (path === '') return undefined
  let current: unknown = payload
  for (const key of path.split('.')) {
    if (!isRecord(current)) return undefined
    current = current[key]
  }
  return current
}

export type BlockFilterListener = (blockId: string, filter: FilterState) => void

/**
 * Mutable filter store for one page: merges routed filters per block and
 * notifies subscribers. A block filter entry of `''` removes that key.
 */
export class FilterStore {
  private revision = 0
  private readonly states = new Map<string, FilterState>()
  private readonly scopes = new Map<string, FilterState>()
  private readonly transient = new Map<string, FilterState>()
  private readonly snapshots = new Map<string, FilterState>()
  private readonly listeners = new Set<BlockFilterListener>()
  private readonly selections = new Map<string, string>()
  private readonly selectionOrigins = new Map<string, Map<string, string>>()

  apply(result: EventRouteResult): void {
    const changed = new Set<string>()
    const states = result.transient ? this.transient : this.states
    for (const [target, patch] of Object.entries(result.filters)) {
      const current = { ...states.get(target) }
      const origins = this.selectionOrigins.get(target) ?? new Map<string, string>()
      for (const [key, value] of Object.entries(patch)) {
        if (value === '' || value === undefined || value === null) delete current[key]
        else current[key] = value
        if (result.selectionSource !== undefined && value !== '' && value !== undefined && value !== null) {
          origins.set(key, result.selectionSource)
        } else if (!result.transient) {
          origins.delete(key)
        }
      }
      this.selectionOrigins.set(target, origins)
      states.set(target, current)
      changed.add(target)
    }
    for (const [id, path] of Object.entries(result.drilldowns)) {
      const current = this.states.get(id) ?? {}
      const stack = Array.isArray(current['__drilldown']) ? [...current['__drilldown']] : []
      for (const entry of path) if (stack.at(-1) !== entry) stack.push(entry)
      this.states.set(id, { ...current, __drilldown: stack })
      changed.add(id)
    }
    for (const id of result.refresh) changed.add(id)
    for (const id of changed) this.notify(id)
  }

  scopeOf(blockId: string): FilterState {
    return this.scopes.get(blockId) ?? EMPTY_FILTER
  }

  setScope(blockId: string, scope: FilterState): void {
    const current = this.scopeOf(blockId)
    const entries = Object.entries(scope)
    if (entries.length === Object.keys(current).length && entries.every(([field, value]) => current[field] === value)) return
    if (entries.length) this.scopes.set(blockId, scope)
    else this.scopes.delete(blockId)
    this.notify(blockId)
  }

  of(blockId: string): FilterState {
    const cached = this.snapshots.get(blockId)
    if (cached !== undefined) return cached
    const merged = { ...this.states.get('*'), ...this.states.get(blockId), ...this.transient.get('*'), ...this.transient.get(blockId),
      ...this.scopeOf(blockId) }
    const snapshot = Object.keys(merged).length === 0 ? EMPTY_FILTER : merged
    this.snapshots.set(blockId, snapshot)
    return snapshot
  }

  version(): number {
    return this.revision
  }

  conditions(targets: readonly string[]): { target: string; field: string; value: unknown; origin?: string }[] {
    return targets.flatMap(target => Object.entries(this.states.get(target) ?? {})
      .filter(([field]) => !field.startsWith('__'))
      .map(([field, value]) => ({ target, field, value, origin: this.selectionOrigins.get(target)?.get(field) })))
  }

  clearCondition(targets: readonly string[], field: string, origin?: string): void {
    for (const target of targets) {
      const current = this.states.get(target)
      if (!current || !Object.hasOwn(current, field) || this.selectionOrigins.get(target)?.get(field) !== origin) continue
      const { [field]: _, ...remaining } = current
      this.states.set(target, remaining)
      this.selectionOrigins.get(target)?.delete(field)
      this.notify(target)
    }
    if (origin && ![...this.selectionOrigins.values()].some(sources => [...sources.values()].includes(origin))) this.setSelection(origin, null)
  }

  clearBlock(blockId: string): void {
    this.states.delete(blockId)
    this.transient.delete(blockId)
    this.selectionOrigins.delete(blockId)
    this.notify(blockId)
  }

  selectionSources(blockId: string): string[] {
    return [...new Set(this.selectionOrigins.get(blockId)?.values())]
  }

  selectionOf(blockId: string): string | null {
    return this.selections.get(blockId) ?? null
  }

  setSelection(blockId: string, value: string | null): void {
    if (this.selectionOf(blockId) === value) return
    if (value === null) this.selections.delete(blockId)
    else this.selections.set(blockId, value)
    this.notify(blockId)
  }

  back(blockId: string): void {
    const current = { ...this.states.get(blockId) }
    const stack = current['__drilldown']
    if (!Array.isArray(stack) || stack.length === 0) return
    if (stack.length === 1) delete current['__drilldown']
    else current['__drilldown'] = stack.slice(0, -1)
    this.states.set(blockId, current)
    this.notify(blockId)
  }

  clearAll(): void {
    this.states.clear()
    this.transient.clear()
    this.selections.clear()
    this.selectionOrigins.clear()
    this.notify('*')
  }

  subscribe(listener: BlockFilterListener): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private notify(blockId: string): void {
    this.revision++
    if (blockId === '*') this.snapshots.clear()
    else this.snapshots.delete(blockId)
    const filter = this.of(blockId)
    for (const listener of this.listeners) listener(blockId, filter)
  }
}

const EMPTY_FILTER: FilterState = Object.freeze({})
