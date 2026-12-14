import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import * as plugin from '../release/office-baseline/dist/index.js'

test('the Office baseline keeps bundled Office and scene workflows out of the employee library', async t => {
  const parent = await realpath(tmpdir())
  const home = await mkdtemp(join(parent, 'zhixun-office-base-'))
  const storage = join(home, 'skills')
  const old = { DSH_HOME: process.env.DSH_HOME, DSH_ZHIXUN_SKILLS_DIR: process.env.DSH_ZHIXUN_SKILLS_DIR }
  process.env.DSH_HOME = join(home, 'profile')
  process.env.DSH_ZHIXUN_SKILLS_DIR = storage
  t.after(async () => {
    for (const [name, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
    const path = await realpath(home)
    assert.equal(dirname(path), parent)
    await rm(path, { recursive: true, force: true })
  })
  const ctx = new Context()
  const routes = new Map()
  const providers = []
  ctx.provide('connection', { fetch: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path) } } })
  ctx.provide('skills', { registerProvider(create) {
    providers.push(create({ invalidate() {}, signal: new AbortController().signal }))
    return () => {}
  } })
  ctx.provide('tools', { register() { return () => {} } })
  ctx.provide('sessions', {})
  const fiber = ctx.plugin(plugin)
  await fiber.await()
  const request = (name, payload) => {
    const url = new URL('http://localhost/api/michengai/dsh-skills-manager/' + name)
    return routes.get(url.pathname).fetch(new Request(url, !payload ? {} : {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-skills-manager': '1' },
      body: JSON.stringify(payload),
    }))
  }
  try {
    const state = async () => (await (await request('state')).json()).data
    const initial = await state()
    const staleDir = join(storage, '.office-runtime-v1', 'office-docx')
    await mkdir(staleDir, { recursive: true })
    await writeFile(join(staleDir, 'SKILL.md'), 'stale cached workflow')
    assert.equal(initial.summary.total, 0)
    assert.deepEqual(await readdir(join(storage, 'general')), [])
    const office = providers.find(item => item.name === 'dsh-office')
    assert.ok(office)
    const { candidates } = await office.list({})
    assert.deepEqual(candidates.map(item => item.name).sort(), ['office', 'office-docx', 'office-pptx', 'office-xlsx'])
    for (const entry of candidates) {
      assert.deepEqual(entry.invocation, { modelInvocable: true, userInvocable: false })
      const skill = await office.get(entry, {})
      assert.doesNotMatch(skill.content, /stale cached workflow/)
      assert.ok(skill.content.length > 100)
      assert.equal(skill.invocation.userInvocable, false)
      for (const path of ['enable', 'disable', 'detail', 'inspect', 'validate', 'delete']) {
        assert.equal((await request(path, { root: 'zhixun-general', name: entry.name })).status, 403)
      }
    }
    const scene = providers.find(item => item.name === 'zhixun-office-scenes')
    assert.ok(scene)
    const sceneSkills = await scene.list({})
    assert.equal(sceneSkills.length, 12)
    assert.ok(sceneSkills.some(item => item.name === 'meeting-notes'))
    for (const candidate of sceneSkills) {
      const skill = await scene.get(candidate, {})
      assert.equal(skill.provider, 'zhixun-office-scenes')
      assert.deepEqual(skill.invocation, { modelInvocable: false, userInvocable: false })
      assert.ok(skill.content.length > 100)
    }
    assert.equal((await request('detail', { root: 'zhixun-general', name: 'meeting-notes' })).status, 403)

    const prior = join(storage, 'general', 'office-docx')
    await mkdir(prior)
    const oldFile = join(prior, 'SKILL.md')
    const custom = '---\nname: office-docx\ndescription: Existing user copy\n---\nPreserve this text.'
    await writeFile(oldFile, custom)
    assert.equal((await state()).summary.total, 0)
    assert.equal(await readFile(oldFile, 'utf8'), custom)
    const copy = join(storage, 'personal', 'my-notes')
    await mkdir(copy)
    await writeFile(join(copy, 'SKILL.md'), '---\nname: my-notes\ndescription: My personal workflow\n---\nMake a concise note.')
    assert.equal((await state()).summary.total, 1)
  } finally { await fiber.dispose() }
})
