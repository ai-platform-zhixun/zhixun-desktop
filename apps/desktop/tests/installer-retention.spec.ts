import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { desktopPilotInstallerHash } from '../scripts/pilot-delivery.ts'
import { acceptDevelopmentPreview, acceptTestInstaller } from '../scripts/installer-retention.ts'
import * as cleanup from '../scripts/pilot-cleanup.ts'
import * as hr from '../scripts/hr-retention.ts'

let sandbox: string
let repo: string
let build: string
let dev: string
const exe = 'DCE SUPER HARNESS.exe'
const office = (version: number) => join(build, 'zx-office-0.1.' + version, 'unsigned-artifacts', exe)

async function put(path: string, value = path) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, value)
}
async function accept(path: string) {
  if (!existsSync(path)) await put(path)
  await acceptTestInstaller(repo, path, await desktopPilotInstallerHash(path))
}

beforeEach(async () => {
  const parent = resolve(import.meta.dirname, '../.desktop-build')
  await mkdir(parent, { recursive: true })
  sandbox = await mkdtemp(join(parent, 'retention-test-'))
  repo = join(sandbox, 'AI_Project', 'zhixun-desktop')
  dev = join(sandbox, 'AI_Project_Dev')
  build = join(repo, 'apps/desktop/.desktop-build')
  await put(join(repo, 'plugin-project/zx-office/package.json'), '{"version":"0.1.10"}')
  await put(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'), '{"plugins":[]}')
  await mkdir(join(dev, '智询设计'), { recursive: true })
  vi.spyOn(cleanup, 'assertIdle').mockResolvedValue(undefined)
})
afterEach(async () => {
  vi.restoreAllMocks()
  await rm(sandbox, { recursive: true, force: true, maxRetries: 3 })
})

it('rotates verified versions numerically and only removes the old executable', async () => {
  await put(office(1))
  const profile = join(dirname(office(2)), 'local-data', 'sample')
  await put(profile)
  await accept(office(2))
  await accept(office(9))
  expect(existsSync(office(2))).toBe(true)
  await accept(office(10))
  await accept(office(10))
  expect(existsSync(office(2))).toBe(false)
  expect(await readFile(profile, 'utf8')).toBe(profile)
  for (const version of [1, 9, 10]) expect(existsSync(office(version))).toBe(true)
})

it('keeps documentation, evidence scripts, checksums, explicit pins and active previews until released', async () => {
  const doc = join(dev, '智询设计', '记录.md')
  const script = join(repo, 'plugin-project/zx-office/.evidence/test.ps1')
  const manifest = join(dev, 'dist', 'pins.json')
  await put(doc, 'zx-office-0.1.1/unsigned-artifacts/DCE%20SUPER%20HARNESS.exe')
  await put(script, 'zx-office-0.1.2\\unsigned-artifacts')
  await accept(office(1))
  await accept(office(2))
  await put(office(3))
  await put(manifest, await desktopPilotInstallerHash(office(3)))
  await accept(office(3))
  const pin = join(dirname(office(4)), '.keep')
  const active = join(dirname(office(5)), 'dce-preview-acceptance-office-active')
  await put(pin)
  await put(join(active, 'test'))
  for (const version of [4, 5, 6, 7]) await accept(office(version))
  for (const version of [1, 2, 3, 4, 5]) expect(existsSync(office(version)), office(version)).toBe(true)
  for (const path of [doc, script, manifest, pin]) await rm(path)
  await rm(active, { recursive: true })
  await accept(office(7))
  for (const version of [1, 2, 3, 4, 5]) expect(existsSync(office(version))).toBe(false)
}, 20000)

it('refuses changed installers, unknown locations, busy processes, links and unusable rollback', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  await accept(office(1))
  await accept(office(2))
  await put(office(2), 'changed')
  await accept(office(3))
  await acceptTestInstaller(repo, office(3), 'a'.repeat(64))
  expect(existsSync(office(1))).toBe(true)
  vi.mocked(cleanup.assertIdle).mockRejectedValue(new Error('busy'))
  await accept(office(4))
  expect(existsSync(office(1))).toBe(true)
  vi.mocked(cleanup.assertIdle).mockResolvedValue(undefined)
  const redirected = join(sandbox, 'unrelated')
  await rename(dirname(office(1)), redirected)
  await symlink(redirected, dirname(office(1)), 'junction')
  await accept(office(5))
  expect(await readFile(office(2), 'utf8')).toBe('changed')
  expect(existsSync(join(redirected, exe))).toBe(true)
  for (const dir of ['dce-super-harness', 'employee-word-1234', 'rollback']) {
    const location = join(repo, 'dist', dir)
    await accept(join(location, exe))
    expect(existsSync(join(location, '.zhixun-accepted.json'))).toBe(false)
  }
})

