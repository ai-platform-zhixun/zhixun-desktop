/** Validate and unpack an approved npm bundle without invoking a package manager. */
import { createHash } from 'node:crypto'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import { extract, list } from 'tar'
import { z } from 'zod'
import type { PluginRelease } from '../../../../zhixun-server/packages/protocol/src/protocol.ts'

const maxExpandedBytes = 256 * 1024 * 1024
const maxFiles = 8192
const decompress = promisify(gunzip)
const archiveManifest = z.object({
  name: z.string(),
  version: z.string(),
  main: z.string(),
  dependencies: z.record(z.string(), z.string()).optional(),
  dsh: z.object({ bundle: z.object({ patch: z.string() }) }),
})

function safePath(path: string): string | undefined {
  const normalized = path.replace(/^\.\//, '').replace(/\/$/, '')
  if (!normalized || normalized.split('/').some(part => part === '' || part === '.' || part === '..'
    || /[<>:"\\|?*\x00-\x1F]/u.test(part) || /[. ]$/u.test(part)
    || /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/iu.test(part))) return undefined
  return normalized
}

/** Validate the downloaded archive, then expand only regular package files into a fresh private directory. */
export async function unpackMarketArchive(bytes: Buffer, directory: string, release: PluginRelease) {
  if (bytes.byteLength !== release.artifact.size || createHash('sha256').update(bytes).digest('hex') !== release.artifact.sha256) {
    throw new Error('The plugin archive does not match the approved release.')
  }

  const archive = join(directory, 'artifact.tar')
  await writeFile(archive, await decompress(bytes, { maxOutputLength: maxExpandedBytes }), { flag: 'wx' })
  const files = new Map<string, string>()
  const allPaths = new Set<string>()
  let invalid: string | undefined
  let expandedBytes = 0
  await list({ file: archive, strict: true, maxDecompressionRatio: 500, onReadEntry(entry) {
    const path = safePath(entry.path)
    const key = path?.toLowerCase()
    expandedBytes += entry.size
    const regular = entry.type === 'File' || entry.type === 'Directory'
    if (path === undefined || key === undefined || (path !== 'package' && !path.startsWith('package/'))
      || !regular || allPaths.has(key) || expandedBytes > maxExpandedBytes || allPaths.size >= maxFiles) {
      invalid = entry.path
      return
    }
    allPaths.add(key)
    if (entry.type === 'File') files.set(key, path)
  } })
  if (invalid !== undefined) throw new Error(`Invalid path, entry type or expansion size in market archive: ${invalid}`)

  const manifestFile = 'package/package.json'
  if (files.get(manifestFile) !== manifestFile) throw new Error('The archive is missing package/package.json.')
  await extract({ file: archive, cwd: directory, strict: true, noChmod: true, maxDecompressionRatio: 500 })
  await unlink(archive)
  const manifest = archiveManifest.parse(JSON.parse(await readFile(join(directory, manifestFile), 'utf8')))
  if (manifest.name !== release.packageName || manifest.version !== release.version) {
    throw new Error('The archive package name or version does not match the approved release.')
  }

  function packageFile(path: string): string {
    const safe = safePath(path)
    const entry = safe === undefined ? '' : `package/${safe}`
    if (!entry || files.get(entry.toLowerCase()) !== entry) throw new Error(`The declared archive file is unavailable: ${path}`)
    return join(directory, entry)
  }
  for (const dependency of Object.keys(manifest.dependencies ?? {})) {
    packageFile(`node_modules/${dependency}/package.json`)
  }
  return { packageDirectory: join(directory, 'package'), bundlePatch: packageFile(manifest.dsh.bundle.patch), entry: packageFile(manifest.main) }
}
