type RecordValue = Record<string, unknown>

function object(value: unknown): RecordValue {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('无法解析 GitNexus 结果。')
  return value as RecordValue
}

function calls(value: unknown): string[] {
  const group = object(value).calls
  if (group === undefined) return []
  if (!Array.isArray(group)) throw new Error('无法解析 GitNexus 调用关系。')
  return group.map(item => {
    const { uid } = object(item)
    if (typeof uid !== 'string' || !uid) throw new Error('调用关系缺少符号标识。')
    return uid
  })
}

/**
 * Decode GitNexus 1.6.12 context and tie evidence to the current catalog.
 * @param value - Untrusted response body after MCP transport decoding.
 * @param uid - Exact symbol requested from the current index generation.
 * @param allowedPath - Relative path for that symbol in the trusted catalog.
 * @returns The verified definition and its direct CALLS neighbors.
 */
export function decodeContext(value: unknown, uid: string, allowedPath: string) {
  const result = object(value)
  const { uid: returned, name, filePath, startLine, endLine } = object(result.symbol)
  if (result.status !== 'found' || returned !== uid || typeof name !== 'string' || filePath !== allowedPath
    || typeof startLine !== 'number' || !Number.isSafeInteger(startLine) || startLine < 1
    || typeof endLine !== 'number' || !Number.isSafeInteger(endLine) || endLine < startLine) {
    throw new Error('GitNexus 未返回当前索引中可核对的源码位置。')
  }
  return {
    symbol: { uid, name, relativePath: allowedPath, startLine, endLine },
    incoming: calls(result.incoming),
    outgoing: calls(result.outgoing),
  }
}
