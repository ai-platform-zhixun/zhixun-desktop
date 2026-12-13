import { parameterSchemaSpecToJsonSchema } from '@deepseek-ai/dsh-tools'
import { DRAFT_PLAN_IDS } from '../shared/draftPlans'
import { DESIGN_AREA_ROLES, DESIGN_LAYOUT_IDS } from '../shared/designLayouts'
import { isRecord } from '../shared/schema'

export function normalizeDraftDesignArguments(raw: string, outlineOnly = false): string {
  try {
    const args: unknown = JSON.parse(raw)
    if (!isRecord(args) || args.kind !== 'draft') return raw
    let design = args.design
    if (typeof design === 'string') {
      const value = design.trim()
      if (!value.startsWith('{')) return raw
      try { design = JSON.parse(value) }
      catch {
        // Some providers copy the closing bracket of the surrounding tool array into the JSON string.
        if (!value.endsWith('}]')) return raw
        design = JSON.parse(value.slice(0, -1))
      }
    }
    const { purpose, views, charts, draftExamples, ...section } = isRecord(design) ? design : {}
    const misplaced = Object.entries({ purpose, views, charts, draftExamples }).filter(([, value]) => value !== undefined)
    const promoted = Object.fromEntries(misplaced.filter(([name]) => !Object.hasOwn(args, name)))
    const proposedAreas = section.areas
    const areas = Array.isArray(proposedAreas) ? proposedAreas.map(area => {
      if (!isRecord(area) || area.answer === undefined) return area
      // Only the native answer recorded by the server can resolve an area question.
      const { answer: _answer, ...proposal } = area
      return proposal
    }) : undefined
    const proposedViews = args.views ?? promoted.views
    const compactViews = Array.isArray(proposedViews) ? proposedViews.map(view => {
      if (!isRecord(view) || !isRecord(view.calculation)) return view
      const { value, groupBy, output, ...calculation } = view.calculation
      if (value === undefined && groupBy === undefined && output === undefined) return view
      return { ...view, ...(view.measure === undefined && typeof value === 'string' && { measure: value }),
        ...(view.dimension === undefined && typeof groupBy === 'string' && { dimension: groupBy }),
        calculation: { ...calculation, ...(calculation.result === undefined && typeof output === 'string' && { result: output }) } }
    }) : undefined
    const outline = outlineOnly && (section.action === 'frame' || section.action === 'plan')
    const changed = outline || design !== args.design || misplaced.length > 0 ||
      Boolean(Array.isArray(proposedAreas) && areas?.some((area, index) => area !== proposedAreas[index])) ||
      Boolean(Array.isArray(proposedViews) && compactViews?.some((view, index) => view !== proposedViews[index]))
    if (!changed) return raw
    const normalized: Record<string, unknown> = { ...args, ...promoted,
      ...(compactViews && { views: compactViews }),
      ...(isRecord(design) && { design: { ...section, ...(areas && { areas }) } }) }
    if (outline) {
      const { kind, title, artifactId, revisionId, purpose, design } = normalized
      return JSON.stringify({ kind, title, artifactId, revisionId, purpose, design })
    }
    return JSON.stringify(normalized)
  } catch { return raw }
}

const STRING = { type: 'string' } as const
const REQUIRED_STRING = { ...STRING, required: true } as const
const DRAFT_TITLE = { ...STRING, description: 'Business title identifying the subject and question of the draft.' } as const
const OPEN_OBJECT = { type: 'object', additionalProperties: true } as const
const DRAFT_AGGREGATE = {
  type: 'object', additionalProperties: false,
  description: 'Compute from the same draftExamples rows as the table. Use total for a single additive value. Use count when each row represents one object being counted. Ratio divides the summed numerator by the summed denominator. Row-ratio divides each individual row and keeps its other columns for paired scatter plots.',
  properties: {
    groupBy: { ...STRING, description: 'Use a category column for grouped calculations. Omit for totals, overall counts, means and ratios, and row-ratio.' },
    value: { ...STRING, description: 'Numeric column required except for count. Omit for count.' }, output: REQUIRED_STRING,
    method: { ...REQUIRED_STRING, enum: ['count', 'total', 'sum', 'average', 'ratio', 'row-ratio'] },
    denominator: { ...STRING, description: 'Numeric denominator column, required for ratio and row-ratio.' },
    percentage: { type: 'boolean', description: 'Multiply a ratio by 100.' },
    order: { ...STRING, enum: ['asc', 'desc'], description: 'Order groups by computed output value.' },
  },
} as const

