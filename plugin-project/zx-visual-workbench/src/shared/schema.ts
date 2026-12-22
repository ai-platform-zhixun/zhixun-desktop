/**
 * Schema node language for component configuration forms.
 *
 * Every component declares `propsSchema`, `styleSchema`; the workbench renders
 * configuration panels generically from these nodes and merges user values over
 * the schema defaults. Nodes are plain JSON so they can be stored inside
 * workbench documents and rendered by export tooling.
 */

export type SchemaNode =
  | { type: 'object'; title?: LocalText; description?: LocalText; properties: Record<string, SchemaNode>; required?: string[] }
  | { type: 'string'; title: LocalText; description?: LocalText; default?: string; maxLength?: number; placeholder?: LocalText; multiline?: boolean }
  | { type: 'number'; title: LocalText; description?: LocalText; default?: number; min?: number; max?: number; step?: number; unit?: string }
  | { type: 'boolean'; title: LocalText; description?: LocalText; default?: boolean; labels?: { false: LocalText; true: LocalText } }
  | { type: 'enum'; title: LocalText; description?: LocalText; default?: string; options: { value: string; label: LocalText }[] }
  | { type: 'color'; title: LocalText; description?: LocalText; default?: string }
  | { type: 'colors'; title: LocalText; description?: LocalText; default?: string[] }
  | { type: 'string-list'; title: LocalText; description?: LocalText; default?: string[] }

export interface LocalText {
  zh: string
  en: string
}

/** Returns the schema default value for a node, or undefined when it has none. */
export function schemaDefault(node: SchemaNode): unknown {
  switch (node.type) {
    case 'object': {
      const out: Record<string, unknown> = {}
      for (const [key, child] of Object.entries(node.properties)) {
        const value = schemaDefault(child)
        if (value !== undefined) out[key] = value
      }
      return out
    }
    case 'string':
    case 'number':
    case 'boolean':
    case 'enum':
    case 'color':
      return node.default
    case 'colors':
    case 'string-list':
      return node.default === undefined ? undefined : [...node.default]
  }
}

/** Merges user values over schema defaults, dropping unknown keys of objects. */
export function schemaMerge(node: SchemaNode, value: unknown): unknown {
  switch (node.type) {
    case 'object': {
      const source = isRecord(value) ? value : {}
      const out: Record<string, unknown> = {}
      for (const [key, child] of Object.entries(node.properties)) {
        const merged = schemaMerge(child, source[key])
        if (merged !== undefined) out[key] = merged
      }
      return out
    }
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? value : node.default
    case 'boolean':
      return typeof value === 'boolean' ? value : node.default
    case 'string':
    case 'enum':
    case 'color': {
      if (typeof value !== 'string') return node.default
      if (node.type === 'enum' && !node.options.some(option => option.value === value)) return node.default
      return value
    }
    case 'colors':
    case 'string-list':
      return Array.isArray(value) && value.every(item => typeof item === 'string')
        ? value.filter(item => item !== '')
        : node.default === undefined ? undefined : [...node.default]
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Flattens an object schema into dotted paths for documentation and tests. */
export function schemaPaths(node: SchemaNode, prefix = ''): string[] {
  if (node.type !== 'object') return [prefix]
  const out: string[] = []
  for (const [key, child] of Object.entries(node.properties)) {
    out.push(...schemaPaths(child, prefix === '' ? key : `${prefix}.${key}`))
  }
  return out
}
