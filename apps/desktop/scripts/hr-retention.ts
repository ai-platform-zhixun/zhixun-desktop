import { execFile } from 'node:child_process'
import { lstat, readFile, readdir, unlink } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { assertIdle, directoryIdentity } from './pilot-cleanup.ts'
import { desktopPilotInstallerHash } from './pilot-delivery.ts'

const pluginPath = 'plugins/zx-hr-profile'
const origin = 'https://github.com/ai-platform-zhixun/zhixun-plugin'
const sha = /^[a-f0-9]{64}$/u
const commit = /^[a-f0-9]{40}$/u
const archiveName = /^zx-hr-profile-(\d+\.\d+\.\d+(?:-portraits\.\d+)?)\.tgz(?:\.[a-f0-9]{7,40})?$/u
const components = ['dist/client.js', 'dist/index.js'] as const
const numbers = /^(\d+\.\d+\.\d+)(?:-portraits\.\d+)?$/u
const compare = new Intl.Collator('en', { numeric: true })
export const isOlderHrVersion = (version: unknown, current: string) =>
  typeof version === 'string' && numbers.test(version) &&
  compare.compare(version.split('-')[0], current.split('-')[0]) < 0

type Proof = {
  source: string
  version: string
  installerSha256?: string
  archiveSha256?: string
  files?: Record<string, string>
  localData?: unknown
}
type Pin = { version: string; sha256: string; files: Record<string, string> }
type Git = (cwd: string, args: string[]) => Promise<string>
type Reference = { name: string; hash: string }
type Archive = { project: string; version: string; files: Record<string, string>; protectedVersions: Set<string>; tracked: Set<string> }

