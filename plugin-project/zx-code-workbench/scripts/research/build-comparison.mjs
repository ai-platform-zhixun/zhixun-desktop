import assert from 'node:assert/strict'
import { readFile, writeFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { compare, lab } from './compare.mjs'

const require = createRequire(join(lab,'package.json'))
const {build} = require('esbuild')
const {original,views,changed,shared} = await compare()
const load = name => readFile(join(lab,name),'utf8')
const canvas = await load('Network.tsx')
const originalSteps = [
  ['入口清单','publishedWorktables','published.tsx'], ['注册主面板','registerPanel','client.ts'],
  ['自带面板','DevelopmentSample','published.tsx'], ['检测数图','visualAvailable','published.tsx'],
  ['显示入口','entries','published.tsx'], ['切换工作台','toggle','published.tsx'],
]
const ids = originalSteps.map(([,name,file])=>original.nodes.findIndex(n=>n.name===name&&n.file===file))
assert(ids.every(i=>i>=0))
const mapping = {loadSessionWorkbench:'加载历史作品',readWorkbenchReceipt:'读取凭据',isRecord:'核对对象',nonempty:'检查非空',isWorkbenchDoc:'校验作品'}
const sources = { original:{...original,spots:ids,rows:original.links.length}, ...views }
const labels = {}
for(const [key,view] of Object.entries(sources)) {
  const demo = key==='original'
  const spots = view.spots.map((id,i)=>{
    const {name,file,line} = view.nodes[id]
    return {key:String(id),title:demo?originalSteps[i][0]:mapping[name],name,file,line}
  })
  const edges = demo ? [[0,2],[0,3],[1,3],[2,4],[3,4],[4,5]] : [[0,1],[0,2],[0,3],[0,4]]
  const lines = edges.map(([a,b])=>({a:spots[a].key,b:spots[b].key}))
  labels[key]={spots,lines,rows:view.rows,pairs:view.links.length,from:view.from}
  if(demo) continue
  // Preserve the spatial landmarks of the original canvas across provider changes.
  const groups = new Map()
  for(const n of original.nodes) {
    if(!groups.has(n.file)) groups.set(n.file,[])
    groups.get(n.file).push(n)
  }
  const degree=view.nodes.map(()=>0)
  for(const [a,b] of view.links){degree[a]++;degree[b]++}
  const extra = ['App.tsx','GalleryDraftReview.tsx','WorkbenchToolCard.tsx','外部引用']
  view.nodes.forEach((n,i)=>{
    const group=groups.get(n.file)
    const anchor=group?.find(a=>a.name===n.name&&a.line===n.line) ??
      group?.reduce((a,b)=>Math.abs(a.line-n.line)<Math.abs(b.line-n.line)?a:b)
    const j=extra.indexOf(n.file)
    assert(anchor||j>=0)
    const [cx,cy]=anchor?[anchor.x,anchor.y]:[[250,10],[-228,-36],[90,214],[270,195]][j]
    const r=anchor?Math.min(32,Math.abs(n.line-anchor.line)+6):22+Math.sqrt(i%55)*10
    Object.assign(n,{x:cx+r*Math.cos(i*2.4),y:cy+r*Math.sin(i*2.4),
      c:anchor?.c??j,r:Math.min(8,1.65+Math.sqrt(degree[i])*.78)})
  })
}

// Bind one immutable dataset per imported original renderer. Fail closed if its API changes.
const renderer = key=>{
  const view=sources[key]
  assert(view)
  let src=canvas
  function swap(pattern,replacement) {
    const next=src.replace(pattern,()=>replacement)
    assert.notEqual(next,src,'Review Network.tsx compatibility: '+pattern)
    src=next
  }
  swap("import dataset from './code-graph.json'",'const dataset='+JSON.stringify({nodes:view.nodes,links:view.links}))
  swap(/ const ids=spots\.map[^\n]+/,' const ids=spots.map(s=>Number(s.key))')
  if(key!=='original'){
    swap(/export const stats=[^\n]+/,'export const stats='+JSON.stringify(view.nodes.length+' 节点 / '+view.rows+' 条记录 / '+view.links.length+' 对调用'))
    swap('亮线为功能路径','亮线为直接调用')
    swap('细线表示定义、引用、调用或导入。亮线表示问题涉及的功能路径，虚线表示修改建议。','细线为当前样本解析出的调用。亮线为所选函数的直接下游。相同调用方和目标只画一次。')
  }
  return src
}
const out=await build({
  stdin:{contents:await readFile(join(import.meta.dirname,'view.tsx'),'utf8'),resolveDir:lab,loader:'tsx'},
  plugins:[{name:'repo-wiki-canvas',setup(b){
    b.onResolve({filter:/^network:/},a=>({path:a.path.slice(8),namespace:'network'}))
    b.onLoad({filter:/.*/,namespace:'network'},a=>({contents:renderer(a.path),loader:'tsx',resolveDir:lab}))
  }}],
  define:{'process.env.NODE_ENV':'"production"',RESEARCH:JSON.stringify({labels,changed,shared})},
  bundle:true,minify:true,write:false,
})
const css = (await load('graph.css'))+'\n'+await readFile(join(import.meta.dirname,'view.css'),'utf8')
const html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'">'+
  '<title>智询 · 功能图谱对照</title><style>'+css+'</style></head><body><div id="app"></div><script>'+
  out.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body></html>'
const destination=join(lab,'engine-comparison.html')
const staging=destination+'.'+process.pid+'.tmp'
try {
  await writeFile(staging,html,{flag:'wx'})
  await rename(staging,destination)
} finally {await rm(staging,{force:true})}
console.log(destination)
