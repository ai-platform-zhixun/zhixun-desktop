/** Encrypted, account-bound cache. Old local notes need an explicit edit before upload. */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import type { PersonalDraft, PersonalEdit, PersonalIdentity, PersonalRule, PersonalSnapshot, PersonalStyle } from '@deepseek-ai/dsh-client-ui-settings-general/types'

interface Storage {
  isEncryptionAvailable(): boolean
  encryptString(value: string): Buffer
  decryptString(value: Buffer): string
}
type Member = { id: string; memberId: string; origin: string; key: string; name: string }
type Owner = Member | { id: 'preview' }
type Selection = Pick<PersonalDraft, 'style' | 'rules'>
type Remote = PersonalDraft & { identity: PersonalIdentity; revision: string }
type Cache = PersonalDraft & {
  revision: string; identity?: PersonalIdentity; pending: boolean; conflict?: Remote; reviewed: boolean
  scope: 'account'; localSupplement?: string; pendingSupplement?: boolean
}
const defaults = (): Cache => ({ scope: 'account', style: 'balanced', rules: [], supplement: '', revision: '0', pending: false, reviewed: false })
const styles: Record<PersonalStyle, string> = {
  balanced: '', concise: '简洁直接，减少客套。', professional: '专业严谨，准确使用术语，区分事实与判断。',
  friendly: '亲切自然，使用通俗语言。', analytical: '深入分析，多角度解释原因。', critical: '主动质疑假设，指出盲点和反例。',
}
const rules: Record<PersonalRule, string> = {
  conclusion: '先给结论，再展开说明。', sources: '重要数据注明来源，不虚构出处。', formula: '涉及计算时列出公式。',
  table: '优先用表格比较。', risks: '主动指出潜在风险。', recommend: '提供多个方案并给出推荐。',
  clarify: '需求不明确时先询问。', steps: '提供可执行的操作步骤。', review: '交付前主动复核结果。',
}
function valid(value: unknown): value is Selection {
  if (!value || typeof value !== 'object' || !('style' in value) || !('rules' in value)) return false
  return typeof value.style === 'string' && Object.hasOwn(styles, value.style) && Array.isArray(value.rules)
    && value.rules.length <= 9 && value.rules.every(id => typeof id === 'string' && Object.hasOwn(rules, id))
    && new Set(value.rules).size === value.rules.length
}
function validSupplement(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 3600 && !value.includes('\0') && value.isWellFormed()
}
function validateEdit(value: unknown): asserts value is PersonalEdit {
  if (!valid(value) || !('version' in value) || typeof value.version !== 'string'
    || !('supplement' in value) || !validSupplement(value.supplement)
    || ('resolve' in value && value.resolve !== 'local' && value.resolve !== 'remote')
    || Object.keys(value).some(key => !['style', 'rules', 'supplement', 'version', 'resolve'].includes(key))) {
    throw new Error('Invalid preference edit')
  }
}
function sameSelections(a: Selection, b: Selection) {
  return a.style === b.style && a.rules.length === b.rules.length && a.rules.every(key => b.rules.includes(key))
}
function accept(cache: Cache, remote: Remote): Cache {
  const { conflict: _conflict, pendingSupplement: _pending, ...kept } = cache
  if (kept.localSupplement && (remote.supplement === kept.localSupplement || remote.supplement.endsWith('\n' + kept.localSupplement))) delete kept.localSupplement
  return { ...kept, ...remote, pending: false }
}
function parseRemote(value: unknown, memberId: string): Remote {
  const row = value as Remote & { id?: string }
  if (!row || row.id !== memberId || !valid(row) || !validSupplement(row.supplement) || typeof row.revision !== 'string' || !row.revision
    || !row.identity || !['name', 'company', 'department', 'title', 'category', 'salutation'].every(field => {
      const text = row.identity?.[field as keyof PersonalIdentity]
      return typeof text === 'string' && text.length <= 256 && !/[\p{Cc}\p{Cf}]/u.test(text)
    }) || !/^[\p{L}\p{M}\p{N} .·（）()'-]{0,24}$/u.test(row.identity.salutation)) throw new Error('Invalid employee profile')
  const { name, company, department, title, category, salutation } = row.identity
  return { style: row.style, rules: row.rules, supplement: row.supplement, revision: row.revision, identity: { name, company, department, title, category, salutation } }
}
export function personalInstructions(snapshot: PersonalSnapshot) {
  return { salutation: snapshot.identity?.salutation ?? '', soul: styles[snapshot.style],
    agents: [...snapshot.rules.map(id => rules[id]), snapshot.supplement].filter(Boolean).join('\n') }
}

export class PersonalSettings {
  private preview = defaults()
  private tail = Promise.resolve()
  private readonly denied = new Set<string>()
  private readonly refreshed = new Map<string, number>()
  constructor(private readonly root: string, private readonly storage: Storage, private readonly request: typeof fetch = fetch) {}

  private queue<T>(work: () => Promise<T>): Promise<T> {
    const result = this.tail.then(work)
    this.tail = result.then(() => {}, () => {})
    return result
  }

  private async decrypt(owner: Member, file: string) {
    if (!/^[a-f0-9]{64}$/u.test(owner.id) || !this.storage.isEncryptionAvailable()) throw new Error('Personal storage unavailable')
    const bytes = await readFile(join(this.root, owner.id, file + '.enc')).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
      return undefined
    })
    if (!bytes) return ''
    const text = this.storage.decryptString(bytes)
    const prefix = owner.id + '\n' + file + '\n'
    if (!text.startsWith(prefix)) throw new Error('Invalid preference record')
    return text.slice(prefix.length)
  }
  private async cache(owner: Owner): Promise<Cache> {
    if (!('memberId' in owner)) return this.preview
    const text = await this.decrypt(owner, 'preferences')
    if (!text) return defaults()
    const data = JSON.parse(text) as Cache
    if (!valid(data) || !validSupplement(data.supplement) || typeof data.revision !== 'string'
      || (data.localSupplement !== undefined && !validSupplement(data.localSupplement))) throw new Error('Damaged cache')
    if (data.scope !== 'account') {
      // Earlier caches may have queued style changes. Never attach their private text to a retry.
      if (data.supplement) data.localSupplement = data.supplement
      data.supplement = ''
      data.scope = 'account'
      delete data.pendingSupplement
      delete data.conflict
    }
    return data
  }
  private async persist(owner: Owner, data: Cache) {
    if (!('memberId' in owner)) { this.preview = data; return }
    const encrypted = this.storage.encryptString(owner.id + '\npreferences\n' + JSON.stringify(data))
    await writeFileAtomic(join(this.root, owner.id, 'preferences.enc'), encrypted, { mode: 0o600, dirMode: 0o700 })
  }

  private async exchange(owner: Member, edit?: Cache): Promise<Remote | 'offline' | 'unsupported' | 'conflict'> {
    const response = await this.request(owner.origin + '/v1/market/me/preferences', {
      headers: { authorization: 'Bearer ' + owner.key, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(3000), redirect: 'error',
      ...(edit ? { method: 'PUT', body: JSON.stringify({
        id: owner.memberId, revision: edit.revision, style: edit.style, rules: edit.rules,
        ...(edit.pendingSupplement ? { supplement: edit.supplement } : {}),
      }) } : {}),
    }).catch(() => undefined)
    if (!response || response.status >= 500) return 'offline'
    if (response.status === 404) return 'unsupported'
    if (response.status === 409 && edit) return 'conflict'
    if (response.status === 400 && edit?.pendingSupplement) {
      // Older servers reject the additional field. Keep the edit pending through the upgrade.
      const state = await this.exchange(owner)
      if (state === 'unsupported' || state === 'offline') return state
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) this.denied.add(owner.id)
      throw new Error('Personal preference request rejected')
    }
    try {
      const row = await response.json()
      if (row && typeof row === 'object' && !('supplement' in row)) {
        parseRemote({ ...row, supplement: '' }, owner.memberId)
        return 'unsupported'
      }
      const preferences = parseRemote(row, owner.memberId)
      this.denied.delete(owner.id)
      return preferences
    } catch {
      this.denied.add(owner.id)
      throw new Error('Invalid employee profile')
    }
  }

  private async sync(owner: Member, current: Cache): Promise<PersonalSnapshot> {
    const result = await this.exchange(owner, current.pending && !current.conflict ? current : undefined)
    const remote = result === 'conflict' ? await this.exchange(owner) : result
    let data = current
    let status: PersonalSnapshot['sync'] = 'synced'
    if (typeof remote === 'string') status = remote
    else {
      this.refreshed.set(owner.id, Date.now())
      if (current.pending && (!sameSelections(current, remote)
        || (current.pendingSupplement && current.supplement !== remote.supplement))) {
        data = { ...current, identity: remote.identity, conflict: remote }
      } else data = accept(current, remote)
    }
    if (this.denied.has(owner.id)) throw new Error('Unverified employee')
    if (data !== current || current.pending || current.reviewed) await this.persist(owner, data)
    return this.snapshot(owner, data, status)
  }

  private async snapshot(owner: Owner, data: Cache, status: PersonalSnapshot['sync']): Promise<PersonalSnapshot> {
    const version = createHash('sha256').update(JSON.stringify([owner.id, data])).digest('hex')
    let legacy = ''
    if ('memberId' in owner && !data.reviewed) {
      const previous = await Promise.all(['SOUL.md', 'AGENTS.md'].map(file => this.decrypt(owner, file)))
      legacy = previous.filter(Boolean).join('\n')
    }
    const identity = data.identity ?? ('memberId' in owner
      ? { name: owner.name, company: '', department: '', category: '', title: '', salutation: '' } : undefined)
    return { version, style: data.style, rules: data.rules, supplement: data.supplement,
      ...(data.localSupplement ? { localSupplement: data.localSupplement } : {}),
      ...(data.conflict ? { remote: { style: data.conflict.style, rules: data.conflict.rules, supplement: data.conflict.supplement } } : {}),
      ...(identity ? { identity } : {}), ...(legacy ? { legacy } : {}),
      sync: data.conflict ? 'conflict' : status === 'unsupported' ? status : data.pending ? 'pending' : status }
  }

  read(owner: Owner, refresh = true): Promise<PersonalSnapshot> {
    return this.queue(async () => {
      const cache = await this.cache(owner)
      if (!('memberId' in owner)) return this.snapshot(owner, cache, 'preview')
      return refresh ? this.sync(owner, cache) : this.snapshot(owner, cache, 'offline')
    })
  }
  /** Never keep a chat turn waiting on an unavailable server. */
  async instructions(owner: Owner) {
    const data = await this.cache(owner)
    if ('memberId' in owner && Date.now() - (this.refreshed.get(owner.id) ?? 0) > 60000) {
      this.refreshed.set(owner.id, Date.now())
      void this.read(owner).catch(() => undefined)
    }
    if (this.denied.has(owner.id)) throw new Error('Unverified employee')
    return personalInstructions({ ...data, version: '', sync: 'offline' })
  }

  save(owner: Owner, input: unknown): Promise<PersonalSnapshot> {
    return this.queue(async () => {
      validateEdit(input)
      const current = await this.cache(owner)
      const snapshot = await this.snapshot(owner, current, 'offline')
      if (input.version !== snapshot.version || Boolean(current.conflict) !== Boolean(input.resolve)) throw new Error('Stale personal settings')
      const supplement = input.supplement.trim()
      const pendingSupplement = Boolean(current.pendingSupplement || supplement !== current.supplement || input.resolve === 'local')
      let next: Cache = { ...current, style: input.style, rules: input.rules, supplement, reviewed: true,
        pendingSupplement, pending: 'memberId' in owner && (current.pending || pendingSupplement || !sameSelections(input, current)) }
      if (current.conflict) {
        if (input.resolve === 'remote') next = accept(next, current.conflict)
        else {
          next.revision = current.conflict.revision
          delete next.conflict
        }
      }
      if ('memberId' in owner) return this.sync(owner, next)
      await this.persist(owner, next)
      return this.snapshot(owner, next, 'preview')
    })
  }
}
