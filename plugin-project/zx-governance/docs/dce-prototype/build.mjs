import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import path from 'node:path'
import assert from 'node:assert/strict'

const root=path.resolve(import.meta.dirname,'../../../..')
const [input,output]=process.argv.slice(2).map(p=>path.resolve(p))
const local=createRequire(path.join(output,'build.cjs'))
const esbuild=local(root+'/node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild')
const read=name=>readFileSync(path.join(input,name))
const json=name=>JSON.parse(read(name+'.json'))
const hex=bytes=>createHash('sha256').update(bytes).digest('hex')
const report=json('report'), v=json('verified'), x=json('extra')
const engine=read('local-engine.js').toString()
assert.equal(hex(read('source.pdf')),report.source)
assert.equal(report.source,'25a3ca43b1b3f6e101da389171c9bcd90f5e7af4cf549d1a4345d8aec36cd4b7')
assert.equal(hex(read('revision.pdf')),json('revision').hash)
assert.equal(hex(engine),v.engine)
assert.equal(x.engine,v.engine)
assert.equal(report.clauses.length,74)
const rows=[...v.rows,...x.stress].map((r,i)=>({q:r.query,need:r.ref?[r.ref]:[],group:i<84?'固定题':'口语题'}))
for(const r of x.pairs)rows.push({q:r.query,need:r.refs,group:'跨条题'})
assert.equal(rows.length,103)
const pages=JSON.parse(execFileSync('python',['-c',
  "import pymupdf,base64,json; doc=pymupdf.open('source.pdf'); print(json.dumps([base64.b64encode(p.get_pixmap(matrix=pymupdf.Matrix(1.65,1.65),alpha=False).tobytes('jpg',jpg_quality=88)).decode() for p in doc]))"
],{cwd:input,maxBuffer:20e6}))
assert.equal(pages.length,18)
const data={pages,docs:report.clauses,source:report.source,rows,chapters:report.chapters,
  raw:read('raw.txt').toString().split(/\r?\n/),revision:read('revision-check.png').toString('base64'),
  old:json('revision').hash,table:[8,9].map(id=>read('table-'+id+'.png').toString('base64'))}
const dep=path.join(output,'node_modules')
const result=await esbuild.build({entryPoints:[path.join(import.meta.dirname,'app.tsx')],nodePaths:[dep],
  write:false,bundle:true,platform:'browser',target:'chrome115',jsx:'automatic',minify:true,
  define:{'process.env.NODE_ENV':'"production"'}})
const tw=await local('tailwindcss').compile(readFileSync(path.join(dep,'tailwindcss/theme.css'),'utf8')+'\n@tailwind utilities;')
const css=tw.build(['flex','items-center','inline-flex','justify-center','gap-2','gap-3','shrink-0','min-w-0','w-full','flex-wrap','font-medium','flex-1','rounded-lg','transition-colors','disabled:pointer-events-none','disabled:opacity-50','justify-between','truncate','flex-col','text-left'])
const inline=s=>s.replaceAll('</script','<\\/script')
const page='<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';img-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\';base-uri \'none\';form-action \'none\'"><title>智询 · 大商所制度治理工作台</title><style>'+css+'\n'+readFileSync(path.join(import.meta.dirname,'app.css'),'utf8')+'</style><body><div id="root"></div><script>window.inputData='+JSON.stringify(data).replaceAll('<','\\u003c')+';window.lookup=(()=>{'+inline(engine)+'\nreturn resolve})();</script><script>'+inline(result.outputFiles[0].text)+'</script></body></html>'
writeFileSync(path.join(output,'workbench.html'),page)
console.log('workbench.html',Buffer.byteLength(page),'bytes')
