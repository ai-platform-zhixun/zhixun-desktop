import { lstat, mkdtemp, realpath, rename, rmdir } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { assertDesktopPilotDrive, desktopPilotDataPaths } from '../src/desktop-pilot.ts'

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
    await rename(data, join(backup, basename(data)))
  } catch (error) {
    await rmdir(backup)
    throw error
  }
  return backup
}
