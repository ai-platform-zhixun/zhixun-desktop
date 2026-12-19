import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, copyFile, realpath, stat } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { createHash } from 'node:crypto'

const home=resolve(import.meta.dirname,'../../../../../../AI_Project_Dev/RepoWiki-research/runtimes')
const lib=join(home,'codegraph-1.6.7/node_modules/@colbymchenry/codegraph-win32-x64/lib')
const output=resolve(import.meta.dirname,'../../dist/engines/codegraph/1.6.7')
assert.equal(await realpath(resolve(import.meta.dirname,'../../dist')),resolve(import.meta.dirname,'../../dist'))
for(const dir of [dirname(dirname(output)),dirname(output),output]){
  try{await mkdir(dir)}catch(error){if(error.code!=='EEXIST')throw error}
  assert.equal(await realpath(dir),dir)
}
assert.equal(await realpath(lib),lib)
assert.equal(JSON.parse(await readFile(join(lib,'package.json'))).version,'1.6.7')
const files=[]
for(const name of await readdir(lib,{recursive:true})) {
  const f=name.replaceAll('\\','/')
  if (!/^(?:package\.json|dist\/.*\.(?:js|sql)|dist\/extraction\/wasm\/tree-sitter-(typescript|javascript|tsx)\.wasm|node_modules\/(?!tree-sitter-wasms\/).*\.(?:json|js|cjs|mjs|wasm)|node_modules\/.*\/licen[cs]e[^/]*)$/i.test(f)) continue
  const src=join(lib,name),dest=join(output,name)
  assert.equal(await realpath(src),src)
  const info=await stat(src)
  if(!info.isFile()) continue
  await mkdir(dirname(dest),{recursive:true})
  assert.equal(await realpath(dirname(dest)),dirname(dest))
  const bytes=await readFile(src)
  try { await copyFile(src,dest,1) } catch(e) {
    if(e.code!=='EEXIST'||await realpath(dest)!==dest||!bytes.equals(await readFile(dest))) throw e
  }
  files.push({file:f,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
}
const digest=createHash('sha256').update(JSON.stringify(files.sort((a,b)=>a.file.localeCompare(b.file,'en')))).digest('hex')
assert.equal(digest,'ce4a578580cfbfd53b3aea27c3ba9a6047ae4f33250a90662fa519b4182c97a0','Review changed runtime files')
console.log(files.length,'files',files.reduce((n,f)=>n+f.bytes,0),'bytes',digest)
