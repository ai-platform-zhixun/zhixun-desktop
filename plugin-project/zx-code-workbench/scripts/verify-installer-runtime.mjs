import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdtemp, realpath, rm, rmdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { acceptTestInstaller } from '../../../apps/desktop/scripts/installer-retention.ts'

const repository = fileURLToPath(new URL('../../../', import.meta.url))
const installer = resolve(process.argv[2] ?? join(repository, 'dist/dce-super-harness/DCE SUPER HARNESS.exe'))
const archiver = join(repository, 'apps/desktop/.desktop-build/preview-tools/win-x64/7za.exe')
const member = 'resources\\runtime\\primary-runtime\\dependencies\\node\\bin\\node.exe'
const probe = fileURLToPath(new URL('./verify-m0.mjs', import.meta.url))

async function hash(path) {
  const digest = createHash('sha256')
  for await (const bytes of createReadStream(path)) digest.update(bytes)
  return digest.digest('hex')
}

async function run(file, args, { acceptTrailer = false, ...options } = {}) {
  const child = spawn(file, args, { windowsHide: true, ...options })
  const output = []
  for (const stream of [child.stdout, child.stderr]) stream?.on('data', bytes => output.push(bytes))
  await new Promise((fulfill, reject) => {
    child.once('error', reject)
    child.once('close', code => {
      const log = Buffer.concat(output).toString()
      if (code === 0 || acceptTrailer && code === 1 && log.includes('There are data after the end of archive')
        && !/\berrors?:/iu.test(log)) fulfill(undefined)
      else reject(new Error(`Process ended with code ${code}\n${log}`))
    })
  })
}

const root = await realpath(repository)
const installerHash = await hash(installer)
const temporary = await mkdtemp(join(root, 'zx-m0-runtime-'))
try {
  // 7-Zip 'e' extracts only the selected member and ignores its archive directory.
  await run(archiver, ['e', '-y', '-bd', '-o' + temporary, installer, member], { acceptTrailer: true })
  const node = join(temporary, 'node.exe')
  assert.equal(await hash(installer), installerHash, 'Installer changed during extraction')
  console.log(`Installer SHA-256 ${installerHash}\nRuntime SHA-256 ${await hash(node)}`)
  await run(node, [probe], { stdio: 'inherit' })
} finally {
  assert.equal(await realpath(temporary), temporary)
  assert.equal(dirname(temporary), root)
  await rm(join(temporary, 'node.exe'), { force: true })
  await rmdir(temporary)
}
await acceptTestInstaller(root, installer, installerHash)
