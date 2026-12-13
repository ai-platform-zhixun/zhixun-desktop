/** Exercise a clean Windows pilot with a real directory assignment and a disposable loopback credential. */
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const [application, desktop, backend, memberFile, name, scratch] = process.argv.slice(2)
assert.ok(application && desktop && backend && memberFile && name && scratch, 'Expected client, desktop source, server source, member index, employee name and scratch parent')
const { createMarketServer } = await import(pathToFileURL(resolve(backend, 'src/server.ts')))
const { marketEmployeeSubjectId } = await import(pathToFileURL(resolve(backend, 'src/employee-keys.ts')))
const { chromium } = createRequire(resolve(desktop, 'apps/web/package.json'))('playwright')
const tables = JSON.parse(await readFile(memberFile, 'utf8')).tables
const matching = tables.users.filter(row => row.name === name && row.status === 'active')
assert.equal(matching.length, 1)
const member = matching[0]
assert.ok(tables.external_identities.some(row => row.provider === 'zhixun-employee-key' && row.user_id === member.id))
const subjectId = marketEmployeeSubjectId(member.id)
const organizationId = 'zhixun-test'
const actor = { schemaVersion: 1, subjectId, role: 'employee', organizationId,
  departmentIds: member.department_id ? [member.department_id] : [], member: { id: member.id, name: member.name } }
