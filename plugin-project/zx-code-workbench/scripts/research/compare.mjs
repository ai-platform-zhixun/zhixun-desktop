/** Development only. Compare the same frozen sources. Do not publish snapshots with the plugin. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { indexServer } from '../../src/host/project-index.ts'

export const lab = resolve(import.meta.dirname, '../../../../../../AI_Project_Dev/RepoWiki-research')
const plugins = resolve(import.meta.dirname, '../../..')
const root = join(lab, '.engine', 'workbench-sample')
const fromLab = name => import(pathToFileURL(join(lab, name)).href)
const { withGitNexus } = await fromLab('.engine/mcp.mjs')
const { inspect, checkSource } = await fromLab('.engine/verify.mjs')
const json = async name => JSON.parse(await readFile(join(lab,name), 'utf8'))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

async function typescript(files, changed) {
  const temp = await mkdtemp(join(tmpdir(), 'zx-engine-proof-'))
  try {
    for (const [path,hash] of Object.entries(files)) {
      assert.match(path, /^(?:[\w.-]+\/)+[\w.-]+\.tsx?$/)
      assert(!path.split('/').some(part=>part==='..'||part==='.'))
      const file = join(root,path)
      assert.equal(await realpath(file),file)
      const bytes = await readFile(file)
      assert.equal(digest(bytes),hash)
      const local = join(plugins,path)
      try {
        if (await realpath(local)!==local || digest(await readFile(local))!==hash) changed.push(path)
      } catch { changed.push(path) }
      const to = join(temp,'plugin-project',path)
      await mkdir(dirname(to),{ recursive:true })
      await writeFile(to,bytes,{flag:'wx'})
    }
    const index = await indexServer(temp)
    try {
      assert.equal(index.files,Object.keys(files).length)
      const nodes = Array.from(index.symbols.values(), s=>({
        name:s.name, path:s.relativePath.replace(/^plugin-project\//,''), line:s.startLine, id:s.uid,
      }))
      const ids = new Map(nodes.map((n,i)=>[n.id,i]))
      const links = Array.from(index.calls,([id,v])=>Array.from(v.outgoing,to=>[ids.get(id),ids.get(to)])).flat()
      assert.equal(links.length,index.callCount)
      return {nodes,links}
    } finally { index.search.close() }
  } finally { await rm(temp,{recursive:true,force:true}) }
}

// The GitNexus query is fixed. No user-supplied expressions or repository paths.
async function verifyMcp(data,focus) {
  checkSource()
  await withGitNexus(async call=>{
    const expected = data.links.map(([a,b])=>JSON.stringify([data.nodes[a].id,data.nodes[b].id])).sort()
    const statement = "MATCH (a)-[r:CodeRelation]->(b) WHERE r.type='CALLS' RETURN a.id AS source,b.id AS target ORDER BY a.id,b.id"
    const actual = []
    for(let offset=0;offset<=expected.length;offset+=38) {
      const result = await call('cypher',{statement:statement+' SKIP '+offset+' LIMIT 38'})
      const rows = result.markdown.trim().split('\n').slice(2)
      assert.equal(rows.length,result.row_count)
      for(const row of rows) actual.push(JSON.stringify(row.slice(1,-1).split('|').map(s=>s.trim())))
      if(rows.length<38) break
    }
    assert.deepEqual(actual,expected,'GitNexus CALLS changed, review the sample before comparing')
    const proof = await inspect(call,focus,2)
    assert(proof.upstream.consistent && proof.downstream.consistent)
    console.log('GitNexus MCP verified',actual.length,'rows,',new Set(actual).size,'distinct directed pairs, 2-hop impact verified')
  })
}

function measure({nodes,links}) {
  const focus = nodes.findIndex(n=>n.name==='loadSessionWorkbench' && n.path.endsWith('/sessionNavigation.ts'))
  assert(focus>=0 && nodes[focus].line===79)
  const pairs = Array.from(new Map(links.map(([a,b])=>[a+':'+b,[a,b]])).values())
  const from = pairs.filter(([,b])=>b===focus).map(([a])=>nodes[a].name)
  const to = pairs.filter(([a])=>a===focus).map(([,b])=>nodes[b].name)
  assert.deepEqual([...to].sort(),['isRecord','isWorkbenchDoc','nonempty','readWorkbenchReceipt'])
  return {focus,pairs,from,to,rows:links.length}
}

export async function compare() {
  const original = await json('code-graph.json')
  const gitnexus = await json('mcp-graph.json')
  const changed = []
  const ts = await typescript(gitnexus.files,changed)
  const gn = measure(gitnexus)
  await verifyMcp(gitnexus,gn.focus)
  const views = {}
  const trial=await json('runtimes/sample-trial.json')
  const digest=createHash('sha256')
  for(const [path,hash] of Object.entries(gitnexus.files)) digest.update(JSON.stringify([path,hash]))
  assert.equal(trial.manifest,digest.digest('hex'))
  for(const [key,graph] of Object.entries({gitnexus,codegraph:trial.codegraph,graphify:trial.graphify,typescript:ts})) {
    const {focus,pairs,from,to,rows} = measure(graph)
    console.log(key,graph.nodes.length,'nodes',rows,'rows',pairs.length,'pairs',from,to)
    const nodes = graph.nodes.map(({name,path,line,kind})=>({name,file:basename(path)||'外部引用',line,kind:kind??'代码符号'}))
    const spots = [focus,...pairs.filter(([a])=>a===focus).map(([,b])=>b)]
    views[key]={nodes,links:pairs.map(([a,b])=>[a,b,'调用']),spots,rows,from,to}
  }
  // Strict correspondence, not an accuracy score. Never match on a name alone.
  function anchoredPairs(graph) {
    const anchors = graph.nodes.map(s=>JSON.stringify([s.path,s.line,s.name]))
    const seen = new Set(), ambiguous = new Set()
    for(const a of anchors) {
      if(seen.has(a)) ambiguous.add(a)
      seen.add(a)
    }
    return new Set(graph.links.filter(([a,b])=>!ambiguous.has(anchors[a])&&!ambiguous.has(anchors[b]))
      .map(([a,b])=>JSON.stringify([anchors[a],anchors[b]])))
  }
  const tsPairs = anchoredPairs(ts)
  const shared = Array.from(anchoredPairs(gitnexus)).filter(k=>tsPairs.has(k)).length
  console.log('Pairs with identical paths, start lines and names at both ends', shared)
  console.log('Changed files',changed.map(p=>basename(p)))
  return {original,views,changed:changed.map(p=>basename(p)),shared}
}

if (process.argv[1]===import.meta.filename) await compare()
