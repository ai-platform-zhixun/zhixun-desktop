import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile, mkdtemp, rm, cp } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { version } from './version.mjs'
const root = resolve(import.meta.dirname,'..')
const desktop = resolve(root,'../../apps/desktop')
const cache = join(desktop,'.desktop-build')
const candidate = join(cache,'zx-code-workbench-candidate-011')
const target = join(cache,'zx-office-'+version)
const drawer = resolve(root,'../dsh-worktable/01_content')
const release = join(root,'release')
const read = file => readFile(file,'utf8')
const run = (args,cwd=root) => execFileSync(process.execPath,args,{ cwd, stdio:'inherit' })
const npm = process.env.npm_execpath
if (!npm) throw Error('Use npm.cmd run dev')
process.env.npm_config_offline='true'
run(['scripts/build.mjs'])
const pack = cwd => run([npm,'pack','--offline','--ignore-scripts','--silent','--pack-destination',release],cwd)
pack(root)
await mkdir(target,{recursive:true})
for (const folder of ['runtime','electron']) {
  if (!existsSync(join(target,folder))) await cp(join(candidate,folder),join(target,folder),{recursive:true})
}
// Keep previous drawer archives intact. Use the same 20px slot in the expanded list and rail.
const drawerVersion='0.1.6'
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
  },
  {
    id: 'zx-sheets',
    name: 'published.sheets.name',
    collapseSidebar: true,
    icon: <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{display:'block'}}>
      <rect x="1" y="2" width="18" height="16" rx="2.5" fill="#148456"/>
      <rect x="3.5" y="5" width="13" height="10" rx=".6" fill="none" stroke="white" strokeWidth="1.3"/>
      <path stroke="white" strokeWidth="1.25" d="M3.5 8h13M3.5 11.5h13M8.5 8v7"/>
    </svg>,
  },
  {
    id: 'zx-slides',
    name: 'published.slides.name',
    collapseSidebar: true,
    icon: <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{display:'block'}}>
      <rect x="1" y="2" width="18" height="14" rx="2.5" fill="#C44B25"/>
      <path d="M10 5a4 4 0 1 0 4 4h-4zM11 4v4h4a4 4 0 0 0-4-4Z" fill="white"/>
      <path d="M10 15v3m-4 0h8" stroke="#C44B25" strokeWidth="1.6" strokeLinecap="round"/>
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
    const labels=localized.replace("'published.office.name': '文档工作台',","'published.office.name': '文档工作台',\n  'published.sheets.name': 'Excel 工作台',\n  'published.slides.name': 'PPT 工作台',")
      .replace("'published.office.name': 'Document workbench',","'published.office.name': 'Document workbench',\n  'published.sheets.name': 'Excel workbench',\n  'published.slides.name': 'PPT workbench',")
    assert.equal(labels.split('published.sheets.name').length,3)
    assert.equal(labels.split('published.slides.name').length,3)
    await writeFile(locale,labels)
    const builder = (await read(join(drawer,'build.mjs'))).replace("from 'esbuild'", "from '"+new URL('file:///'+join(drawer,'node_modules/esbuild/lib/main.js').replaceAll('\\','/')).href+"'")
      .replaceAll('  bundle: true,','  bundle: true, nodePaths: ['+JSON.stringify(join(drawer,'node_modules'))+'],')
    await writeFile(join(temp,'build.mjs'),builder)
    run(['build.mjs'],temp)
    pack(temp)
  } finally { await rm(temp,{recursive:true,force:true,maxRetries:4}) }
}
if (!existsSync(join(release,drawerArchive))) await buildDrawer()
const manifest = JSON.parse(await read(join(cache,'visual-studio-1.8.123','preview-plugins.json')))
assert.ok(manifest.plugins.some(p=>p.name==='zx-visual-workbench' && p.version==='1.8.123'))
const slot = manifest.plugins.find(item=>item.name==='dsh-worktable')
slot.version=drawerVersion
slot.directory='zx-office'
slot.artifact='release/'+drawerArchive
delete slot.artifactOverride
manifest.plugins.push({name:'zx-office',version,directory:'zx-office',artifact:'release/zx-office-'+version+'.tgz',
  patch:'cordis.patch.yml',files:['dist/index.js','dist/client.js','dist/LICENSE','dist/NOTICE']})
process.env.DSH_DESKTOP_PLUGINS_MANIFEST = join(target,'preview-plugins.json')
await writeFile(process.env.DSH_DESKTOP_PLUGINS_MANIFEST, JSON.stringify(manifest,null,2))
Object.assign(process.env,{ DSH_DESKTOP_TARGET_BUILD_DIR:target,DSH_DESKTOP_PILOT:'1',DSH_DESKTOP_OFFLINE:'1',
  DSH_DESKTOP_TARGET_PLATFORM:'win32',DSH_DESKTOP_TARGET_ARCH:'x64',DSH_DESKTOP_UNSIGNED:'1' })
run(['--import','tsx','scripts/prepare-package-set.ts',...['dsh','vendor','landlock'].flatMap(dir=>['--from',join(candidate,'packed',dir)])],desktop)
run(['--import','tsx','scripts/prepare-dsh.ts'],desktop)
