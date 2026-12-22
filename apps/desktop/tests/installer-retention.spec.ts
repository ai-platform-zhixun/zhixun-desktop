import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { desktopPilotInstallerHash } from '../scripts/pilot-delivery.ts'
import { acceptTestInstaller } from '../scripts/installer-retention.ts'
import * as cleanup from '../scripts/pilot-cleanup.ts'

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

it('does not evict the two newest versions when retesting an older candidate or missing the reference scanner', async () => {
  await accept(office(11))
  await accept(office(12))
  await accept(office(1))
  for (const version of [1, 11, 12]) expect(existsSync(office(version))).toBe(true)
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubEnv('PATH', sandbox)
  try {
    await accept(office(13))
    expect(warning).toHaveBeenCalledOnce()
    for (const version of [1, 11, 12, 13]) expect(existsSync(office(version))).toBe(true)
  } finally {
    vi.unstubAllEnvs()
  }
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
