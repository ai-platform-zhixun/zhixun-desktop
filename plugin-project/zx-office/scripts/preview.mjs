import { previewManifest } from '../../../scripts/zhixun-preview-manifest.mjs'
import './pack.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { version } from './version.mjs'
const root = resolve(import.meta.dirname,'..')
const desktop = resolve(root,'../../apps/desktop')
const cache = join(desktop,'.desktop-build')
const target = join(cache,'zx-office-'+version)
await mkdir(target,{recursive:true})
const manifest = await previewManifest()
assert.equal(manifest.plugins.find(item=>item.name==='zx-office')?.version,version)
const output = join(target,'preview-plugins.json')
await writeFile(output,JSON.stringify(manifest,null,2)+'\n')
console.log('Prepared integrated preview manifest',output)