const fixture = randomUUID()
const parent = await realpath(scratch)
const run = await mkdtemp(join(parent, 'office-pilot-'))
const profile = join(run, 'preview')
const keyFile = join(run, 'public.pem')
const resourceManifest = resolve(import.meta.dirname, '../release/office-baseline/approved-resources.json')
const { resources } = JSON.parse(await readFile(resourceManifest, 'utf8'))
const { version: skillsManagerVersion } = JSON.parse(await readFile(new URL('../release/office-baseline/package.json', import.meta.url), 'utf8'))
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
let server, child, exited, browser, admin
const until = async (getter, timeout, subject) => {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (child && child.exitCode !== null) throw new Error('Client exited before ' + subject)
    const value = await getter()
    if (value) return value
    await delay(250)
  }
  throw new Error('Timed out waiting for ' + subject)
}
try {
  await mkdir(profile)
  await writeFile(keyFile, publicKey.export({ type: 'spki', format: 'pem' }))
  server = await createMarketServer({ directory: join(run, 'market'), privateKey, organizationId, maximumArtifactBytes: 64 * 1024 * 1024,
    resourceManifest, configurationReady(value) { admin = value }, authenticate: header => header === 'Bearer ' + fixture ? actor : undefined })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const headers = { authorization: 'Bearer ' + fixture }
  const me = await (await fetch(origin + '/v1/market/me', { headers })).json()
  assert.deepEqual(me, { ...actor.member, departmentIds: actor.departmentIds })
  const catalog = await (await fetch(origin + '/v1/market/resources', { headers })).json()
  assert.equal(catalog.resources.length, 1)
  for (const item of catalog.resources) {
    const bytes = await (await fetch(origin + item.artifact.downloadPath, { headers })).arrayBuffer()
    assert.equal(createHash('sha256').update(Buffer.from(bytes)).digest('hex'), item.artifact.sha256)
  }
  const env = { ...process.env, USERPROFILE: profile, DSH_DESKTOP_RELEASE_PREVIEW: '1', DSH_DESKTOP_PREVIEW_ROOT: profile,
    DSH_TELEMETRY_DISABLED: '1', ZHIXUN_MARKET_URL: origin, ZHIXUN_MARKET_ORGANIZATION_ID: organizationId,
    ZHIXUN_MARKET_PUBLIC_KEY_FILE: keyFile, DCE_LITELLM_API_KEY: fixture }
  delete env.ELECTRON_RUN_AS_NODE
  delete env.ZHIXUN_MARKET_TOKEN
  child = spawn(join(application, 'DCE SUPER HARNESS.exe'), ['--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0'],
    { cwd: application, env, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  exited = once(child, 'exit')
  let debugPort
  child.stderr.on('data', bytes => { debugPort ??= /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(String(bytes))?.[1] })
  const port = await until(async () => debugPort || (await readFile(join(profile, 'local-data/electron/DevToolsActivePort'), 'utf8')
    .catch(() => '')).split(/\r?\n/)[0], 60000, 'the isolated Electron window')
  browser = await chromium.connectOverCDP('http://127.0.0.1:' + port)
  const page = await until(async () => {
    for (const page of browser.contexts()[0].pages()) {
      const skip = page.getByRole('button', { name: /^(跳过|Skip)$/i })
      if (await skip.isVisible()) await skip.click({ timeout: 3000 })
      if (await page.getByRole('button', { name: /^(新建会话|新会话|New session)/i }).first().isVisible()) return page
    }
  }, 90000, 'the workspace')
  page.setDefaultTimeout(15000)
  const terminal = await until(() => admin.terminals().terminals.find(item => item.status === 'online' && item.versions?.bundledPlugins),
    35000, 'the version and plugin inventory heartbeat')
  assert.deepEqual(terminal.departmentIds, actor.departmentIds)
  assert.equal(terminal.versions.bundledPlugins.length, 4)
  assert.equal(terminal.versions.bundledPlugins.find(item => item.packageName === '@michengai/dsh-skills-manager')?.version, skillsManagerVersion)
  assert.deepEqual(terminal.versions.bundledSkills.map(skill => skill.name).sort(), ['office', 'office-docx', 'office-pptx', 'office-xlsx'])
  console.log('Isolated employee session and four-plugin heartbeat passed', terminal.versions.clientVersion)
  await page.getByRole('button', { name: /^(插件\s*·\s*技能|Plugins & skills)$/i }).click()
  const hub = page.locator('.dsh_market_section[data-resource-hub]')
  await hub.getByRole('tab', { name: /^(技能|Skills)$/i }).click()
  const library = hub.locator('.zx-skill-catalog[data-unified]')
  await library.waitFor()
  const card = library.locator('[data-skill-name="batch-document-conversion"]')
  await card.waitFor()
  const names = await library.locator('[data-skill-name]').evaluateAll(elements => elements.map(item => item.dataset.skillName))
  assert.deepEqual(names.sort(), resources.map(item => item.id).sort())
  const search = library.getByRole('searchbox')
  await search.fill('office-docx')
  assert.equal(await library.locator('[data-skill-name^="office"]').count(), 0)
  await search.fill('meeting-notes')
  assert.equal(await library.locator('[data-skill-name="meeting-notes"]').count(), 0)
  await search.clear()
  await card.getByRole('button', { name: /^(安装到个人库|Install to Personal)$/i }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /^(立即安装|Install now)$/i }).click()
  await dialog.getByText(/已安装到|Installed to/i).waitFor()
  const installed = join(profile, 'local-data/skills/personal/batch-document-conversion/SKILL.md')
  assert.equal(createHash('sha256').update(await readFile(installed)).digest('hex'), resources.find(item => item.id === 'batch-document-conversion').artifact.sha256)
  await page.keyboard.press('Escape')
  await card.getByRole('switch').waitFor()
  await card.getByRole('button', { name: 'batch-document-conversion', exact: true }).click()
  await dialog.getByRole('button', { name: /^(卸载|Uninstall)$/i }).click()
  await dialog.getByRole('button', { name: /^(确认卸载|Confirm uninstall)$/i }).click()
  await card.getByRole('button', { name: /^(安装到个人库|Install to Personal)$/i }).waitFor()
  assert.equal(existsSync(installed), false)
  console.log('Optional fixture, hidden Office and meeting workflows, install, SHA-256 and removal passed')
} catch (error) {
  console.error('Office pilot check failed:', error.message.slice(0, 500))
  process.exitCode = 1
} finally {
  if (browser?.isConnected()) await Promise.race([
    browser.newBrowserCDPSession().then(cdp => cdp.send('Browser.close')).catch(() => {}),
    delay(3000, null, { ref: false }),
  ])
  if (child?.pid && child.exitCode === null && child.signalCode === null) {
    await Promise.race([exited, delay(5000, null, { ref: false })])
    if (child.exitCode === null && child.signalCode === null) {
      await promisify(execFile)('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 10000 })
      await exited
    }
  }
  if (browser?.isConnected()) await browser.close().catch(() => {})
  if (server?.listening) await new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  })
  assert.equal(dirname(await realpath(run)), parent)
  await rm(run, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
}
