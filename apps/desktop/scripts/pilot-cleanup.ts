/** Reclaim only the Windows pilot files owned by a completed operation. */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import type { BigIntStats } from 'node:fs'
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'

const protectedNames = new Set([
  'local-data', 'user-data', '.git', '.env', 'acl-recovery', 'rollback', 'pnpm-store',
  'preview-tools', 'packaging-runs', '.evidence', 'electron-builder-cache',
])
const markerName = '.zhixun-pilot-owner.json'

export async function directoryIdentity(path: string): Promise<string> {
  const entry = await lstat(path, { bigint: true })
  if (!entry.isDirectory() || entry.isSymbolicLink() || relative(path, await realpath(path)) !== '') {
    throw new Error('Untrusted build directory: ' + path)
  }
  return [entry.dev, entry.ino, entry.birthtimeNs].join('/')
}

async function checkContents(path: string): Promise<void> {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const child = join(path, entry.name)
    if (entry.isSymbolicLink() || protectedNames.has(entry.name.toLowerCase()) || entry.name.startsWith('dce-preview-acceptance-')) {
      throw new Error('Protected build entry: ' + child)
    }
    if (entry.isDirectory()) await checkContents(child)
  }
}

export async function assertIdle(path: string): Promise<void> {
  if (process.platform !== 'win32') return
  const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  // Pass the literal path as data. Never interpolate a caller-supplied target into PowerShell.
  const script = [
    "$ErrorActionPreference = 'Stop'",
    '$root = $env:DSH_CLEANUP_ROOT',
    '$busy = Get-CimInstance Win32_Process | Where-Object {',
    '  ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) -or',
    '  ($_.CommandLine -and $_.CommandLine.Replace("/", "\\").IndexOf($root, [StringComparison]::OrdinalIgnoreCase) -ge 0)',
    '}',
    'if ($busy) { exit 2 }',
  ].join('\n')
  try {
    await promisify(execFile)(powershell, ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true, timeout: 15000, env: { ...process.env, DSH_CLEANUP_ROOT: path + '\\' },
    })
  } catch (error) {
    const busy = (error as { code?: number }).code === 2
    throw new Error(busy ? 'Windows process still active' : 'Cannot verify Windows process ownership', { cause: error })
  }
}

async function removeOwned(path: string, identity: string): Promise<void> {
  if (await directoryIdentity(path) !== identity) throw new Error('Build directory changed: ' + path)
  await checkContents(path)
  if (await directoryIdentity(path) !== identity) throw new Error('Build directory changed: ' + path)
  await rm(path, { recursive: true, maxRetries: 5, retryDelay: 250 })
}

function retained(path: string, error: unknown): void {
  console.warn('desktop cleanup: retained ' + path, error instanceof Error ? error.message : String(error))
}

async function release(path: string, identity: string): Promise<void> {
  try {
    await assertIdle(path)
    await removeOwned(path, identity)
    console.log('desktop cleanup: removed ' + path)
  } catch (error) {
    retained(path, error)
  }
}

type Prefix = 'pilot-' | 'DCE-Preview-' | 'dsh-desktop-runtime-'

/** Retry an interrupted run only when both its original owner and its child processes are gone. */
async function retryInterrupted(parent: string, prefix: Prefix): Promise<void> {
  for (const entry of await readdir(parent, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(prefix) || !/^[a-zA-Z0-9]{6}$/u.test(entry.name.slice(prefix.length))) continue
    const path = join(parent, entry.name)
    try {
      const identity = await directoryIdentity(path)
      const marker = join(path, markerName)
      const file = await lstat(marker)
      if (!file.isFile() || file.size > 4096) continue
      const owner = JSON.parse(await readFile(marker, 'utf8')) as { path?: string; identity?: string; pid?: number }
      if (owner.path !== path || owner.identity !== identity || typeof owner.pid !== 'number' ||
        !Number.isSafeInteger(owner.pid) || owner.pid <= 0) continue
      try {
        process.kill(owner.pid, 0)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ESRCH') await release(path, identity)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') retained(path, error)
    }
  }
}

