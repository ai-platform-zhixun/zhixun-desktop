import assert from 'node:assert/strict'
import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { createSymbolSearch } from '../src/host/retrieval.ts'
import { decodeContext } from '../src/host/gitnexus.ts'
import { loadCallGraph } from '../src/host/graph.ts'

const args = parseArgs({ allowPositionals: true, options: { 'live-model': { type: 'boolean' } } })
const research = resolve(args.positionals[0] ?? fileURLToPath(new URL('../../../../../AI_Project_Dev/RepoWiki-research', import.meta.url)))
const sample = await realpath(resolve(research, '.engine/workbench-sample'))
const { withGitNexus } = await import(pathToFileURL(resolve(research, '.engine/mcp.mjs')).href)
const snapshot = JSON.parse(await readFile(resolve(research, 'mcp-graph.json'), 'utf8'))
const sources = new Map()
const hashes = createHash('sha256')
for (const [path, expected] of Object.entries(snapshot.files).sort(([left], [right]) => left.localeCompare(right))) {
  const filename = await realpath(resolve(sample, path))
  const inside = relative(sample, filename)
  assert(!isAbsolute(inside) && !inside.split(/[\\/]/).includes('..'), 'Source outside sample')
  const bytes = await readFile(filename)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, `Sample changed: ${path}`)
  hashes.update(JSON.stringify([path, expected]))
  sources.set(path, bytes.toString('utf8').split(/\r?\n/))
}
assert.equal(sources.size, 18)
assert.equal(snapshot.links.length, 578)

const allowed = new Map(snapshot.nodes.filter(node => node.kind !== 'File').map(node => [node.id, node]))
const searchable = Array.from(allowed.values()).filter(node => ['Function', 'Method', 'Class'].includes(node.kind))
const search = createSymbolSearch(searchable.map(node => ({
  uid: node.id, name: node.name, relativePath: node.path, startLine: node.line, endLine: node.last,
  text: sources.get(node.path).slice(Math.max(0, node.line - 3), Math.min(node.last, node.line + 48)).join('\n'),
})))

try {
  const liveQuestion = '从对话历史找回以前做的图，代码在哪里判断取回的修订号有误？'
  const live = args.values['live-model']
    ? await (await import('./live-model.mjs')).probeLiveTerms(liveQuestion)
    : undefined
  await withGitNexus(async call => {
    const cases = [
      // Pinned smoke case. Terms represent model output in the probe and are fixed test data.
      { question: '历史会话里打开数图作品，为什么不是最新版本？', terms: ['loadSessionWorkbench', 'artifact revision'], expected: 'loadSessionWorkbench' },
      { question: liveQuestion, terms: [
        'revNumber', 'revisionNumber', 'invalid revision', 'revision mismatch', 'getRevision',
        'conversationHistory', 'chartData', 'revision', 'recovered revision', 'expectedRevision',
      ], expected: 'loadSessionWorkbench' },
      { question: '哪里提示我先保存当前修改？', terms: [], expected: 'conversation' },
      { question: '量子纠缠光子实验怎样校准？', terms: [], expected: null },
    ]
    const queries = []
    for (const { question, terms, expected } of cases) {
      const candidates = search.find(question, terms)
      if (expected === null) assert.equal(candidates.length, 0)
      else assert(candidates.some(item => item.name === expected), JSON.stringify(candidates))
      queries.push({ question, termsSource: terms.length ? 'fixed-fixture' : 'none', candidates: candidates.map(item => item.name) })
    }
    const focus = search.find(cases[0].question, cases[0].terms).find(item => item.name === cases[0].expected)
    assert(focus)
    const native = await call('query', { query: cases[0].question })
    const readContext = async uid => {
      const node = allowed.get(uid)
      assert(node, 'Context must be bound to the current catalog')
      const context = decodeContext(await call('context', { uid, include_content: false }), uid, node.path)
      assert.equal(context.symbol.startLine, node.line)
      assert.equal(context.symbol.endLine, node.last)
      return context
    }
    const compareEdges = (graph, expected) => {
      assert.equal(graph.partial, false)
      assert.equal(graph.truncated, false)
      const key = (source, target) => JSON.stringify([source, target])
      const evidence = new Set(snapshot.links.map(([src, dst]) => key(snapshot.nodes[src].id, snapshot.nodes[dst].id)))
      for (const edge of graph.edges) assert(evidence.has(key(edge.sourceUid, edge.targetUid)), 'Unexpected direct edge')
      assert.deepEqual(new Set(graph.nodes.filter(node => node.uid !== focus.uid).map(node => node.uid)), expected)
    }
    const graphChecks = []
    for (const direction of ['upstream', 'downstream']) {
      for (const depth of [1, 2, 3]) {
        const graph = await loadCallGraph(focus.uid, readContext, { direction, depth })
        const impact = await call('impact', { target_uid: focus.uid, direction, relationTypes: ['CALLS'], maxDepth: depth })
        assert(impact.byDepth, 'Missing live impact data')
        const reachable = new Set(Object.values(impact.byDepth).flat().map(item => item.id))
        compareEdges(graph, reachable)
        graphChecks.push({ direction, depth, nodes: graph.nodes.length - 1, edges: graph.edges.length })
      }
    }
    const oneHop = await loadCallGraph(focus.uid, readContext)
    assert.equal(oneHop.nodes.length, 9)
    assert.equal(oneHop.edges.length, 8)
    const neighbor = oneHop.nodes.find(node => node.name === 'DraftPreview')
    assert(neighbor)
    const refocused = await loadCallGraph(neighbor.uid, readContext)
    assert.equal(refocused.focusUid, neighbor.uid)
    assert(refocused.edges.some(edge => edge.sourceUid === neighbor.uid && edge.targetUid === focus.uid))
    const modelRuns = []
    for (const result of live ?? []) {
      if (result.status !== 'responded') {
        modelRuns.push(result)
        continue
      }
      const candidates = search.find(liveQuestion, result.terms)
      const match = candidates.find(item => item.uid === focus.uid)
      const graph = match ? await loadCallGraph(match.uid, readContext) : undefined
      modelRuns.push({ ...result, candidates: candidates.map(item => item.name),
        expectedFound: match !== undefined, callEdges: graph?.edges.length })
    }
    console.log(JSON.stringify({
      runtime: process.version, platform: process.platform, arch: process.arch, engine: 'GitNexus 1.6.12',
      sample: { files: sources.size, calls: snapshot.links.length, manifestSha256: hashes.digest('hex') },
      nativeQuery: { processes: native.processes?.length, definitions: native.definitions?.length, warning: native.warning?.split(' (')[0] },
      fallback: 'Node SQLite FTS5',
      queries, focus, graphChecks, refocused: refocused.nodes.find(node => node.uid === neighbor.uid)?.name,
      ...(live ? { liveQuestion, modelRuns } : {}),
    }, null, 2))
    if (modelRuns.some(run => run.status !== 'responded' || !run.expectedFound)) process.exitCode = 1
  })
} finally {
  search.close()
}
