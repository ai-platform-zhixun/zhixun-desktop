/** Private desktop preferences. No renderer-controlled paths or account identifiers. */
import { createHash } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import type { PersonalSnapshot } from '@deepseek-ai/dsh-client-ui-settings-general/types'

interface Storage {
  isEncryptionAvailable(): boolean
  encryptString(value: string): Buffer
  decryptString(value: Buffer): string
}
interface Owner { id: string; temporary: boolean }
type FileName = 'SOUL.md' | 'AGENTS.md'

function validate(file: FileName, text: unknown): string {
  if (typeof text !== 'string' || text.length > (file === 'SOUL.md' ? 1200 : 2400)
    || text.includes('\0') || !text.isWellFormed()) throw new Error('Invalid personal document')
  return text.trim()
}

/** One independent revision check per edit. A stale page cannot write into a new identity. */
export class PersonalSettings {
  private temporary = { soul: '', agents: '' }
  private pending = Promise.resolve()

  constructor(private readonly root: string, private readonly storage: Storage) {}

  private path(owner: Owner, file: FileName): string {
    if (!/^[a-f0-9]{64}$/u.test(owner.id) || !this.storage.isEncryptionAvailable()) {
      throw new Error('Personal storage unavailable')
    }
    return join(this.root, owner.id, file + '.enc')
  }

  private async load(owner: Owner, file: FileName): Promise<string> {
    const path = this.path(owner, file)
    const encrypted = await readFile(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return undefined
      throw error
    })
    if (encrypted === undefined) return ''
    const plain = this.storage.decryptString(encrypted)
    const prefix = owner.id + '\n' + file + '\n'
    if (!plain.startsWith(prefix)) throw new Error('Invalid personal document owner')
    return validate(file, plain.slice(prefix.length))
  }

  /** Read both documents for the authenticated desktop identity. */
  async read(owner: Owner): Promise<PersonalSnapshot> {
    const [soul, agents] = owner.temporary ? [this.temporary.soul, this.temporary.agents]
      : await Promise.all([this.load(owner, 'SOUL.md'), this.load(owner, 'AGENTS.md')])
    const version = createHash('sha256').update(JSON.stringify([owner.id, soul, agents])).digest('hex')
    return { version, temporary: owner.temporary, soul, agents }
  }

  /** Serialize compare-and-save so concurrent windows cannot overwrite an unseen edit. */
  async save(owner: Owner, input: unknown): Promise<PersonalSnapshot> {
    if (!input || typeof input !== 'object' || !('version' in input) || !('text' in input)
      || !('file' in input) || (input.file !== 'SOUL.md' && input.file !== 'AGENTS.md')) {
      throw new Error('Invalid preference edit')
    }
    const file = input.file
    const text = validate(file, input.text)
    const version = input.version
    const result = this.pending.then(async () => {
      const current = await this.read(owner)
      if (current.version !== version) throw new Error('Stale personal settings')
      if (owner.temporary) this.temporary[file === 'SOUL.md' ? 'soul' : 'agents'] = text
      else {
        const path = this.path(owner, file)
        if (!text) await rm(path, { force: true })
        else await writeFileAtomic(path, this.storage.encryptString(owner.id + '\n' + file + '\n' + text),
          { mode: 0o600, dirMode: 0o700 })
      }
      return this.read(owner)
    })
    this.pending = result.then(() => {}, () => {})
    return result
  }
}
