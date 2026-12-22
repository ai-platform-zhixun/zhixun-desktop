import { lstat, mkdtemp, readdir, readFile, realpath, rename, rmdir, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { assertDesktopPilotDrive, desktopPilotDataPaths } from '../src/desktop-pilot.ts'

const ACCEPTANCE_PREVIEW_PREFIX = 'dce-preview-acceptance-'
const ACCEPTANCE_MARKER = '.dsh-acceptance-profile'
const windowsSharingErrors: ReadonlySet<string> = new Set(['EACCES', 'EBUSY', 'EPERM'])

/**
 * Move preview data to an absent destination, retrying brief Windows sharing violations.
 * @param source - The directory to move.
 * @param target - The destination, which may not exist.
 * @returns Whether the directory was moved. Returns false if the destination already exists.
 */
export async function moveNewPreviewDirectory(source: string, target: string): Promise<boolean> {
  for (let attempt = 0; ; attempt += 1) {
    const destination = await lstat(target).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return undefined
      throw error
    })
    if (destination) return false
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

/** Use an existing test-owned directory alongside the delivered installer. */
export async function isolatedAcceptancePreviewRoot(directory: string, installer: string): Promise<string> {
  const invalid = () => new Error('验收预览必须使用交付安装包旁已创建的独立临时目录。' + directory)
  if (!isAbsolute(directory) || !basename(directory).startsWith(ACCEPTANCE_PREVIEW_PREFIX)) throw invalid()
  const entry = await lstat(directory).catch(() => undefined)
  if (!entry?.isDirectory() || entry.isSymbolicLink()) throw invalid()
  const actual = await realpath(directory)
  const delivery = dirname(await realpath(installer))
  if (dirname(actual) !== delivery || !basename(actual).startsWith(ACCEPTANCE_PREVIEW_PREFIX)) throw invalid()
  assertDesktopPilotDrive(actual)
  const marker = join(actual, ACCEPTANCE_MARKER)
  const children = await readdir(actual)
  if (children.length === 0) {
    await writeFile(marker, ACCEPTANCE_MARKER, { flag: 'wx' })
  } else {
    const saved = await lstat(marker).catch(() => undefined)
    if (!saved?.isFile() || saved.isSymbolicLink() || await readFile(marker, 'utf8') !== ACCEPTANCE_MARKER) throw invalid()
  }
  return actual
}

/** Leave the active preview profile empty while keeping its former contents recoverable. */
export async function archivePreviewData(preview: string): Promise<string | undefined> {
  assertDesktopPilotDrive(preview)
  const root = await realpath(preview)
  assertDesktopPilotDrive(root)
  const { data } = desktopPilotDataPaths(root)
  const entry = await lstat(data).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
  if (!entry) return undefined
  if (!entry.isDirectory() || entry.isSymbolicLink() || dirname(await realpath(data)) !== root) {
    throw new Error(`预览目录指向其他位置，已取消清空。${data}`)
  }
  const backup = await mkdtemp(join(root, 'backup-'))
  try {
    if (!await moveNewPreviewDirectory(data, join(backup, basename(data)))) throw new Error(`预览备份目标已存在。${backup}`)
  } catch (error) {
    await rmdir(backup).catch((cleanupError: Error) => {
      throw new AggregateError([error, cleanupError], `预览尚未完成备份。${backup}`)
    })
    throw error
  }
  return backup
}
