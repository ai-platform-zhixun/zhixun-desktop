// Keep parallel edits in the live checkout from invalidating an acceptance run.
// Materialize only the files and package names already authorized by the indexer.
import assert from 'node:assert/strict'
import { mkdir, realpath, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { snapshot } from '../src/host/project-index.ts'

const base=await realpath(process.argv[2])
const destination=join(base,'sources')
await mkdir(destination)
for (const name of ['zhixun-desktop','zhixun-server']) {
  const source=await realpath(resolve(import.meta.dirname,'../../../..',name))
  const original=await snapshot(source)
  const root=join(destination,name)
  const files=new Map(original.sources)
  for (const [pkg,[entry]] of Object.entries(original.paths)) {
    if (!pkg.endsWith('/*')) files.set(entry.slice(0,-'/src/index'.length)+'/package.json',JSON.stringify({name:pkg}))
  }
  const folders=new Set()
  for (const [path,body] of files) {
    assert.ok(path.startsWith('/repo/') && !path.split('/').includes('..'))
    const target=join(root,path.slice(6))
    const dir=dirname(target)
    if (!folders.has(dir)) {
      await mkdir(dir,{recursive:true})
      assert.equal(await realpath(dir),dir)
      folders.add(dir)
    }
    await writeFile(target,body,{flag:'wx'})
  }
  assert.equal((await snapshot(root)).generation,original.generation)
  console.log('Snapshot', name, original.sources.size, original.generation)
}
