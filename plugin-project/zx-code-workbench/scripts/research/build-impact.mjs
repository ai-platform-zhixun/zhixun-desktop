import {createRequire} from 'node:module'
import {readFile,writeFile,rename,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {gzipSync} from 'node:zlib'
const here=import.meta.dirname
const lab=resolve(here,'../../../../../../AI_Project_Dev/RepoWiki-research')
const home=join(lab,'runtimes')
const modules=join(home,'network/node_modules')
const {build}=createRequire(join(lab,'package.json'))('esbuild')
const text=async path=>readFile(path,'utf8')
async function bundle(entry){
  const out=await build({entryPoints:[join(here,entry)],nodePaths:[modules,join(lab,'node_modules')],bundle:true,minify:true,platform:'browser',write:false,define:{'process.env.NODE_ENV':'"production"'}})
  return out.outputFiles[0].text
}
const data={}
for(const project of ['desktop','server']){
  const {manifest,codegraph}=JSON.parse(await text(join(home,project+'-trial.json')))
  const {nodes,links,references,review,metrics}=codegraph
  const calls=Array.from(new Set(links.map(([a,b])=>a+':'+b)),s=>s.split(':').map(Number))
  const contents={nodes,links:calls,references,review:review.filter(r=>r[3].length===0),metrics}
  data[project]={manifest,files:metrics.files,count:nodes.length,calls:calls.length,init:gzipSync(JSON.stringify(contents)).toString('base64')}
}
const license=[]
for(const name of ['sigma','graphology','graphology-utils','events','react','react-dom','lucide-react']){
  const dir=join(['react','react-dom','lucide-react'].includes(name)?join(lab,'node_modules'):modules,name)
  const names=await import('node:fs/promises').then(fs=>fs.readdir(dir))
  const f=names.find(n=>/^licen[cs]e(\.(txt|md))?$/i.test(n))
  if(f)license.push(name+'\n'+await text(join(dir,f)))
}
const boot='window.PILOT='+JSON.stringify({data,license,worker:await bundle('impact-worker.mjs')})+';\n'+await bundle('impact.jsx')
const html='<!DOCTYPE html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; worker-src blob:; connect-src \'none\'"><title>智询 · 代码影响分析</title><style>'+await text(join(here,'impact.css'))+'</style><div id="app"></div><script>'+boot.replaceAll('</script','<\\/script')+'</script></html>'
const path=join(lab,'impact.html')
const tmp=path+'.'+process.pid+'.tmp'
try{
  await writeFile(tmp,html,{flag:'wx'})
  await rename(tmp,path)
}finally{await rm(tmp,{force:true})}
console.log(path,Buffer.byteLength(html))
