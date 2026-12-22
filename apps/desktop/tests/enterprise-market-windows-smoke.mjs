/** Exercise market admission in two isolated instances of one packaged Windows installer. */
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { startHttpMcpFixture } from '../../../packages/mcp/mcp-client/tests/http-fixture.ts'
import { createMarketServer } from '../../../../zhixun-server/src/server.ts'
import { startDesktopPro } from '../../../../zhixun-server/src/desktop-pro.ts'
import { desktopProCatalogRoute, parseDesktopProCatalog } from '../../../../zhixun-server/packages/protocol/src/desktop-pro-catalog.ts'
import { adminMarketRoutes, approvedResourceRoutes, marketRoutes, parseAdminWithdrawalStatus,
  parseApprovedResourceCatalog, parseKeylessMcpTemplate } from '../../../../zhixun-server/packages/protocol/src/index.ts'
import { runtimeLeaseCapabilityHeader, runtimeLeaseRequestHeader } from '../../../../zhixun-server/packages/protocol/src/runtime-lease.ts'

const repo = fileURLToPath(new URL('../../..', import.meta.url))
const { chromium } = createRequire(new URL('../../web/package.json', import.meta.url))('playwright')
const run = promisify(execFile)
const product = 'DCE SUPER HARNESS.exe'
const id = 'zx-market-stage-one-probe'
const nativeListing = 'Desktop Pro catalog probe'
const skillId = 'approved-market-pro-smoke'
const skillTitle = 'Approved Market Pro Skill'
const mcpId = 'approved-connections-smoke'
const version = '1.0.0'
const tickFile = 'running.json'
const intervalMs = 200
const childProbe = process.env.ZHIXUN_TEST_MARKET_CHILD_PROBE === '1'
const runtimeLeaseProbe = process.env.ZHIXUN_TEST_RUNTIME_LEASE === '1'
// The short lease fixture must stay valid until the separate emergency reconnection check.
const directReconnect = runtimeLeaseProbe || (childProbe && process.env.ZHIXUN_TEST_MARKET_DIRECT_RECONNECT === '1')

async function poll(probe, milliseconds, description) {
  const deadline = Date.now() + milliseconds
  do {
    const current = await probe()
    if (current) return current
    await delay(200)
  } while (Date.now() < deadline)
  throw new Error(`Timed out waiting for ${description}`)
}

async function readIfPresent(path) {
  try { return await readFile(path, 'utf8') }
  catch (error) { if (error?.code !== 'ENOENT') throw error; return undefined }
}

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

async function hashFile(path) {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(path)) digest.update(chunk)
  return digest.digest('hex')
}

function processExists(pid) {
  try { process.kill(pid, 0); return true }
  catch (error) { if (error?.code !== 'ESRCH') throw error; return false }
}

async function stopBrowser(instance) {
  if (instance.child.exitCode !== null || instance.child.signalCode !== null) return
  if (instance.browser?.isConnected()) {
    const closing = (async () => {
      const session = await instance.browser.newBrowserCDPSession()
      await session.send('Browser.close')
    })().catch(() => undefined)
    await Promise.race([closing, delay(4_000, undefined, { ref: false })])
    if (await Promise.race([instance.exited.then(() => true), delay(8_000, false, { ref: false })])) return
  }
  try {
    await run('taskkill.exe', ['/PID', String(instance.child.pid), '/T', '/F'], { windowsHide: true, timeout: 10_000 })
  } catch (error) {
    if (instance.child.exitCode === null && instance.child.signalCode === null) throw error
  }
  await instance.exited
}

async function startBrowser(executable, profile, origin, token, publicKeyPath, instances, blockDisposal = false) {
  await mkdir(profile, { recursive: true })
  const environment = {
    ...process.env, DSH_DESKTOP_RELEASE_PREVIEW: '1', DSH_DESKTOP_PREVIEW_ROOT: profile,
    DSH_TELEMETRY_DISABLED: '1', USERPROFILE: profile, ZHIXUN_MARKET_URL: origin,
    DCE_LITELLM_API_KEY: token, ZHIXUN_MARKET_ORGANIZATION_ID: 'zhixun-test',
    ZHIXUN_MARKET_PUBLIC_KEY_FILE: publicKeyPath, ZHIXUN_TEST_MARKET_MARKER: join(profile, tickFile),
    ZHIXUN_TEST_MARKET_BLOCK_DISPOSAL: blockDisposal ? '1' : '0',
    ZHIXUN_TEST_MARKET_CHILD: blockDisposal && childProbe ? '1' : '0',
  }
  delete environment.ELECTRON_RUN_AS_NODE
  delete environment.ZHIXUN_MARKET_TOKEN
  const child = spawn(executable, ['--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0'], {
    cwd: dirname(executable), env: environment, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  })
  const instance = { child, exited: once(child, 'exit'), profile }
  instances.push(instance)
  let output = ''
  const collect = chunk => { output = (output + chunk.toString()).slice(-6000) }
  child.stdout.on('data', collect)
  child.stderr.on('data', collect)
  instance.diagnostics = () => output.replaceAll(/([?&]token=)[^\s]+/g, '$1[redacted]')
  const contextDirectory = join(profile, 'local-data', 'electron')
  const address = await poll(async () => {
    if (child.exitCode !== null) throw new Error(`Packaged Desktop exited ${child.exitCode}: ${output.replaceAll(/([?&]token=)[^\s]+/g, '$1[redacted]')}`)
    const stdoutPort = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(output)?.[1]
    const assigned = stdoutPort ? undefined : await readIfPresent(join(contextDirectory, 'DevToolsActivePort')).catch(error => {
      // Chromium can still be writing the port file when Windows first publishes its name.
      if (error?.code === 'EBUSY') return undefined
      throw error
    })
    const port = stdoutPort || assigned?.split(/\r?\n/)[0]
    if (port && await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(600) }).then(result => result.ok, () => false)) {
      return `http://127.0.0.1:${port}`
    }
  }, 120_000, 'the packaged Electron debugger')
  instance.browser = await chromium.connectOverCDP(address)
  instance.context = instance.browser.contexts()[0]
  instance.page = await poll(async () => {
    for (const page of instance.context.pages()) {
      const skip = page.getByRole('button', { name: /^(跳过|Skip)$/i })
      if (await skip.isVisible()) await skip.click({ timeout: 5000 })
      if (await page.getByRole('button', { name: /^(新建会话|新会话|New session)/i }).first().isVisible()) return page
    }
  }, 90_000, 'the packaged workspace window')
  instance.page.setDefaultTimeout(12_000)
  return instance
}

