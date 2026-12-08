import { cp, lstat, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { assertDesktopPilotDrive, desktopPilotDataPaths } from '../src/desktop-pilot.ts'

const receipt = '.legacy-preview-copied'
const windowsSharingErrors: ReadonlySet<string> = new Set(['EACCES', 'EBUSY', 'EPERM'])

async function entry(path: string) {
  return lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
}

async function ordinaryDirectory(path: string) {
  const info = await entry(path)
  return info?.isDirectory() === true && !info.isSymbolicLink()
}

async function copyRegularTree(from: string, to: string) {
  await cp(from, to, {
    recursive: true, force: false, errorOnExist: true,
    filter: async (source) => {
      const info = await entry(source)
      return info !== undefined && !info.isSymbolicLink() && (info.isFile() || info.isDirectory())
    },
  })
}

/** Publish to an absent destination, retrying brief Windows sharing violations. */
async function moveNewDirectory(source: string, target: string): Promise<boolean> {
  for (let attempt = 0; ; attempt += 1) {
    if (await entry(target)) return false
    try {
      await rename(source, target)
      return true
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ''
      if (process.platform !== 'win32' || !windowsSharingErrors.has(code) || attempt === 8) throw error
    }
    await wait(Math.min(100 * 2 ** attempt, 1000))
  }
}

export async function markLegacyPreviewHandled(previewRoot: string): Promise<void> {
  assertDesktopPilotDrive(previewRoot)
  await writeFile(join(previewRoot, receipt), '1\n', { flag: 'wx' }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error
  })
}

/** Copy a closed legacy preview once. Only the destination drive receives writes. */
export async function migrateLegacyPreviewData(legacyAppData: string, previewRoot: string, name: string): Promise<boolean> {
  assertDesktopPilotDrive(previewRoot)
  if (!isAbsolute(legacyAppData) || !/^[a-z][a-z0-9-]+$/u.test(name)) throw new Error('无法确认旧预览数据目录。')
  const output = desktopPilotDataPaths(previewRoot)
  if (await entry(join(previewRoot, receipt)) || await entry(output.data)) return false
  const home = join(legacyAppData, `${name}-preview-data`)
  const electron = join(legacyAppData, `${name}-preview`)
  const settings = join(electron, 'desktop')
  const hasHome = await ordinaryDirectory(home)
  const hasSettings = await ordinaryDirectory(electron) && await ordinaryDirectory(settings)
  if (!hasHome && !hasSettings) return false
  const staging = await mkdtemp(join(previewRoot, '.migration-'))
  const copy = desktopPilotDataPaths(staging)
  try {
    await mkdir(copy.data)
    if (hasHome) {
      await copyRegularTree(home, copy.home)
      const skills = join(copy.home, 'skills-manager', 'library')
      if (await ordinaryDirectory(skills)) await moveNewDirectory(skills, copy.skills)
    }
    if (hasSettings) {
      await mkdir(copy.userData)
      await copyRegularTree(settings, join(copy.userData, 'desktop'))
    }
    if (!await moveNewDirectory(copy.data, output.data)) return false
    await markLegacyPreviewHandled(previewRoot)
    return true
  } finally {
    await rm(staging, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 })
  }
}
