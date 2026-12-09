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
