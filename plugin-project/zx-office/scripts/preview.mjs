import { previewManifest } from '../../../scripts/zhixun-preview-manifest.mjs'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile, mkdtemp, rm, cp } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { version } from './version.mjs'
const root = resolve(import.meta.dirname,'..')
const desktop = resolve(root,'../../apps/desktop')
const cache = join(desktop,'.desktop-build')
const target = join(cache,'zx-office-'+version)
const drawer = resolve(root,'../dsh-worktable/01_content')
const release = join(root,'release')
const read = file => readFile(file,'utf8')
const run = (args,cwd=root) => execFileSync(process.execPath,args,{ cwd, stdio:'inherit' })
const npm = process.env.npm_execpath
if (!npm) throw Error('Use npm.cmd run dev')
process.env.npm_config_offline='true'
await mkdir(release,{recursive:true})
run(['scripts/build.mjs'])
const pack = cwd => run([npm,'pack','--offline','--ignore-scripts','--silent','--pack-destination',release],cwd)
pack(root)
await mkdir(target,{recursive:true})
// Keep previous drawer archives intact. Use the same 20px slot in the expanded list and rail.
const drawerVersion='0.1.7'
const drawerArchive='dsh-worktable-'+drawerVersion+'.tgz'
const officeEntry=`
  {
    id: 'zx-office',
    name: 'published.office.name',
    collapseSidebar: true,
    icon: <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{display:'block'}}>
      <path fill="#3478E5" d="M4.5 1h7L17.5 7v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z"/>
      <path fill="#BFD9FF" d="M11.5 1v4.5A1.5 1.5 0 0 0 13 7h4.5Z"/>
      <path stroke="white" strokeWidth="1.4" strokeLinecap="round" d="M6 9h8M6 12h8M6 15h5"/>
    </svg>,
  },`
async function buildDrawer() {
  const temp = await mkdtemp(join(target,'drawer-'))
  try {
    for (const file of ['package.json','dsh.plugin.json','cordis.patch.yml','LICENSE','README.md']) {
      const data = await read(join(drawer,file))
      await writeFile(join(temp,file),file.endsWith('.json') ? data.replace('"version": "0.1.1"','"version": "'+drawerVersion+'"') : data)
    }
    await cp(join(drawer,'src'),join(temp,'src'),{recursive:true})
    await cp(join(drawer,'template'),join(temp,'template'),{recursive:true})
    const entries = join(temp,'src/client/published.tsx')
    const key = 'export const publishedWorktables: readonly PublishedWorktable[] = ['
    const roster = await read(entries)
    assert.equal(roster.split(key).length,2)
    await writeFile(entries,roster.replace(key,key+officeEntry))
    const locale = join(temp,'src/client/locales.ts')
    const localized = (await read(locale)).replace("'published.code.name': '代码知识工作台'", "'published.office.name': '文档工作台',\n  'published.code.name': '代码知识工作台'")
      .replace("'published.code.name': 'Code knowledge workbench'", "'published.office.name': 'Document workbench',\n  'published.code.name': 'Code knowledge workbench'")
    assert.equal(localized.split('published.office.name').length,3)
    await writeFile(locale,localized)
    const builder = (await read(join(drawer,'build.mjs'))).replace("from 'esbuild'", "from '"+new URL('file:///'+join(drawer,'node_modules/esbuild/lib/main.js').replaceAll('\\','/')).href+"'")
      .replaceAll('  bundle: true,','  bundle: true, nodePaths: ['+JSON.stringify(join(drawer,'node_modules'))+'],')
    await writeFile(join(temp,'build.mjs'),builder)
    run(['build.mjs'],temp)
    pack(temp)
  } finally { await rm(temp,{recursive:true,force:true,maxRetries:4}) }
}
if (!existsSync(join(release,drawerArchive))) await buildDrawer()
const manifest = await previewManifest()
assert.equal(manifest.plugins.find(item=>item.name==='dsh-worktable')?.version,drawerVersion)
const output = join(target,'preview-plugins.json')
await writeFile(output,JSON.stringify(manifest,null,2)+'\n')
console.log('Prepared integrated preview manifest',output)