it('keeps explicit pins, manifest and development versions without rotating on a failed hash check', async () => {
  const pin = join(build, 'installer-pins.txt')
  await put(pin, 'zx-office-0.1.1')
  await put(join(repo, 'apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json'),
    JSON.stringify({ plugins: [{ name: 'zx-office', version: '0.1.2' }] }))
  for (const version of [1, 2, 10, 11, 12]) await accept(office(version))
  for (const version of [1, 2, 10, 11, 12]) expect(existsSync(office(version)), office(version)).toBe(true)
  await rm(pin)
  await put(office(13))
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await acceptTestInstaller(repo, office(13), '0'.repeat(64))
  expect(warning).toHaveBeenCalledOnce()
  expect(existsSync(join(dirname(office(13)), '.zhixun-accepted.json'))).toBe(false)
  expect(existsSync(office(1))).toBe(true)
  await accept(office(13))
  expect(existsSync(office(1))).toBe(false)
  expect(existsSync(office(11))).toBe(false)
  for (const version of [2, 10, 12, 13]) expect(existsSync(office(version))).toBe(true)
})

it('finishes an older retest without displacing the current version or keeping another rollback', async () => {
  await accept(office(11))
  await accept(office(12))
  await accept(office(1))
  expect(existsSync(office(1))).toBe(false)
  for (const version of [11, 12]) expect(existsSync(office(version))).toBe(true)
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubEnv('PATH', sandbox)
  try {
    await accept(office(13))
    expect(warning).toHaveBeenCalledOnce()
    for (const version of [11, 12, 13]) expect(existsSync(office(version))).toBe(true)
  } finally {
    vi.unstubAllEnvs()
  }
})

it('keeps one accepted installer for each of the current and rollback versions, plus referenced variants', async () => {
  const variant = (version: number, suffix = '') => join(dev, 'dist', `employee-word-${version}${suffix}`, exe)
  await accept(variant(2910))
  await accept(variant(2910, '-verified'))
  await accept(variant(2911))
  expect(existsSync(variant(2910))).toBe(false)
  const pinned = variant(2911, '-verified')
  await put(join(dev, '智询设计', 'retest.md'), 'employee-word-2911-verified/DCE SUPER HARNESS.exe')
  await accept(pinned)
  const current = variant(2911, '-final')
  await accept(current)
  for (const file of [current, variant(2910, '-verified'), pinned]) expect(existsSync(file)).toBe(true)
  expect(existsSync(variant(2911))).toBe(false)
})

