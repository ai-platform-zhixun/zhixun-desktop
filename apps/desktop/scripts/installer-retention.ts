/** A successful acceptance owns one exact EXE. No directory or arbitrary delivery is disposable. */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { lstat, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { assertIdle, directoryIdentity } from './pilot-cleanup.ts'
import { desktopPilotInstallerHash } from './pilot-delivery.ts'

const exe = 'DCE SUPER HARNESS.exe'
const receipt = '.zhixun-accepted.json'

function locations(repo: string) {
  const build = join(repo, 'apps/desktop/.desktop-build')
  const dev = resolve(repo, '../../AI_Project_Dev/dist')
  return [
    { root: build, pattern: /^zx-office-(\d+\.\d+\.\d+)$/u, sub: 'unsigned-artifacts', plugin: 'zx-office' },
    { root: build, pattern: /^governance-(\d{3,})$/u, sub: 'delivery', plugin: 'zx-governance' },
    { root: join(repo, 'dist'), pattern: /^zx-code-workbench-candidate-(\d+\.\d+\.\d+)$/u, sub: '', plugin: 'zx-code-workbench' },
    { root: dev, pattern: /^employee-word-(\d{4,})(?:-verified|-final)?$/u, sub: '', plugin: 'zx-office' },
    { root: dev, pattern: /^office-dialog-(\d{4,})$/u, sub: '', plugin: 'zx-office' },
  ]
}
type Location = ReturnType<typeof locations>[number]

function candidate(location: Location, name: string) {
  const version = location.pattern.exec(name)?.[1]
  if (!version) return
  const target = join(location.root, name)
  const dir = join(target, location.sub)
  return { name, version, target, dir, path: join(dir, exe) }
}
type Candidate = NonNullable<ReturnType<typeof candidate>>
type Accepted = Candidate & { identity: string; hash: string }

async function snapshot(item: Candidate) {
  const target = await directoryIdentity(item.target)
  const directory = await directoryIdentity(item.dir)
  const file = await lstat(item.path, { bigint: true })
  if (!file.isFile() || file.nlink !== 1n || !file.size) throw Error('Unsafe installer')
  return [target, directory, file.dev, file.ino, file.ctimeNs, file.size].join(':')
}

async function verify(item: Accepted) {
  if (await snapshot(item) !== item.identity || await desktopPilotInstallerHash(item.path) !== item.hash ||
      await snapshot(item) !== item.identity) throw Error('Installer changed: ' + item.path)
}

async function optional(path: string) {
  try {
    return await lstat(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

async function readReceipt(item: Candidate) {
  const path = join(item.dir, receipt)
  const file = await optional(path)
  if (!file) return
  if (!file.isFile() || file.nlink !== 1 || file.size > 4096) throw Error('Unsafe receipt')
  await directoryIdentity(item.dir)
  const data = JSON.parse(await readFile(path, 'utf8'))
  if (data.path !== item.path || typeof data.identity !== 'string' || typeof data.hash !== 'string' ||
      !/^[a-f0-9]{64}$/u.test(data.hash)) throw Error('Unknown receipt')
  return { ...item, identity: String(data.identity), hash: String(data.hash) }
}

async function record(item: Accepted) {
  const path = join(item.dir, receipt)
  const previous = await readReceipt(item)
  if (previous?.identity === item.identity && previous.hash === item.hash) return
  const temporary = path + '.' + randomUUID()
  try {
    await writeFile(temporary, JSON.stringify({ path: item.path, identity: item.identity, hash: item.hash }), { flag: 'wx' })
    if (await snapshot(item) !== item.identity) throw Error('Installer replaced')
    await rename(temporary, path)
  } finally {
    if (await optional(temporary)) await unlink(temporary)
  }
}

async function accepted(item: Candidate): Promise<Accepted | undefined> {
  if (!await optional(item.path)) return
  const saved = await readReceipt(item)
  if (saved && saved.identity === await snapshot(item)) return saved
}

// Only return matched identifiers. Never copy evidence, document contents or credentials into a log.
async function references(repo: string, items: Accepted[]) {
  const dev = resolve(repo, '../../AI_Project_Dev')
  const sources = ['.']
  for (const path of [resolve(repo, '../AGENTS.md'), resolve(repo, '../zhixun-server/docs'),
    join(dev, '智询设计'), join(dev, 'README.md'), join(dev, 'dist'),
    join(repo, 'apps/desktop/.desktop-build/installer-pins.txt')]) {
    if (await optional(path)) sources.push(relative(repo, path))
  }
  const args = ['--no-config', '--hidden', '--no-ignore', '--no-filename', '--no-heading', '-iowF',
    '-g', '*.{md,mdx,ps1,cmd,bat,sh,json,jsonc,txt,yml,yaml,mjs,cjs,js,ts,tsx,py}',
    '-g', '!**/{.git,node_modules,.desktop-build,coverage,runtime,release,out,build,local-data,user-data,userdata}/**',
    '-g', '!plugin-project/**/dist/**',
    '-g', '!**/dce-preview-acceptance-*/**', '-g', '!' + receipt]
  for (const item of items) args.push('-e', item.name, '-e', item.hash)
  try {
    const { stdout } = await promisify(execFile)('rg', [...args, '--', ...sources], {
      cwd: repo, windowsHide: true, timeout: 60000, maxBuffer: 4 * 1024 * 1024,
    })
    return new Set(stdout.toLowerCase().split(/\r?\n/u))
  } catch (error) {
    if ((error as { code?: number }).code === 1) return new Set<string>()
    throw Error('Cannot verify installer references', { cause: error })
  }
}

async function prune(repo: string, location: Location, current: Accepted) {
  const list: Accepted[] = []
  for (const entry of await readdir(location.root, { withFileTypes: true })) {
    const item = candidate(location, entry.name)
    if (!item || !entry.isDirectory()) continue
    try {
      const saved = await accepted(item)
      if (saved) list.push(saved)
    } catch {
      console.warn('desktop cleanup: unverified candidate', item.path)
    }
  }
  const compare = new Intl.Collator('en', { numeric: true })
  list.sort((a, b) => compare.compare(b.version, a.version))
  const versions = [...new Set(list.map(item => item.version))]
  if (versions.length < 3) return
  const protectedVersions = new Set(versions.slice(0, 2))
  const manifest = JSON.parse(await readFile(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'), 'utf8'))
  const pkg = join(repo, 'plugin-project', location.plugin, 'package.json')
  const versionsInUse = manifest.plugins.filter((p: { name: string }) => p.name === location.plugin)
    .map((p: { version: string }) => p.version)
  if (await optional(pkg)) versionsInUse.push(JSON.parse(await readFile(pkg, 'utf8')).version)
  for (const version of versionsInUse) {
    protectedVersions.add(version)
    protectedVersions.add(version.replaceAll('.', '').replace(/^0/u, ''))
    protectedVersions.add(version.replaceAll('.', ''))
  }
  const expired = list.filter(item => item.path !== current.path && !protectedVersions.has(item.version))
  if (!expired.length) return
  const pins = await references(repo, expired)
  const anchors = versions.slice(0, 2).map(version => list.find(item => item.version === version)!)
  for (const anchor of anchors) {
    if (anchor.path !== current.path) await verify(anchor)
  }
  for (const item of expired) {
    if (pins.has(item.name) || pins.has(item.hash)) continue
    try {
      await assertIdle(item.target)
      await verify(item)
      for (const anchor of [...anchors, current]) {
        if (await snapshot(anchor) !== anchor.identity) throw Error('Current or rollback installer changed')
      }
      const contents = await readdir(item.dir)
      if (contents.some(name => /^dce-preview-acceptance-|^\.keep$/iu.test(name)) ||
          await optional(join(item.target, '.keep'))) continue
      const saved = await accepted(item)
      if (saved?.identity !== item.identity || saved.hash !== item.hash) continue
      await unlink(item.path)
      console.log('desktop cleanup: removed expired test installer', item.path)
    } catch (error) {
      console.warn('desktop cleanup: retained', item.path, error instanceof Error ? error.message : String(error))
    }
  }
}

/** Call only after assertions, preview exit and teardown have all succeeded. */
export async function acceptTestInstaller(repository: string, installer: string, expected: string) {
  if (process.exitCode || !/^[a-f0-9]{64}$/u.test(expected)) return
  const repo = resolve(repository)
  for (const location of locations(repo)) {
    const dir = dirname(installer)
    const item = candidate(location, basename(location.sub ? dirname(dir) : dir))
    if (!item || item.path !== installer) continue
    try {
      const current = { ...item, hash: expected, identity: await snapshot(item) }
      await verify(current)
      await record(current)
      await prune(repo, location, current)
    } catch (error) {
      console.warn('desktop cleanup: retention skipped', error instanceof Error ? error.message : String(error))
    }
    return
  }
}
