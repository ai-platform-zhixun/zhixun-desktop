import { parameterSchemaSpecToJsonSchema } from '@deepseek-ai/dsh-tools'
import { DRAFT_PLAN_IDS } from '../shared/draftPlans'

const STRING = { type: 'string' } as const
const REQUIRED_STRING = { ...STRING, required: true } as const
const DRAFT_TITLE = { ...STRING, description: 'Business title identifying the subject and question of the draft.' } as const
const OPEN_OBJECT = { type: 'object', additionalProperties: true } as const
const DRAFT_AGGREGATE = {
  type: 'object', additionalProperties: false,
  description: 'Compute chart rows from the same detailed draftExamples rows as the table. For per-unit comparisons use ratio of summed numerator to summed denominator. Scale only when the ratio is expressed in percent.',
  properties: {
    groupBy: REQUIRED_STRING, value: REQUIRED_STRING, output: REQUIRED_STRING,
    method: { ...REQUIRED_STRING, enum: ['sum', 'average', 'ratio'] },
    denominator: { ...STRING, description: 'Numeric denominator column, required for ratio.' },
    percentage: { type: 'boolean', description: 'Multiply a ratio by 100.' },
    order: { ...STRING, enum: ['asc', 'desc'], description: 'Order groups by computed output value.' },
  },
} as const

export const DRAFT_CHART = {
  areaId: { ...STRING, description: 'Stable area ID from design.areas for this chart.' },
  componentId: REQUIRED_STRING, title: { ...STRING, description: 'Name the business measure or question this card displays, e.g. Open applications by role.' },
  variant: { ...STRING, description: 'Exact variant ID returned by visual_workbench_catalog. For example chart.bar supports horizontal, vertical, grouped and stacked. Prefer this over guessing props.' },
  props: { ...OPEN_OBJECT, description: 'Properties validated against the selected component schema. Omit unless known. A horizontal bar uses orientation: horizontal, never mode: horizontal.' }, style: OPEN_OBJECT,
  example: { type: 'object', additionalProperties: false, description: 'Bind synthetic draft rows to this component. Reuse one dataset across related charts and tables. For scatter, bind x and y to paired numeric columns on the original rows and omit aggregate. For ui.table, mapping can be {} to show all columns.',
    properties: { dataset: REQUIRED_STRING, aggregate: DRAFT_AGGREGATE,
      mapping: { ...OPEN_OBJECT, required: true, description: 'Component role to column name. If aggregate is set, use groupBy and output as column names.' } } },
  columns: { type: 'integer', description: 'Requested width from 1 to 12 on the draft grid.' },
  rows: { type: 'integer', description: 'Requested height from 3 to 24. The canvas reserves the minimum size for the component.' },
  role: { ...STRING, enum: ['main', 'metric', 'comparison', 'detail', 'annotation', 'process', 'filter', 'support'],
    description: 'One main view answers the leading question. Assign other cards supporting roles.' },
} as const
export const DRAFT_APPEARANCE = {
  design: { type: 'object', additionalProperties: false, description: 'Progressive design. frame saves page bounds only. plan saves ordered areas without drawing unless charts are explicitly requested. render changes one areaId or remaining unblocked areas. Reuse stored sample IDs.',
    properties: {
      action: { ...REQUIRED_STRING, enum: ['frame','plan','render','defer','resume','review'] },
      width: { type: 'integer' }, height: { type: 'integer' }, scroll: { type: 'boolean' }, areaId: STRING, remaining: { type: 'boolean' },
      layoutConfirmed: { type: 'boolean', description: 'True when the user supplied or accepted the proposed layout.' },
      remove: { type: 'array', items: STRING },
      areas: { type: 'array', description: 'Full ordered outline on plan. Retain previous IDs. columns use a 12-column grid. Weight controls row height.',
        items: { type: 'object', additionalProperties: false, properties: {
          id: REQUIRED_STRING, title: REQUIRED_STRING, intent: STRING, suggestion: STRING, question: STRING,
          options: { type: 'array', items: STRING }, columns: { type: 'integer' }, weight: { type: 'integer' },
        } } },
    } },
  nextRegion: { type: 'object', description: 'For staged drafts only. Save ready cards and defer this unresolved area. No placeholder chart.',
    additionalProperties: false, properties: {
      title: REQUIRED_STRING, question: REQUIRED_STRING, options: { type: 'array', required: true, items: STRING },
    } },
  planId: { ...STRING, enum: DRAFT_PLAN_IDS, description: 'Built-in composition plan. Omit charts to use its complete composition.' },
  purpose: { ...STRING, description: 'The business question the reader wants to answer. Keep the confirmed measure, unit and scope.' },
  assumptions: { type: 'array', items: STRING, description: 'Reversible suggestions applied to this draft, such as a default period or sorting. User choices and business facts are separate.' },
  themeMode: { ...STRING, enum: ['light', 'dark'], description: 'Light or dark draft appearance.' },
  layout: { ...STRING, enum: ['grid', 'rows'], description: 'Grid or full-width rows for drafts without a selected template.' },
  draftExamples: { type: 'array', description: 'Only synthetic rows for preview. Up to 6 datasets, 1–36 rows each. Use business column names, units and numeric measures. For grouped totals of one metric, supply ONE table with all grouping dimensions and use example.aggregate per grouped chart. Reuse those rows in the detail table. Do not invent separate totals or use real records.',
    items: { type: 'object', additionalProperties: false, properties: {
      id: { ...REQUIRED_STRING, description: 'Short unique ASCII key referred to by chart.example.dataset.' },
      scope: { ...STRING, description: 'One short string per dataset. Use separate datasets for separate periods or populations. Grouping alone does not change scope.' },
      independentMeasures: { type: 'boolean', description: 'True only for genuinely distinct measures compared across different dimensions, such as sales and returns.' },
      unpivot: { type: 'object', additionalProperties: false,
        description: 'Compact cross table. Keep the key column, turn all remaining numeric columns into dimension labels and a single value field. E.g. rows [{week:1,east:5,west:7}], key=week, dimension=region, value=orders. Aggregate each chart by key or dimension. Up to 36 expanded rows.',
        properties: { key: REQUIRED_STRING, dimension: REQUIRED_STRING, value: REQUIRED_STRING } },
      differentLeaders: { type: 'object', additionalProperties: false,
        description: 'When the user wants the highest count and highest rate in different groups, declare the raw columns. Use aggregate.ratio for the rate chart.',
        properties: { groupBy: REQUIRED_STRING, value: REQUIRED_STRING, denominator: REQUIRED_STRING } },
      rows: { type: 'array', required: true, items: OPEN_OBJECT },
    } } },
} as const
export const DRAFT_UPDATE = {
  pageId: { ...STRING, description: 'Exact page ID in the current revision, as named in the conversation context.' },
  updateBlocks: { type: 'array', description: 'Update individual cards on this page. Keep the other cards, their positions and all other pages.',
    items: { type: 'object', additionalProperties: false, properties: {
      blockId: REQUIRED_STRING, title: STRING, props: OPEN_OBJECT, style: OPEN_OBJECT,
    } },
  },
  addBlocks: { type: 'array', description: 'Append explicitly requested cards to the current draft page, preserving existing cards.',
    items: { type: 'object', additionalProperties: false, properties: DRAFT_CHART } },
  removeBlockIds: { type: 'array', description: 'Exact current-page card IDs that the user explicitly asked to remove.',
    items: STRING },
  replaceBlocks: { type: 'array', description: 'Replace only specifically identified cards with the requested registered component and variant.',
    items: { type: 'object', additionalProperties: false, properties: { ...DRAFT_CHART, blockId: REQUIRED_STRING } } },
  moveBlock: { type: 'object', additionalProperties: false, description: 'Move one existing card to a one-based position on the current page. Keep the relative order of other cards.',
    properties: { blockId: REQUIRED_STRING, position: { type: 'integer', required: true } } },
} as const
export const REVISION = {
  artifactId: { ...STRING, description: 'Existing current-session artifact to update. Supply revisionId as the base for saving.' },
  revisionId: { ...STRING, description: 'Base revision of the artifact being updated.' },
} as const

