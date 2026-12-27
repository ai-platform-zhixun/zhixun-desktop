/** Apply the pilot's packaged identity before Electron acquires its instance lock. */

import { lstatSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, normalize, relative, resolve } from 'node:path'

interface DesktopPilotApp {
  getPath(name: 'exe'): string
  setPath(name: 'userData' | 'sessionData' | 'temp' | 'logs' | 'crashDumps', path: string): void
  setAppUserModelId(id: string): void
}

/** Identify the private installer whose workspace uses local Windows file access. */
export function isDesktopLocalHrPackage(manifest: unknown): boolean {
  return typeof manifest === 'object' && manifest !== null
    && 'dshDesktopPilot' in manifest && manifest.dshDesktopPilot === true
    && 'dshDesktopLocalHr' in manifest && manifest.dshDesktopLocalHr === true
    && 'dshDesktopAppId' in manifest && manifest.dshDesktopAppId === 'com.dceharness.desktop.offlinehr'
}

export function assertDesktopPilotDrive(path: string): void {
  if (!isAbsolute(path) || (process.platform === 'win32' && !/^[a-bd-z]:[\\/]/iu.test(normalize(path)))) {
    throw new Error('智询必须使用非 C 盘的本地绝对路径。' + path)
  }
}

export function desktopPilotDataPaths(programDirectory: string) {
  const data = join(programDirectory, 'local-data')
  return {
    data, userData: join(data, 'electron'), home: join(data, 'profile'), skills: join(data, 'skills'),
    workspace: join(data, 'workspaces'), temp: join(data, 'temp'), logs: join(data, 'logs'), crash: join(data, 'crash'),
    roaming: join(data, 'roaming'), local: join(data, 'local'),
  }
}

function localDirectory(path: string, parent: string) {
  mkdirSync(path, { recursive: true })
  if (lstatSync(path).isSymbolicLink() || relative(parent, realpathSync(path)) !== relative(parent, path)) {
    throw new Error('智询数据目录必须是程序目录中的实际文件夹。' + path)
  }
}

/** Only the temporary executable launched by preview-pilot may offer local entry. */
export function isDesktopPilotPreview(manifest: unknown, application: DesktopPilotApp, environment: NodeJS.ProcessEnv): boolean {
  if (environment.DSH_DESKTOP_RELEASE_PREVIEW !== '1' || !environment.DSH_DESKTOP_PREVIEW_ROOT ||
    !isAbsolute(environment.DSH_DESKTOP_PREVIEW_ROOT) || !manifest || typeof manifest !== 'object' ||
    !('dshDesktopReleasePreviewData' in manifest) || manifest.dshDesktopReleasePreviewData !== true) return false
  try {
    const directory = dirname(realpathSync(application.getPath('exe')))
    if (!/^DCE-Preview-[a-zA-Z0-9]{6}$/u.test(basename(directory))) return false
    const receipt = join(directory, '.zhixun-pilot-owner.json')
    const file = lstatSync(receipt)
    if (!file.isFile() || file.size > 4096) return false
    const owner = JSON.parse(readFileSync(receipt, 'utf8')) as { path?: unknown; pid?: unknown; identity?: unknown }
    const entry = lstatSync(directory, { bigint: true })
    return owner.path === directory && owner.pid === process.ppid &&
      owner.identity === [entry.dev, entry.ino, entry.birthtimeNs].join('/')
  } catch {
    return false
  }
}

export function configureDesktopPilot(manifest: unknown, application: DesktopPilotApp, environment: NodeJS.ProcessEnv): string | undefined {
  if (typeof manifest !== 'object' || manifest === null || !('dshDesktopPilot' in manifest) || manifest.dshDesktopPilot !== true) return undefined
  if (!('name' in manifest) || typeof manifest.name !== 'string' || !/^[a-z][a-z0-9-]+$/u.test(manifest.name)
    || !('productName' in manifest) || typeof manifest.productName !== 'string' || manifest.productName.trim() === ''
    || !('dshDesktopAppId' in manifest) || typeof manifest.dshDesktopAppId !== 'string'
    || !/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/u.test(manifest.dshDesktopAppId)) {
    throw new Error('desktop pilot: invalid packaged identity')
  }

  const releasePreview = environment.DSH_DESKTOP_RELEASE_PREVIEW === '1'
  const previewRoot = environment.DSH_DESKTOP_PREVIEW_ROOT
  delete environment.DSH_DESKTOP_RELEASE_PREVIEW
  delete environment.DSH_DESKTOP_PREVIEW_ROOT
  const programDirectory = releasePreview ? previewRoot : dirname(application.getPath('exe'))
  if (programDirectory === undefined) throw new Error('无法确认智询预览目录。')
  assertDesktopPilotDrive(programDirectory)
  const root = realpathSync(resolve(programDirectory))
  assertDesktopPilotDrive(root)
  const paths = desktopPilotDataPaths(root)
  for (const directory of Object.values(paths)) localDirectory(directory, root)
  application.setPath('userData', paths.userData)
  application.setPath('sessionData', paths.userData)
  application.setPath('temp', paths.temp)
  application.setPath('logs', paths.logs)
  application.setPath('crashDumps', paths.crash)
  application.setAppUserModelId(manifest.dshDesktopAppId)
  environment.DSH_HOME = paths.home
  environment.DSH_ZHIXUN_SKILLS_DIR = paths.skills
  environment.DSH_ZHIXUN_WORKSPACE_DIR = paths.workspace
  environment.DSH_ZHIXUN_NO_C_WORK = '1'
  environment.TEMP = paths.temp
  environment.TMP = paths.temp
  environment.TMPDIR = paths.temp
  environment.APPDATA = paths.roaming
  // Preserve only the installed font root. Application data and caches still belong to the pilot.
  const local = environment.LOCALAPPDATA
  if (local && isAbsolute(local)) environment.DSH_ZHIXUN_USER_FONTS = join(local, 'Microsoft', 'Windows', 'Fonts')
  else delete environment.DSH_ZHIXUN_USER_FONTS
  environment.LOCALAPPDATA = paths.local
  environment.DSH_PERMISSION_MODE = 'workspace-write'
  environment.DSH_TELEMETRY_DISABLED = '1'
  return manifest.productName
}
