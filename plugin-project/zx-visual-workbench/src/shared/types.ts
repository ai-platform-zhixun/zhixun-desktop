/**
 * Workbench document model: the persisted configuration of a visual workbench
 * project. Documents are plain JSON so they survive save/restore, import/export,
 * version history, and React plugin project generation.
 */

import type { Interaction, VizEventType } from './events'

export type DataSourceKind = 'inline' | 'mock-file' | 'http' | 'mcp'

export interface CreationComponent {
  id: string
  props?: Record<string, string | number | boolean>
}

export type DataProvenance =
  | { kind: 'attachment'; attachmentId: string; name: string; sheet?: string }
  | { kind: 'session-input'; name: string }
  | { kind: 'artifact'; artifactId: string; revisionId: string; sourceId: string }
  | { kind: 'project'; projectId: string; sourceId: string }
  | { kind: 'derived'; sourceId: string }

export interface DataSource {
  dataset?: DatasetMetadata
  id: string
  name: string
  kind: DataSourceKind
  /** Inline rows for `inline`; sample rows kept for other kinds so previews run offline. */
  rows: Record<string, unknown>[]
  /** Known input columns, including those of a reusable template with no rows yet. */
  fields?: string[]
  /** Registered HTTP endpoint id for `http` sources. Never a raw credential. */
  endpointId?: string
  /** Registered MCP tool id for `mcp` sources. */
  mcpToolId?: string
  /** Update time label recorded at fetch/registration. */
  updatedAt?: string
  /** Data classification label, e.g. `public`, `internal`, `sensitive-mock`. */
  classification?: string
  provenance?: DataProvenance
}

export interface FieldMapping {
  category?: string
  value?: string
  time?: string
  series?: string
  label?: string
  relation?: string
  size?: string
  group?: string
  detail?: string
  [key: string]: string | undefined
}

export type Aggregation = 'sum' | 'avg' | 'count' | 'countDistinct' | 'min' | 'max'
export type DateBucketUnit = 'day' | 'month' | 'quarter' | 'year'

export interface DatasetField {
  fieldId: string
  label: string
  type: 'number' | 'text' | 'boolean' | 'date'
  role: 'dimension' | 'measure' | 'time' | 'key'
  nullable: boolean
  unit?: string
  timeZone?: string
  period?: DateBucketUnit
}

export type MetricDefinition = {
  metricId: string
  label: string
  unit?: string
  filters?: { field: string; equals: string }[]
  nulls?: 'exclude' | 'reject'
  zeroDenominator?: 'reject'
} & ({ operation: Aggregation | 'ratio'; field: string } | { operation: 'ratioOfSums'; numerator: string; denominator: string })

export interface DatasetMetadata {
  datasetId: string
  version: string
  status?: 'sample' | 'ready' | 'pending' | 'unreadable'
  grain?: string
  keyFields?: string[]
  fields?: DatasetField[]
  metrics?: MetricDefinition[]
}

export interface DatasetSnapshot extends Required<DatasetMetadata> {
  name: string
  rows: DataSource['rows']
  mapping: FieldMapping
  transforms: TransformOp[]
}

export type TransformOp =
  | { op: 'filter'; field: string; equals: string }
  | { op: 'sort'; field: string; order: 'asc' | 'desc' }
  | { op: 'aggregate'; groupField: string; valueField: string; fn: Aggregation; as?: string }
  | { op: 'dateBucket'; field: string; as: string; unit: DateBucketUnit }
  | { op: 'timeRange'; field: string; from?: string; to?: string }
  | { op: 'ratio'; field: string; as: string }
  | { op: 'ratioOfSums'; groupField?: string; numerator: string; denominator: string; as: string }
  | { op: 'format'; field: string; as: string; pattern: 'number' | 'percent' | 'date' }
  | { op: 'fill'; field: string; value: string }
  | { op: 'limit'; count: number }

