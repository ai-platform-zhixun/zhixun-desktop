// Generate a private pilot snapshot without replacing the pinned drawer or desktop installer.
import {execFileSync} from 'node:child_process'
import {cp,mkdir,mkdtemp,readFile,realpath,rm,writeFile} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import assert from 'node:assert/strict'

const plugin=resolve(import.meta.dirname,'..')
const root=resolve(plugin,'../..')
const drawer=await realpath(join(root,'plugin-project/dsh-worktable/01_content'))
const location=join(root,'apps/desktop/.desktop-build/ontology-012')
const json=async file=>JSON.parse(await readFile(file,'utf8'))
const selected=await json(join(root,'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'))
const entry=selected.plugins.find(p=>p.name==='dsh-worktable')
const pkg=await json(join(plugin,'package.json'))
const archive='release/'+pkg.name+'-'+pkg.version+'.tgz'
await realpath(join(plugin,archive))
await mkdir(location,{recursive:true})
const temporary=await mkdtemp(join(drawer,'.ontology-'))
try{
  for(const file of ['package.json','cordis.patch.yml','dsh.plugin.json','build.mjs','README.md','LICENSE','src','template']){
    await cp(join(drawer,file),join(temporary,file),{recursive:true})
  }
  for(const file of ['package.json','dsh.plugin.json']){
    const manifest=await json(join(temporary,file))
    assert.equal(manifest.version,entry.version)
    assert.equal(entry.version,'0.1.12')
    manifest.version='0.1.13'
    await writeFile(join(temporary,file),JSON.stringify(manifest,null,2))
  }
  const run=args=>execFileSync(process.execPath,args,{cwd:temporary,stdio:'inherit',windowsHide:true})
  run(['build.mjs'])
  run([process.env.npm_execpath,'pack','--offline','--ignore-scripts','--pack-destination',location])
  Object.assign(entry,{version:'0.1.13',artifact:'release/dsh-worktable-0.1.13.tgz',artifactOverride:'DSH_DESKTOP_ONTOLOGY_DRAWER'})
  selected.plugins.push({name:pkg.name,version:pkg.version,directory:pkg.name,artifact:archive,
    patch:'cordis.patch.yml',files:['dist/index.js','dist/client.js','dist/ontology-worker.exe','dist/NOTICE.txt','docs/development.md']})
  await writeFile(join(location,'plugins.json'),JSON.stringify(selected,null,2))
  console.log(location)
}finally{
  const actual=await realpath(temporary)
  assert.ok(actual===temporary&&dirname(actual)===drawer)
  await rm(actual,{recursive:true,force:true})
}