async function stat(path: string) {
  try {
    return await lstat(path, { bigint: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

async function readJson(path: string) {
  await directoryIdentity(dirname(path))
  const file = await stat(path)
  if (!file?.isFile() || file.nlink !== 1n || file.size > 1024n * 1024n) throw Error('Invalid cleanup metadata: ' + basename(path))
  return JSON.parse(await readFile(path, 'utf8'))
}

export async function hrVerification(folder: string): Promise<Proof | undefined> {
  const path = join(folder, 'people-verified.json')
  if (await stat(path)) return readJson(path)
}

export async function isHrPreview(folder: string) {
  if (await stat(join(folder, 'people-verified.json'))) return true
  const path = join(folder, 'plugins.json')
  if (!await stat(path)) throw Error('Preview manifest missing')
  const manifest = await readJson(path)
  if (manifest.plugins !== undefined && !Array.isArray(manifest.plugins)) throw Error('Unrecognized preview manifest')
  return Array.isArray(manifest.plugins) && manifest.plugins.some((plugin: { name?: string }) => plugin.name === 'zx-hr-profile')
}

async function git(cwd: string, args: string[]): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)('git', args, {
      cwd, windowsHide: true, timeout: 15000, maxBuffer: 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
    })
    return stdout.trim()
  } catch {
    throw Error('HR archive verification failed at git ' + args[0])
  }
}

/** Use the live GitHub ref. A cached origin/main or a version number alone is insufficient. */
export async function confirmHrGithubArchive(repo: string, proof: Proof, expected: string, runGit: Git = git): Promise<Archive> {
  if (!commit.test(proof.source) || !numbers.test(proof.version) || proof.installerSha256 !== expected) {
    throw Error('HR verification must bind the archived source and this installer')
  }
  const pins = await readJson(join(repo, 'scripts/zhixun-hr-preview.json')) as { source: string; basic: Pin; portraits?: Pin }
  const entries = [pins.basic, pins.portraits].filter((pin): pin is Pin => Boolean(pin))
  const pin = entries.find(pin => pin.version === proof.version && pin.sha256 === proof.archiveSha256)
  if (pins.source !== proof.source || !pin || !sha.test(pin.sha256) ||
      !components.every(file => sha.test(pin.files[file]) && proof.files?.[file] === pin.files[file])) {
    throw Error('HR verification does not match current developer pins')
  }
  const shared = resolve(repo, '../zhixun-plugin')
  const project = join(shared, pluginPath)
  const pkg = await readJson(join(project, 'package.json'))
  if (pkg.name !== 'zx-hr-profile' || pkg.version !== pins.basic.version) throw Error('Local HR development version changed')
  const release = join(project, 'release', `zx-hr-profile-${pin.version}.tgz`)
  await verifyFile(release, pin.sha256)
  const accountKey = 'credential.https://github.com.username'
  if (![origin, origin + '.git'].includes(await runGit(shared, ['remote', 'get-url', 'origin'])) ||
      await runGit(shared, ['config', '--local', '--get', accountKey]) !== 'Phil-Ko') {
    throw Error('Expected the approved HR GitHub repository and account')
  }
  const ref = 'refs/heads/main'
  const [head, name] = (await runGit(shared, ['ls-remote', '--exit-code', 'origin', ref])).split('\t')
  if (!commit.test(head) || name !== ref) throw Error('GitHub main could not be verified')
  await runGit(shared, ['merge-base', '--is-ancestor', proof.source, head])
  await runGit(shared, ['diff', '--quiet', '--no-ext-diff', proof.source, head, '--', pluginPath])
  const sourcePaths = [pluginPath, ':(exclude)' + pluginPath + '/docs/**',
    ':(exclude)' + pluginPath + '/data/**', ':(exclude)' + pluginPath + '/preview-analysis.cmd']
  // Windows keeps its local data and launcher settings separately from the archived runtime implementation.
  await runGit(shared, ['diff', '--quiet', '--no-ext-diff', head, '--', ...sourcePaths])
  if (await runGit(shared, ['ls-files', '--others', '--exclude-standard', '--', ...sourcePaths])) {
    throw Error('Unarchived files in the HR source')
  }
  const tracked = new Set((await runGit(shared, ['ls-files', '-z', '--', pluginPath])).split('\0'))
  const manifest = await readJson(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'))
  const protectedVersions = new Set(entries.map(entry => entry.version))
  for (const plugin of manifest.plugins) if (plugin.name === 'zx-hr-profile') protectedVersions.add(plugin.version)
  return { project, version: proof.version, files: pin.files, protectedVersions, tracked }
}

async function fileIdentity(path: string) {
  const parent = await directoryIdentity(dirname(path))
  const file = await stat(path)
  if (!file?.isFile() || file.nlink !== 1n || !file.size) throw Error('Unsafe HR artifact')
  return [parent, file.dev, file.ino, file.ctimeNs, file.mtimeNs, file.size].join(':')
}

async function verifyFile(path: string, expected?: string) {
  const identity = await fileIdentity(path)
  const hash = await desktopPilotInstallerHash(path)
  if ((expected && expected !== hash) || await fileIdentity(path) !== identity) throw Error('HR artifact changed')
  return { path, name: basename(path), identity, hash }
}

/** Acceptance owns only the named products, never a whole project, build directory or data tree. */
export async function pruneHrFiles(
  archive: Archive, expired: { target: string; proof: Proof }[],
  references: (files: Reference[]) => Promise<Set<string>>, recheckAcceptance: () => Promise<void>,
) {
  const release = join(archive.project, 'release')
  const files: { path: string; root: string; hash?: string; prefix?: string; generated?: boolean }[] = []
  await directoryIdentity(release)
  for (const file of await readdir(release, { withFileTypes: true })) {
    const version = archiveName.exec(file.name)?.[1]
    if (!file.isFile() || !version || !isOlderHrVersion(version, archive.version) || archive.protectedVersions.has(version)) continue
    if (!archive.tracked.has(`${pluginPath}/release/${file.name}`)) files.push({ path: join(release, file.name), root: archive.project })
  }
  for (const file of components) {
    if (sha.test(archive.files[file]) && !archive.tracked.has(`${pluginPath}/${file}`)) {
      files.push({ path: join(archive.project, file), root: archive.project, hash: archive.files[file], generated: true })
    }
  }
  for (const { target, proof } of expired) {
    if (proof.archiveSha256 && sha.test(proof.archiveSha256)) {
      files.push({ path: join(target, 'inputs', pluginPath, 'release', `zx-hr-profile-${proof.version}.tgz`),
        root: target, hash: proof.archiveSha256 })
    }
    // Manual promotions name their local rollback copies by the original installer digest.
    for (const directory of [join(target, 'desktop'), join(target, 'rollback')]) {
      if (!await stat(directory)) continue
      await directoryIdentity(directory)
      for (const file of await readdir(directory, { withFileTypes: true })) {
        const prefix = /^(?:previous-|rollback-(?:\d+\.\d+\.\d+-)?)([a-f0-9]{8,64})\.exe$/u.exec(file.name)?.[1]
        if (file.isFile() && prefix) files.push({ path: join(directory, file.name), root: target, prefix })
      }
    }
  }

  for (let start = 0; start < files.length; start += 48) {
    const verified = []
    for (const file of files.slice(start, start + 48)) {
      try {
        if (!await stat(file.path)) continue
        const item = await verifyFile(file.path, file.hash)
        if (!file.prefix || item.hash.startsWith(file.prefix)) verified.push({ ...file, ...item })
      } catch (error) {
        console.warn('HR cleanup: retained', file.path, (error as Error).message)
      }
    }
    const scoped = verified.filter(file => !file.generated)
    const pins = scoped.length ? await references(scoped) : new Set<string>()
    for (const file of verified) {
      if (!file.generated && (pins.has(file.name.toLowerCase()) || pins.has(file.hash))) continue
      try {
        await assertIdle(file.root)
        await recheckAcceptance()
        if (await stat(join(file.root, '.keep')) || await stat(join(dirname(file.path), '.keep')) ||
            await stat(file.path + '.keep') || await fileIdentity(file.path) !== file.identity) continue
        await unlink(file.path)
        console.log('HR cleanup: removed', file.path)
      } catch (error) {
        console.warn('HR cleanup: retained', file.path, (error as Error).message)
      }
    }
  }
}