/** Illustrative rows and field roles for draft review, independent of the business binding. */
export interface DraftExample {
  rows: Record<string, string | number | boolean | null>[]
  mapping: FieldMapping
}

export interface Block {
  id: string
  componentId: string
  title?: string
  /** World coordinates in pixels on freeform pages. Grid layouts keep their existing ordering. */
  x: number
  y: number
  /** Column and row spans used to size the card. */
  w: number
  h: number
  /** Explicit dimensions of a resized freeform card. Legacy cards use grid spans. */
  width?: number
  height?: number
  /** Visual group identifier within a single page. */
  groupId?: string
  /** Placement in the focused chart, group or dashboard editor. */
  studioSlot?: string
  studioLocked?: true
  studioViews?: { title: string; componentId: string; props: Block['props']; style: Block['style']; binding: DataBinding }[]
  props: Record<string, unknown>
  style: Record<string, unknown>
  binding: DataBinding
  /** Null keeps a goal-specific card empty when no suitable example is available. */
  draftExample?: DraftExample | null
  /** A first layout may request a local sample without persisting any sample rows. */
  previewSample?: 'component'
  /** Event types this block subscribes to from the interaction table. */
  listens?: VizEventType[]
}

export interface DataBinding {
  datasetId?: string
  version?: string
  sourceId: string
  mapping: FieldMapping
  transforms: TransformOp[]
  /** Awaiting an explicit mapping after selecting a new source. */
  pending?: true
}

export interface PageFilter {
  id: string
  label: string
  field: string
  options: string[]
  defaultValue?: string
  required?: true
}

/** Business context retained with the exact page revision it produced. */
export interface DraftPageContext {
  design?: import('./designFlow').DesignFlow
  travel?: { facts: import('./draftRegions').TravelFacts; mapId: string; rankingId?: string; population?: 'all' | 'active' }
  regions?: import('./draftRegions').DraftRegion[]
  goal?: string
  confirmedFocus?: string
  assumptions?: string[]
}

export interface DraftProgress {
  progressive?: boolean
  subject?: string
  focus?: string
  supporting?: string
  question?: string
}

export interface Page {
  id: string
  name: string
  layout: 'grid' | 'rows'
  positioning?: 'freeform'
  blocks: Block[]
  filters: PageFilter[]
  draftContext?: DraftPageContext
}

export interface WorkbenchTheme {
  mode: 'dark' | 'light'
  accent: string
  density: 'comfortable' | 'compact'
}

export interface WorkbenchDoc {
  id: string
  name: string
  description: string
  version: string
  theme: WorkbenchTheme
  pages: Page[]
  dataSources: DataSource[]
  interactions: Interaction[]
  /** Component versions this document depends on, keyed by component id. */
  dependencies: Record<string, string>
  updatedAt: string
  /** Template identity when the project was seeded from a bundled case. */
  templateId?: string
  studio?: StudioPlan
}

export type StudioKind = 'chart' | 'group' | 'board'
export interface StudioSlot { id: string; x: number; y: number; width: number; height: number }
export interface StudioPlan {
  kind: StudioKind
  orientation: 'landscape' | 'portrait'
  width: number
  height: number
  heightMode?: 'auto' | 'fixed'
  slots: StudioSlot[]
  /** Display options for one chart without duplicating its dataset. */
  views?: { title: string; block: Block }[]
  assistantNote?: string
  template?: true
}

export interface ProjectRevision {
  id: string
  projectId: string
  label: string
  createdAt: string
  doc: WorkbenchDoc
}

export interface ProjectMeta {
  id: string
  name: string
  description: string
  version: string
  updatedAt: string
  templateId?: string
  studioKind?: StudioKind
  studioTemplate?: true
  assistantNote?: string
  revisionCount: number
}

export interface SessionArtifactReceipt {
  sessionId: string
  artifactId: string
  revisionId: string
  title: string
  updatedAt: string
}

export type WorkbenchTemplateKind = 'group' | 'workbench'
