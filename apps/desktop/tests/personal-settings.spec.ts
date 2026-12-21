import { afterEach, expect, it } from 'vitest'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PersonalSettings } from '../src/personal-settings.ts'

const dirs: string[] = []
const crypto = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text, 'utf8').reverse(),
  decryptString: (bytes: Buffer) => Buffer.from(bytes).reverse().toString('utf8'),
}
async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 'zx-personal-'))
  dirs.push(dir)
  const owner = { id: 'a'.repeat(64), temporary: false }
  return { dir, owner, settings: new PersonalSettings(dir, crypto) }
}
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }) })

it('isolates two encrypted documents by verified owner across restarts and rejects stale writes', async () => {
  const { dir, owner, settings } = await setup()
  const other = { ...owner, id: 'b'.repeat(64) }
  const first = await settings.read(owner)
  const change = { version: first.version, file: 'SOUL.md', text: '叫我小林' }
  await expect(settings.save(other, change)).rejects.toThrow()
  const saved = await settings.save(owner, change)
  await expect(settings.save(owner, change)).rejects.toThrow()
  const both = await settings.save(owner, { version: saved.version, file: 'AGENTS.md', text: '核对来源' })
  expect(await new PersonalSettings(dir, crypto).read(owner)).toEqual(both)
  expect((await settings.read(other)).soul).toBe('')
  expect((await readdir(join(dir, owner.id))).sort()).toEqual(['AGENTS.md.enc', 'SOUL.md.enc'])
  expect((await readFile(join(dir, owner.id, 'SOUL.md.enc'))).toString()).not.toContain('小林')
  expect(await settings.save(owner, { ...change, version: both.version, text: '' })).toMatchObject({ soul: '', agents: '核对来源' })
})

it('rejects unsafe names and invalid content, detects damaged records, and keeps preview in memory only', async () => {
  const { dir, owner, settings } = await setup()
  const { version } = await settings.read(owner)
  for (const [file, text] of [['../x', 'test'], ['SOUL.md', 'a'.repeat(6000)], ['AGENTS.md', '\0']]) {
    await expect(settings.save(owner, { version, file, text })).rejects.toThrow()
  }
  const preview = { id: 'preview', temporary: true }
  await settings.save(preview, { version: (await settings.read(preview)).version, file: 'AGENTS.md', text: '只在本次' })
  expect((await settings.read(preview)).agents).toBe('只在本次')
  expect(await readdir(dir)).toEqual([])
  await settings.save(owner, { version, file: 'SOUL.md', text: '甲' })
  await writeFile(join(dir, owner.id, 'SOUL.md.enc'), 'damaged')
  await expect(settings.read(owner)).rejects.toThrow()
})