it('rotates only registered combined previews after the matching installer is promoted', async () => {
  const installed = join(repo, 'dist/dce-super-harness', exe)
  const combined = (name: string) => join(build, name, 'desktop', exe)
  const finish = async (name: string) => {
    const path = combined(name)
    await put(path, name)
    await put(join(build, name, 'plugins.json'), '{"edition":"integrated-preview"}')
    const hash = await desktopPilotInstallerHash(path)
    await expect(acceptDevelopmentPreview(repo, join(build, name), hash)).rejects.toThrow()
    expect(existsSync(join(dirname(path), '.zhixun-accepted.json'))).toBe(false)
    await put(installed, name)
    await acceptDevelopmentPreview(repo, join(build, name), hash)
  }
  const untouched = combined('unregistered')
  await put(untouched)
  await finish('combined-z')
  await finish('combined-a')
  await finish('combined-m')
  expect(existsSync(combined('combined-z'))).toBe(false)
  for (const path of [installed, combined('combined-m'), combined('combined-a'), untouched]) {
    expect(existsSync(path), path).toBe(true)
  }
})

it('defers HR cleanup until the verified source is archived, then removes only owned products', async () => {
  const installed = join(repo, 'dist/dce-super-harness', exe)
  const project = resolve(repo, '../zhixun-plugin/plugins/zx-hr-profile')
  const built = join(project, 'dist/client.js')
  const currentArchive = join(project, 'release/zx-hr-profile-1.0.3.tgz')
  const oldArchive = join(project, 'release/zx-hr-profile-1.0.1.tgz.123abcd')
  const pinnedArchive = join(project, 'release/zx-hr-profile-1.0.2.tgz')
  await put(join(dev, '智询设计', 'hr-retest.md'), 'zx-hr-profile-1.0.2.tgz')
  for (const path of [built, currentArchive, oldArchive, pinnedArchive]) await put(path)
  const source = 'a'.repeat(40)
  const gate = vi.spyOn(hr, 'confirmHrGithubArchive').mockRejectedValue(Error('source not archived'))
  const finish = async (version: number, withLocalData = false) => {
    const folder = join(build, 'hr-example-' + version)
    const installer = join(folder, 'desktop', exe)
    const staged = join(folder, 'inputs/plugins/zx-hr-profile/release', `zx-hr-profile-1.0.${version}.tgz`)
    await put(installer, String(version))
    await put(staged)
    const hash = await desktopPilotInstallerHash(installer)
    await put(join(folder, 'plugins.json'), '{"edition":"integrated-preview","plugins":[{"name":"zx-hr-profile"}]}')
    await put(join(folder, 'people-verified.json'), JSON.stringify({
      source, version: '1.0.' + version, installerSha256: hash, archiveSha256: await desktopPilotInstallerHash(staged),
      ...(withLocalData ? { localData: { revision: 'local-only' } } : {}),
    }))
    await put(installed, String(version))
    await acceptDevelopmentPreview(repo, folder, hash)
    await utimes(join(dirname(installer), '.zhixun-accepted.json'), version, version)
    return { folder, installer, hash, staged }
  }
  const dataPackage = await finish(0, true)
  const retired = await finish(1)
  const rollback = await finish(2)
  const current = await finish(3)
  const retainedData = join(retired.folder, 'desktop/local-data/data.duckdb')
  await put(retainedData, 'local data')
  const backupSource = join(retired.folder, 'desktop/temp.exe')
  await put(backupSource, 'a rollback copy')
  const backup = join(dirname(backupSource), 'previous-' + (await desktopPilotInstallerHash(backupSource)).slice(0, 12) + '.exe')
  await rename(backupSource, backup)
  for (const path of [retired.installer, rollback.installer, current.installer, retired.staged, backup, built, oldArchive]) {
    expect(existsSync(path), path).toBe(true)
  }

  gate.mockResolvedValue({
    project, version: '1.0.3', files: { 'dist/client.js': await desktopPilotInstallerHash(built) },
    protectedVersions: new Set(['1.0.3']), tracked: new Set(),
  })
  const assertIdle = vi.mocked(cleanup.assertIdle)
  let checks = 0
  assertIdle.mockImplementation(async path => {
    if (path === retired.folder && ++checks > 1) throw Error('a process started during cleanup')
  })
  await acceptDevelopmentPreview(repo, current.folder, current.hash)
  expect(existsSync(retired.installer)).toBe(false)
  expect(existsSync(retired.staged)).toBe(true)
  expect(existsSync(backup)).toBe(true)
  assertIdle.mockResolvedValue(undefined)
  await acceptDevelopmentPreview(repo, current.folder, current.hash)
  for (const path of [retired.staged, backup, built, oldArchive]) expect(existsSync(path), path).toBe(false)
  for (const path of [installed, current.installer, rollback.installer, dataPackage.installer, currentArchive, pinnedArchive, retainedData]) {
    expect(existsSync(path), path).toBe(true)
  }
})

