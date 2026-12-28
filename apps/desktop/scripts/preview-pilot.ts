/** Launch the exact application payload that the Windows pilot installer distributes. */
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { access, mkdir, realpath } from 'node:fs/promises'
import { dirname, isAbsolute, join, parse, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { parseArgs, promisify } from 'node:util'
import { readAsar } from 'app-builder-lib/out/asar/asar.js'
import koffi from 'koffi'
import { desktopTargetBuildPaths, WINDOWS_PILOT_PREVIEW_TOOLS } from './desktop-build-paths.mjs'
import { resolveDesktopPilotPackage } from './desktop-pilot.mjs'
import { createPilotWorkspace } from './pilot-cleanup.ts'
import { desktopPilotDeliveryInstaller, desktopPilotInstallerHash, desktopPilotPreviewArchiver } from './pilot-delivery.ts'
import { verifyPreviewPeople } from './preview-hr.ts'
import { archivePreviewData, isolatedAcceptancePreviewRoot } from './preview-pilot-data.ts'
import { assertDesktopPilotDrive } from '../src/desktop-pilot.ts'
import { markLegacyPreviewHandled, migrateLegacyPreviewData } from './legacy-preview-data.ts'

async function chooseLaunchMode(menu: boolean, reset: boolean): Promise<'launch' | 'reset' | undefined> {
  if (!menu && !reset) return 'launch'
  if (!process.stdin.isTTY) throw new Error('请在交互式窗口中选择预览启动方式。')
  const input = createInterface({ input: process.stdin, output: process.stdout })
  try {
    if (menu) {
      console.log('1  启动\n2  清空预览数据再启动\n0  取消')
      for (;;) {
        const answer = (await input.question('请选择 [1]：')).trim()
        if (answer === '' || answer === '1') return 'launch'
        if (answer === '0') return undefined
        if (answer === '2') break
        console.log('请输入 1、2 或 0。')
      }
    }
    console.log('这会移走预览会话、设置、员工 Key 和缓存，并保留本机备份。正式安装数据及预览目录以外的工作区文件不会被移动。')
    return (await input.question('输入 RESET 确认清空预览数据：')).trim() === 'RESET' ? 'reset' : undefined
  } finally {
    input.close()
  }
}

async function windowsPreviewActive(): Promise<boolean> {
  const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const { stdout } = await promisify(execFile)(powershell, ['-NoProfile', '-NonInteractive', '-Command', [
    "$ErrorActionPreference = 'Stop'",
    '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)',
    "$processes = @(Get-CimInstance Win32_Process -Filter \"Name = 'DCE SUPER HARNESS.exe'\" | Where-Object { $_.ExecutablePath -and (Split-Path -Leaf (Split-Path -Parent $_.ExecutablePath)) -like 'DCE-Preview-*' })",
    '($processes.Count -gt 0) | ConvertTo-Json -Compress',
  ].join('\n')], { windowsHide: true, timeout: 15000 })
  const active: unknown = JSON.parse(stdout)
  if (typeof active !== 'boolean') throw new Error('无法确认 Windows 预览运行状态。')
  return active
}

/** A Windows-owned mutex is released even if a preview launcher exits unexpectedly. */
function acquirePreviewLock(appData: string): () => void {
  const kernel32 = koffi.load('kernel32.dll')
  const create = kernel32.func('CreateMutexW', 'void *', ['void *', 'int', 'str16'])
  const wait = kernel32.func('WaitForSingleObject', 'uint32', ['void *', 'uint32'])
  const release = kernel32.func('ReleaseMutex', 'int', ['void *'])
  const close = kernel32.func('CloseHandle', 'int', ['void *'])
  const identity = createHash('sha256').update(appData.toLowerCase()).digest('hex')
  const handle = create(null, 0, 'Global\\DCE-Harness-Preview-' + identity)
  if (handle === null) throw new Error('无法锁定预览数据。')
  const status = wait(handle, 0)
  if (status !== 0 && status !== 0x80) {
    close(handle)
    throw new Error(status === 0x102 ? '已有预览在运行，请退出后再启动。' : '无法锁定预览数据。')
  }
  return () => { release(handle); close(handle) }
}

async function extractInstaller(archiver: string, installer: string, staging: string): Promise<void> {
  try {
    await promisify(execFile)(archiver, ['x', '-y', '-bd', '-bb0', '-o' + staging, installer], {
      timeout: 240_000,
      windowsHide: true,
    })
  } catch (error) {
    // The native NSIS executable wraps a valid 7z payload with additional installer records.
    const result = error as { code?: unknown; stdout?: string; stderr?: string }
    const output = (result.stdout ?? '') + '\n' + (result.stderr ?? '')
    if (result.code !== 1 || !output.includes('There are data after the end of archive') || /\berror(?:s)?:/iu.test(output)) {
      throw error
    }
  }
}

async function launchPreview(): Promise<void> {
  const pilot = resolveDesktopPilotPackage({ DSH_DESKTOP_PILOT: '1' }, process.platform, true)
  if (pilot === undefined) throw new Error('The Windows pilot identity is unavailable.')
  const { unsignedArtifacts } = desktopTargetBuildPaths('win-x64')
  const { values } = parseArgs({ options: {
    installer: { type: 'string' },
    'preview-root': { type: 'string' },
    menu: { type: 'boolean', default: false },
    'reset-preview-data': { type: 'boolean', default: false },
  } })
  const acceptanceRoot = values['preview-root']
  if (acceptanceRoot !== undefined && (values.menu || values['reset-preview-data'])) {
    throw new Error('隔离验收预览目录不允许使用交互菜单或清空模式。')
  }
  const mode = await chooseLaunchMode(values.menu, values['reset-preview-data'])
  if (mode === undefined) return
  const installer = values.installer
    ?? desktopPilotDeliveryInstaller(resolve(import.meta.dirname, '../../..'), unsignedArtifacts, pilot.installerName)
  if (!isAbsolute(installer) || !installer.toLowerCase().endsWith('.exe')) {
    throw new Error('The preview requires an absolute path to a Windows installer.')
  }
  assertDesktopPilotDrive(installer)
  assertDesktopPilotDrive(await realpath(installer))
  await access(installer).catch(() => { throw new Error('Build the Windows pilot installer first. Missing file: ' + installer) })
  const archiver = await desktopPilotPreviewArchiver(WINDOWS_PILOT_PREVIEW_TOOLS, unsignedArtifacts)

  const hash = await desktopPilotInstallerHash(installer)
  console.log('Preview installer SHA256 ' + hash)
  const drive = await realpath(parse(installer).root)
  const previewRoot = acceptanceRoot === undefined
    ? join(dirname(await realpath(installer)), 'preview')
    : await isolatedAcceptancePreviewRoot(acceptanceRoot, installer)
  if (acceptanceRoot === undefined) await mkdir(previewRoot, { recursive: true })
  assertDesktopPilotDrive(await realpath(previewRoot))
  if (await windowsPreviewActive()) throw new Error('已有预览在运行，请退出后再启动。')
  const releaseLock = acquirePreviewLock(previewRoot)
  let workspace: Awaited<ReturnType<typeof createPilotWorkspace>> | undefined
  try {
    workspace = await createPilotWorkspace(drive, 'DCE-Preview-')
    const staging = workspace.path
    await extractInstaller(archiver, installer, staging)
    if (await desktopPilotInstallerHash(installer) !== hash) {
      throw new Error('The installer changed during extraction. Wait for packaging to finish and launch the preview again.')
    }
    const executable = join(staging, pilot.installerName)
    const resources = join(staging, 'resources')
    const [, , archive] = await Promise.all([
      access(executable),
      access(join(resources, 'desktop-pilot.patch.yml')),
      readAsar(join(resources, 'app.asar')),
    ])
    const manifest = await archive.readJson('package.json') as Record<string, unknown>
    if (manifest.name !== pilot.metadata.name || manifest.dshDesktopAppId !== pilot.appId
      || manifest.dshDesktopReleasePreviewData !== true) {
      throw new Error('This installer does not support isolated release previews. Build the current Windows pilot first.')
    }
    const hrVersion = await verifyPreviewPeople(process.env, archive)
    if (hrVersion) console.log('Verified desktop HR ' + hrVersion + ' with the standalone data/engine pair')
    if (mode === 'reset') {
      if (await windowsPreviewActive()) throw new Error('请先退出正在运行的预览，再清空预览数据。')
      const backup = await archivePreviewData(previewRoot)
      if (backup !== undefined) console.log('原预览数据已备份。' + backup)
      await markLegacyPreviewHandled(previewRoot)
    } else if (acceptanceRoot === undefined && process.env.APPDATA && isAbsolute(process.env.APPDATA)) {
      const legacyRoot = await realpath(process.env.APPDATA)
      const releaseLegacyLock = acquirePreviewLock(legacyRoot)
      try {
        if (await windowsPreviewActive()) throw new Error('请先退出旧预览，再迁移预览数据。')
        if (await migrateLegacyPreviewData(legacyRoot, previewRoot, pilot.metadata.name)) {
          console.log('已将旧预览的技能、会话和设置复制到非 C 盘。')
        }
      } finally {
        releaseLegacyLock()
      }
    }

    const temp = join(staging, 'temp')
    await mkdir(temp, { recursive: true })
    const env = {
      ...process.env, DSH_DESKTOP_RELEASE_PREVIEW: '1', DSH_DESKTOP_PREVIEW_ROOT: previewRoot,
      TEMP: temp, TMP: temp, TMPDIR: temp,
    } as NodeJS.ProcessEnv
    delete env.ELECTRON_RUN_AS_NODE
    const args: string[] = []
    const debugPort = env.DSH_PREVIEW_DEBUG_PORT
    if (debugPort && /^\d{1,5}$/u.test(debugPort) && Number(debugPort) > 0 && Number(debugPort) <= 65535) {
      args.push('--remote-debugging-address=127.0.0.1', '--remote-debugging-port=' + debugPort)
    }
    if (acceptanceRoot !== undefined && await windowsPreviewActive()) throw new Error('已有预览在运行，请退出后再启动。')
    const child = spawn(executable, args, { cwd: staging, stdio: 'inherit', env })
    console.log('DCE installer preview started with Electron PID ' + String(child.pid) + '.')
    const [status] = await once(child, 'exit') as [number | null, NodeJS.Signals | null]
    process.exitCode = status ?? 1
  } finally {
    try {
      await workspace?.dispose()
    } finally {
      releaseLock()
    }
  }
}

await launchPreview().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