export const DRAFT_CHART = {
  areaId: { ...STRING, description: 'Stable area ID from design.areas for this chart.' },
  componentId: REQUIRED_STRING, title: { ...STRING, description: 'Name the business measure or question this card displays, e.g. Open applications by role.' },
  variant: { ...STRING, description: 'Exact variant ID returned by visual_workbench_catalog. For example chart.bar supports horizontal, vertical, grouped and stacked. Prefer this over guessing props.' },
  props: { ...OPEN_OBJECT, description: 'Properties validated against the selected component schema. Omit unless known. A horizontal bar uses orientation: horizontal, never mode: horizontal.' }, style: OPEN_OBJECT,
  example: { type: 'object', additionalProperties: false, description: 'Bind synthetic draft rows to this component. Reuse one dataset across related charts and tables. For scatter, bind x and y to paired numeric columns. Use row-ratio and map y to output when y is computed from the counts on each row. For process.gantt, use separate ISO start and end date columns mapped to time and detail. For ui.table, mapping can be {} to show all columns.',
    properties: { dataset: REQUIRED_STRING, aggregate: DRAFT_AGGREGATE,
      mapping: { ...OPEN_OBJECT, required: true, description: 'Component role to column name. For grouped charts, map value to output and category to groupBy. For scatter with row-ratio, map y to output and x to the corresponding physical column.' } } },
  columns: { type: 'integer', description: 'Requested width from 1 to 12 on the draft grid.' },
  rows: { type: 'integer', description: 'Requested height from 3 to 24. The canvas reserves the minimum size for the component.' },
  role: { ...STRING, enum: ['main', 'metric', 'comparison', 'detail', 'annotation', 'process', 'filter', 'support'],
    description: 'One main view answers the leading question. Assign other cards supporting roles.' },
} as const
export const DRAFT_VIEW = {
  areaId: DRAFT_CHART.areaId, componentId: REQUIRED_STRING, title: DRAFT_CHART.title, variant: DRAFT_CHART.variant,
  dataset: { ...REQUIRED_STRING, description: 'ID of this view’s draftExamples dataset. Reuse the same records across views of the same measure.' },
  dimension: { ...STRING, description: 'Physical category, date or label column.' },
  measure: { ...STRING, description: 'Physical numeric column. Omit for a table or when counting rows.' },
  series: { ...STRING, description: 'Optional physical column separating series without aggregation.' },
  unit: { ...STRING, description: 'Business unit, e.g. 人, 小时 or %.' },
  calculation: { type: 'object', additionalProperties: false,
    description: 'Count rows only when one row represents one entity being counted. Metric cards can compute an overall count or arithmetic mean without dimension.',
    properties: { method: { ...REQUIRED_STRING, enum: ['count', 'total', 'sum', 'average', 'ratio'] }, denominator: STRING, percentage: { type: 'boolean' },
      result: { ...STRING, description: 'Business name of computed measure, if different from this view’s title.' },
      order: { ...STRING, enum: ['asc', 'desc'] } } },
  columns: DRAFT_CHART.columns, rows: DRAFT_CHART.rows, role: DRAFT_CHART.role,
} as const
export const DRAFT_VIEWS = {
  type: 'array',
  description: 'Compact semantic views for metrics, general charts and tables. The program builds component config. Provide views OR charts. Use charts for special models such as scatter, organization relationships and schedules.',
  items: { type: 'object', additionalProperties: false, properties: DRAFT_VIEW },
} as const

