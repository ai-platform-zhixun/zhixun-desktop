/** Install enterprise-approved Skill text and archives into the Host's own Skill directory. */
import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import { JSON_SCHEMA, load } from 'js-yaml'
import { Parser } from 'tar'
import { z } from 'zod'
import { parseReleaseVersion } from '../../../../zhixun-server/packages/protocol/src/protocol.ts'
import { parseApprovedResource } from '../../../../zhixun-server/packages/protocol/src/resources.ts'
import { identifier } from '../../../../zhixun-server/packages/protocol/src/validation.ts'

const markerFile = '.zhixun-market-skill.json'
const maxArtifactBytes = 16 * 1024 * 1024
const maxExpandedBytes = 24 * 1024 * 1024
const maxFileBytes = 2 * 1024 * 1024
const maxFiles = 200
const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const decompress = promisify(gunzip)
const utf8 = new TextDecoder('utf-8', { fatal: true })
const device = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/iu
const sha = z.string().regex(/^[0-9a-f]{64}$/u)
const markerSchema = z.strictObject({ schemaVersion: z.literal(1), id: z.string(), version: z.string(), files: z.array(z.tuple([z.string(), sha])).min(1).max(maxFiles) })
type Marker = z.infer<typeof markerSchema>

/** The only inputs supplied by the employee market. */
export interface ApprovedSkillSelection { id: string; version: string }

/** Metadata and bytes read by the Host from the same employee-authorized market. */
export interface ApprovedSkillDownload { resource: unknown; bytes: Uint8Array; contentType: string }

/** A market-owned installation available in the filesystem skill provider. */
export interface ApprovedSkillInstallation extends ApprovedSkillSelection {
  name: string
  directory: string
  fileCount: number
  hasScripts: boolean
}

/** Dependencies controlled by the Host. The renderer never supplies either. */
export interface ApprovedSkillInstallerOptions {
  skillsRoot: string
  download(id: string, version: string, signal?: AbortSignal): Promise<ApprovedSkillDownload>
}