async function makeProbe(directory, releaseVersion = version, markerSuffix = '') {
  const data = join(directory, 'package')
  const dependency = join(data, 'node_modules', 'zx-market-stage-one-private')
  await mkdir(dependency, { recursive: true })
  await Promise.all([
    writeFile(join(data, 'package.json'), JSON.stringify({ name: id, version: releaseVersion, type: 'module', main: './index.js',
      dsh: { bundle: { patch: './cordis.patch.yml' } }, dependencies: { 'zx-market-stage-one-private': '1.0.0' } })),
    writeFile(join(data, 'cordis.patch.yml'), `- insert:\n    - id: ${id}\n      name: ${id}\n`),
    writeFile(join(dependency, 'package.json'), JSON.stringify({ name: 'zx-market-stage-one-private', version: '1.0.0', type: 'module', main: './index.js' })),
    writeFile(join(dependency, 'index.js'), `export const marker = 'private-dependency-loaded'\n`),
    writeFile(join(data, 'index.js'), `import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { marker } from 'zx-market-stage-one-private'
export function apply(ctx) {
  ctx.effect(() => {
    let ticks = 0
    const markerFile = process.env.ZHIXUN_TEST_MARKET_MARKER + ${JSON.stringify(markerSuffix)}
    const workerCode = 'const fs = require("node:fs"); const timer = setInterval(() => { if (fs.existsSync(process.argv[1])) process.exit(0) }, 100); setTimeout(() => { clearInterval(timer) }, 360000)'
    const child = process.env.ZHIXUN_TEST_MARKET_CHILD === '1' ? spawn(process.execPath,
      ['--input-type=commonjs', '-e', workerCode, markerFile + '.stop'], { detached: true, stdio: 'ignore', windowsHide: true }) : undefined
    child?.unref()
    const tick = () => writeFileSync(markerFile, JSON.stringify({ marker, pid: process.pid, childPid: child?.pid, ticks: ++ticks }))
    tick()
    const worker = setInterval(tick, ${intervalMs})
    return () => process.env.ZHIXUN_TEST_MARKET_BLOCK_DISPOSAL === '1' ? new Promise(() => {}) : clearInterval(worker)
  }, '${id}: probe')
}\n`),
  ])
  const archive = join(directory, `${id}.tgz`)
  await run('tar.exe', ['-czf', archive, '-C', directory, 'package'], { windowsHide: true, timeout: 10_000 })
  return archive
}

async function openMarket(page) {
  if (await page.locator('.dsh_market_section[data-resource-hub]').isVisible()) return
  const nav = page.getByRole('button', { name: /^(插件\s*·\s*技能|Plugins & skills)$/i })
  await nav.click()
  const hub = page.locator('.dsh_market_section[data-resource-hub]')
  await hub.waitFor()
  assert.equal(await hub.getByRole('tab').count(), 2)
  assert.equal(await page.getByRole('button', { name: /^(插件市场Pro|DSH Market Pro|技能|Skills)$/i }).count(), 0)
}

async function openSkillLibrary(section) {
  await section.getByRole('tab', { name: /^(技能|Skills)$/i }).click()
  const library = section.locator('.zx-skill-catalog[data-unified]')
  await library.waitFor()
  assert.equal(await section.getByRole('searchbox').count(), 1)
  assert.equal(await section.getByRole('button', { name: /^(企业精选|Enterprise picks)$/i }).count(), 0)
  return library
}

async function verifyResources(page, template) {
  await openMarket(page)
  const section = page.locator('.dsh_market_section')
  const library = await openSkillLibrary(section)
  const manage = section.getByRole('button', { name: /^(管理技能|Manage skills)$/i })
  await manage.click()
  await section.getByRole('button', { name: /^(添加|Add)$/i }).first().waitFor()
  await manage.click()
  const search = library.getByRole('searchbox')
  for (const skill of ['office', 'office-docx', 'office-pptx', 'office-xlsx']) {
    await search.fill(skill)
    await library.locator(`[data-skill-name="${skill}"]`).waitFor()
  }
  await search.clear()
  await section.getByRole('tab', { name: /^(插件|Plugins)$/i }).click()
  await section.getByRole('button', { name: /^(连接服务|Connections)$/i }).click()
  const card = section.locator('.dsh_market_catalogCard').filter({ hasText: template.name })
  await card.getByRole('button', { name: /^(查看详情|View details)$/i }).click()
  const dialog = page.getByRole('dialog', { name: template.name })
  await dialog.getByText(template.template.url, { exact: true }).waitFor()
  assert.equal(await dialog.getByRole('button', { name: /^(安装|添加|Install|Add)$/i }).count(), 0)
  await dialog.getByRole('button', { name: /^(关闭|Close)$/i }).click()
}

async function verifyResourceActions({ page, profile }, template) {
  const section = page.locator('.dsh_market_section')
  const connections = section.getByRole('button', { name: /^(连接服务|Connections)$/i })
  if (await connections.getAttribute('aria-pressed') !== 'true') await connections.click()
  const screenshot = process.env.ZHIXUN_MARKET_PRO_SCREENSHOT
  const saveTab = async suffix => {
    if (screenshot) await page.screenshot({ path: join(dirname(screenshot), `${basename(screenshot, '.png')}-${suffix}.png`) })
  }
  const mcp = section.locator('.dsh_market_catalogCard').filter({ hasText: template.name })
  const mcpIcon = mcp.locator('.dsh_market_logo img')
  await mcpIcon.waitFor()
  assert.equal(await mcpIcon.getAttribute('src'), template.icon)
  await saveTab('mcp')
  await mcp.getByRole('button', { name: /^(查看详情|View details)$/i }).click()
  const mcpDialog = page.getByRole('dialog', { name: template.name })
  for (const [button, result] of [
    [/^(测试连接|Test connection)$/i, /测试通过|Test passed/i],
    [/^(连接|Connect)$/i, /本次会话已连接|Connected for this session/i],
    [/^(断开|Disconnect)$/i, /已断开连接|Disconnected/i],
  ]) {
    await mcpDialog.getByRole('button', { name: button }).click()
    await mcpDialog.getByText(result).waitFor()
  }
  await mcpDialog.getByRole('button', { name: /^(关闭|Close)$/i }).click()
  const library = await openSkillLibrary(section)
  const search = library.getByRole('searchbox')
  const skill = library.locator(`[data-skill-name="${skillId}"]`)
  await skill.getByText(skillTitle, { exact: true }).waitFor()
  await skill.locator('img.zx-skill-remote-icon').waitFor()
  await library.locator('[data-skill-name="office-docx"]').waitFor()
  await search.fill('office')
  await skill.waitFor()
  await verifyResourceLayout(page, skill, '-skills')
  await search.fill(skillTitle)
  await skill.getByRole('button', { name: /^(安装到个人库|Install to Personal)$/i }).click()
  const skillDialog = page.getByRole('dialog')
  await skillDialog.getByRole('button', { name: /^(立即安装|Install now)$/i }).click()
  try {
    await skillDialog.getByText(/已安装到|Installed to/i).waitFor()
  } catch (error) {
    const dialogText = (await skillDialog.allTextContents()).join('\n')
    throw new Error(`The Skill installer did not report success. Dialog: ${dialogText}`, { cause: error })
  }
  const installedDocument = join(profile, 'local-data', 'skills', 'personal', skillId, 'SKILL.md')
  assert.match(await readFile(installedDocument, 'utf8'), /Approved Market Pro Skill/)
  assert.match(await readFile(join(dirname(installedDocument), 'references', 'check.md'), 'utf8'), /Local specification/)
  await page.keyboard.press('Escape')
  await skill.getByRole('switch').waitFor()
  assert.equal(await skill.count(), 1)
  await skill.getByRole('button', { name: skillId, exact: true }).click()
  const inspector = page.getByRole('dialog')
  const useInChat = inspector.getByRole('button', { name: /^(在对话中使用|Use in chat)$/i })
  await poll(() => useInChat.isEnabled(), 10_000, 'the installed Skill becoming available in conversations')
  await inspector.getByRole('button', { name: /^(卸载|Uninstall)$/i }).click()
  await inspector.getByRole('button', { name: /^(确认卸载|Confirm uninstall)$/i }).click()
  await skill.getByRole('button', { name: /^(安装到个人库|Install to Personal)$/i }).waitFor()
  assert.equal(await skill.count(), 1)
  assert.equal(await readIfPresent(installedDocument), undefined)
}

