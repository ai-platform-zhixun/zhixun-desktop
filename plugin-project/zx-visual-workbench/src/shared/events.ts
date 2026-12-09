/**
 * Unified interaction events for the workbench runtime.
 *
 * Components emit events through `emit`; the runtime routes them through the
 * workbench interaction table to target blocks (filter, drilldown, selection
 * mirroring, navigation) and to page-level filters.
 */

export type VizEventType =
  | 'click'
  | 'hover'
  | 'selection'
  | 'filter'
  | 'drilldown'
  | 'expand'
  | 'collapse'
  | 'navigate'
  | 'update'

export const VIZ_EVENT_TYPES: VizEventType[] = [
  'click', 'hover', 'selection', 'filter', 'drilldown', 'expand', 'collapse', 'navigate', 'update',
]

export interface VizEvent {
  type: VizEventType
  /** Block id that emitted the event. */
  sourceId: string
  /** Event-specific data, always JSON-serializable. */
  payload: Record<string, unknown>
}

export type InteractionAction =
  | { kind: 'filter'; field: string; valueFrom: string }
  | { kind: 'selection'; valueFrom: string }
  | { kind: 'drilldown'; dimensionFrom: string }
  | { kind: 'refresh' }
  | { kind: 'navigate'; pageFrom: string }

export interface Interaction {
  id: string
  source: string
  event: VizEventType
  target: string
  action: InteractionAction
  enabled: boolean
}

/** Filter state delivered to blocks; `*` keys are page-scoped wildcard filters. */
export type FilterState = Record<string, unknown>
