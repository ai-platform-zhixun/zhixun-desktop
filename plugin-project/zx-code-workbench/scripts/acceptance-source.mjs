// Keep parallel edits in the live checkout from invalidating an acceptance run.
// Materialize only the files and package names already authorized by the indexer.
import assert from 'node:assert/strict'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { snapshot } from '../src/host/project-index.ts'

const base=await realpath(process.argv[2])
const destination=join(base,'sources')
await mkdir(destination)
const desktop = resolve(import.meta.dirname,'../../..')
const projects = new Map([['zhixun-desktop',desktop],['zhixun-server',resolve(desktop,'../zhixun-server')]])
// Release verification grants Office its own project, never follows the desktop junction.
if (process.argv.includes('--office')) {
  const office = await realpath(resolve(desktop,process.env.ZHIXUN_OFFICE_SOURCE || '../zhixun-plugin/plugins/zx-office'))
  const manifest = join(office,'package.json')
  assert.equal(await realpath(manifest),manifest)
  assert.equal(JSON.parse(await readFile(manifest,'utf8')).name,'zx-office','Check ZHIXUN_OFFICE_SOURCE')
  projects.set('zx-office',office)
}
for (const [name,project] of projects) {
  const source=await realpath(project)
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
