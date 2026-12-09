import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { manifestSchema } from '../src/local-contract.ts'
import { LocalProvider } from '../src/local-provider.ts'

const row = { id: 'meeting-notes', type: 'skill', name: '会议纪要', version: '1.0.0', category: 'agents-workflows',
  description: '从会议记录中整理议题与待办。', source: '智询技能库', artifact: 'skills/meeting-notes/SKILL.md',
  sha256: 'a'.repeat(64), size: 200 }

test('requires stable resource identities and package-contained artifacts', () => {
  const manifest = { schemaVersion: 1, version: '1.0.0', resources: [row] }
  assert.equal(manifestSchema.safeParse(manifest).success, true)
  for (const artifact of ['../SKILL.md', '/SKILL.md', 'C:/SKILL.md', 'https://example.com/SKILL.md', 'skills/../SKILL.md']) {
    assert.equal(manifestSchema.safeParse({ ...manifest, resources: [{ ...row, artifact }] }).success, false, artifact)
  }
  assert.equal(manifestSchema.safeParse({ ...manifest, resources: [row, row] }).success, false)
})

test('reports only verified files and keeps storage paths out of the catalog', async context => {
  const root = await mkdtemp(join(tmpdir(), 'zx-market-integrity-'))
  context.after(() => rm(root, { recursive: true, force: true }))
  const bytes = '# 会议纪要\n'
  const sha256 = message => createHash('sha256').update(message).digest('hex')
  const approved = { ...row, artifact: 'resources/SKILL.md', size: Buffer.byteLength(bytes), sha256: sha256(bytes) }
  const manifest = JSON.stringify({ schemaVersion: 1, version: '1.0.0', resources: [approved] })
  const pack = join(root, 'pack')
  const directory = join(pack, 'resources')
  await mkdir(directory, { recursive: true })
  await writeFile(join(pack, 'manifest.json'), manifest)
  await writeFile(join(directory, 'SKILL.md'), bytes)
  const provider = new LocalProvider(pack, sha256(manifest))
  const { resources } = await provider.browse()
  assert.equal(resources[0]?.available, true)
  assert.equal(Object.hasOwn(resources[0] ?? {}, 'artifact'), false)
  await writeFile(join(directory, 'SKILL.md'), bytes.replace('#', '!'))
  assert.equal((await provider.browse()).resources[0]?.available, false)
  await rm(directory, { recursive: true })
  const outside = join(root, 'outside')
  await mkdir(outside)
  await writeFile(join(outside, 'SKILL.md'), bytes)
  await symlink(outside, directory, 'junction')
  assert.equal((await provider.browse()).resources[0]?.available, false)
  await writeFile(join(pack, 'manifest.json'), '{}')
  await assert.rejects(provider.browse(), /manifest SHA-256/)
})
