/** Persist one origin-bound employee credential and its display-only offline identity. */
import { readFile, rm } from 'node:fs/promises'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { isMarketEmployeeToken } from './deployment.ts'
import type { EmployeeIdentityStatus, EmployeeSignInResult } from '../ipc.ts'
export type { EmployeeSignInResult } from '../ipc.ts'

interface Member { id: string; name: string }
interface SavedIdentity { origin: string; key: string; member: Member }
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
  private checking: Promise<EmployeeIdentityStatus> | undefined
  private pending: Promise<unknown> = Promise.resolve()

  constructor(private readonly origin: string | undefined, private readonly file: string, private readonly storage: SecureStorage,
    private readonly request: typeof fetch = fetch) {}

  get credential(): string | undefined { return this.current?.key }

  async restore(): Promise<void> {
    if (!this.origin || !this.storage.isEncryptionAvailable()) return
    try {
      const identity = JSON.parse(this.storage.decryptString(await readFile(this.file))) as Partial<SavedIdentity> | null
      const member = parseMember(identity?.member)
      if (identity?.origin === this.origin && member && isMarketEmployeeToken(identity.key)) {
        this.current = { origin: this.origin, key: identity.key, member }
      }
    } catch { /* A missing or unreadable credential leaves the workspace signed out. */ }
  }

  status(): Promise<EmployeeIdentityStatus> {
    this.checking ??= this.serial(() => this.check()).finally(() => { this.checking = undefined })
    return this.checking
  }

  signIn(key: unknown): Promise<EmployeeSignInResult> {
    return this.serial(() => this.verifyAndSave(key))
  }

  private async verifyAndSave(key: unknown): Promise<EmployeeSignInResult> {
    if (!this.origin) return 'unconfigured'
    if (!isMarketEmployeeToken(key)) return 'rejected'
    const verified = await this.lookup(this.origin, key)
    if (typeof verified === 'string') return verified
    try {
      await this.save({ origin: this.origin, key, member: verified })
      return 'ok'
    } catch { return 'storage' }
  }

  private async check(): Promise<EmployeeIdentityStatus> {
    if (!this.origin) return { status: 'unconfigured' }
    const saved = this.current
    if (!saved) return { status: 'signed-out' }
    const verified = await this.lookup(saved.origin, saved.key)
    if (verified === 'unavailable') return { status: 'offline', name: saved.member.name }
    if (verified === 'rejected' || verified.id !== saved.member.id) {
      this.current = undefined
      await rm(this.file, { force: true }).catch(() => undefined)
      return { status: 'rejected' }
    }
    if (verified.name !== saved.member.name) await this.save({ ...saved, member: verified }).catch(() => undefined)
    return { status: 'signed-in', name: verified.name }
  }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.pending.then(work)
    this.pending = next.catch(() => undefined)
    return next
  }

  private async save(value: SavedIdentity): Promise<void> {
    if (!this.storage.isEncryptionAvailable()) throw new Error('Employee credential encryption is unavailable')
    await writeFileAtomic(this.file, this.storage.encryptString(JSON.stringify(value)), { mode: 0o600, dirMode: 0o700 })
    this.current = value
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
