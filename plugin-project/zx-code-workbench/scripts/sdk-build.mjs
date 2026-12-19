import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, copyFile, realpath, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const inputs = resolve(import.meta.dirname,'../../../../../AI_Project_Dev/RepoWiki-research/runtimes')
export const networkModules = join(inputs,'network/node_modules')
export async function buildEngine(esbuild) {
  // Verify the curated SDK input and digest before bundling. Never run npm on a user's machine.
  await import('./research/slim.mjs')
  const root = resolve(import.meta.dirname,'../dist/engines/codegraph/1.6.7')
  const out = resolve(import.meta.dirname,'../dist/structure')
  await mkdir(join(out,'wasm'),{recursive:true})
  assert.equal(await realpath(join(out,'wasm')),join(out,'wasm'))
  await esbuild.build({
    absWorkingDir:root, mainFields:['module','main'], platform:'node', target:'node24', format:'cjs', bundle:true, minify:true, outdir:out,
    entryPoints:{index:'dist/index.js','parse-worker':'dist/extraction/parse-worker.js'},
    define: Object.fromEntries(Object.entries({
      CODEGRAPH_NO_STORE_WORKER:'1', CODEGRAPH_NO_PARALLEL_RESOLVE:'1', CODEGRAPH_KERNEL:'0',
      DO_NOT_TRACK:'1', CODEGRAPH_TELEMETRY:'0', CODEGRAPH_NO_UPDATE_CHECK:'1', CODEGRAPH_NO_DAEMON:'1',
    }).map(([k,v])=>['process.env.'+k,JSON.stringify(v)])),
    plugins:[{name:'offline-sdk',setup(build){
      build.onLoad({filter:/[\\/]lazy-engine\.js$/},async ({path})=>{
        const code=await readFile(path,'utf8')
        assert(code.includes("require('./mcp').MCPServer"))
        return {contents:code.replace("require('./mcp').MCPServer","undefined")}
      })
      build.onLoad({filter:/[\\/]mcp[\\/]version\.js$/},()=>({contents:"exports.CodeGraphPackageVersion='1.6.7'"}))
    }}],metafile:true,
  }).then(({metafile})=>{
    const unexpected = Object.keys(metafile.inputs).filter(f=>/^dist\/(telemetry|bin|installer|ui-server|mcp|upgrade)\//.test(f) && !/^dist\/mcp\/(version|dynamic-boundaries)\.js$/.test(f))
    assert.deepEqual(unexpected,[])
  })
  await writeFile(join(out,'package.json'),'{"type":"commonjs"}\n')
  await copyFile(join(root,'dist/db/schema.sql'),join(out,'schema.sql'))
  await copyFile(join(root,'node_modules/web-tree-sitter/tree-sitter.wasm'),join(out,'tree-sitter.wasm'))
  for (const lang of ['javascript','typescript','tsx']) {
    const f='tree-sitter-'+lang+'.wasm'
    await copyFile(join(root,'dist/extraction/wasm',f),join(out,'wasm',f))
  }
  const notices = []
  for (const name of ['codegraph','tree-sitter-typescript','tree-sitter-javascript']) {
    const text = await readFile(join(inputs,'codegraph-1.6.7','LICENSE.'+name),'utf8')
    assert.match(text,/Permission is hereby granted/)
    notices.push(name+'\n'+text)
  }
  for (const base of [join(root,'node_modules'),networkModules]) {
    for(const path of (await readdir(base,{recursive:true})).sort()){
      if(!/[/\\]licen[cs]e[^/\\]*$/i.test(path)) continue
      notices.push(path.replaceAll('\\','/')+'\n'+await readFile(join(base,path),'utf8'))
    }
  }
  await writeFile(join(out,'NOTICE.txt'),notices.join('\n\n'))
  for(const f of ['index.js','parse-worker.js']){
    const text = await readFile(join(out,f),'utf8')
    assert(!/telemetry\.getcodegraph|AI_Project_Dev/i.test(text))
    console.log(f,createHash('sha256').update(text).digest('hex'))
  }
}
