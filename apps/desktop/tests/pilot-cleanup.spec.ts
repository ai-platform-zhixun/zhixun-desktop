import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { packageTarget, parseDesktopPackageInvocation } from '../scripts/package-target.ts'
import { captureOfficeBuild, createPilotWorkspace, withPilotWorkspace } from '../scripts/pilot-cleanup.ts'

// The fake runner only exercises packaging stages. Never launch the machine's MSVC discovery here.
vi.mock('../scripts/native-package-builds.mjs', () => ({
  nativeBuildEnvironment: (arch: string, env: NodeJS.ProcessEnv) => ({ ...env, VSCMD_ARG_TGT_ARCH: arch }),
}))

vi.mock('../scripts/pilot-delivery.ts', async importOriginal => ({
  ...await importOriginal<typeof import('../scripts/pilot-delivery.ts')>(),
  publishDesktopPilotPreviewArchiver: vi.fn(async () => {}),
}))

const build = resolve(import.meta.dirname, '../.desktop-build')
const fixtures: string[] = []
const installer = 'DCE SUPER HARNESS.exe'
async function fixture() {
  await mkdir(build, { recursive: true })
  const dir = await mkdtemp(join(build, 'cleanup-test-'))
  fixtures.push(dir)
  return dir
}

async function file(path: string, value = 'test') {
  await mkdir(resolve(path, '..'), { recursive: true })
  await writeFile(path, value)
}

afterEach(async () => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  for (const dir of fixtures.splice(0)) await rm(dir, { recursive: true, force: true, maxRetries: 3 })
})

it.each([false, true])('reclaims only the private build after pilot smoke, failure=%s', async failure => {
  const root = await fixture()
  const delivery = join(root, 'delivery')
  const output = join(delivery, installer)
  await file(output, 'prior')
  await file(join(root, 'runtime', 'offline'))
  await file(join(root, 'acceptance.log'))
  vi.stubEnv('npm_execpath', 'fixture-pnpm.cjs')
  vi.stubEnv('DSH_DESKTOP_PACKAGING_RUN_DIR', undefined)
  let stage = ''
  let smoke = false
  const invocation = parseDesktopPackageInvocation(['win-x64', '--pilot'], 'win32', 'x64')
  const operation = packageTarget(invocation, {
    DSH_DESKTOP_TARGET_BUILD_DIR: root, DSH_DESKTOP_PILOT_DELIVERY_DIR: delivery,
    DSH_DESKTOP_PILOT: '1', DSH_DESKTOP_UNSIGNED: '1',
  }, {
    directory: root, finish: vi.fn(),
    async run(name, _exe, _args, options) {
      const current = options.env.DSH_DESKTOP_TARGET_BUILD_DIR!
      stage ||= current
      expect(current).toBe(stage)
      expect(resolve(current, '..')).toBe(root)
      if (name.includes('electron-builder')) {
        await file(join(current, 'unsigned-artifacts', installer), 'verified')
        await file(join(current, 'unsigned-artifacts', 'win-unpacked', 'payload'))
      }
      if (name.includes('smoke-packaged-runtime')) {
        smoke = true
        expect(existsSync(join(stage, 'unsigned-artifacts', 'win-unpacked', 'payload'))).toBe(true)
        if (failure) throw new Error('smoke failed')
      }
    },
  })
  if (failure) await expect(operation).rejects.toThrow('smoke failed')
  else await operation
  expect(smoke).toBe(true)
  expect(existsSync(stage)).toBe(false)
  expect(await readFile(output, 'utf8')).toBe(failure ? 'prior' : 'verified')
  expect((await readdir(root)).sort()).toEqual(['acceptance.log', 'delivery', 'events.jsonl', 'runtime'])
})

it('keeps concurrent builds isolated and refuses a nested junction or protected data', async () => {
  const root = await fixture()
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const target = join(root, 'source')
  await file(join(target, 'untouched'))
  await withPilotWorkspace(root, async first => {
    await withPilotWorkspace(root, async second => {
      expect(first).not.toBe(second)
      await symlink(target, join(second, 'linked'), 'junction')
    })
    expect(existsSync(first)).toBe(true)
    await file(join(first, 'nested', 'local-data', 'user'))
  })
  expect(warning).toHaveBeenCalledTimes(2)
  expect(existsSync(join(target, 'untouched'))).toBe(true)
  expect(await readdir(root)).toHaveLength(3)
})

it('reclaims Office intermediate files after acceptance and keeps replacement builds, installers and evidence', async () => {
  const version = '99.0.' + String(Date.now())
  const target = join(build, 'zx-office-' + version)
  await mkdir(build, { recursive: true })
  await mkdir(target)
  fixtures.push(target)
  const exe = join(target, 'unsigned-artifacts', installer)
  const profile = join(target, 'unsigned-artifacts', 'dce-preview-acceptance-test', 'local-data', 'user')
  const payload = join(target, 'unsigned-artifacts', 'win-unpacked', 'resources', 'app.asar')
  const runtime = join(target, 'runtime', 'versions.json')
  const changed = join(target, 'dsh', 'desktop-runtime.json')
  for (const path of [profile, payload, runtime, changed, join(target, 'package.log'), exe]) await file(path)
  await expect(captureOfficeBuild(exe, '../other')).rejects.toThrow('Unexpected')
  const cleanup = await captureOfficeBuild(exe, version)
  expect(existsSync(payload)).toBe(true)
  await rename(join(target, 'runtime'), join(target, 'prior'))
  await file(runtime, 'replacement')
  // A same-length replacement can land in the same timestamp tick.
  await writeFile(changed, 'next')
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await cleanup()
  expect(warning).toHaveBeenCalledTimes(2)
  expect(existsSync(payload)).toBe(false)
  expect(await readFile(runtime, 'utf8')).toBe('replacement')
  expect(await readFile(changed, 'utf8')).toBe('next')
  for (const path of [exe, profile, join(target, 'package.log')]) expect(existsSync(path)).toBe(true)
})

it('retries abandoned previews while leaving live, renamed and unmarked folders alone', async () => {
  const root = await fixture()
  const live = await createPilotWorkspace(root, 'DCE-Preview-')
  const stale = await createPilotWorkspace(root, 'DCE-Preview-')
  const foreign = join(root, 'DCE-Preview-other1')
  const renamed = join(root, 'DCE-Preview-other2')
  await file(join(foreign, 'keep'))
  const receipt = join(stale.path, '.zhixun-pilot-owner.json')
  const owner = JSON.parse(await readFile(receipt, 'utf8'))
  const marker = JSON.stringify({ ...owner, pid: 2147483646 })
  await writeFile(receipt, marker)
  await file(join(renamed, '.zhixun-pilot-owner.json'), marker)
  const next = await createPilotWorkspace(root, 'DCE-Preview-')
  expect(existsSync(stale.path)).toBe(false)
  for (const path of [live.path, next.path, foreign, renamed]) expect(existsSync(path)).toBe(true)
}, 15000)
