import { afterEach, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PersonalSettings, personalInstructions } from '../src/personal-settings.ts'

const dirs: string[] = []
const crypto = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text, 'utf8').reverse(),
  decryptString: (bytes: Buffer) => Buffer.from(bytes).reverse().toString('utf8'),
}
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }) })
async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 'zx-personal-'))
  dirs.push(dir)
  const owner = { id: 'a'.repeat(64), memberId: 'u', name: '员工', origin: 'https://test.invalid', key: 'credential' }
  const remote = { id: 'u', identity: { name: '员工', title: '总监', category: '管理', company: '集团', department: '总部', salutation: '王总' },
    style: 'balanced', rules: [], supplement: '', revision: '0' }
  const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    if (init?.body) {
      const edit = JSON.parse(String(init.body))
      if (edit.revision !== remote.revision) return new Response(null, { status: 409 })
      Object.assign(remote, edit, { revision: String(Number(remote.revision) + 1) })
    }
    return Response.json(remote)
  })
  const create = () => new PersonalSettings(dir, crypto, fetcher)
  return { dir, owner, remote, fetcher, create, settings: create() }
}
const edit = { style: 'concise', rules: ['formula'], supplement: '按周汇总' }
it('syncs a supplement and selections separately from the enterprise salutation', async () => {
  const { dir, owner, fetcher, settings, create } = await setup()
  const first = await settings.read(owner)
  expect(first.identity?.salutation).toBe('王总')
  const change = { version: first.version, ...edit }
  await expect(settings.save({ ...owner, id: 'b'.repeat(64) }, change)).rejects.toThrow()
  const saved = await settings.save(owner, change)
  const write = fetcher.mock.calls.find(([, init]) => init?.body)
  expect(JSON.parse(String(write?.[1]?.body))).toEqual({ id: 'u', revision: '0', ...edit })
  expect(saved.sync).toBe('synced')
  await expect(settings.save(owner, change)).rejects.toThrow()
  expect(await create().read(owner)).toMatchObject(edit)
  const prompt = personalInstructions(saved)
  expect(prompt.salutation).toBe('王总')
  expect(prompt.agents).toContain('公式')
  expect(JSON.stringify(prompt)).not.toContain('总部')
  const file = join(dir, owner.id, 'preferences.enc')
  expect((await readFile(file)).toString()).not.toContain(edit.supplement)
  await writeFile(file, 'broken')
  await expect(create().read(owner)).rejects.toThrow()
})
it('shows both versions of a conflict and applies the selected server note', async () => {
  const { owner, settings, fetcher, remote, create } = await setup()
  const first = await settings.read(owner)
  fetcher.mockRejectedValueOnce(new Error('offline'))
  expect((await settings.save(owner, { version: first.version, ...edit })).sync).toBe('pending')
  remote.revision = '2'
  remote.style = 'critical'
  remote.supplement = '另一台电脑'
  const second = create()
  const conflict = await second.read(owner)
  expect(conflict.sync).toBe('conflict')
  expect(remote.style).toBe('critical')
  expect(conflict.remote?.supplement).toBe('另一台电脑')
  expect(await second.save(owner, { version: conflict.version, ...edit, resolve: 'remote' })).toMatchObject({
    style: 'critical', supplement: '另一台电脑', sync: 'synced',
  })
  fetcher.mockRejectedValueOnce(new Error('offline'))
  expect(await create().read(owner)).toMatchObject({ style: 'critical', sync: 'offline' })
  fetcher.mockResolvedValueOnce(new Response(null, { status: 403 }))
  await expect(second.read(owner)).rejects.toThrow()
})
it('preserves old text for local review only and refuses invalid choices and forged identity edits', async () => {
  const { owner, dir, settings, fetcher } = await setup()
  await mkdir(join(dir, owner.id))
  await writeFile(join(dir, owner.id, 'SOUL.md.enc'), crypto.encryptString(owner.id + '\nSOUL.md\n叫我老李'))
  const snapshot = await settings.read(owner)
  expect(snapshot.legacy).toContain('老李')
  expect(JSON.stringify(personalInstructions(snapshot))).not.toContain('老李')
  for (const bad of [{ style: 'invalid' }, { rules: ['formula','formula'] }, { rules: ['fake'] }, { supplement: '\0' },
    { supplement: 'a'.repeat(3601) }, { salutation: '张总' }, { id: 'v' }]) {
    await expect(settings.save(owner, { version: snapshot.version, ...edit, ...bad })).rejects.toThrow()
  }
  expect(fetcher).toHaveBeenCalledTimes(1)
  const preview = { id: 'preview' as const }
  await settings.save(preview, { ...edit, version: (await settings.read(preview)).version })
  expect((await settings.read(preview)).style).toBe('concise')
  expect(await readdir(dir)).toEqual([owner.id])
})