export function galleryDraftToolSchema(componentIds: readonly string[] = []) {
  const properties = componentIds.length ? { ...DRAFT_CHART, componentId: { ...REQUIRED_STRING, enum: componentIds } } : DRAFT_CHART
  return {
    name: 'visual_workbench',
    description: 'Create or revise a visual draft with registered components, layout and styles. Data binding takes place in the canvas.',
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        kind: { ...REQUIRED_STRING, enum: ['draft'] }, title: DRAFT_TITLE, ...REVISION, ...DRAFT_APPEARANCE, ...DRAFT_UPDATE,
        charts: { type: 'array', description: 'For a first layout, send components, variants, business titles and sizes. Omit both draftExamples and every chart.example to preview with local samples. Supply synthetic rows for specific business labels, calculations or relationships.', items: { type: 'object', additionalProperties: false, properties } },
      }),
      additionalProperties: false,
    },
  }
}

export const CANVAS_EDIT = {
  actions: { type: 'array', items: OPEN_OBJECT,
    description: 'One atomic list of typed canvas actions. Use exact block IDs. Never provide rows or code.' },
  edits: { type: 'array', description: 'Legacy scoped edits. Preserve the selected card IDs and component types.', items: {
    type: 'object', additionalProperties: false, properties: {
      blockId: REQUIRED_STRING, title: STRING, componentId: STRING, props: OPEN_OBJECT, style: OPEN_OBJECT,
      x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' },
      sourceId: STRING, mapping: OPEN_OBJECT, transforms: { type: 'array', items: OPEN_OBJECT },
    },
  } },
} as const

export function canvasToolSchema() {
  return {
    name: 'visual_workbench',
    description: 'Apply one scoped edit to the current working copy. Use actions or legacy edits. Never creates a saved version.',
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        kind: { ...REQUIRED_STRING, enum: ['edit'] }, ...REVISION, pageId: REQUIRED_STRING, ...CANVAS_EDIT,
      }),
      additionalProperties: false,
    },
  }
}
