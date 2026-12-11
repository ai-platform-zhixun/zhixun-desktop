import { parameterSchemaSpecToJsonSchema } from '@deepseek-ai/dsh-tools'
import { DRAFT_PLAN_IDS } from '../shared/draftPlans'

const STRING = { type: 'string' } as const
const REQUIRED_STRING = { ...STRING, required: true } as const
const DRAFT_TITLE = { ...STRING, description: 'Business title identifying the subject and question of the draft.' } as const
const OPEN_OBJECT = { type: 'object', additionalProperties: true } as const

export const DRAFT_CHART = {
  componentId: REQUIRED_STRING, title: { ...STRING, description: 'Name the business measure or question this card displays, e.g. Open applications by role.' },
  variant: { ...STRING, description: 'Exact variant ID returned by visual_workbench_catalog. For example chart.bar supports horizontal, vertical, grouped and stacked. Prefer this over guessing props.' },
  props: { ...OPEN_OBJECT, description: 'Properties validated against the selected component schema. Omit unless known. A horizontal bar uses orientation: horizontal, never mode: horizontal.' }, style: OPEN_OBJECT,
  columns: { type: 'integer', description: 'Requested width from 1 to 12 on the draft grid.' },
  rows: { type: 'integer', description: 'Requested height from 3 to 24. The canvas reserves the minimum size for the component.' },
  role: { ...STRING, enum: ['main', 'metric', 'comparison', 'detail', 'annotation', 'process', 'filter', 'support'],
    description: 'One main view answers the leading question. Assign other cards supporting roles.' },
} as const
export const DRAFT_APPEARANCE = {
  planId: { ...STRING, enum: DRAFT_PLAN_IDS, description: 'Built-in composition plan. Omit charts to use its complete composition.' },
  purpose: { ...STRING, description: 'In one sentence, the presentation goal and what the reader should notice first. Keep actual data and field names out.' },
  themeMode: { ...STRING, enum: ['light', 'dark'], description: 'Light or dark draft appearance.' },
  layout: { ...STRING, enum: ['grid', 'rows'], description: 'Grid or full-width rows for drafts without a selected template.' },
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
        charts: { type: 'array', items: { type: 'object', additionalProperties: false, properties } },
      }),
      additionalProperties: false,
    },
  }
}
