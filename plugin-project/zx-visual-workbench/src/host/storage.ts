/**
 * Atomic JSON file storage for workbench projects, rooted in the DSH home
 * directory unless the plugin config overrides it. All writes are atomic
 * replace operations so a crash never leaves a truncated document.
 */

import { mkdir, readFile, rename, readdir, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

export interface StorageRoot {
  root: string
  read(path: string): Promise<string | undefined>
  write(path: string, text: string): Promise<void>
  list(path: string): Promise<string[]>
  remove(path: string): Promise<void>
  resolve(path: string): string
}

export function storageRootOf(configuredDir: string): StorageRoot {
  const env = process.env['DSH_HOME']
  const home = typeof env === 'string' && env.trim() !== '' ? env : join(homedir(), '.dsh')
  const root = configuredDir.trim() !== '' ? resolve(configuredDir) : join(home, 'zx-visual-workbench')
  return {
    root,
    async read(path) {
      try {
        return await readFile(join(root, path), 'utf8')
      } catch {
        return undefined
      }
    },
    async write(path, text) {
      const target = join(root, path)
      await mkdir(dirname(target), { recursive: true })
      const temporary = `${target}.tmp`
      await writeFile(temporary, text, 'utf8')
      await rename(temporary, target)
    },
    async list(path) {
      try {
        return (await readdir(join(root, path), { withFileTypes: true })).map(entry => entry.name)
      } catch {
        return []
      }
    },
    async remove(path) {
      await rm(join(root, path), { recursive: true, force: true })
    },
    resolve(path) {
      return join(root, path)
    },
  }
}

export async function readJson<T>(storage: StorageRoot, path: string): Promise<T | undefined> {
  const text = await storage.read(path)
  if (text === undefined) return undefined
  try {
    return JSON.parse(text) as T
  } catch {
    return undefined
  }
}

export async function writeJson(storage: StorageRoot, path: string, value: unknown): Promise<void> {
  await storage.write(path, `${JSON.stringify(value, null, 2)}\n`)
}
