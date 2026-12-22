import type { CallEdge, CallGraph, CodeSymbol, Depth, Direction } from '../shared/contracts.ts'

interface CallContext {
  symbol: CodeSymbol
  incoming: string[]
  outgoing: string[]
}

type ReadContext = (uid: string, signal?: AbortSignal) => Promise<CallContext>

/**
 * Traverse each requested direction independently using direct CALLS relations.
 * @param focusUid - Verified symbol to put at the center of the graph.
 * @param readContext - Reader scoped to the current project and index generation.
 * @param options - Direction, depth, cancellation and result size limits.
 * @returns The graph, including flags for missing context and size limits.
 */
export async function loadCallGraph(
  focusUid: string,
  readContext: ReadContext,
  options: { direction?: Direction; depth?: Depth; signal?: AbortSignal; nodeLimit?: number; edgeLimit?: number; preferred?: string[] } = {},
): Promise<CallGraph> {
  const { direction = 'both', depth = 1, signal, nodeLimit = 120, edgeLimit = 300 } = options
  const contexts = new Map<string, CallContext>()
  const nodes = new Map<string, CodeSymbol>()
  const edges = new Map<string, CallEdge>()
  let partial = false
  let truncated = false

  async function get(uid: string) {
    signal?.throwIfAborted()
    const cached = contexts.get(uid)
    if (cached) return cached
    const context = await readContext(uid, signal)
    signal?.throwIfAborted()
    if (context.symbol.uid !== uid) throw new Error('图谱引擎返回的符号与请求不一致。')
    contexts.set(uid, context)
    return context
  }

  nodes.set(focusUid, (await get(focusUid)).symbol)
  const directions:Direction[] = direction === 'both' ? ['upstream', 'downstream'] : [direction]
  // Put the verified answer edge first, before either direction exhausts the limit.
  const preferred=options.preferred
  if(preferred?.[0]===focusUid && directions.length>1)directions.reverse()
  for (const side of directions) {
    const seen = new Set([focusUid])
    let frontier = [focusUid]
    for (let level = 0; level < depth && frontier.length; level++) {
      const next: string[] = []
      for (const uid of frontier) {
        const context = await get(uid)
        const adjacent=side === 'upstream' ? context.incoming : context.outgoing
        const first=preferred?.[side==='upstream'?0:1]
        const ordered=uid===focusUid && first && adjacent.includes(first)
          ? [first,...adjacent.filter(id=>id!==first)] : adjacent
        for (const neighbor of ordered) {
          const [sourceUid, targetUid] = side === 'upstream' ? [neighbor, uid] : [uid, neighbor]
          const edgeKey = JSON.stringify([sourceUid, targetUid])
          if ((!nodes.has(neighbor) && nodes.size >= nodeLimit) || (!edges.has(edgeKey) && edges.size >= edgeLimit)) {
            truncated = true
            continue
          }
          try {
            nodes.set(neighbor, (await get(neighbor)).symbol)
          } catch (error) {
            signal?.throwIfAborted()
            partial = true
            continue
          }
          if (!edges.has(edgeKey)) edges.set(edgeKey, { sourceUid, targetUid, type: 'CALLS', evidenceUid: uid })
          if (!seen.has(neighbor)) {
            seen.add(neighbor)
            next.push(neighbor)
          }
        }
      }
      frontier = next
    }
  }
  return { focusUid, nodes: Array.from(nodes.values()), edges: Array.from(edges.values()), partial, truncated }
}
