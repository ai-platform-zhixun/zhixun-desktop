/** Verify the configured Account Key and cache its display-only offline identity. */
import { createHash } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { isMarketEmployeeToken } from './deployment.ts'
import type { EmployeeIdentityStatus } from '../ipc.ts'
import type { WelcomeSaveResult } from '../welcome-api.ts'

interface Member { id: string; name: string }
interface SavedIdentity { origin: string; fingerprint: string; member: Member }
interface SecureStorage {
  isEncryptionAvailable(): boolean
  encryptString(value: string): Buffer
  decryptString(value: Buffer): string
}

function parseMember(value: unknown): Member | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const member = value as Partial<Member>
  if (typeof member.id !== 'string' || member.id === '' || typeof member.name !== 'string'
    || !member.name.trim() || member.name.length > 200) return undefined
  return { id: member.id, name: member.name }
}

export class EmployeeSignIn {
  private current: SavedIdentity | undefined

  personalMember(key: string | null) {
    const id = this.personalOwner(key)
    const current = this.current
    if (!id || !current || !key) return undefined
    return { id, memberId: current.member.id, name: current.member.name, origin: current.origin, key }
  }

  /** Stable storage namespace for the verified member, including a matching offline login. */
  personalOwner(key: string | null): string | undefined {
    const current = this.current
    if (!key || !current || current.fingerprint !== createHash('sha256').update(key).digest('hex')) return undefined
    return createHash('sha256').update(JSON.stringify([current.origin, current.member.id])).digest('hex')
  }

  constructor(private readonly origin: string | undefined, private readonly file: string, private readonly storage: SecureStorage,
    private readonly request: typeof fetch = fetch) {}

  async restore(): Promise<void> {
    if (!this.origin || !this.storage.isEncryptionAvailable()) return
    try {
      const identity = JSON.parse(this.storage.decryptString(await readFile(this.file))) as Partial<SavedIdentity> | null
      const member = parseMember(identity?.member)
      if (identity?.origin === this.origin && member && typeof identity.fingerprint === 'string'
        && /^[a-f0-9]{64}$/u.test(identity.fingerprint)) {
        this.current = { origin: this.origin, fingerprint: identity.fingerprint, member }
      }
    } catch { /* A missing or unreadable identity still permits online verification. */ }
  }

  async status(key: string | null): Promise<EmployeeIdentityStatus> {
    if (!this.origin) return { status: 'unconfigured' }
    if (key === null) return { status: 'signed-out' }
    if (!isMarketEmployeeToken(key)) return { status: 'rejected' }
    const fingerprint = createHash('sha256').update(key).digest('hex')
    const saved = this.current?.fingerprint === fingerprint ? this.current : undefined
    const verified = await this.lookup(this.origin, key)
    if (verified === 'unavailable') {
      return saved === undefined ? { status: 'unavailable' } : { status: 'offline', name: saved.member.name }
    }
    if (verified === 'rejected') {
      if (saved !== undefined) {
        this.current = undefined
        await rm(this.file, { force: true }).catch(() => undefined)
      }
      return { status: 'rejected' }
    }
    await this.remember(this.origin, fingerprint, verified)
    return { status: 'signed-in', name: verified.name }
  }

  /** Verify a submitted key online before replacing the stored credential or identity. */
  async signIn(key: string, store: () => Promise<boolean>): Promise<WelcomeSaveResult> {
    if (!this.origin) return { ok: false, reason: 'unconfigured' }
    if (!isMarketEmployeeToken(key)) return { ok: false, reason: 'rejected' }
    const verified = await this.lookup(this.origin, key)
    if (typeof verified === 'string') return { ok: false, reason: verified }
    if (!await store()) return { ok: false }
    await this.remember(this.origin, createHash('sha256').update(key).digest('hex'), verified)
    return { ok: true }
  }

  private async remember(origin: string, fingerprint: string, member: Member): Promise<void> {
    if (this.current?.fingerprint === fingerprint && this.current.member.id === member.id && this.current.member.name === member.name) return
    this.current = { origin, fingerprint, member }
    await this.save(this.current).catch(() => undefined)
  }

  private async save(value: SavedIdentity): Promise<void> {
    if (!this.storage.isEncryptionAvailable()) return
    await writeFileAtomic(this.file, this.storage.encryptString(JSON.stringify(value)), { mode: 0o600, dirMode: 0o700 })
  }

  private async lookup(origin: string, key: string): Promise<Member | 'unavailable' | 'rejected'> {
    try {
      const response = await this.request(`${origin}/v1/market/me`, {
        headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(5_000), redirect: 'error',
      })
      if (response.status === 401 || response.status === 403) return 'rejected'
      return response.ok ? parseMember(await response.json()) ?? 'unavailable' : 'unavailable'
    } catch { return 'unavailable' }
  }
}
