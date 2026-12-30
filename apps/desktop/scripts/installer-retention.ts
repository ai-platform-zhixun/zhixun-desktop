/** A successful acceptance owns one exact EXE. No directory or arbitrary delivery is disposable. */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { lstat, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { assertIdle, directoryIdentity } from './pilot-cleanup.ts'
import { desktopPilotInstallerHash } from './pilot-delivery.ts'
import { confirmHrGithubArchive, hrVerification, isHrPreview, isOlderHrVersion, pruneHrFiles } from './hr-retention.ts'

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
type Location = ReturnType<typeof locations>[number] & { integrated?: boolean }

function candidate(location: Location, name: string) {
  const version = location.pattern.exec(name)?.[1]
  if (!version) return
  const target = join(location.root, name)
  const dir = join(target, location.sub)
  return { name, version, target, dir, path: join(dir, exe) }
}
type Candidate = NonNullable<ReturnType<typeof candidate>>
type Accepted = Candidate & { identity: string; hash: string }
type Receipt = Accepted & { acceptedAt: number }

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
  return { ...item, identity: String(data.identity), hash: String(data.hash), acceptedAt: file.mtimeMs }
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

async function accepted(item: Candidate): Promise<Receipt | undefined> {
  if (!await optional(item.path)) return
  const saved = await readReceipt(item)
  if (saved && saved.identity === await snapshot(item)) return saved
}

// Only return matched identifiers. Never copy evidence, document contents or credentials into a log.
async function references(repo: string, items: { name: string; hash: string }[]) {
  const dev = resolve(repo, '../../AI_Project_Dev')
  const sources = ['.']
  for (const path of [resolve(repo, '../AGENTS.md'), resolve(repo, '../zhixun-server/docs'),
    resolve(repo, '../zhixun-plugin/plugins/zx-office/docs'), resolve(repo, '../zhixun-plugin/plugins/zx-office/.evidence'),
    resolve(repo, '../zhixun-plugin/plugins/zx-hr-profile/docs'), resolve(repo, '../zhixun-plugin/plugins/zx-hr-profile/scripts'),
    join(dev, '智询设计'), join(dev, 'README.md'), join(dev, 'dist'), join(dev, 'outputs'),
    join(repo, 'apps/desktop/.desktop-build/installer-pins.txt')]) {
    if (await optional(path)) sources.push(relative(repo, path))
  }
  const args = ['--no-config', '--hidden', '--no-ignore', '--no-filename', '--no-heading', '--pcre2', '-io',
    '-g', '*.{md,mdx,ps1,cmd,bat,sh,json,jsonc,txt,yml,yaml,mjs,cjs,js,ts,tsx,py}',
    '-g', '!**/{.git,node_modules,.desktop-build,coverage,runtime,release,out,build,local-data,user-data,userdata}/**',
    '-g', '!plugin-project/**/dist/**',
    '-g', '!**/dce-preview-acceptance-*/**', '-g', '!' + receipt]
  for (const item of items) {
    const name = item.name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    args.push('-e', `(?<![\\w.-])${name}(?![\\w-]|\\.\\w)`, '-e', `(?<![a-f0-9])${item.hash}(?![a-f0-9])`)
  }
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

async function prune(repo: string, location: Location, installed?: Accepted, archivedHrVersion?: string) {
  const retiredHr: Parameters<typeof pruneHrFiles>[1] = []
  const list: Receipt[] = []
  const pending: { receipt: Receipt; proof: NonNullable<Awaited<ReturnType<typeof hrVerification>>> }[] = []
  for (const entry of await readdir(location.root, { withFileTypes: true })) {
    const item = candidate(location, entry.name)
    if (!item || !entry.isDirectory()) continue
    try {
      const saved = await accepted(item)
      if (saved) list.push(saved)
      else if (archivedHrVersion && location.integrated && !await optional(item.path) && await optional(item.dir)) {
        // The acceptance receipt survives a completed EXE deletion, including an interrupted cleanup.
        const receipt = await readReceipt(item)
        const identity = (await directoryIdentity(item.target)) + ':' + (await directoryIdentity(item.dir)) + ':'
        if (receipt?.identity.startsWith(identity) && await isHrPreview(item.target)) {
          const proof = await hrVerification(item.target)
          if (proof && proof.localData === undefined && isOlderHrVersion(proof.version, archivedHrVersion)) pending.push({ receipt, proof })
        }
      }
    } catch {
      console.warn('desktop cleanup: unverified candidate', item.path)
    }
  }
  const compare = new Intl.Collator('en', { numeric: true })
  list.sort((a, b) => (location.integrated ? 0 : compare.compare(b.version, a.version)) ||
    b.acceptedAt - a.acceptedAt || compare.compare(a.name, b.name))
  const current = installed ? list.find(item => item.hash === installed.hash) : list[0]
  if (!current) return retiredHr
  await verify(current)
  let rollback: Receipt | undefined
  for (const item of list) {
    if (item.hash === current.hash || (!location.integrated && compare.compare(item.version, current.version) >= 0)) continue
    try {
      await verify(item)
      rollback = item
      break
    } catch {
      console.warn('desktop cleanup: unusable rollback candidate', item.path)
    }
  }
  if (!rollback) return retiredHr

  const protectedPaths = new Set([current.path, rollback.path])
  if (!location.integrated) {
    const manifest = JSON.parse(await readFile(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'), 'utf8'))
    const pkg = join(repo, 'plugin-project', location.plugin, 'package.json')
    const versionsInUse = manifest.plugins.filter((p: { name: string }) => p.name === location.plugin)
      .map((p: { version: string }) => p.version)
    if (await optional(pkg)) versionsInUse.push(JSON.parse(await readFile(pkg, 'utf8')).version)
    for (const version of versionsInUse) {
      const compact = version.replaceAll('.', '')
      const versions = [version, compact.replace(/^0/u, ''), compact]
      if ([current, rollback].some(item => versions.includes(item.version))) continue
      const referenced = list.find(item => versions.includes(item.version))
      if (referenced) protectedPaths.add(referenced.path)
    }
  }
  const expired = list.filter(item => !protectedPaths.has(item.path))
  const pins = new Set<string>()
  const candidates = [...expired, ...pending.map(item => item.receipt)]
  for (let start = 0; start < candidates.length; start += 48) {
    for (const pin of await references(repo, candidates.slice(start, start + 48))) pins.add(pin)
  }
  for (const { receipt, proof } of pending) {
    if (!pins.has(receipt.name) && !pins.has(receipt.hash) && !await optional(join(receipt.dir, '.keep')) &&
        !await optional(receipt.path + '.keep')) retiredHr.push({ target: receipt.target, proof })
  }
  const anchors = installed ? [current, rollback, installed] : [current, rollback]
  for (const item of expired) {
    if (pins.has(item.name) || pins.has(item.hash)) continue
    try {
      const hr = location.integrated && await isHrPreview(item.target)
      const proof = hr ? await hrVerification(item.target) : undefined
      if (hr && (!archivedHrVersion || !proof || proof.localData !== undefined ||
          !isOlderHrVersion(proof.version, archivedHrVersion))) continue
      await assertIdle(item.target)
      await verify(item)
      for (const anchor of anchors) {
        if (await snapshot(anchor) !== anchor.identity) throw Error('Current or rollback installer changed')
      }
      const contents = await readdir(item.dir)
      if (contents.some(name => /^dce-preview-acceptance-|^\.keep$/iu.test(name)) ||
          await optional(join(item.target, '.keep')) || await optional(item.path + '.keep')) continue
      const saved = await accepted(item)
      if (saved?.identity !== item.identity || saved.hash !== item.hash) continue
      await unlink(item.path)
      if (proof) retiredHr.push({ target: item.target, proof })
      console.log('desktop cleanup: removed expired test installer', item.path)
    } catch (error) {
      console.warn('desktop cleanup: retained', item.path, error instanceof Error ? error.message : String(error))
    }
  }
  return retiredHr
}

/** Register a whole-preview acceptance after promotion to the default Windows launcher. */
export async function acceptDevelopmentPreview(repository: string, folder: string, expected: string) {
  if (process.exitCode || !/^[a-f0-9]{64}$/u.test(expected)) throw Error('A successful preview and its SHA-256 are required')
  const repo = resolve(repository)
  const location: Location = {
    root: join(repo, 'apps/desktop/.desktop-build'), pattern: /^([a-z0-9][a-z0-9_-]{0,79})$/iu,
    sub: 'desktop', plugin: '', integrated: true,
  }
  const item = candidate(location, basename(folder))
  if (!item || item.target !== resolve(folder)) throw Error('Expected a dedicated candidate under .desktop-build')
  await directoryIdentity(item.target)
  const marker = join(item.target, 'plugins.json')
  const manifest = await lstat(marker)
  if (!manifest.isFile() || manifest.nlink !== 1 || manifest.size > 1024 * 1024 ||
      JSON.parse(await readFile(marker, 'utf8')).edition !== 'integrated-preview') {
    throw Error('Expected an integrated preview manifest')
  }
  await assertIdle(item.target)
  const dir = join(repo, 'dist/dce-super-harness')
  const finalInstaller = { name: 'default', version: 'default', target: dir, dir, path: join(dir, exe) }
  const installed = { ...finalInstaller, identity: await snapshot(finalInstaller), hash: expected }
  const current = { ...item, identity: await snapshot(item), hash: expected }
  await verify(installed)
  await verify(current)
  await record(current)
  let archive: Awaited<ReturnType<typeof confirmHrGithubArchive>> | undefined
  if (await isHrPreview(item.target)) {
    try {
      const proof = await hrVerification(item.target)
      if (!proof || (await readdir(item.dir)).some(name => name.startsWith('dce-preview-acceptance-'))) {
        throw Error('Missing completed HR installer verification')
      }
      archive = await confirmHrGithubArchive(repo, proof, expected)
    } catch (error) {
      console.warn('HR cleanup: deferred', (error as Error).message)
    }
  }
  const retired = await prune(repo, location, installed, archive?.version)
  if (archive) {
    try {
      await pruneHrFiles(archive, retired, items => references(repo, items), async () => {
        if (await snapshot(installed) !== installed.identity || await snapshot(current) !== current.identity) {
          throw Error('Accepted preview changed')
        }
      })
    } catch (error) {
      console.warn('HR cleanup: deferred', (error as Error).message)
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
      await prune(repo, location)
    } catch (error) {
      console.warn('desktop cleanup: retention skipped', error instanceof Error ? error.message : String(error))
    }
    return
  }
}
