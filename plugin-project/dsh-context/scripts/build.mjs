import { execSync } from 'node:child_process'
import { copyFile, mkdir, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'tsdown'

const root = fileURLToPath(new URL('..', import.meta.url))
const zodLicense = fileURLToPath(new URL('./LICENSE', import.meta.resolve('zod/package.json')))

process.chdir(root)
delete process.env.DSH_CTX_WATCH
await build({ config: true })
await copyFile(zodLicense, join(root, 'dist', 'LICENSE.zod'))

if (process.argv.includes('--pack')) {
  const release = join(root, 'release')
  await mkdir(release, { recursive: true })
  const [archive] = JSON.parse(execSync('npm pack --offline --ignore-scripts --pack-destination release --json', {
    cwd: root,
    encoding: 'utf8',
  }))
  const filename = archive.filename.replaceAll('+', '-')
  if (filename !== archive.filename) await rename(join(release, archive.filename), join(release, filename))
  console.log(join('release', filename))
}