async function configurationDialog(page) {
  const button = page.locator('.dsh_market_section').getByRole('button', { name: /^(企业配置(?:待确认)?|Enterprise configuration|Review enterprise configuration)$/i })
  const dialog = page.getByRole('dialog', { name: /^(企业配置|Enterprise configuration)$/i })
  await button.click()
  await dialog.waitFor()
  return dialog
}

async function verifyConfigurationConfirmation(instance) {
  const { page, profile } = instance
  const installed = join(profile, 'local-data', 'skills', 'personal', skillId, 'SKILL.md')
  let dialog = await configurationDialog(page)
  await dialog.getByText(skillTitle, { exact: true }).waitFor()
  if (process.env.ZHIXUN_TEST_CONFIGURATION_SCREENSHOT) await page.screenshot({ path: process.env.ZHIXUN_TEST_CONFIGURATION_SCREENSHOT })
  assert.equal(await readIfPresent(installed), undefined)
  await dialog.getByRole('button', { name: /^(暂不应用|Defer)$/i }).click()
  await dialog.getByText(/已保留当前配置|Your current configuration was kept/i).waitFor()
  assert.equal(await readIfPresent(installed), undefined)
  await page.keyboard.press('Escape')
  dialog = await configurationDialog(page)
  const [application] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/zhixunMarket/confirmConfiguration')),
    dialog.getByRole('button', { name: /^(确认应用|Apply changes)$/i }).click(),
  ])
  const { result } = await application.json()
  assert.equal(result?.value?.status, 'applied', `Configuration outcome: ${JSON.stringify(result)}. ${instance.diagnostics()}`)
  await dialog.getByText(/企业配置已应用|The enterprise configuration was applied/i).waitFor()
  assert.match(await readFile(installed, 'utf8'), /Approved Market Pro Skill/)
  await page.keyboard.press('Escape')
  dialog = await configurationDialog(page)
  await dialog.getByText(/已符合|Already matches/i).waitFor()
  await page.keyboard.press('Escape')
}

async function installProbe(instance) {
  const page = instance.page
  await page.getByRole('button', { name: 'test-finance', exact: true }).waitFor({ timeout: 45_000 })
  await openMarket(page)
  const section = page.locator('.dsh_market_section')
  await section.getByRole('tab', { name: /^(插件|Plugins)$/i }).click()
  const card = section.locator('.dsh_market_catalogCard').filter({ hasText: 'Windows Stage One Probe' })
  try { await card.getByRole('button', { name: /^(安装|Install)$/i }).click() }
  catch (cause) {
    const display = await section.innerText({ timeout: 3_000 }).catch(() => '')
    throw new Error(`The approved plugin card is unavailable. Market state: ${display.slice(0, 1200).replaceAll(/\s+/g, ' ')}`, { cause })
  }
  const [request] = await Promise.all([
    page.waitForRequest(current => new URL(current.url()).pathname.endsWith('/zhixunMarket/installApproved')),
    page.getByRole('dialog').getByRole('button', { name: /^(安装|确认安装|Install|Confirm install)$/i }).click(),
  ])
  instance.installRequest = { url: request.url(), method: request.method(), body: request.postData() }
  await page.getByRole('dialog').getByRole('button', { name: /^(关闭|Close)$/i }).last().click()
}

async function verifyInstalledActions(instance, upgraded) {
  const { page } = instance
  const section = page.locator('.dsh_market_section')
  const scopes = section.locator('.dsh_market_scope')
  await scopes.getByRole('button', { name: /^(已安装|Installed)\s/i }).click()
  const card = section.locator('.dsh_market_installedCard').filter({ hasText: id })
  const enable = card.getByRole('button', { name: /^(启用|Enable)$/i })
  const disable = card.getByRole('button', { name: /^(停用|Disable)$/i })
  await disable.click()
  await enable.click()
  await disable.waitFor()
  await section.getByRole('button', { name: /^(刷新|Refresh)$/i }).first().click()
  await card.getByRole('button', { name: `更新到 v${upgraded}` }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /^(安装|确认安装|Install|Confirm install)$/i }).click()
  await poll(() => readIfPresent(join(instance.profile, `${tickFile}.upgrade`)), 40_000, 'updated approved archive startup')
  await dialog.getByRole('button', { name: /^(关闭|Close)$/i }).last().click()
  await card.getByRole('button', { name: /^(卸载|Uninstall)$/i }).click()
  await card.getByRole('button', { name: /^(确认卸载|Confirm uninstall)$/i }).click()
  await card.waitFor({ state: 'detached' })
  await scopes.getByRole('button', { name: /^(精选|Featured)(?:\s|$)/i }).click()
  await installProbe(instance)
}

