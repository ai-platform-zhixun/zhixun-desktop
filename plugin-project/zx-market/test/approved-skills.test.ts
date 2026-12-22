import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { create } from 'tar'
import { approvedResourceRoutes } from '../../../../zhixun-server/packages/protocol/src/resources.ts'
import { ApprovedSkillInstaller } from '../src/approved-skills.ts'

const id = 'stage-market-skill'
const version = '1.2.3'
const identity = { id, version }
const markdown = Buffer.from(`---\nname: ${id}\ndescription: Prepare a verified local Skill.\n---\nUse the current project.\n`)

function approval(bytes = markdown, contentType = 'text/markdown; charset=utf-8') {
  return { bytes, contentType, resource: {
    kind: 'skill', id, name: 'Stage Market Skill', description: '', category: 'agents-workflows', version,
    artifact: { downloadPath: approvedResourceRoutes.artifact('skill', id, version),
      size: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') },
  } }
}

async function fixture(t: TestContext) {
  const base = await realpath(tmpdir())
  const home = await mkdtemp(join(base, 'zhixun-approved-skills-'))
  t.after(async () => {
    const resolved = await realpath(home)
    assert.equal(dirname(resolved), base)
    await rm(resolved, { recursive: true, maxRetries: 3 })
  })
  return { home, skillsRoot: join(home, 'skills') }
}

test('a verified Skill is installed once and removed only at the recorded version', async t => {
  const { home } = await fixture(t)
  const skillsRoot = join(home, 'personal')
  const installed = new ApprovedSkillInstaller({ skillsRoot, download: async () => approval() })
  const record = await installed.install(identity)
  assert.equal(record.name, id)
  assert.equal(record.directory, join(skillsRoot, id))
  assert.equal(record.fileCount, 1)
  assert.deepEqual(await readFile(join(record.directory, 'SKILL.md')), markdown)
  assert.deepEqual(await installed.install(identity), record)
  assert.deepEqual(await installed.list(), [record])
  assert.equal(await installed.uninstall({ id, version: '1.2.4' }), false)
  assert.equal(await installed.uninstall(identity), true)
  assert.deepEqual(await installed.list(), [])
})

test('a signed required upgrade suspends the old Skill across restart and retries its replacement', async t => {
  const { skillsRoot } = await fixture(t)
  const next = { id, version: '1.3.0' }
  const replacement = { ...approval(), resource: { ...approval().resource, version: next.version,
    artifact: { ...approval().resource.artifact, downloadPath: approvedResourceRoutes.artifact('skill', id, next.version) } } }
  const sha256 = replacement.resource.artifact.sha256
  let online = false
  const options = { skillsRoot, async download(_id: string, wanted: string) {
    if (wanted === version) return approval()
    if (!online) throw new Error('artifact unavailable')
    return replacement
  } }
  const installed = new ApprovedSkillInstaller(options)
  await installed.install(identity)
  await assert.rejects(installed.install(next), /artifact unavailable/)
  assert.equal((await installed.list())[0]?.version, version)
  await assert.rejects(installed.applyRequiredUpgrade(next, sha256, () => {}), /artifact unavailable/)
  assert.deepEqual(await installed.list(), [])
  const restarted = new ApprovedSkillInstaller(options)
  online = true
  assert.equal(await restarted.applyRequiredUpgrade(next, sha256, () => {}), 'applied')
  assert.equal((await restarted.list())[0]?.version, next.version)
  assert.equal(await restarted.applyRequiredUpgrade(next, sha256, () => {}), 'current')
  assert.equal(await restarted.uninstall(next), true)
  assert.equal(await restarted.applyRequiredUpgrade(next, sha256, () => {}), 'absent')
})

test('unapproved bytes and existing personal or linked folders remain untouched', async t => {
  const { home, skillsRoot } = await fixture(t)
  const approvalInfo = approval()
  const installer = new ApprovedSkillInstaller({ skillsRoot, download: async () => ({ ...approvalInfo, bytes: Buffer.alloc(markdown.length) }) })
  await assert.rejects(installer.install(identity), /does not match/)
  const verified = new ApprovedSkillInstaller({ skillsRoot, download: async () => approval() })
  await assert.rejects(verified.install({ ...identity, id: '../personal' }), /invalid string/)
  await mkdir(join(skillsRoot, id), { recursive: true })
  await writeFile(join(skillsRoot, id, 'SKILL.md'), 'Personal data')
  await assert.rejects(verified.install(identity), /already exists/)
  assert.equal(await verified.uninstall(identity), false)
  assert.equal(await readFile(join(skillsRoot, id, 'SKILL.md'), 'utf8'), 'Personal data')
  const outside = join(home, 'outside')
  await mkdir(outside)
  const linkedHome = join(home, 'linked')
  await mkdir(linkedHome)
  const linkedRoot = join(linkedHome, 'skills')
  await symlink(outside, linkedRoot, process.platform === 'win32' ? 'junction' : 'dir')
  const linked = new ApprovedSkillInstaller({ skillsRoot: linkedRoot, download: async () => approval() })
  await assert.rejects(linked.install(identity), /not a real directory/)
  assert.deepEqual(await readdir(outside), [])
})

test('an approved tarball restores ordinary resources without treating local edits as removable', async t => {
  const { home, skillsRoot } = await fixture(t)
  const source = join(home, 'source')
  await mkdir(join(source, 'references'), { recursive: true })
  await writeFile(join(source, 'SKILL.md'), markdown)
  await writeFile(join(source, 'references', 'overview.md'), 'Approved local reference')
  const packed = join(home, 'skill.tgz')
  await create({ cwd: home, file: packed, gzip: true }, ['source'])
  const bytes = await readFile(packed)
  const installer = new ApprovedSkillInstaller({ skillsRoot, download: async () => approval(bytes, 'application/gzip') })
  const record = await installer.install(identity)
  assert.equal(record.fileCount, 2)
  assert.equal(await readFile(join(record.directory, 'references', 'overview.md'), 'utf8'), 'Approved local reference')
  await writeFile(join(record.directory, 'notes.md'), 'Do not remove local notes')
  await assert.rejects(installer.uninstall(identity), /changed locally/)
  assert.equal(await readFile(join(record.directory, 'notes.md'), 'utf8'), 'Do not remove local notes')
})