function safePath(raw: string): string | undefined {
  const path = raw.replace(/^\.\//u, '').replace(/\/$/u, '')
  if (!path || path.length > 360 || path.split('/').some(part => !part || part.length > 120 || part.startsWith('.')
    || /[<>:"\\|?*\x00-\x1f]|[. ]$/u.test(part) || device.test(part))) return undefined
  return path
}

function selection(request: ApprovedSkillSelection): ApprovedSkillSelection {
  const id = identifier(request.id, '$.id', 120)
  if (device.test(id)) throw new Error('This Skill ID is reserved by the filesystem.')
  return { id, version: parseReleaseVersion(request.version) }
}

function archiveKey(path: string): string { return path.normalize('NFC').toLowerCase() }

async function archiveFiles(bytes: Uint8Array): Promise<Map<string, Buffer>> {
  const inflated = await decompress(bytes, { maxOutputLength: maxExpandedBytes })
  const paths = new Set<string>()
  const spellings = new Map<string, string>()
  let invalid = false
  const files = new Map<string, Buffer>()
  await new Promise<void>((done, failed) => {
    const parser = new Parser({ strict: true })
    parser.on('error', failed)
    parser.on('end', done)
    parser.on('entry', entry => {
      const isDirectory = entry.type === 'Directory'
      if (isDirectory && (entry.path === './' || entry.path === '.')) { entry.resume(); return }
      const path = safePath(entry.path)
      const key = path && archiveKey(path)
      if (!path || !key || paths.has(key) || paths.size >= 2 * maxFiles
        || (isDirectory ? entry.size !== 0 : (entry.type !== 'File' && entry.type !== 'OldFile') || entry.size > maxFileBytes)
        || (!isDirectory && files.size >= maxFiles)) {
        invalid = true
        entry.resume()
        return
      }
      let prefix = ''
      for (const segment of path.split('/')) {
        prefix = prefix ? `${prefix}/${segment}` : segment
        const prefixKey = archiveKey(prefix)
        const previous = spellings.get(prefixKey)
        if (previous !== undefined && previous !== prefix) invalid = true
        spellings.set(prefixKey, prefix)
      }
      paths.add(key)
      if (isDirectory) { entry.resume(); return }
      const chunks: Buffer[] = []
      entry.on('data', (chunk: Buffer) => chunks.push(chunk))
      entry.on('end', () => files.set(path, Buffer.concat(chunks)))
    })
    parser.end(inflated)
  })
  if (invalid) throw new Error('The Skill archive contains an unsupported path, entry type, or size.')
  if (files.has('SKILL.md')) return files
  const wrappers = [...files.keys()].filter(path => path.split('/').length === 2 && path.endsWith('/SKILL.md'))
  const wrapper = wrappers[0]?.slice(0, -'SKILL.md'.length)
  if (wrappers.length !== 1 || !wrapper || [...files.keys()].some(path => !path.startsWith(wrapper))) {
    throw new Error('A Skill archive requires a single root SKILL.md.')
  }
  return new Map([...files].map(([path, content]) => [path.slice(wrapper.length), content]))
}

function verifiedDocument(files: ReadonlyMap<string, Buffer>, id: string): void {
  const document = files.get('SKILL.md')
  if (!document) throw new Error('The Skill is missing SKILL.md.')
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(utf8.decode(document))?.[1]
  if (!frontmatter || frontmatter.length > 65_536) throw new Error('The Skill requires valid YAML frontmatter.')
  const metadata: unknown = load(frontmatter, { schema: JSON_SCHEMA })
  if (!metadata || typeof metadata !== 'object' || !('name' in metadata) || metadata.name !== id
    || !('description' in metadata) || typeof metadata.description !== 'string' || !metadata.description.trim()) {
    throw new Error('The Skill name and description must match the approved identity.')
  }
}

async function fileInfo(path: string) {
  try { return await lstat(path) }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}

async function realDirectory(path: string): Promise<void> {
  const info = await lstat(path)
  if (!info.isDirectory() || info.isSymbolicLink() || relative(path, await realpath(path)) !== '') {
    throw new Error('The Skill location is not a real directory at its expected path.')
  }
}

async function removeStaging(root: string, directory: string): Promise<void> {
  const target = await realpath(directory)
  if (relative(root, dirname(target)) !== '' || !/^\.zx-skill-(?:install|remove)-[A-Za-z0-9]+$/u.test(basename(target))) {
    throw new Error('The Skill staging directory is outside the approved root.')
  }
  await rm(target, { recursive: true, maxRetries: 3 })
}

function result(directory: string, marker: Marker): ApprovedSkillInstallation {
  return {
    id: marker.id, version: marker.version, name: marker.id, directory, fileCount: marker.files.length,
    hasScripts: marker.files.some(([path]) => /(^|\/)scripts?\/|\.(?:sh|bash|zsh|ps1|bat|cmd|py|js|mjs|cjs|ts)$/iu.test(path)),
  }
}

async function readMarker(directory: string, id: string): Promise<Marker | undefined> {
  const info = await fileInfo(directory)
  if (!info?.isDirectory() || info.isSymbolicLink()) return undefined
  await realDirectory(directory)
  const file = join(directory, markerFile)
  const markerInfo = await fileInfo(file)
  if (!markerInfo?.isFile() || markerInfo.isSymbolicLink() || markerInfo.nlink !== 1 || markerInfo.size > 100_000) return undefined
  const marker = markerSchema.parse(JSON.parse(await readFile(file, 'utf8')))
  if (marker.id !== id || !marker.files.some(([path]) => path === 'SKILL.md') || marker.files.some(([path]) => safePath(path) !== path)
    || new Set(marker.files.map(([path]) => archiveKey(path))).size !== marker.files.length) throw new Error('The installed Skill provenance record is invalid.')
  parseReleaseVersion(marker.version)
  return marker
}

async function assertUnchanged(directory: string, marker: Marker): Promise<void> {
  const expected = new Map(marker.files)
  const knownDirectories = new Set<string>()
  for (const path of expected.keys()) {
    let index = path.lastIndexOf('/')
    while (index > 0) {
      knownDirectories.add(path.slice(0, index))
      index = path.lastIndexOf('/', index - 1)
    }
  }
  async function visit(folder: string, prefix: string): Promise<void> {
    await realDirectory(folder)
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      if (!prefix && entry.name === markerFile) continue
      const path = prefix + entry.name
      const target = join(folder, entry.name)
      if (entry.isDirectory() && knownDirectories.has(path)) await visit(target, path + '/')
      else if (entry.isFile() && expected.has(path)) {
        const info = await lstat(target)
        if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1 || info.size > maxFileBytes
          || sha256(await readFile(target)) !== expected.get(path)) throw new Error('The installed Skill changed locally.')
        expected.delete(path)
      } else throw new Error('The installed Skill changed locally.')
    }
  }
  await visit(directory, '')
  if (expected.size > 0) throw new Error('The installed Skill changed locally.')
}

/** Own installations under one trusted Host-scoped filesystem skill root. */
export class ApprovedSkillInstaller {
  private readonly root: string
  private readonly download: ApprovedSkillInstallerOptions['download']
  private tail = Promise.resolve()

  constructor(options: ApprovedSkillInstallerOptions) {
    if (!isAbsolute(options.skillsRoot) || !['skills', 'personal'].includes(basename(options.skillsRoot))) {
      throw new Error('The Host Skill root must be an absolute skills or personal library directory.')
    }
    this.root = resolve(options.skillsRoot)
    this.download = options.download
  }

  /** Install a verified release or replace an unchanged installation owned by this market. */
  install(request: ApprovedSkillSelection, signal?: AbortSignal, expectedHash?: string): Promise<ApprovedSkillInstallation> {
    return this.serial(async () => {
      const installed = await this.installSelection(request, signal, expectedHash)
      await this.retireSuspended(installed.id)
      return installed
    })
  }

  /** Withdraw a previous market installation before trying its required replacement. */
  applyRequiredUpgrade(request: ApprovedSkillSelection, sha256: string, refresh: () => void, signal?: AbortSignal): Promise<'absent' | 'current' | 'applied'> {
    return this.serial(async () => {
      const { id, version } = selection(request)
      if (!await fileInfo(this.root)) return 'absent'
      await realDirectory(this.root)
      const directory = join(this.root, id)
      const active = await readMarker(directory, id)
      if (active?.version === version) return await this.retireSuspended(id) ? 'applied' : 'current'
      const suspendedRoot = this.suspendedRoot()
      const suspended = join(suspendedRoot, id)
      if (active) await mkdir(suspendedRoot, { mode: 0o700, recursive: true })
      if (!await fileInfo(suspendedRoot)) return 'absent'
      await realDirectory(suspendedRoot)
      if (active) {
        await this.retireSuspended(id)
        if (await fileInfo(suspended)) throw new Error('The suspended Skill location is already occupied.')
        await rename(directory, suspended)
        refresh()
      } else if (!await readMarker(suspended, id)) return 'absent'
      await this.installSelection(request, signal, sha256)
      refresh()
      await this.retireSuspended(id)
      return 'applied'
    })
  }

  private suspendedRoot(): string {
    return join(dirname(this.root), '.zhixun-market-suspended')
  }

  private async retireSuspended(id: string): Promise<boolean> {
    const root = this.suspendedRoot()
    if (!await fileInfo(root)) return false
    await realDirectory(root)
    const suspended = join(root, id)
    if (!await readMarker(suspended, id)) return false
    const history = await mkdtemp(join(root, '.previous-'))
    await rename(suspended, join(history, id))
    return true
  }

  private async installSelection(request: ApprovedSkillSelection, signal?: AbortSignal, expectedHash?: string): Promise<ApprovedSkillInstallation> {
    const { id, version } = selection(request)
    signal?.throwIfAborted()
    const { resource: raw, bytes, contentType } = await this.download(id, version, signal)
    const resource = parseApprovedResource(raw)
    if (resource.kind !== 'skill' || resource.id !== id || resource.version !== version || bytes.byteLength > maxArtifactBytes
      || resource.artifact.size !== bytes.byteLength || resource.artifact.sha256 !== sha256(bytes)
      || (expectedHash !== undefined && resource.artifact.sha256 !== expectedHash)) {
      throw new Error('The Skill artifact does not match the approved release.')
    }
    const mime = contentType.split(';', 1)[0]?.trim().toLowerCase()
    const files = mime === 'application/gzip' ? await archiveFiles(bytes)
      : mime === 'text/markdown' && bytes.byteLength <= maxFileBytes ? new Map([['SKILL.md', Buffer.from(bytes)]]) : undefined
    if (!files) throw new Error('Only an approved SKILL.md or Skill .tgz can be installed.')
    verifiedDocument(files, id)
    signal?.throwIfAborted()
    await realDirectory(dirname(this.root))
    await mkdir(this.root, { recursive: true, mode: 0o700 })
    await realDirectory(this.root)
    const directory = join(this.root, id)
    const marker: Marker = { schemaVersion: 1, id, version, files: [...files].map(([path, content]) => [path, sha256(content)]) }
    const exists = await fileInfo(directory)
    const existing = exists ? await readMarker(directory, id) : undefined
    if (exists && !existing) throw new Error('A different Skill already exists at this name.')
    if (existing?.version === version) {
      if (existing.files.length !== files.size || existing.files.some(([path, digest]) => digest !== marker.files.find(([next]) => next === path)?.[1])) {
        throw new Error('A different Skill already exists at this name.')
      }
      await assertUnchanged(directory, existing)
      return result(directory, existing)
    }
    const stage = await mkdtemp(join(this.root, '.zx-skill-install-'))
    const staged = join(stage, 'skill')
    let cleanup = true
    try {
      await mkdir(staged)
      for (const [path, data] of files) {
        const output = join(staged, path)
        await mkdir(dirname(output), { recursive: true })
        await writeFile(output, data, { flag: 'wx', mode: 0o600 })
      }
      await writeFile(join(staged, markerFile), JSON.stringify(marker) + '\n', { flag: 'wx', mode: 0o600 })
      signal?.throwIfAborted()
      if (existing) {
        if (JSON.stringify(await readMarker(directory, id)) !== JSON.stringify(existing)) throw new Error('The installed Skill provenance record changed locally.')
        await assertUnchanged(directory, existing)
        const previous = join(stage, 'previous')
        await rename(directory, previous)
        try { await rename(staged, directory) }
        catch (error) {
          try { await rename(previous, directory) }
          catch { cleanup = false }
          throw error
        }
      } else {
        if (await fileInfo(directory)) throw new Error('A different Skill already exists at this name.')
        await rename(staged, directory)
      }
      return result(directory, marker)
    } finally { if (cleanup) await removeStaging(this.root, stage) }
  }

  /**
   * Remove an unchanged installation owned by this market.
   * @param request Catalog identity to remove. Local paths are never accepted.
   * @returns Whether a matching owned copy was removed.
   */
  uninstall(request: ApprovedSkillSelection): Promise<boolean> {
    return this.serial(async () => {
      const { id, version } = selection(request)
      if (!await fileInfo(this.root)) return false
      await realDirectory(this.root)
      const directory = join(this.root, id)
      const marker = await readMarker(directory, id)
      if (!marker || marker.version !== version) return false
      await assertUnchanged(directory, marker)
      await this.retireSuspended(id)
      const stage = await mkdtemp(join(this.root, '.zx-skill-remove-'))
      const staged = join(stage, 'skill')
      try { await rename(directory, staged) }
      catch (error) { await removeStaging(this.root, stage); throw error }
      try {
        if (JSON.stringify(await readMarker(staged, id)) !== JSON.stringify(marker)) throw new Error('The Skill provenance record changed locally.')
        await assertUnchanged(staged, marker)
      }
      catch (error) {
        await rename(staged, directory)
        await removeStaging(this.root, stage)
        throw error
      }
      await removeStaging(this.root, stage)
      return true
    })
  }

  /** @returns Local Skill copies with this market's validated provenance marker. */
  list(): Promise<ApprovedSkillInstallation[]> {
    return this.serial(async () => {
      if (!await fileInfo(this.root)) return []
      await realDirectory(this.root)
      const installed: ApprovedSkillInstallation[] = []
      for (const entry of await readdir(this.root, { withFileTypes: true })) {
        if (!entry.isDirectory() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(entry.name)) continue
        const path = join(this.root, entry.name)
        const marker = await readMarker(path, entry.name)
        if (marker) installed.push(result(path, marker))
      }
      return installed
    })
  }

  private serial<T>(operation: () => Promise<T>): Promise<T> {
    const task = this.tail.then(operation)
    this.tail = task.then(() => undefined, () => undefined)
    return task
  }
}