async function verifyNativeListing(page) {
  await openMarket(page)
  const section = page.locator('.dsh_market_section')
  await section.getByRole('tab', { name: /^(插件|Plugins)$/i }).click()
  const card = section.locator('.dsh_market_catalogCard').filter({ hasText: nativeListing })
  const details = card.getByRole('button', { name: /^(查看详情|View details)$/i })
  await details.waitFor()
  await section.getByText(/^(企业目录|Enterprise catalog)/i).waitFor()
  assert.equal(await section.getByRole('link', { name: /awesome-dsh-plugin-pro/ }).count(), 0)
  await verifyResourceLayout(page, card)
  await details.click()
  const dialog = page.getByRole('dialog', { name: nativeListing })
  await dialog.getByText(/此版本正在等待企业制品审核|awaiting enterprise artifact approval/i).waitFor()
  assert.equal(await dialog.getByRole('button', { name: /^(安装|Install|确认安装|Confirm install)$/i }).count(), 0)
  await dialog.getByRole('button', { name: /^(关闭|Close)$/i }).last().click()
}

async function verifyResourceLayout(page, card, panelSuffix = '') {
  const screenshot = process.env.ZHIXUN_MARKET_PRO_SCREENSHOT
  const save = async suffix => {
    if (screenshot) await page.screenshot({ path: join(dirname(screenshot), `${basename(screenshot, '.png')}${panelSuffix}${suffix}.png`) })
  }
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  const grid = card.locator('..')
  const columns = () => grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length)
  try {
    await page.setViewportSize({ width: 1500, height: 960 })
    await page.emulateMedia({ colorScheme: 'light' })
    await page.locator('body:not([data-ds-dark-theme])').waitFor()
    assert.equal(await columns(), 2)
    await save('')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.locator('body[data-ds-dark-theme]').waitFor()
    await save('-dark')
    await page.setViewportSize({ width: 760, height: 800 })
    await poll(async () => await columns() === 1, 6_000, 'the single-column resource list at a narrow window')
    await save('-narrow')
  } finally {
    await page.emulateMedia({ colorScheme: null })
    await page.setViewportSize(viewport)
  }
}

