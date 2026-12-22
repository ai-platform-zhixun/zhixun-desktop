import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { manifestSchema, type LocalCatalog } from './local-contract.ts'

/** Host catalog source. The catalog carries display metadata and availability only. */
export interface ResourceProvider {
  browse(): Promise<Omit<LocalCatalog, 'installed'>>
}

/** Read a build-pinned local catalog and check the exact packaged files behind its cards. */
export class LocalProvider implements ResourceProvider {
  private readonly root: string
  private readonly expectedHash: string

  constructor(root: string, expectedHash: string) {
    this.root = root
    this.expectedHash = expectedHash
  }

  async browse(type?: LocalCatalog['resources'][number]['type']): Promise<Omit<LocalCatalog, 'installed'>> {
    const path = await this.file('manifest.json')
    const bytes = await readFile(path)
    if (createHash('sha256').update(bytes).digest('hex') !== this.expectedHash) throw new Error('Market manifest SHA-256 mismatch')
    const { resources, ...header } = manifestSchema.parse(JSON.parse(bytes.toString('utf8')))
    const results: LocalCatalog['resources'] = []
    for (const { artifact, size, sha256, ...resource } of resources) {
      if (type && resource.type !== type) continue
      const available = await this.verify(artifact, size, sha256).then(() => true, () => false)
      results.push({ ...resource, available })
    }
    return { ...header, resources: results }
  }

  private async verify(artifact: string, size: number, sha256: string): Promise<void> {
    const path = await this.file(artifact)
    if ((await lstat(path)).size !== size) throw new Error('Market artifact size mismatch')
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(path)) hash.update(chunk)
    if (hash.digest('hex') !== sha256) throw new Error('Market artifact SHA-256 mismatch')
  }

  private async file(artifact: string): Promise<string> {
    const root = await realpath(this.root)
    if ((await lstat(this.root)).isSymbolicLink()) throw new Error('Market root cannot be a link')
    let path = root
    for (const segment of artifact.split('/')) {
      path = join(path, segment)
      if ((await lstat(path)).isSymbolicLink()) throw new Error('Market artifact cannot traverse a link')
    }
    const resolved = await realpath(path)
    const child = relative(root, resolved)
    if (child === '' || child === '..' || child.startsWith(`..${sep}`) || isAbsolute(child) || !(await lstat(resolved)).isFile()) {
      throw new Error('Market artifact is outside the resource directory or is not a file')
    }
    return resolved
  }
}