it('keeps offline edits, retries on reconnect and cannot use the cache after a denied write', async () => {
  const { settings, create, owner, fetcher, remote } = await setup()
  const first = await settings.read(owner)
  fetcher.mockRejectedValueOnce(new Error('offline'))
  await settings.save(owner, { ...edit, version: first.version })
  const recovered = await create().read(owner)
  expect(recovered.sync).toBe('synced')
  expect(remote.supplement).toBe(edit.supplement)
  expect(remote.style).toBe('concise')
  fetcher.mockResolvedValueOnce(new Response(null, { status: 401 }))
  await expect(settings.save(owner, { ...edit, style: 'critical', version: recovered.version })).rejects.toThrow()
  await expect(settings.instructions(owner)).rejects.toThrow()
  expect((await create().read(owner)).style).toBe('concise')
})

it('supports a legacy server, handles simultaneous remote edits and explicitly keeps local choices', async () => {
  const { settings, owner, fetcher, remote } = await setup()
  fetcher.mockResolvedValueOnce(new Response(null, { status: 404 }))
  const first = await settings.read(owner)
  expect(first.sync).toBe('unsupported')
  Object.assign(remote, { revision: '2', style: 'critical' })
  const conflict = await settings.save(owner, { ...edit, version: first.version })
  expect(conflict.sync).toBe('conflict')
  const kept = await settings.save(owner, { ...edit, resolve: 'local', version: conflict.version })
  expect(kept.sync).toBe('synced')
  expect(remote.style).toBe('concise')
  expect(kept.supplement).toBe(edit.supplement)
})

it('syncs supplement-only changes, including a clear, across independent encrypted caches', async () => {
  const { settings, owner, remote, fetcher } = await setup()
  const other = new PersonalSettings((await setup()).dir, crypto, fetcher)
  const first = await settings.read(owner)
  const note = { style: first.style, rules: first.rules, supplement: '每月汇总\n按部门分列' }
  await settings.save(owner, { version: first.version, ...note })
  expect(remote.supplement).toBe(note.supplement)
  const second = await other.read(owner)
  expect(second.supplement).toBe(note.supplement)
  expect((await other.instructions(owner)).agents).toContain(note.supplement)
  await other.save(owner, { ...note, supplement: '', version: second.version })
  expect((await settings.read(owner)).supplement).toBe('')
})

it('keeps previously private text for review even with queued selections, never uploads it in the background', async () => {
  const { settings, owner, dir, fetcher, remote } = await setup()
  await mkdir(join(dir, owner.id))
  remote.supplement = '服务端已有'
  const old = { ...edit, revision: '0', pending: true, reviewed: true }
  await writeFile(join(dir, owner.id, 'preferences.enc'), crypto.encryptString(owner.id + '\npreferences\n' + JSON.stringify(old)))
  const loaded = await settings.read(owner)
  expect(loaded.localSupplement).toBe(edit.supplement)
  expect(loaded.supplement).toBe('服务端已有')
  expect(JSON.stringify(fetcher.mock.calls)).not.toContain(edit.supplement)
  expect((await settings.save(owner, { ...edit, version: loaded.version })).localSupplement).toBeUndefined()
  expect(remote.supplement).toBe(edit.supplement)
})

it('does not mistake an old server response for a request to erase a note', async () => {
  const { settings, owner, fetcher, remote } = await setup()
  const first = await settings.read(owner)
  const saved = await settings.save(owner, { ...edit, version: first.version })
  fetcher.mockResolvedValueOnce(Response.json({ ...remote, supplement: undefined }))
  expect(await settings.read(owner)).toMatchObject({ sync: 'unsupported', supplement: saved.supplement })
  fetcher.mockResolvedValueOnce(Response.json({ ...remote, supplement: 5 }))
  await expect(settings.read(owner)).rejects.toThrow()
})
