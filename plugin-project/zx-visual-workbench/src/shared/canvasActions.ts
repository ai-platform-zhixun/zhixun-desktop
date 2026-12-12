/** Serializable operations shared by the session tool and local editor. */
import type { LocalText, SchemaNode } from './schema'
import type { WorkbenchDoc } from './types'
import { isRecord } from './schema.ts'

export interface CanvasComponent {
  id: string
  version: string
  name: LocalText
  fields: readonly { key: string; required: boolean; multiple?: boolean }[]
  propsSchema?: SchemaNode
  styleSchema?: SchemaNode
  events: readonly { type: string; payload: string }[]
}

export interface CanvasContext {
  doc: WorkbenchDoc
  pageId: string
  selectedIds?: readonly string[]
  recentIds?: readonly string[]
  protectedIds?: readonly string[]
  components: readonly CanvasComponent[]
  filters?: Record<string, unknown>
  focus?: { blockId: string; datasetId: string; version: string; metric: string }
}

export type CanvasAction =
  | { type: 'title'; id: string; title: string }
  | { type: 'direction'; id: string; direction: 'horizontal' | 'vertical' }
  | { type: 'sort'; id: string; field?: string; order: 'asc' | 'desc' }
  | { type: 'highlight'; id: string; count: number; color: string }
  | { type: 'style' | 'prop'; id: string; key: string; value: string | number | boolean }
  | { type: 'resize'; id: string; width?: number; height?: number }
  | { type: 'switch' | 'add'; id: string; componentId: string; title?: string }
  | { type: 'remove'; id: string }
  | { type: 'bind'; id: string; sourceId: string }
  | { type: 'metric'; id: string; metricId: string }
  | { type: 'layout'; ids: string[] }
  | { type: 'link' | 'unlink'; id: string; targetId: string; field?: string; targetField?: string }

export interface CanvasOption { label: string; text: string; targetIds: string[] }

export interface CanvasResult {
  kind: 'edit' | 'explain' | 'ask' | 'review' | 'undo' | 'redo' | 'restoreColor' | 'select' | 'unhandled' | 'error' | 'correct'
  message: string
  targetIds: string[]
  doc: WorkbenchDoc
  preview: boolean
  protectedIds: string[]
  category?: string
  actions: CanvasAction[]
  options?: CanvasOption[]
  focus?: CanvasContext['focus']
}

export function canvasResult(ctx: CanvasContext, kind: CanvasResult['kind'], message: string, targetIds: string[] = []): CanvasResult {
  return { kind, message, targetIds, doc: ctx.doc, protectedIds: [...(ctx.protectedIds ?? [])], preview: false, actions: [] }
}

const args: Record<CanvasAction['type'], string[]> = {
  title: ['title'], direction: ['direction'], sort: ['order', 'field'], highlight: ['count', 'color'],
  bind: ['sourceId'], metric: ['metricId'],
  prop: ['key', 'value'], style: ['key', 'value'], resize: ['width', 'height'], remove: [],
  add: ['componentId', 'title'], switch: ['componentId', 'title'], layout: ['ids'],
  link: ['targetId', 'field', 'targetField'], unlink: ['targetId', 'field', 'targetField'],
}

const named = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && value.length <= 512
const optional = (value: unknown) => value === undefined || named(value)
const color = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

function validAction(value: unknown): value is CanvasAction {
  if (!isRecord(value) || typeof value.type !== 'string' || !Object.hasOwn(args, value.type)) return false
  const keys = args[value.type as CanvasAction['type']]
  if (Object.keys(value).some(key => key !== 'type' && !(key === 'id' && value.type !== 'layout') && !keys.includes(key))) return false
  if (value.type === 'layout') return Array.isArray(value.ids) && value.ids.length > 0 && value.ids.every(named)
  if (!named(value.id)) return false
  switch (value.type) {
    case 'title': return named(value.title)
    case 'bind': return named(value.sourceId)
    case 'metric': return named(value.metricId)
    case 'direction': return value.direction === 'horizontal' || value.direction === 'vertical'
    case 'sort': return optional(value.field) && (value.order === 'asc' || value.order === 'desc')
    case 'highlight': return typeof value.count === 'number' && Number.isInteger(value.count)
      && value.count >= 0 && value.count <= 200 && color(value.color)
    case 'style':
    case 'prop': return named(value.key) && ['string', 'number', 'boolean'].includes(typeof value.value)
    case 'resize': return (value.width !== undefined || value.height !== undefined)
      && [value.width, value.height].every(n => n === undefined || Number.isSafeInteger(n))
    case 'add':
    case 'switch': return named(value.componentId) && optional(value.title)
    case 'link':
    case 'unlink': return named(value.targetId) && optional(value.field) && optional(value.targetField)
    case 'remove': return true
    default: return false
  }
}

/** Parse a model response before evaluating any individual operation. */
export function parseCanvasActions(raw: unknown): CanvasAction[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > 96 || !raw.every(validAction)) {
    throw new Error('操作名称或参数无效，整轮修改未应用。请检查卡片、字段、颜色与数量。')
  }
  return raw
}

export function acceptsProperty(schema: SchemaNode | undefined, key: string, value: unknown): boolean {
  if (schema?.type !== 'object' || !Object.hasOwn(schema.properties, key)) return false
  const node = schema.properties[key]
  switch (node.type) {
    case 'boolean': return typeof value === 'boolean'
    case 'string': return typeof value === 'string' && value.length <= (node.maxLength ?? 4096)
    case 'enum': return node.options.some(option => option.value === value)
    case 'number': return typeof value === 'number' && Number.isFinite(value)
      && value >= (node.min ?? -Infinity) && value <= (node.max ?? Infinity)
      && (key !== 'highlightTop' || Number.isInteger(value))
    case 'color': return color(value)
    case 'colors': return Array.isArray(value) && value.every(color)
    case 'string-list': return Array.isArray(value) && value.every(named)
    case 'object': return false
  }
}

/** Corrections can only replay a local change made to a single card. */
export function retargetCanvasActions(actions: readonly CanvasAction[], targetId: string): CanvasAction[] {
  const output: CanvasAction[] = []
  const first = actions[0]
  if (!first || first.type === 'layout') return output
  for (const action of actions) {
    if (action.type === 'layout' || action.id !== first.id) return []
    switch (action.type) {
      case 'title': case 'direction': case 'sort': case 'highlight': case 'style': case 'prop': case 'resize':
        output.push({ ...action, id: targetId })
        break
      default: return []
    }
  }
  return output
}