/** Allocate a private workspace, never adopting a pre-existing target or preview. */
export async function createPilotWorkspace(parent: string, prefix: Prefix) {
  if (dirname(parent) !== parent) await mkdir(parent, { recursive: true })
  await directoryIdentity(parent)
  await retryInterrupted(parent, prefix)
  const path = await mkdtemp(join(parent, prefix))
  const identity = await directoryIdentity(path)
  try {
    await writeFile(join(path, markerName), JSON.stringify({ path, identity, pid: process.pid }), { flag: 'wx' })
    return { path, dispose: () => release(path, identity) }
  } catch (error) {
    await release(path, identity)
    throw error
  }
}

export async function withPilotWorkspace(parent: string, operation: (path: string) => Promise<void>): Promise<void> {
  const workspace = await createPilotWorkspace(parent, 'pilot-')
  try {
    await operation(workspace.path)
  } finally {
    await workspace.dispose()
  }
}

// Rapid rebuilds can share a Windows change timestamp. Compare the file identity and
// write details too, and include small manifests even when the byte length is unchanged.
async function markerIdentity(path: string, info: BigIntStats): Promise<string> {
  if (!info.isFile()) throw new Error('Not a regular build marker')
  const digest = info.size <= 1024n * 1024n ? createHash('sha256').update(await readFile(path)).digest('hex') : ''
  return [info.dev, info.ino, info.birthtimeNs, info.ctimeNs, info.mtimeNs, info.size, digest].join('/')
}

/** Office uses a separate prepare, package and test process. Keep its versioned installer for repeat tests. */
export async function captureOfficeBuild(installer: string, version: string): Promise<() => Promise<void>> {
  const target = resolve(import.meta.dirname, '../.desktop-build', 'zx-office-' + version)
  if (!/^\d+\.\d+\.\d+$/u.test(version) ||
    installer !== join(target, 'unsigned-artifacts', 'DCE SUPER HARNESS.exe')) {
    throw new Error('Unexpected Office acceptance installer: ' + installer)
  }
  const rootIdentity = await directoryIdentity(target)
  const outputIdentity = await directoryIdentity(dirname(installer))
  const source = await lstat(installer, { bigint: true })
  if (!source.isFile()) throw new Error('Invalid Office installer')
  const outputs = [
    ['dsh', 'desktop-runtime.json'], ['electron', 'electron.exe'], ['runtime', 'versions.json'],
    ['package-set', 'desktop-packages.json'], ['installer-ui', 'strings.nsh'],
    ['unsigned-artifacts/win-unpacked', 'resources/app.asar'],
    ['unsigned-artifacts/.nsis-directory-installer', '7za.exe'],
  ] as const
  const owned = new Map<string, { identity: string; proof: string; marker: string }>()
  for (const [folder, marker] of outputs) {
    const path = join(target, folder)
    try {
      const id = await directoryIdentity(path)
      const proof = join(path, marker)
      const info = await lstat(proof, { bigint: true })
      if (info.isFile() && info.mtimeNs <= source.mtimeNs) {
        owned.set(path, { identity: id, proof, marker: await markerIdentity(proof, info) })
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') retained(path, error)
    }
  }
  return async () => {
    if (!owned.size) return
    try {
      const current = await lstat(installer, { bigint: true })
      if (await directoryIdentity(target) !== rootIdentity || await directoryIdentity(dirname(installer)) !== outputIdentity ||
        current.ino !== source.ino || current.ctimeNs !== source.ctimeNs) throw new Error('Office build replaced')
      await assertIdle(target)
    } catch (error) {
      retained(target, error)
      return
    }
    for (const [path, snapshot] of owned) {
      try {
        if (await directoryIdentity(path) !== snapshot.identity ||
          await markerIdentity(snapshot.proof, await lstat(snapshot.proof, { bigint: true })) !== snapshot.marker) {
          throw new Error('Build output changed during acceptance')
        }
        await removeOwned(path, snapshot.identity)
        console.log('desktop cleanup: removed ' + path)
      } catch (error) {
        retained(path, error)
      }
    }
  }
}
