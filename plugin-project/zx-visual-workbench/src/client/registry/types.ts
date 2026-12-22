/**
 * Component registry contract.
 *
 * Every visualization component in the library registers one
 * `ComponentDefinition`. The workbench renders config panels from the schemas,
 * feeds data through `prepare`, and delegates rendering to `render`.
 */

import type { ReactElement } from 'react'
import type { LocalText, SchemaNode } from '../../shared/schema'
import type { BoundData } from '../../shared/transforms'
import type { VizEventType } from '../../shared/events'

export type ComponentKind = 'chart' | 'ui' | 'process' | 'widget'
export type ComponentSource = 'native' | 'dsh-context' | 'self'

export type FieldRole =
  | 'category' | 'value' | 'time' | 'series' | 'label'
  | 'relation' | 'size' | 'group' | 'detail' | 'node' | 'weight'

export interface DataFieldRole {
  key: string
  label: LocalText
  role: FieldRole
  required: boolean
  /** The field may map to several columns (multi-series charts). */
  multiple?: boolean
}

export interface ComponentEventSpec {
  type: VizEventType
  label: LocalText
  payload: string
}

export interface ActiveFilterCondition {
  key: string
  field: string
  value: unknown
  source: string
  scope: string
  clear: () => void
}

export interface ComponentRenderProps<D = unknown> {
  data: D
  config: Record<string, unknown>
  style: Record<string, unknown>
  width: number
  height: number
  /** A noninteractive chart thumbnail in the gallery directory. */
  thumbnail?: boolean
  emit: (type: VizEventType, payload: Record<string, unknown>) => void
  /** Filter state routed to this block by the interaction table. */
  filter: Record<string, unknown>
  activeFilters?: readonly ActiveFilterCondition[]
  /** A locally selected category retained across page visits. */
  selection?: string | null
  /** Clears the filter this block received from the interaction table. */
  clearFilter: () => void
}

export interface ComponentDefinition<D = unknown> {
  /** Stable dotted id, e.g. `chart.bar`, `ui.metric-card`, `widget.employee-profile`. */
  id: string
  kind: ComponentKind
  source: ComponentSource
  name: LocalText
  description: LocalText
  keywords: string[]
  version: string
  /** Display variants delivered through config, not separate components. */
  variants: LocalText[]
  fields: DataFieldRole[]
  /** Content blocks may prepare and render without source rows. */
  dataOptional?: true
  propsSchema: SchemaNode
  styleSchema: SchemaNode
  events: ComponentEventSpec[]
  /** Sample source rows plus a field mapping exercising the component. */
  sample: () => { rows: Record<string, unknown>[]; mapping: Record<string, string> }
  /** Pure preparation from bound rows to the render data shape. */
  prepare: (bound: BoundData, config: Record<string, unknown>) => D
  /** Function component; mounted as a React element, so hooks are allowed. */
  render(props: ComponentRenderProps<D>): ReactElement | null
}

export function defineComponent<D>(definition: ComponentDefinition<D>): ComponentDefinition<D> {
  return definition
}
