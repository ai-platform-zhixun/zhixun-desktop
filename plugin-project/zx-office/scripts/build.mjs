import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { mkdir, copyFile } from 'node:fs/promises'
import { version } from './version.mjs'
const root = resolve(import.meta.dirname,'..')
const kw = resolve(root,'../../../KnowWork-research/GenOffice-KW')
const require = createRequire(join(kw,'package.json'))
const { build } = require('esbuild')
const common = { absWorkingDir:root, bundle:true, logLevel:'warning' }
await build({ ...common, entryPoints:['src/index.ts'], outfile:'dist/index.js', platform:'node', format:'esm',
  target:'node24', define:{ RUNTIME: JSON.stringify(join(root,'runtime','native-brand-'+version)), ELECTRON:JSON.stringify(require('electron')) } })
if (!process.argv.includes('--host')) {
  await build({ ...common, entryPoints:['src/client.tsx'], outfile:'dist/client.js', platform:'browser', format:'cjs',
    target:'es2022', jsx:'automatic', external:['react','react/jsx-runtime'], loader:{ '.css':'text' },
    banner:{ js:"window.__ModuleLoader__.load({ id:'zx-office', factory(require) {const module={exports:{}};const exports=module.exports;" },
    footer:{ js:'return module.exports; } });' } })
  await mkdir(join(root,'release'),{ recursive:true })
  for(const file of ['LICENSE','NOTICE']) await copyFile(join(kw,file),join(root,'dist',file))
}
