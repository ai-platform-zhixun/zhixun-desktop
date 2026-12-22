import assert from 'node:assert/strict'
import { access, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import * as plugin from '../dist/index.js'
import { createDesktopLibrary } from '../dist/desktop-library.js'
import { readManagerState, setSkillEnabled } from '../dist/core.js'
import { canReadDesktopSkillPath } from '../dist/readonly-discovery.js'
import { findSkillIcons } from '../dist/skill-icons.js'

test('the offline icon catalog is searchable in Chinese and English', () => {
  assert.equal(findSkillIcons('').length, 72)
  assert.ok(findSkillIcons('采购').includes('procurement'))
  assert.ok(findSkillIcons('data privacy').includes('data-privacy'))
  assert.ok(findSkillIcons('财务与运营').includes('invoice'))
  assert.deepEqual(findSkillIcons('图标不存在占位词'), [])
})

test('retirement preserves a locally changed creator skill', async () => {
  const home = await mkdtemp(join(tmpdir(), 'zhixun-custom-skill-'))
  const originalHome = process.env.DSH_HOME
  const originalStorage = process.env.DSH_ZHIXUN_SKILLS_DIR
  const storage = join(home, 'local-data', 'skills')
  process.env.DSH_HOME = home
  process.env.DSH_ZHIXUN_SKILLS_DIR = storage
  try {
    const directory = join(storage, 'general', 'skill-creator')
    const path = join(directory, 'SKILL.md')
    const original = await readFile(new URL('./fixtures/retired-skill-creator.md', import.meta.url), 'utf8')
    const custom = original + '\n本地补充：发布前核对演示流程。\n'
    await mkdir(directory, { recursive: true })
    await writeFile(path, custom)
    await createDesktopLibrary(async () => {}).ready()
    assert.equal(await readFile(path, 'utf8'), custom)
    assert.ok(!(await readdir(storage)).some(name => name.startsWith('.retired-general-')))
  } finally {
    if (originalHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = originalHome
    if (originalStorage === undefined) delete process.env.DSH_ZHIXUN_SKILLS_DIR
    else process.env.DSH_ZHIXUN_SKILLS_DIR = originalStorage
    await rm(home, { recursive: true, force: true })
  }
})

test('bundled skill upgrades refresh recognized previous documents and preserve local changes and enablement', async () => {
  const home = await mkdtemp(join(tmpdir(), 'zhixun-bundled-upgrade-'))
  const originalHome = process.env.DSH_HOME
  const originalStorage = process.env.DSH_ZHIXUN_SKILLS_DIR
  const storage = join(home, 'local-data', 'skills')
  process.env.DSH_HOME = home
  process.env.DSH_ZHIXUN_SKILLS_DIR = storage
  try {
    const previous = new Map()
    for (const name of ['executive-brief', 'work-plan-milestones', 'offline-html-delivery']) {
      const path = join(storage, 'general', name, 'SKILL.md')
      const fixture = new URL('./fixtures/older-bundled-skills/' + name + '.md', import.meta.url)
      const archived = (await readFile(fixture, 'utf8')).replaceAll('\r\n', '\n')
      const content = name === 'offline-html-delivery' ? archived + '\n本地自定义规则。\n' : archived.replaceAll('\n', '\r\n')
      await mkdir(join(storage, 'general', name), { recursive: true })
      await writeFile(path, content)
      previous.set(name, { path, content })
    }
    await setSkillEnabled('zhixun-general', 'executive-brief', false)

    await createDesktopLibrary(async () => {}).ready()
    for (const [name, { path, content }] of previous) {
      const current = await readFile(path, 'utf8')
      if (name === 'offline-html-delivery') {
        assert.equal(current, content)
      } else {
        const bundled = new URL('../dist/assets/library/general/' + name + '/SKILL.md', import.meta.url)
        assert.equal(current, await readFile(bundled, 'utf8'))
      }
    }
    assert.ok((await readManagerState()).state.disabledSkills['zhixun-general'].includes('executive-brief'))
  } finally {
    if (originalHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = originalHome
    if (originalStorage === undefined) delete process.env.DSH_ZHIXUN_SKILLS_DIR
    else process.env.DSH_ZHIXUN_SKILLS_DIR = originalStorage
    await rm(home, { recursive: true, force: true })
  }
})

test('the desktop catalog uses its own library and protects distributed skills', async () => {
  const home = await mkdtemp(join(tmpdir(), 'zhixun-library-test-'))
  process.env.DSH_HOME = home
  const storage = join(home, 'program', 'local-data', 'skills')
  process.env.DSH_ZHIXUN_SKILLS_DIR = storage
  const retired = join(storage, 'general', 'skill-creator')
  const oldCreator = (await readFile(new URL('./fixtures/retired-skill-creator.md', import.meta.url), 'utf8')).replaceAll('\r\n', '\n')
  await mkdir(retired, { recursive: true })
  await writeFile(join(retired, 'SKILL.md'), oldCreator.replaceAll('\n', '\r\n'))
  process.env.DSH_CODEX_HOME = join(home, 'other-agent')
  process.env.DSH_AGENTS_HOME = join(home, 'shared-agent')
  const source = join(process.env.DSH_CODEX_HOME, 'skills', 'copy-fixture')
  await mkdir(source, { recursive: true })
  const document = '\uFEFF---\r\nname: copy-fixture\r\ndescription: Copy test\r\nzhixun-icon: checklist\r\ndisable-model-invocation: true\r\nmetadata:\r\n  owner: test\r\n---\r\nOriginal body.\r\n'
  await writeFile(join(source, 'SKILL.md'), document)
  await writeFile(join(source, 'reference.txt'), 'Original attachment')
  const invalid = join(process.env.DSH_CODEX_HOME, 'skills', 'invalid-fixture')
  await mkdir(invalid, { recursive: true })
  await writeFile(join(invalid, 'SKILL.md'), '---\nname: invalid-fixture\n---\n')
  const linked = join(process.env.DSH_CODEX_HOME, 'skills', 'link-fixture')
  await mkdir(linked, { recursive: true })
  await writeFile(join(linked, 'SKILL.md'), '---\nname: link-fixture\ndescription: Attachment check\n---\nBody.')
  await symlink(source, join(linked, 'attachments'), process.platform === 'win32' ? 'junction' : 'dir')
  const ownLegacy = join(home, 'skills', 'own-legacy')
  await mkdir(ownLegacy, { recursive: true })
  await writeFile(join(ownLegacy, 'SKILL.md'), '---\nname: own-legacy\ndescription: Previously created locally\n---\nOld personal skill.')
  const ctx = new Context()
  const routes = new Map()
  const providers = []
  let invalidated = 0
  ctx.provide('connection', { fetch: { register(route) { routes.set(route.path, route); return () => {} } } })
  ctx.provide('skills', { registerProvider(create) {
    providers.push(create({ invalidate() { invalidated++ }, signal: new AbortController().signal }))
    return () => {}
  } })
  const tools = new Map()
  ctx.provide('tools', { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) } })
  ctx.provide('sessions', {})
  const fiber = ctx.plugin(plugin)
  await fiber.await()
  const route = (path, payload) => {
    const url = 'http://localhost/api/michengai/dsh-skills-manager/' + path
    const registered = routes.get(new URL(url).pathname)
    assert.ok(registered, path)
    return registered.fetch(new Request(url, payload === undefined ? {} : {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-skills-manager': '1' },
      body: JSON.stringify(payload),
    }))
  }
  const json = async (path, payload) => {
    const response = await route(path, payload)
    const result = await response.json()
    assert.equal(result.ok, true, JSON.stringify(result))
    return result.data
  }
  async function candidates() {
    const lists = await Promise.all(providers.map(provider => provider.list({})))
    return lists.flatMap(result => Array.isArray(result) ? result : result.candidates)
  }
  try {
    const first = await json('state')
    assert.deepEqual(first.roots.map(root => root.key), ['zhixun-general', 'zhixun-personal'])
    assert.equal(first.roots[0].path, join(storage, 'general'))
    assert.equal(first.roots[1].path, join(storage, 'personal'))
    const personalLibrary = ctx.reflect.get('zhixunPersonalSkillLibrary')
    assert.equal(personalLibrary.directory, first.roots[1].path)
    await personalLibrary.ready()
    const previousInvalidations = invalidated
    personalLibrary.refresh()
    assert.ok(invalidated > previousInvalidations)
    const newSkills = {
      'data-summary-charts': ['chart', '数据汇总与图表'],
      'executive-brief': ['report', '执行摘要与汇报'],
      'table-reconciliation': ['compare', '表格比对与核对'],
      'weekly-review': ['tasks', '周报与行动项'],
      'evidence-evaluation': ['audit-trail', '评价材料与结论'],
      'work-plan-milestones': ['milestones', '工作计划与里程碑'],
      'team-communication': ['mail', '团队沟通文案'],
      'policy-process-draft': ['policy-check', '制度与流程起草'],
      'document-delivery-check': ['review', '文档交付检查'],
      'batch-document-conversion': ['package', '批量文档转换'],
      'structured-data-delivery': ['template', '结构化数据交付报告'],
      'offline-html-delivery': ['code', '离线 HTML 交付'],
      'data-quality-check': ['quality', '数据质量检查'],
      'table-clean-merge': ['merge', '表格清洗与合并'],
      'metric-delta-analysis': ['metrics', '指标对比与差异拆解'],
      'synthetic-test-data': ['test', '测试数据生成'],
    }
    assert.deepEqual(first.roots[0].skills.map(skill => skill.name).sort(),
      ['material-check', 'meeting-notes', 'office', 'office-docx', 'office-pptx', 'office-xlsx', ...Object.keys(newSkills)].sort())
    const registered = await candidates()
    for (const [name, [icon, heading]] of Object.entries(newSkills)) {
      const skill = first.roots[0].skills.find(item => item.name === name)
      assert.equal(skill.icon, icon)
      const entry = registered.find(item => item.name === name)
      assert.deepEqual(entry?.invocation, { modelInvocable: true, userInvocable: true })
      const provider = providers.find(item => item.name === entry.provider)
      assert.ok((await provider.get(entry, {}))?.content.startsWith('# ' + heading))
      const inspection = await json('inspect', { root: 'zhixun-general', name })
      assert.equal(inspection.validation.valid, true)
    }
    const archives = (await readdir(storage)).filter(name => name.startsWith('.retired-general-'))
    assert.equal(archives.length, 1)
    assert.equal(await readFile(join(storage, archives[0], 'skill-creator', 'SKILL.md'), 'utf8'), oldCreator.replaceAll('\n', '\r\n'))
    assert.ok(!(await candidates()).some(skill => skill.name === 'skill-creator'))
    const fromChat = await tools.get('create_skill').execute({
      name: 'chat-created-review', description: 'Use for the reviewed report workflow', body: '# Reviewed reports',
    })
    assert.equal(fromChat.path, join(storage, 'personal', 'chat-created-review', 'SKILL.md'))
    assert.ok((await json('state')).roots[1].skills.some(skill => skill.name === 'chat-created-review'))
    if (process.platform === 'win32') {
      process.env.DSH_ZHIXUN_NO_C_WORK = '1'
      assert.equal(canReadDesktopSkillPath('C:\\Users\\agent\\skills'), false)
      assert.equal(canReadDesktopSkillPath('C:\\Users\\agent\\skills', true), true)
      assert.equal(canReadDesktopSkillPath('\\\\server\\share', true), false)
      delete process.env.DSH_ZHIXUN_NO_C_WORK
    }
    assert.ok(first.roots[1].skills.some(skill => skill.name === 'own-legacy'))
    await access(join(ownLegacy, 'SKILL.md'))
    assert.equal((await candidates()).some(skill => skill.name === 'copy-fixture'), false)
    const result = await json('external-search', { root: 'codex', query: 'copy-fixture' })
    assert.equal(result.items[0].name, 'copy-fixture')
    assert.equal(result.items[0].destination, null)
    assert.equal(result.total, 1)
    const inspected = await json('external-search', { root: 'codex', query: '' })
    const invalidResult = inspected.items.find(skill => skill.name === 'invalid-fixture')
    assert.equal(invalidResult.copyable, false)
    assert.ok(invalidResult.diagnostics.length)
    const invalidCheck = await json('external-validate', { root: 'codex', name: 'invalid-fixture' })
    assert.equal(invalidCheck.valid, false)
    assert.ok(invalidCheck.diagnostics.some(check => check.code === 'diagnostic.description.missing'))
    const linkedCheck = await json('external-validate', { root: 'codex', name: 'link-fixture' })
    assert.equal(linkedCheck.valid, false)
    assert.equal(linkedCheck.checks.files, false)
    assert.equal(linkedCheck.checks.structure, true)
    assert.equal((await route('external-copy', { root: 'codex', name: 'link-fixture' })).status, 400)
    const sourceCheck = await json('external-validate', { root: 'codex', name: 'copy-fixture' })
    assert.deepEqual(sourceCheck.declaredInvocation, { modelInvocable: false, userInvocable: true })
    assert.equal(sourceCheck.valid, true)
    assert.equal(sourceCheck.effectiveInvocation, null)
    const externalInspection = await json('external-inspect', { root: 'codex', name: 'copy-fixture' })
    assert.equal(externalInspection.detail.document, document)
    assert.equal(externalInspection.validation.checks.invocation, true)
    assert.deepEqual(externalInspection.validation.files, ['reference.txt'])
    assert.equal((await route('external-inspect', { root: 'codex', name: '..' })).status, 400)
    assert.equal((await route('delete', { root: 'codex', name: 'copy-fixture' })).status, 403)
    await json('external-copy', { root: 'codex', name: 'copy-fixture' })
    const checkedAgain = await json('external-search', { root: 'codex', query: 'copy-fixture' })
    assert.equal(checkedAgain.items[0].destination, 'personal')
    const after = await json('state')
    const library = after.roots.find(root => root.key === 'zhixun-personal')
    const local = join(library.path, 'copy-fixture')
    assert.equal(library.skills.find(skill => skill.name === 'copy-fixture').icon, 'checklist')
    const copied = (await candidates()).find(skill => skill.name === 'copy-fixture')
    assert.deepEqual(copied.invocation, { modelInvocable: false, userInvocable: true })
    const ownedCheck = await json('validate', { root: 'zhixun-personal', name: 'copy-fixture' })
    const inspection = await json('inspect', { root: 'zhixun-personal', name: 'copy-fixture' })
    assert.equal(inspection.detail.document, document)
    assert.deepEqual(inspection.validation.effectiveInvocation, copied.invocation)
    assert.equal((await route('inspect', { root: 'codex', name: 'copy-fixture' })).status, 403)
    assert.equal(ownedCheck.valid, true)
    assert.equal(ownedCheck.active, true)
    assert.deepEqual(ownedCheck.effectiveInvocation, copied.invocation)
    assert.equal(copied.path, join(local, 'SKILL.md'))
    assert.equal(await readFile(join(local, 'reference.txt'), 'utf8'), 'Original attachment')
    await writeFile(join(source, 'SKILL.md'), document.replace('Original body.', 'Changed outside the library.'))
    const provider = providers.find(provider => provider.name === copied.provider)
    assert.match((await provider.get(copied, {})).content, /Original body/)
    const personalRoot = 'zhixun-personal'
    const copyIcon = { root: personalRoot, name: 'copy-fixture' }
    await json('skill-icon', { ...copyIcon, icon: 'database' })
    assert.equal(await readFile(join(local, 'SKILL.md'), 'utf8'), document.replace('checklist', 'database'))
    assert.match(await readFile(join(source, 'SKILL.md'), 'utf8'), /zhixun-icon: checklist/)
    await json('skill-icon', { ...copyIcon, icon: '' })
    assert.equal(await readFile(join(local, 'SKILL.md'), 'utf8'), document.replace('zhixun-icon: checklist\r\n', ''))
    assert.equal((await route('skill-icon', { ...copyIcon, icon: 'https://example.test/icon' })).status, 400)
    assert.equal((await route('skill-icon', { ...copyIcon, icon: 'toString' })).status, 400)
    assert.equal((await route('skill-icon', { ...copyIcon, icon: { id: 'book' } })).status, 400)
    const customPng = 'png-' + Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64').toString('base64url')
    await json('skill-icon', { ...copyIcon, icon: customPng })
    const updated = (await json('state')).roots[1].skills.find(skill => skill.name === 'copy-fixture')
    assert.equal(updated.customIcon, customPng)
    assert.match((await provider.get(copied, {})).content, /^Original body\.$/)
    assert.equal((await route('skill-icon', { ...copyIcon, icon: 'png-' + 'a'.repeat(25000) })).status, 400)
    await json('skill-icon', { ...copyIcon, icon: '' })
    assert.equal((await json('state')).roots[1].skills.find(skill => skill.name === 'copy-fixture').customIcon, undefined)
    assert.equal((await route('skill-icon', { root: 'zhixun-general', name: 'office-docx', icon: 'database' })).status, 403)
    const input = { name: 'review-meeting', description: 'Summarize meeting notes', body: '# Review' }
    assert.equal((await route('create', { ...input, icon: 'missing-icon' })).status, 400)
    const created = await json('create', { ...input, icon: 'meeting' })
    assert.match(await readFile(created.path, 'utf8'), /^zhixun-icon: meeting$/m)
    const refreshed = (await json('state')).roots[1].skills
    assert.equal(refreshed.find(skill => skill.name === 'review-meeting').icon, 'meeting')
    assert.equal(refreshed.find(skill => skill.name === 'copy-fixture').icon, undefined)
    await json('disable', { root: 'zhixun-personal', name: 'copy-fixture' })
    assert.equal((await json('validate', { root: 'zhixun-personal', name: 'copy-fixture' })).active, false)
    assert.equal((await route('validate', { root: 'codex', name: 'copy-fixture' })).status, 403)
    assert.equal(await provider.get(copied, {}), undefined)
    await json('enable', { root: 'zhixun-personal', name: 'copy-fixture' })
    assert.match((await provider.get(copied, {})).content, /Original body/)
    const office = (await candidates()).find(skill => skill.name === 'office-docx')
    assert.ok(office?.path.includes('general'))
    assert.equal((await route('delete', { root: 'zhixun-general', name: 'office-docx' })).status, 403)
    await json('disable', { root: 'zhixun-general', name: 'office-docx' })
    assert.equal((await candidates()).some(skill => skill.name === 'office-docx'), false)
    await json('enable', { root: 'zhixun-general', name: 'office-docx' })
    assert.ok((await candidates()).some(skill => skill.name === 'office-docx'))
    await json('delete', { root: 'zhixun-personal', name: 'copy-fixture' })
    assert.equal((await candidates()).some(skill => skill.name === 'copy-fixture'), false)
    await access(join(source, 'SKILL.md'))
    const trash = (await json('state')).trash
    assert.equal(trash[0].name, 'copy-fixture')
    await json('trash-restore', { id: trash[0].id })
    assert.equal(await readFile(join(local, 'reference.txt'), 'utf8'), 'Original attachment')
  } finally {
    await fiber.dispose()
    await rm(home, { recursive: true, force: true })
  }
})
