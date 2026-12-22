/** Invalid protocol data and policy trust failures. */
export type ProtocolErrorCode = 'invalid-data' | 'invalid-key' | 'invalid-signature' | 'stale-policy' | 'wrong-organization'

/** A protocol failure with a safe field path for callers to report. */
export class ProtocolError extends Error {
  readonly code: ProtocolErrorCode
  readonly path: string

  constructor(code: ProtocolErrorCode, path: string, message: string) {
    super(`${path}: ${message}`)
    this.name = 'ProtocolError'
    this.code = code
    this.path = path
  }
}

export function invalid(path: string, message: string): never {
  throw new ProtocolError('invalid-data', path, message)
}

export function record(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'expected an object')
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) invalid(path, 'expected a JSON object')
  const result = value as Record<string, unknown>
  for (const key of Object.keys(result)) {
    if (!keys.includes(key)) invalid(`${path}.${key}`, 'unexpected field')
  }
  return result
}

export function text(value: unknown, path: string, format: RegExp, maxLength: number): string {
  if (typeof value !== 'string' || value.length > maxLength || !format.test(value)) {
    invalid(path, 'invalid string')
  }
  return value
}

export function integer(value: unknown, path: string, minimum: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
    invalid(path, `expected a safe integer greater than or equal to ${minimum}`)
  }
  return value
}

export function list<T>(value: unknown, path: string, parse: (item: unknown, itemPath: string) => T): T[] {
  if (!Array.isArray(value)) invalid(path, 'expected a list')
  return Array.from(value, (item: unknown, index) => parse(item, `${path}[${index}]`))
}

export function identifier(value: unknown, path: string, maxLength = 128): string {
  return text(value, path, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxLength)
}

export function uniqueIdentifiers(value: unknown, path: string): string[] {
  const seen = new Set<string>()
  return list(value, path, (entry, itemPath) => {
    const id = identifier(entry, itemPath)
    if (seen.has(id)) invalid(itemPath, 'duplicate identifier')
    seen.add(id)
    return id
  })
}

export function requireVersion(row: Record<string, unknown>, path: string): 1 {
  if (row.schemaVersion !== 1) invalid(`${path}.schemaVersion`, 'unsupported schema version')
  return 1
}
