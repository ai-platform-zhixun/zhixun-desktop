import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'

async function read(dir, relative, cap) {
  const path = join(dir,relative)
  const file = await lstat(path)
  if (!file.isFile() || file.size > cap || await realpath(path) !== path) throw Error('索引文件不可用')
  return readFile(path,'utf8')
}

async function main() {
  const [, , folder, raw] = process.argv
  if (!folder || !raw?.trim() || raw.length > 400) throw Error('请传入项目知识目录和符号、文件名或专题词')
  if (/^[\\/]{2}/.test(folder)) throw Error('只允许本机目录')
  const dir = resolve(folder)
  if (await realpath(dir) !== dir) throw Error('请直接使用项目知识目录')
  const meta = JSON.parse(await read(dir,'current.json',4096))
  if (meta.schema !== 1 || meta.projectId !== basename(dir) || !/^[a-f0-9]{64}$/.test(meta.generation)) throw Error('版本清单无效')
  const bytes = await read(dir,join('snapshots',meta.generation,'graph.json'),128*1024*1024)
  if (createHash('sha256').update(bytes).digest('hex') !== meta.sha256) throw Error('图谱摘要不一致')
  const graph = JSON.parse(bytes)
  if (graph.schema !== 1 || graph.generation !== meta.generation || graph.projectId !== meta.projectId) throw Error('项目或代次不匹配')
  const question = raw.trim().toLowerCase()
  const symbols = new Map(graph.symbols.map(s=>[s.uid,s]))
  const calls = new Map(graph.calls)
  const topics = graph.topics.filter(t=>(t.title+t.summary).toLowerCase().includes(question))
  const refs = new Set(topics.flatMap(t=>t.evidence.map(ref=>ref.uid)))
  const rank = s => s.uid.toLowerCase() === question || s.name.toLowerCase() === question ? 0
    : refs.has(s.uid) ? 1 : s.name.toLowerCase().includes(question) ? 2 : s.relativePath.toLowerCase().includes(question) ? 3 : 4
  const matches = graph.symbols.filter(s=>rank(s)<4).sort((a,b)=>rank(a)-rank(b))
  const reverse = new Map()
  for (const [from,targets] of graph.calls) for(const id of targets){
    if(!reverse.has(id))reverse.set(id,[])
    reverse.get(id).push(from)
  }
  const review=new Map(graph.review || [])
  const results = matches.slice(0,10).map(s=>{
    const incoming = reverse.get(s.uid) ?? []
    const seen=new Set([s.uid]),queue=[{uid:s.uid,depth:0}],upstream=[]
    for(let i=0;i<queue.length;i++){
      const {uid,depth}=queue[i]
      for(const id of reverse.get(uid)??[]){
        if(seen.has(id))continue
        seen.add(id)
        queue.push({uid:id,depth:depth+1})
        if(upstream.length<100)upstream.push({uid:id,depth:depth+1,next:uid})
      }
    }
    const pending=review.get(s.name)||[]
    const outgoing = calls.get(s.uid) ?? []
    const expand = list => list.slice(0,20).map(id=>symbols.get(id))
    // The CLI and workbench use the same shortest-path policy.
    const byId=new Map(upstream.map(entry=>[entry.uid,entry]))
    const examplePath=[]
    for(let row=upstream.find(entry=>entry.depth===2)??upstream[0];row;row=byId.get(row.next)){
      examplePath.push(symbols.get(row.uid))
    }
    examplePath.push(s)
    return {symbol:s,examplePath,callers:expand(incoming),callees:expand(outgoing),upstream,totalUpstream:seen.size-1,
      review:pending.slice(0,40),totalReview:pending.length,
      truncated:incoming.length>20||outgoing.length>20||pending.length>40||seen.size>101}
  })
  console.log(JSON.stringify({project:graph.name,engine:graph.engine,generation:graph.generation,topics,results,total:matches.length}))
}
main().catch(error=>{
  console.error(JSON.stringify({error:error.code || error instanceof SyntaxError ? '知识索引不可读，请重新生成' : error.message}))
  process.exitCode=1
})