assert.equal(process.platform, 'win32', 'This smoke requires Windows.')
const installer = await realpath(process.argv[2] ?? join(repo, 'dist', 'dce-super-harness', product))
const sha256 = await hashFile(installer)
const expectedHash = process.env.ZHIXUN_TEST_INSTALLER_SHA256
if (expectedHash !== undefined) assert.equal(sha256, expectedHash.toLowerCase())
const parent = join(repo, 'apps', 'desktop', '.desktop-build', 'test-temp')
await mkdir(parent, { recursive: true })
const base = await realpath(parent)
const directory = await mkdtemp(join(base, 'enterprise-market-'))
const instances = []
let server
let proxy
let templateTarget
let desktopPro
try {
  console.log('Installer SHA256', sha256)
  const archiver = join(repo, 'apps', 'desktop', '.desktop-build', 'preview-tools', 'win-x64', '7za.exe')
  const extracted = join(directory, 'app')
  await mkdir(extracted)
  try {
    await run(archiver, ['x', '-y', '-bd', '-bb0', `-o${extracted}`, installer], { windowsHide: true, timeout: 240_000 })
  } catch (error) {
    const output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`
    if (error.code !== 1 || !output.includes('There are data after the end of archive') || /\berror(?:s)?:/iu.test(output)) throw error
  }
  assert.equal(await hashFile(installer), sha256)
  const expectedClient = process.env.ZHIXUN_TEST_MARKET_CLIENT_SHA256
  const expectedHost = process.env.ZHIXUN_TEST_MARKET_HOST_SHA256
  if (childProbe || expectedClient || expectedHost) {
    const { readAsar } = createRequire(import.meta.url)('app-builder-lib/out/asar/asar.js')
    const payload = await readAsar(join(extracted, 'resources', 'app.asar'))
    if (childProbe) {
      const module = await payload.readFile(join('dsh', 'node_modules', '@deepseek-ai', 'dsh-win32-process', 'lib', 'index.js'))
      assert.match(module.toString('utf8'), /\battachProcessJob\b/)
    }
    for (const [file, expected] of [['client.js', expectedClient], ['index.js', expectedHost]]) {
      if (!expected) continue
      const module = await payload.readFile(join('dsh', 'node_modules', 'dsh-market-pro', 'dist', file))
      assert.equal(createHash('sha256').update(module).digest('hex'), expected)
    }
  }
  const archive = await makeProbe(directory)
  const key = generateKeyPairSync('ed25519')
  const keyFile = join(directory, 'key.pem')
  await writeFile(keyFile, key.publicKey.export({ format: 'pem', type: 'spki' }))
  const admin = randomUUID()
  desktopPro = await startDesktopPro(0, join(directory, 'desktop-pro'))
  const nativeLogin = await fetch(`${desktopPro.url}/admin/api/session`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: desktopPro.url },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  assert.equal(nativeLogin.status, 200)
  const cookie = nativeLogin.headers.get('set-cookie')?.split(';', 1)[0]
  assert.ok(cookie)
  const listing = await fetch(`${desktopPro.url}/admin/api/market/plugins`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'zhixun-native-catalog-probe', title: nativeListing, version: '1.0.0', featured: true, source: { type: 'npm' } }),
  })
  assert.equal(listing.status, 200)
  const employee = randomUUID()
  const operations = randomUUID()
  const actor = (subjectId, role, departmentIds) => ({ schemaVersion: 1, organizationId: 'zhixun-test', subjectId, role, departmentIds,
    ...(role === 'employee' ? { member: { id: subjectId, name: subjectId } } : {}) })
  const identities = new Map([[admin, actor('test-admin', 'administrator', [])], [employee, actor('test-finance', 'employee', ['finance'])],
    [operations, actor('test-operations', 'employee', ['operations'])]])
  templateTarget = await startHttpMcpFixture()
  const { stdout: fixtureOutput } = await run(process.execPath,
    [join(repo, '..', 'zhixun-server', 'scripts', 'prepare-approved-resource-fixtures.ts'), join(directory, 'resources'), templateTarget.url],
    { timeout: 30_000, windowsHide: true })
  const { manifest, skills, templates } = JSON.parse(fixtureOutput)
  assert.deepEqual({ skills, templates }, { skills: 22, templates: 1 })
  const nativeAdmin = (path, method, data) => fetch(`${desktopPro.url}${path}`, {
    method, headers: { cookie, 'content-type': 'application/json' }, ...(data ? { body: JSON.stringify(data) } : {}),
  })
  const skillContent = `---\nname: ${skillId}\ndescription: Verify an approved Market Pro Skill.\n---\n# ${skillTitle}\n`
  const skillRecord = await nativeAdmin(`/admin/api/skills/${skillId}`, 'PUT', {
    title: skillTitle, description: 'Approved office skill from the Desktop Pro library.', distribution: 'optional',
    files: { 'SKILL.md': skillContent, 'references/check.md': 'Local specification for the packaged check.' },
  })
  assert.equal(skillRecord.status, 200)
  const mcpRecord = await nativeAdmin(`/admin/api/mcps/${mcpId}`, 'PUT', {
    title: 'Approved enterprise connection', description: 'Published for the finance test department.', distribution: 'optional',
    config: { transport: 'streamable-http', url: templateTarget.url },
  })
  assert.equal(mcpRecord.status, 200)
  const icon = `data:image/png;base64,${(await readFile(join(repo, 'plugin-project/dsh-market-pro/dist/assets/logo.png'))).toString('base64')}`
  for (const [kind, resourceId, category] of [['skill', skillId, 'agents-workflows'], ['mcp', mcpId, 'utilities']]) {
    const publication = `/admin/api/zhixun-resources/${kind}/${resourceId}`
    const review = await nativeAdmin(publication, 'GET')
    assert.equal(review.status, 200)
    const candidate = await review.json()
    assert.equal(candidate.eligible, true)
    const approval = await nativeAdmin(publication, 'PUT', { fingerprint: candidate.fingerprint, category,
      visibility: { scope: 'departments', departmentIds: ['finance'] }, icon })
    assert.equal(approval.status, 200)
  }
  server = await createMarketServer({ directory: join(directory, 'server'), organizationId: 'zhixun-test', privateKey: key.privateKey,
    ...(runtimeLeaseProbe ? { runtimeLeaseMs: 55_000 } : {}),
    maximumArtifactBytes: 1024 * 1024, resourceManifest: manifest,
    desktopProListings: desktopPro.listings, desktopProBlockedPackageNames: desktopPro.blockedPackageNames,
    desktopProResources: desktopPro.resources, configurationReady: desktopPro.setConfigurationAdmin,
    authenticate: value => value?.startsWith('Bearer ') ? identities.get(value.slice(7)) : undefined })
  const origin = await listen(server)
  const configurationPath = '/admin/api/zhixun-configuration'
  const financeVisibility = { scope: 'departments', departmentIds: ['finance'] }
  const resources = await nativeAdmin(`${configurationPath}/resources`, 'POST', financeVisibility)
  assert.equal(resources.status, 200)
  const configuredSkill = (await resources.json()).find(item => item.kind === 'skill' && item.id === skillId)
  assert.ok(configuredSkill)
  async function publishConfiguration(expectedRevision, changes) {
    const published = await nativeAdmin(configurationPath, 'PUT', { expectedRevision, profile: {
      id: 'finance-tools', name: 'Finance tools', visibility: financeVisibility, changes,
    } })
    assert.equal(published.status, 200, await published.clone().text())
  }
  await publishConfiguration(0, [{ kind: 'skill', id: skillId, version: configuredSkill.version, action: 'install' }])
  const otherConfiguration = await fetch(`${origin}/v1/market/configuration`, { headers: { authorization: `Bearer ${operations}` } })
  assert.deepEqual((await otherConfiguration.json()).payload.changes, [])
  const command = async (...args) => JSON.parse((await run(process.execPath,
    [join(repo, '..', 'zhixun-server', 'scripts', 'market-admin.ts'), ...args], {
      env: { ...process.env, ZHIXUN_MARKET_PORT: new URL(origin).port, ZHIXUN_MARKET_DEV_ADMIN_TOKEN: admin },
      timeout: 15_000, windowsHide: true,
    })).stdout)
  const publishProbe = async (metadataDir, artifact, releaseVersion, title = 'Windows Stage One Probe', requireLease = false) => {
    const metadata = join(metadataDir, 'plugin.json')
    await writeFile(metadata, JSON.stringify({ id, version: releaseVersion, packageName: id, name: title, description: 'Packaged market test fixture' }))
    const upload = await command('upload', metadata, artifact)
    await command('review', upload.uploadId, 'approve')
    const published = await command('publish', upload.uploadId, 'departments', 'finance', ...(requireLease ? ['--runtime-lease'] : []))
    assert.equal(published.plugin.runtimeLeaseRequired, requireLease ? true : undefined)
  }
  await publishProbe(directory, archive, version, undefined, runtimeLeaseProbe)
  const get = (path, token) => fetch(origin + path, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000) })
  const native = parseDesktopProCatalog(await (await get(desktopProCatalogRoute, employee)).json())
  assert.equal(native[0]?.name, nativeListing)
  assert.equal((await get(marketRoutes.catalog, operations).then(response => response.json())).plugins.length, 0)
  assert.equal((await get(marketRoutes.artifact(id, version), operations)).status, 404)
  assert.equal((await get(marketRoutes.artifact(id, version).replace(/\/artifact$/, ''), operations)).status, 404)
  const employeeResources = parseApprovedResourceCatalog(await (await get(approvedResourceRoutes.catalog, employee)).json()).resources
  const otherDepartment = parseApprovedResourceCatalog(await (await get(approvedResourceRoutes.catalog, operations)).json()).resources
  assert.equal(employeeResources.filter(resource => resource.kind === 'skill').length, 23)
  assert.equal(otherDepartment.length, 22)
  assert.ok(otherDepartment.every(resource => resource.kind === 'skill'))
  const template = employeeResources.find(resource => resource.kind === 'mcp' && resource.id === mcpId)
  assert.ok(template)
  assert.equal(template.icon, icon)
  assert.equal(employeeResources.find(resource => resource.id === skillId)?.icon, icon)
  assert.equal((await get(approvedResourceRoutes.detail(template.kind, template.id, template.version), operations)).status, 404)
  assert.equal((await get(template.artifact.downloadPath, operations)).status, 404)
  assert.deepEqual(parseKeylessMcpTemplate(await (await get(template.artifact.downloadPath, employee)).json()), template.template)
  const previousPolicy = await (await get(marketRoutes.emergencyPolicy, employee)).json()

  // Give the second instance an independently interruptible connection to the same local server.
  let connection = 'online'
  let tamperedResponses = 0
  let rollbackResponses = 0
  const policyTraffic = []
  proxy = createServer((request, response) => {
    const mode = connection
    if (request.url === marketRoutes.policyVersion || request.url === marketRoutes.emergencyPolicy) {
      const path = request.url
      response.once('finish', () => policyTraffic.push({ mode, path, status: response.statusCode }))
    }
    if (mode === 'offline') { response.writeHead(503).end(); return }
    const body = request.method === 'POST' ? [] : undefined
    if (body !== undefined) request.on('data', chunk => body.push(chunk))
    else request.resume()
    request.on('end', async () => {
      try {
        if (mode === 'rollback' && request.url === marketRoutes.policyVersion) {
          response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ schemaVersion: 1, sequence: 2 }))
          return
        }
        if (mode === 'rollback' && request.url === marketRoutes.emergencyPolicy) {
          rollbackResponses++
          response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(previousPolicy))
          return
        }
        const headers = new Headers({ authorization: request.headers.authorization ?? '' })
        for (const name of ['if-none-match', 'x-zhixun-instance-id', 'x-zhixun-applied-policy-sequence',
          'x-zhixun-client-version', 'x-zhixun-runtime-version', 'x-zhixun-bundled-plugins', runtimeLeaseCapabilityHeader, runtimeLeaseRequestHeader, 'content-type']) {
          const value = request.headers[name]
          if (typeof value === 'string') headers.set(name, value)
        }
        const upstream = await fetch(origin + request.url, { method: request.method, headers,
          ...(body === undefined ? {} : { body: Buffer.concat(body) }), signal: AbortSignal.timeout(5_000) })
        const etag = upstream.headers.get('etag')
        if (etag !== null) response.setHeader('etag', etag)
        const contentType = upstream.headers.get('content-type')
        if (contentType !== null) response.setHeader('content-type', contentType)
        if (mode === 'tampered' && request.url === marketRoutes.emergencyPolicy && upstream.ok) {
          const signed = await upstream.json()
          const signature = Buffer.from(signed.signature.value, 'base64')
          signature[0] ^= 1
          tamperedResponses++
          response.writeHead(200).end(JSON.stringify({ ...signed, signature: { ...signed.signature, value: signature.toString('base64') } }))
          return
        }
        response.writeHead(upstream.status).end(Buffer.from(await upstream.arrayBuffer()))
      } catch { response.writeHead(502).end() }
    })
  })
  const proxyOrigin = await listen(proxy)
  const executable = join(extracted, product)
  const a = await startBrowser(executable, join(directory, 'online'), origin, employee, keyFile, instances)
  let b = await startBrowser(executable, join(directory, 'offline'), proxyOrigin, employee, keyFile, instances, true)
  assert.notEqual(a.child.pid, b.child.pid)
  console.log('Two isolated Desktop Profile windows ready.')
  const monitored = await poll(async () => {
    const response = await nativeAdmin('/admin/api/zhixun-terminals', 'GET')
    assert.equal(response.status, 200)
    const { terminals } = await response.json()
    return terminals.filter(item => item.status === 'online' && item.versions?.clientVersion && item.versions?.runtimeVersion).length === 2 && terminals
  }, 30_000, 'two packaged terminals reporting their versions')
  assert.ok(monitored.every(item => item.departmentIds.includes('finance')))
  assert.ok(monitored.every(item => item.versions.bundledPlugins?.some(plugin => plugin.packageName === '@michengai/dsh-skills-manager')))
  console.log('The administration API shows both packaged terminals, their client and runtime versions, and their heartbeat status.')
  await openMarket(b.page)
  const offlineMarket = b.page.locator('.dsh_market_section')
  await offlineMarket.getByRole('tab', { name: /^(插件|Plugins)$/i }).click()
  const offlineProbe = offlineMarket.locator('.dsh_market_catalogCard').filter({ hasText: 'Windows Stage One Probe' })
  const offlineInstall = offlineProbe.getByRole('button', { name: /^(安装|Install)$/i })
  await offlineInstall.click()
  const offlineConfirm = b.page.getByRole('dialog').getByRole('button', { name: /^(安装|确认安装|Install|Confirm install)$/i })
  await offlineConfirm.waitFor()
  connection = 'offline'
  const offlineNotice = offlineMarket.locator('[data-market-connection="unavailable"]')
  await offlineNotice.waitFor({ timeout: 45_000 })
  await poll(() => offlineConfirm.isDisabled(), 5_000, 'the offline installation confirmation to be disabled')
  await b.page.keyboard.press('Escape')
  assert.equal(await offlineInstall.isDisabled(), true)
  await offlineMarket.getByRole('tab', { name: /^(技能|Skills)$/i }).click()
  await offlineMarket.locator('.zx-skill-grid').getByText(/会议纪要|Meeting Notes/i).first().waitFor()
  connection = 'online'
  await offlineNotice.getByRole('button', { name: /^(重试|Retry)$/i }).click()
  await offlineNotice.waitFor({ state: 'hidden' })
  await offlineMarket.getByRole('tab', { name: /^(插件|Plugins)$/i }).click()
  await poll(() => offlineInstall.isEnabled(), 5_000, 'installation to be available after retry')
  console.log('Packaged market preserves local Skills offline, disables an open enterprise installation, and restores it on retry.')
  await verifyResources(a.page, template)
  const marketPlugins = a.page.locator('.dsh_market_section')
  await marketPlugins.getByRole('tab', { name: /^(插件|Plugins)$/i }).click()
  const pluginScopes = marketPlugins.locator('.dsh_market_scope')
  await pluginScopes.getByRole('button', { name: /^(已安装|Installed)\s/i }).click()
  await marketPlugins.getByText(/还没有已安装的插件|No plugins installed/i).first().waitFor()
  assert.equal(await marketPlugins.locator('.dsh_market_installedCard').count(), 0)
  await pluginScopes.getByRole('button', { name: /^(精选|Featured)(?:\s|$)/i }).click()
  console.log('The packaged employee view hides built-in plugins, while the administrators receive their package names and versions.')
  assert.equal(templateTarget.authorization.length, 0, 'Displaying a template must not contact its endpoint')
  await verifyResourceActions(a, template)
  await verifyConfigurationConfirmation(a)
  const ordinaryOverview = await (await nativeAdmin(configurationPath, 'GET')).json()
  assert.equal(ordinaryOverview.receipts[0].lastAppliedRevision, 1)
  console.log('The packaged desktop previews, defers, applies and recognizes the already-applied department configuration.')
  assert.ok(templateTarget.authorization.length > 0)
  assert.ok(templateTarget.authorization.every(value => value === undefined), 'The approved keyless connector must not forward employee credentials')
  console.log('The original admin libraries publish a Skill archive and an MCP template with icons. The unified page installs and removes the Skill and explicitly tests, connects and disconnects the MCP.')
  const settings = a.page.locator('.dsh_market_section').getByRole('button', { name: /^(设置|Settings)$/i })
  await settings.click()
  await a.page.getByText(/企业市场设置由部署配置管理|Deployment configuration controls enterprise market settings/i).waitFor()
  if (process.env.ZHIXUN_MARKET_PRO_SCREENSHOT) {
    const target = process.env.ZHIXUN_MARKET_PRO_SCREENSHOT
    await a.page.screenshot({ path: join(dirname(target), `${basename(target, '.png')}-settings.png`) })
  }
  await verifyNativeListing(a.page)
  console.log('Desktop Pro listing reached the packaged Market Pro without granting archive admission.')
  for (const instance of [a, b]) await installProbe(instance)
  const readTick = async instance => {
    const raw = await readIfPresent(join(instance.profile, tickFile))
    try { return raw && JSON.parse(raw) } catch (error) { if (!(error instanceof SyntaxError)) throw error }
  }
  for (const instance of [a, b]) {
    const tick = await poll(() => readTick(instance), 40_000, 'the installed plugin background activity')
    assert.equal(tick.marker, 'private-dependency-loaded')
  }
  console.log('Approved archive and private dependency run in both instances.')
  const upgradeVersion = '1.0.2'
  const upgradeDirectory = join(directory, 'upgrade-probe')
  const upgradeArchive = await makeProbe(upgradeDirectory, upgradeVersion, '.upgrade')
  await publishProbe(upgradeDirectory, upgradeArchive, upgradeVersion, 'Windows Stage One Upgrade Probe')
  await verifyInstalledActions(a, upgradeVersion)
  console.log('Installed Market Pro controls disabled, re-enabled, upgraded and uninstalled the approved plugin.')
  const stableId = instance => readFile(join(instance.profile, 'local-data', 'electron', 'enterprise-market', 'instance-id'), 'utf8').then(value => value.trim())
  const [idA, idB] = await Promise.all([stableId(a), stableId(b)])
  assert.notEqual(idA, idB)
  if (runtimeLeaseProbe) {
    const before = await readTick(b)
    assert.ok(before?.pid)
    if (childProbe) assert.ok(before.childPid && processExists(before.childPid))
    const leasePath = join(b.profile, 'local-data', 'electron', 'enterprise-market', 'runtime-lease.json')
    const envelope = JSON.parse(await readFile(leasePath, 'utf8'))
    assert.equal(envelope.payload.expiresAt - envelope.payload.issuedAt, 55_000)
    connection = 'offline'
    await poll(() => !processExists(before.pid), 82_000, 'the expired offline plugin Host to exit')
    if (before.childPid) await poll(() => !processExists(before.childPid), 5_000, 'the expired offline plugin child to exit')
    const stoppedAfterExpiryMs = Date.now() - envelope.payload.expiresAt
    assert.ok(stoppedAfterExpiryMs <= 5_000, `Offline runtime isolation exceeded 5 s: ${stoppedAfterExpiryMs} ms`)
    const stopped = await readTick(b)
    assert.equal(stopped?.pid, before.pid)
    await stopBrowser(b)
    b = await startBrowser(executable, b.profile, proxyOrigin, employee, keyFile, instances, true)
    await delay(1_000)
    assert.deepEqual(await readTick(b), stopped, 'an offline restart must not load the expired plugin')
    connection = 'online'
    await poll(async () => {
      const tick = await readTick(b)
      return tick?.pid !== before.pid && tick?.marker === 'private-dependency-loaded' && tick
    }, 50_000, 'the plugin to resume after a fresh authorization')
    console.log(`Offline authorization expired (55 s fixture); plugin process tree exited ${stoppedAfterExpiryMs} ms after the recorded expiry. Offline restart stayed blocked and online renewal restored the eligible selection.`)
  }
  await publishConfiguration(1, [{ kind: 'plugin', id, version, action: 'install' }])
  connection = 'offline'
  const withdrawal = await command('withdraw', id, version, 'Isolated packaged smoke')
  const status = async () => parseAdminWithdrawalStatus(await (await get(adminMarketRoutes.withdrawalStatus(id, version), admin)).json())
  const visible = await poll(async () => {
    const result = await status()
    return result.terminals.some(item => item.instanceId === idA && item.status === 'deactivated') && result
  }, 120_000, 'online terminal stop confirmation')
  const receipt = visible.terminals.find(item => item.instanceId === idA)
  assert.equal(receipt.policySequence, withdrawal.policySequence)
  assert.ok(Date.parse(receipt.reportedAt) - Date.parse(visible.withdrawnAt) <= 120_000)
  assert.equal(visible.terminals.find(item => item.instanceId === idB)?.status, 'pending')
  const stopped = await readTick(a)
  const stillRunning = await readTick(b)
  if (childProbe) assert.ok(stillRunning.childPid && processExists(stillRunning.childPid))
  await poll(async () => (await readTick(b))?.ticks > stillRunning.ticks, 3000, 'offline terminal background activity')
  assert.deepEqual(await readTick(a), stopped)
  assert.ok(processExists(stopped.pid), 'Online Host should stop the plugin in place')
  const retry = await a.page.evaluate(async ({ url, method, body }) => {
    const result = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body })
    return result.json()
  }, a.installRequest)
  assert.equal(retry.result?.ok, false, 'The approved install RPC must reject an already withdrawn version')
  await openMarket(a.page)
  const ordinaryDialog = await configurationDialog(a.page)
  await ordinaryDialog.getByRole('button', { name: /^(确认应用|Apply changes)$/i }).click()
  await ordinaryDialog.getByText(/部分变更未生效|Some changes could not be applied/i).waitFor()
  const configurationReceipt = (await (await nativeAdmin(configurationPath, 'GET')).json()).receipts.find(item => item.instanceId === idA)
  assert.equal(configurationReceipt.lastAppliedRevision, 1)
  assert.equal(configurationReceipt.status, 'failed')
  assert.deepEqual(await readTick(a), stopped)
  await a.page.keyboard.press('Escape')
  const policyFile = join(b.profile, 'local-data', 'electron', 'enterprise-market', 'emergency-policy.json')
  if (!directReconnect) {
    connection = 'tampered'
    try { await poll(() => tamperedResponses > 0, 75_000, 'the tampered signed policy response') }
    catch (cause) {
      const cached = await readIfPresent(policyFile)
      const sequence = cached === undefined ? 'absent' : JSON.parse(cached).payload.sequence
      throw new Error(`Offline policy sequence ${sequence}, traffic: ${JSON.stringify(policyTraffic.slice(-10))}\n${b.diagnostics()}`, { cause })
    }
    const beforeVerified = await readTick(b)
    await poll(async () => (await readTick(b))?.ticks > beforeVerified.ticks, 3000, 'continued operation after the invalid signature')
    assert.equal((await status()).terminals.find(item => item.instanceId === idB)?.status, 'pending')
  }
  if (childProbe) assert.ok(processExists(stillRunning.childPid))
  connection = 'online'
  await poll(async () => (await status()).terminals.some(item => item.instanceId === idB && item.status === 'deactivated'), 120_000, 'offline terminal stop after reconnect')
  assert.equal(processExists(stillRunning.pid), false, 'The Host with a stalled disposer should have exited')
  if (childProbe) {
    assert.equal(processExists(stillRunning.childPid), false, 'The stalled Host and its background child must both exit')
    console.log('The replaced Host and its detached test child both exited before the withdrawal receipt.')
  }
  connection = 'rollback'
  await poll(() => rollbackResponses > 0, 45_000, 'the stale signed policy response')
  const accepted = JSON.parse(await readFile(policyFile, 'utf8'))
  assert.equal(accepted.payload.sequence, withdrawal.policySequence)
  await stopBrowser(a)
  const ordinaryProfile = join(a.profile, 'local-data', 'profile', 'profiles', 'desktop', 'cordis.patch.yml')
  const localEntry = pathToFileURL(join(directory, 'package', 'index.js')).href
  await writeFile(ordinaryProfile, `- insert:\n    - id: ${id}\n      name: ${JSON.stringify(localEntry)}\n`)
  connection = 'offline'
  const reopened = await startBrowser(executable, a.profile, proxyOrigin, employee, keyFile, instances)
  assert.equal(await stableId(reopened), idA)
  await delay(3 * intervalMs)
  assert.deepEqual(await readTick(reopened), stopped)
  assert.equal((await get(marketRoutes.artifact(id, version), employee)).status, 404)
  await stopBrowser(reopened)
  const next = '1.0.1'
  const nextDirectory = join(directory, 'approval-probe')
  const nextArchive = await makeProbe(nextDirectory, next, '.approval')
  await publishProbe(nextDirectory, nextArchive, next)
  const renewedCatalog = await (await get(marketRoutes.catalog, employee)).json()
  assert.ok(renewedCatalog.plugins.some(plugin => plugin.id === id && plugin.version === next))
  const approvalProfile = join(directory, 'approval-profile')
  const nextInstance = await startBrowser(executable, approvalProfile, origin, employee, keyFile, instances)
  await installProbe(nextInstance)
  const nextMarker = join(approvalProfile, `${tickFile}.approval`)
  await poll(() => readIfPresent(nextMarker), 40_000, 'the approved replacement version')
  await stopBrowser(nextInstance)
  const beforeTampering = await readIfPresent(nextMarker)
  const cacheKey = createHash('sha256').update(JSON.stringify([id, next])).digest('hex')
  const cacheFile = join(approvalProfile, 'local-data', 'profile', 'profiles', 'desktop', 'enterprise-market', cacheKey, 'approval.json')
  const approval = JSON.parse(await readFile(cacheFile, 'utf8'))
  assert.equal(approval.payload.release.version, next)
  const signature = Buffer.from(approval.signature.value, 'base64')
  signature[0] ^= 1
  approval.signature.value = signature.toString('base64')
  await writeFile(cacheFile, JSON.stringify(approval))
  await startBrowser(executable, approvalProfile, proxyOrigin, employee, keyFile, instances)
  await delay(3 * intervalMs)
  assert.equal(await readIfPresent(nextMarker), beforeTampering)
  console.log('Packaged Host rejected a modified approval for a privately cached release outside the withdrawn version.')
  const nativeBlock = await fetch(`${desktopPro.url}/admin/api/market/blocked`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: id, note: 'Packaged market integration test' }),
  })
  assert.equal(nativeBlock.status, 200)
  const nativePolicy = await get(marketRoutes.emergencyPolicy, employee).then(response => response.json())
  assert.ok(nativePolicy.payload.sequence > withdrawal.policySequence)
  assert.ok(nativePolicy.payload.blocked.some(block => block.scope === 'plugin' && block.pluginId === id))
  assert.equal((await get(marketRoutes.artifact(id, next), employee)).status, 404)
  console.log('The original Desktop Pro package block advanced the signed employee policy and closed later-version archive admission.')
  const invalidMarketProfile = join(directory, 'invalid-market')
  const invalidMarketHostProfile = join(invalidMarketProfile, 'local-data', 'profile')
  await mkdir(invalidMarketHostProfile, { recursive: true })
  await writeFile(join(invalidMarketHostProfile, '.env'), 'ZHIXUN_MARKET_URL=invalid-dotenv-url\n')
  const invalidMarket = await startBrowser(executable, invalidMarketProfile, 'invalid-market-url',
    employee, keyFile, instances)
  await openMarket(invalidMarket.page)
  await invalidMarket.page.getByText(/企业市场配置不可用|Enterprise market configuration is unavailable/i).first().waitFor()
  console.log('A malformed market address leaves the packaged workspace open and shows the market configuration error.')
  console.log(JSON.stringify({ withdrawnAt: visible.withdrawnAt, confirmedAt: receipt.reportedAt,
    onlineConfirmationMs: Date.parse(receipt.reportedAt) - Date.parse(visible.withdrawnAt), policySequence: receipt.policySequence }))
  const tampering = directReconnect ? '' : 'tampered signature, '
  console.log(`Packaged market passed: archive identity, department isolation, private dependency, live stop, offline pending, ${tampering}forced Host replacement, rollback rejection and offline restart with an ordinary profile override.`)
} finally {
  const failures = await Promise.allSettled([...instances.map(stopBrowser), desktopPro?.close(), templateTarget?.close()])
  const marker = join(directory, 'offline', tickFile)
  const raw = childProbe ? await readIfPresent(marker) : undefined
  const childPid = raw === undefined ? undefined : JSON.parse(raw).childPid
  if (childPid !== undefined && processExists(childPid)) {
    await writeFile(`${marker}.stop`, '')
    await poll(() => !processExists(childPid), 5000, 'the isolated fixture child to exit')
  }
  await Promise.all([server, proxy].filter(Boolean).map(current => new Promise((done, reject) => {
    current.close(error => error ? reject(error) : done())
    current.closeAllConnections()
  })))
  const resolved = await realpath(directory)
  assert.equal(dirname(resolved), base)
  assert.ok(basename(resolved).startsWith('enterprise-market-'))
  await rm(resolved, { recursive: true, maxRetries: 12, retryDelay: 250 })
  for (const failure of failures) if (failure.status === 'rejected') throw failure.reason
}