export const DRAFT_APPEARANCE = {
  repairAreaId: { ...STRING, description: 'After the tool identifies a repairable area, send just that area in the same views or charts format.' },
  design: { type: 'object', additionalProperties: false, description: 'A JSON object, never a quoted JSON string. frame saves page bounds only. plan saves ordered areas without drawing unless charts are explicitly requested. render changes one areaId or remaining unblocked areas. Reuse stored sample IDs.',
    properties: {
      action: { ...REQUIRED_STRING, enum: ['frame','plan','render','defer','resume','review'] },
      width: { type: 'integer' }, height: { type: 'integer' }, scroll: { type: 'boolean' }, areaId: STRING, remaining: { type: 'boolean' },
      layoutId: { ...STRING, enum: DESIGN_LAYOUT_IDS, description: 'Registered page arrangement. Use overview, focus, comparison or report. The program sets widths and heights.' },
      layoutConfirmed: { type: 'boolean', description: 'True when the user supplied or accepted the proposed layout.' },
      remove: { type: 'array', items: STRING },
      areas: { type: 'array', description: 'Full ordered outline on plan. Retain previous IDs. Assign a reading role. With layoutId, omit columns and weight.',
        items: { type: 'object', additionalProperties: false, properties: {
          id: REQUIRED_STRING, title: REQUIRED_STRING,
          intent: { ...STRING, description: 'The business question this region answers, even when its wording is interrogative.' },
          suggestion: STRING, question: { ...STRING, description: 'Optional unresolved question for the user. Only supply it together with two to four options.' },
          role: { ...STRING, enum: DESIGN_AREA_ROLES, description: 'Metric band, primary question, equal comparison, supporting view, or details.' },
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

export function outlineDraftToolSchema() {
  const { design, purpose } = DRAFT_APPEARANCE
  return {
    name: 'visual_workbench',
    description: 'Save the confirmed page bounds or ordered empty areas of the visual draft.',
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        kind: { ...REQUIRED_STRING, enum: ['draft'] }, title: DRAFT_TITLE, purpose, ...REVISION,
        design: { ...design, required: true, description: 'Save a frame or a full page outline with no rendered charts.',
          properties: { ...design.properties, action: { ...REQUIRED_STRING, enum: ['frame', 'plan'] } } },
      }),
      additionalProperties: false,
    },
  }
}

export function galleryDraftToolSchema(componentIds: readonly string[] = [], compact = false) {
  const properties = componentIds.length ? { ...DRAFT_CHART, componentId: { ...REQUIRED_STRING, enum: componentIds } } : DRAFT_CHART
  const view = componentIds.length ? { ...DRAFT_VIEW, componentId: { ...REQUIRED_STRING, enum: componentIds } } : DRAFT_VIEW
  return {
    name: 'visual_workbench',
    description: 'Create or revise a visual draft with registered components, layout and styles. Data binding takes place in the canvas.',
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        kind: { ...REQUIRED_STRING, enum: ['draft'] }, title: DRAFT_TITLE, ...REVISION, ...DRAFT_APPEARANCE,
        ...(compact ? { views: { ...DRAFT_VIEWS, description: 'Semantic expressions compiled into registered components. Include all requested areas and their views.',
          items: { ...DRAFT_VIEWS.items, properties: view } } } : { ...DRAFT_UPDATE, views: DRAFT_VIEWS,
          charts: { type: 'array', description: 'Send components, variants, business titles and sizes. Omit draftExamples and every chart.example to preview with local samples. Send synthetic rows for specific business labels, calculations or relationships.', items: { type: 'object', additionalProperties: false, properties } } }),
      }),
      additionalProperties: false,
    },
  }
}

export function batchDraftToolSchema(repair?: { areaId: string; input: Record<string, unknown> }) {
  const charts = { type: 'array', items: { type: 'object', additionalProperties: false, properties: DRAFT_CHART } } as const
  const proposals = repair ? {
    repairAreaId: { ...REQUIRED_STRING, enum: [repair.areaId] },
    ...(repair.input.views === undefined ? { charts: { ...charts, required: true } }
      : { views: { ...DRAFT_VIEWS, required: true } }),
  } : { views: DRAFT_VIEWS, charts }
  return {
    name: 'visual_workbench',
    description: repair ? 'Correct the specified area. The program keeps submissions for every other area.'
      : 'Draw the eligible empty areas using the current page layout and confirmed scope.',
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        kind: { ...REQUIRED_STRING, enum: ['draft'] }, ...proposals, draftExamples: DRAFT_APPEARANCE.draftExamples,
      }),
      additionalProperties: false,
    },
  }
}

export const DRAFT_ADVISOR_PARAMETERS = {
  areaId: { ...REQUIRED_STRING, description: 'Stable ID of the area the user wants to design.' },
  question: { ...REQUIRED_STRING, description: 'A short business-facing question.' },
  draftExamples: DRAFT_APPEARANCE.draftExamples,
  options: { type: 'array', required: true, items: { type: 'object', additionalProperties: false, properties: {
    label: REQUIRED_STRING, reason: REQUIRED_STRING, views: DRAFT_VIEWS,
    charts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: DRAFT_CHART } },
  } } },
} as const

export function compactAdvisorSchema(name: string) {
  const { options } = DRAFT_ADVISOR_PARAMETERS
  const { charts: _charts, ...properties } = options.items.properties
  return {
    name,
    description: 'Prepare two to four executable expressions for this area and present a native choice. The program compiles each view and checks shared samples before presenting the choices.',
    parameters: {
      ...parameterSchemaSpecToJsonSchema({
        ...DRAFT_ADVISOR_PARAMETERS,
        options: { ...options, items: { ...options.items, properties: { ...properties, views: { ...properties.views, required: true } } } },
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