it('requires the live GitHub main ref to contain the accepted HR source and rejects stale proofs', async () => {
  const plugin = 'plugins/zx-hr-profile'
  const project = resolve(repo, '../zhixun-plugin', plugin)
  const release = join(project, 'release/zx-hr-profile-1.0.3.tgz')
  const source = 'a'.repeat(40)
  const head = 'b'.repeat(40)
  const installer = 'c'.repeat(64)
  const files = { 'dist/client.js': 'd'.repeat(64), 'dist/index.js': 'e'.repeat(64) }
  await put(release)
  const digest = await desktopPilotInstallerHash(release)
  await put(join(project, 'package.json'), '{"name":"zx-hr-profile","version":"1.0.3"}')
  await put(join(repo, 'scripts/zhixun-hr-preview.json'), JSON.stringify({
    source, basic: { version: '1.0.3', sha256: digest, files },
  }))
  const proof = { source, version: '1.0.3', files, installerSha256: installer, archiveSha256: digest }
  const git = vi.fn(async (_cwd: string, args: string[]) => {
    if (args[0] === 'remote') return 'https://github.com/ai-platform-zhixun/zhixun-plugin.git'
    if (args[0] === 'config') return 'Phil-Ko'
    if (args[0] === 'ls-remote') return head + '\trefs/heads/main'
    return ''
  })
  await expect(hr.confirmHrGithubArchive(repo, proof, installer, git)).resolves.toMatchObject({ project, version: '1.0.3' })
  expect(git).toHaveBeenCalledWith(resolve(repo, '../zhixun-plugin'), ['merge-base', '--is-ancestor', source, head])
  await expect(hr.confirmHrGithubArchive(repo, { ...proof, installerSha256: 'f'.repeat(64) }, installer, git)).rejects.toThrow()
  git.mockImplementation(async (_cwd, args) => {
    if (args[0] === 'remote') return 'https://github.com/ai-platform-zhixun/zhixun-plugin.git'
    if (args[0] === 'config') return 'Phil-Ko'
    if (args[0] === 'ls-remote') return head + '\trefs/heads/main'
    throw Error('not an ancestor')
  })
  await expect(hr.confirmHrGithubArchive(repo, proof, installer, git)).rejects.toThrow('not an ancestor')
})

it('preserves unrecognized records and skips rotation when a receipt cannot be saved', async () => {
  await accept(office(1))
  await accept(office(2))
  const record = join(dirname(office(3)), '.zhixun-accepted.json')
  await put(record, 'other data')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  await accept(office(3))
  expect(await readFile(record, 'utf8')).toBe('other data')
  expect(existsSync(office(1))).toBe(true)
})

it.each(['employee-word-', 'office-dialog-', 'governance-', 'zx-code-workbench-candidate-'])(
  'rotates only the matching %s series', async prefix => {
    const path = (n: number) => prefix === 'governance-' ? join(build, prefix + '0' + n, 'delivery', exe)
      : prefix.startsWith('zx-') ? join(repo, 'dist', prefix + '0.1.' + n, exe)
      : join(dev, 'dist', prefix + '29' + n, exe)
    await accept(office(1))
    for (const n of [11, 12, 13]) await accept(path(n))
    expect(existsSync(path(11))).toBe(false)
    for (const file of [path(12), path(13), office(1)]) expect(existsSync(file)).toBe(true)
  },
)
