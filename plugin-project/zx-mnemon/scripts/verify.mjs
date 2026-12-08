import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const pluginRoot = resolve(import.meta.dirname, '..')
const root = resolve(pluginRoot, '../..')
const tree = root
const fixtures = join(root, 'tmp/mnemon-fixtures')
const scratchRoot = join(root, 'tmp')
const scratch = mkdtempSync(join(scratchRoot, 'zx-mnemon-verify-'))
const { chromium } = createRequire(import.meta.url)(join(tree, 'apps/web/node_modules/playwright'))
const modelCalls = []
const responseText = 'ZX local model acceptance passed'
const model = createServer(async (request, response) => {
  if (request.method !== 'POST' || !request.url?.endsWith('/chat/completions')) {
    response.writeHead(404).end()
    return
  }
  try {
    const body = []
    for await (const chunk of request) body.push(chunk)
    const input = JSON.parse(Buffer.concat(body).toString())
    modelCalls.push(input)
    const choice = delta => ({ id: 'chatcmpl-zx-test', object: 'chat.completion.chunk', model: 'zx-fixture', choices: [{ index: 0, delta, finish_reason: delta.content === undefined && delta.role === undefined ? 'stop' : null }] })
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    for (const delta of [{ role: 'assistant' }, { content: responseText }, {}]) {
      response.write('data: ' + JSON.stringify(choice(delta)) + '\n\n')
    }
    response.end('data: [DONE]\n\n')
  } catch (error) {
    response.writeHead(400).end(error.message)
  }
})
model.listen(0, '127.0.0.1')
await once(model, 'listening')

const hostEnvironment = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(?:DSH_|DEEPSEEK_|OPENAI_|ANTHROPIC_|LITELLM_|DCE_)/iu.test(key)))
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))

function measureMemory(pid) {
  const output = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-Process -Id ' + pid + ').WorkingSet64'], { windowsHide: true, encoding: 'utf8' })
  return Math.round(Number(output.trim()) / (1024 * 1024) * 10) / 10
}

async function startHost(label, previewName, bundleEnabled) {
  const preview = join(fixtures, previewName)
  const resources = join(preview, 'resources')
  const inputRuntime = join(resources, 'app/dsh')
  const caseDir = join(scratch, label)
  const home = join(caseDir, 'home')
  const profile = join(home, 'profiles/desktop')
  const runtime = join(caseDir, 'runtime')
  mkdirSync(profile, { recursive: true })
  mkdirSync(runtime)
  symlinkSync(join(inputRuntime, 'node_modules'), join(runtime, 'node_modules'), 'junction')
  const manifest = readJson(join(inputRuntime, 'package.json'))
  if (!bundleEnabled) manifest.dsh.profile.bundles = manifest.dsh.profile.bundles.filter(name => name !== 'dsh-mnemon')
  writeFileSync(join(runtime, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(profile, 'package.json'), JSON.stringify({ name: 'dsh-profile-desktop', private: true }))
  writeFileSync(join(profile, 'cordis.yml'), '{}\n')
  writeFileSync(join(profile, 'cordis.patch.yml'), '[]\n')
  const modelUrl = 'http://127.0.0.1:' + model.address().port + '/v1'
  const base = readFileSync(join(tree, 'apps/desktop/resources/desktop-pilot.patch.yml'), 'utf8')
    .replace(/^- id: session-title-llm\s*\n[\s\S]*?(?=^- id:)/mu, '- id: session-title-llm\n  disabled: true\n')
  const picker = readFileSync(join(tree, 'apps/web/tests/pin-browse-picker.overlay.yml'), 'utf8')
  const overlay = join(caseDir, 'overlay.yml')
  writeFileSync(overlay, base.replace(/baseURL: (?:https?:\/\/[^\s]+)/gu, 'baseURL: ' + modelUrl) + '\n' + picker)
  const diagnostics = []
  const started = performance.now()
  const child = spawn(join(preview, 'DCE SUPER HARNESS.exe'), [
    '--expose-internals',
    join(runtime, 'node_modules/@deepseek-ai/dsh-desktop-host/lib/index.js'),
    runtime, profile, join(resources, 'runtime/primary-runtime'),
  ], {
    cwd: profile,
    env: { ...hostEnvironment, DSH_HOME: home, ELECTRON_RUN_AS_NODE: '1', DSH_TELEMETRY_DISABLED: '1',
      DSH_DESKTOP_PROFILE_OVERLAY: overlay, MIMO_API_KEY: 'zx-mock-model-key' },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  })
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => {
    for (const line of data.toString().split(/\r?\n/u)) {
      if (/mnemon.*(?:error|failed)|fatal/iu.test(line) && line.length < 500) diagnostics.push(line.replace(/https?:\/\/\S+/gu, '[URL]'))
    }
  })
  const closed = once(child, 'close')
  const close = async () => {
    if (child.connected) child.send({ type: 'shutdown' })
    await Promise.race([closed, delay(8000).then(() => { if (child.exitCode === null) child.kill() })])
    await closed
  }
  try {
    let timer
    const ready = await new Promise((resolveReady, reject) => {
      timer = setTimeout(() => reject(new Error(label + ' Host startup timed out')), 60000)
      child.once('error', reject)
      child.on('message', message => {
        if (message.type === 'ready') resolveReady(message)
        if (message.type === 'fatal') reject(new Error(label + ' Host failed to start'))
      })
      closed.then(([code]) => reject(new Error(label + ' Host exited (' + code + ')')))
    }).finally(() => clearTimeout(timer))
    const startupMs = Math.round(performance.now() - started)
    const before = modelCalls.length
    await delay(1500)
    const memory = measureMemory(child.pid)
    const clients = [...new Set(JSON.stringify(ready.injections).match(/\bdsh-mnemon(?:-[a-z-]+)?\/client\.js\b/gu) ?? [])]
    const inventory = readJson(join(inputRuntime, 'desktop-runtime.json'))
    const packageFiles = bundleEnabled ? inventory.files.filter(file => /^node_modules\/dsh-mnemon[^/]*\//u.test(file.path)) : []
    return { home, ready, close, diagnostics, metrics: {
      variant: label, startupMs, hostWorkingSetMiB: memory, clientEntries: clients.length,
      mnemonBytes: packageFiles.reduce((sum, file) => sum + file.bytes, 0),
      modelRequestsWhileIdle: modelCalls.length - before,
    } }
  } catch (error) {
    await close()
    throw error
  }
}

async function addWorkspace(page, name) {
  const folder = join(scratch, name)
  mkdirSync(folder, { recursive: true })
  await page.getByRole('button', { name: /^(Add workspace|添加工作区)$/iu }).first().click()
  const dialog = page.getByRole('dialog', { name: /Select Workspace Directory|选择工作区目录/iu })
  const edit = /^(Edit path|编辑路径)$/iu
  await dialog.getByRole('button', { name: edit }).click()
  const input = dialog.getByRole('textbox', { name: edit })
  await input.fill(folder)
  // Submitting the path can replace the focused input before keyup.
  await page.keyboard.press('Enter')
  await input.waitFor({ state: 'detached' })
  await dialog.getByRole('button', { name: /^(Open|打开)$/iu }).click()
}

async function verifyLite(host) {
  const expectedVersion = readJson(join(pluginRoot, 'dist/provenance.json')).version
  assert.equal(typeof expectedVersion, 'string', 'The local build must record its plugin version')
  const browser = await chromium.launch({ headless: true, executablePath: process.env.ZX_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
  const locale = process.argv.includes('--zh') ? 'zh-CN' : 'en-US'
  const colorScheme = process.argv.includes('--dark') ? 'dark' : 'light'
  const viewport = { width: process.argv.includes('--narrow') ? 1024 : 1440, height: 1000 }
  const page = await browser.newPage({ locale, colorScheme, viewport })
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message.slice(0, 240)))
  try {
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort())
    await page.goto(host.ready.url, { waitUntil: 'domcontentloaded' })
    await addWorkspace(page, 'ZX workspace A')
    const entryLabel = locale === 'zh-CN' ? /^智询记忆管理$/u : /^Zhixun Memory$/u
    const entry = () => page.getByRole('button', { name: entryLabel }).or(page.getByText(entryLabel)).first()
    await entry().click()
    const canvas = page.getByTestId('mnemon-canvas')
    const overview = page.getByTestId('zx-memory-overview')
    const health = page.getByTestId('zx-memory-status')
    await health.locator('[data-state="done"]').first().waitFor({ timeout: 15000 })
    assert.match(await health.innerText(), locale === 'zh-CN' ? /运行中/u : /Running/u)
    await overview.getByRole('heading', { name: /^(系统状态|System Status)$/iu }).waitFor()
    assert.ok((await overview.innerText()).split(/\s+/u).includes(expectedVersion), 'The preview must display the built plugin version')
    const components = overview.locator('[data-memory-component]')
    assert.deepEqual(await components.evaluateAll(items => items.map(item => item.dataset.memoryComponent)), ['engine', 'runtime', 'documents'])
    assert.equal(await components.locator('[data-state="done"]').count(), 3)
    const storage = overview.locator('[data-memory-storage]')
    assert.deepEqual(await storage.evaluateAll(items => items.map(item => item.dataset.memoryStorage)), ['personal', 'runtime', 'documents'])
    const personalPath = overview.locator('[data-memory-storage="personal"] code[title]')
    assert.equal((await personalPath.getAttribute('title')).replaceAll('\\', '/'), join(host.home, 'zx-mnemon/runtime').replaceAll('\\', '/'))
    assert.doesNotMatch(await overview.innerText(), /记忆空间|Memory Spaces|Provider|检查版本|Check versions?/iu)
    console.log(JSON.stringify({ check: 'default-status-overview', components: 3, storageAreas: 3, passed: true }))
    await health.hover()
    const summary = page.getByRole('tooltip').filter({ has: page.locator('[data-memory-layer]') })
    const layers = summary.locator('[data-memory-layer]')
    for (const id of ['runtime', 'documents']) {
      const layer = layers.and(page.locator(`[data-memory-layer="${id}"][data-state="done"]`))
      await layer.waitFor({ timeout: 15000 })
      assert.equal(await layer.locator('[data-state="done"]').count(), 1)
    }
    assert.deepEqual(await layers.evaluateAll(items => items.map(item => item.dataset.memoryLayer)), ['runtime', 'documents'])
    assert.doesNotMatch(await summary.innerText(), /未运行|Not running/iu)
    assert.equal(await page.getByText(/^(后台维护未运行|Background maintenance unavailable)$/iu).count(), 0)
    console.log(JSON.stringify({ check: 'memory-name-and-healthy-status', passed: true }))
    console.log(JSON.stringify({ check: 'only-packaged-memory-sources-are-green', sources: ['runtime', 'documents'], passed: true }))
    await overview.getByRole('heading', { name: /^(系统状态|System Status)$/iu }).hover()
    if (process.argv.includes('--monitor-check')) {
      const localMemory = join(host.home, 'zx-mnemon/runtime/memories.json')
      const original = readFileSync(localMemory)
      try {
        writeFileSync(localMemory, '{')
        await health.locator('[data-state="warning"]').waitFor({ timeout: 23000 })
        assert.equal(await overview.locator('[data-memory-storage="personal"]').getAttribute('data-status'), 'invalid')
        assert.equal(await overview.locator('[data-memory-component="runtime"] [data-state="warning"]').count(), 1)
      } finally {
        writeFileSync(localMemory, original)
      }
      await page.getByRole('button', { name: /^(Refresh|刷新)$/iu }).first().click()
      await health.locator('[data-state="done"]').waitFor({ timeout: 12000 })
      console.log(JSON.stringify({ check: 'monitor-polls-and-recovers', passed: true }))
    }
    if (process.argv.includes('--ui-only')) {
      const screenshot = join(scratchRoot, 'zhixun-memory-overview-' + colorScheme + '.png')
      const panel = await page.locator('main[data-dsh-part="mnemon-view"]').boundingBox()
      const lastArea = await storage.last().boundingBox()
      assert.ok(panel && lastArea)
      await page.screenshot({
        path: screenshot, animations: 'disabled',
        clip: {
          x: panel.x, y: panel.y, width: panel.width,
          height: Math.min(panel.height, Math.ceil(lastArea.y + lastArea.height - panel.y + 32)),
        },
      })
      console.log(JSON.stringify({ screenshot }))
    }
    const personal = page.getByRole('tab', { name: /Personal memory|Runtime memory|个人记忆|运行时记忆/iu }).first()
    const project = page.getByRole('tab', { name: /Project memory|Project documents|项目记忆|项目档案/iu }).first()
    await personal.waitFor({ timeout: 15000 })
    await project.waitFor({ timeout: 15000 })
    await personal.click()
    await health.click()
    await overview.waitFor()
    await personal.click()
    const limits = page.getByTestId('zx-memory-limits')
    await limits.waitFor()
    assert.match(await limits.innerText(), /8 KiB.*1,500/u)
    if (process.argv.includes('--ui-only')) {
      const screenshot = join(scratchRoot, 'zhixun-memory-limits-' + colorScheme + '.png')
      await limits.screenshot({ path: screenshot, animations: 'disabled' })
      console.log(JSON.stringify({ check: 'personal-storage-and-injection-labels', screenshot }))
      return
    }
    const preference = 'ZX_TEST_PERSONAL keep acceptance reports concise'
    const projectRule = 'ZX_TEST_PROJECT_A approvals precede delivery'
    const saveMemory = async (content, personalMemory) => {
      await canvas.getByRole('button', { name: /^(Add memory|添加记忆)$/iu }).click()
      const editor = page.getByRole('textbox', { name: /Runtime memory content|运行时记忆内容/iu }).last()
      await editor.fill(content)
      const target = page.getByRole('button', { name: /(?:Save to|保存到)/iu }).last()
      await target.click()
      await page.getByRole('menuitem', { name: personalMemory ? /^(User profile|用户画像)$/iu : /^(Working memory|工作记忆)$/iu }).last().click()
      await page.getByRole('button', { name: /^(Add|添加)$/iu }).last().click()
      await canvas.getByText(content, { exact: true }).waitFor({ timeout: 12000 })
    }
    await saveMemory(preference, true)
    await saveMemory(projectRule, false)
    console.log(JSON.stringify({ check: 'personal-write', passed: true }))

    await project.click()
    const title = 'ZX_LEXICAL_RULE workspace A deployment'
    await canvas.getByRole('button', { name: /^(New document|新建档案)$/iu }).click()
    await page.getByRole('textbox', { name: /^(Title|标题)$/iu }).last().fill(title)
    await page.getByRole('textbox', { name: /Markdown/iu }).last().fill('ZX_DOC_BODY local release requires review.')
    await page.getByRole('button', { name: /^(Create document|创建档案)$/iu }).last().click()
    const search = canvas.getByRole('textbox', { name: /Search|搜索/iu }).first()
    await search.fill('ZX_LEXICAL_RULE')
    await canvas.getByRole('button', { name: /^(Search|搜索)$/iu }).first().click()
    await canvas.getByText(title, { exact: true }).first().waitFor({ timeout: 12000 })
    console.log(JSON.stringify({ check: 'project-write-and-lexical-search', passed: true }))

    const beforeTurns = modelCalls.length
    const back = page.getByRole('button', { name: /^(Back to chat|返回对话)$/iu }).first()
    if (await back.isVisible()) await back.click()
    else await entry().click()
    const composer = page.locator('[data-composer-input][contenteditable="true"]').last()
    const workspaceSession = page.getByRole('button', { name: /^(New session|New session in .+|新建会话)$/iu }).last()
    for (let turn = 0; turn < 2; turn++) {
      if (turn > 0 || !await composer.isVisible()) await workspaceSession.click({ timeout: 8000 })
      await composer.click()
      await page.keyboard.type('ZX acceptance turn ' + (turn + 1))
      await page.getByRole('button', { name: /^(Send message|发送消息)$/iu }).last().click({ timeout: 10000 })
      await page.getByText(responseText, { exact: true }).last().waitFor({ timeout: 25000 })
      const requestDeadline = Date.now() + 5000
      while (modelCalls.length < beforeTurns + turn + 1 && Date.now() < requestDeadline) await delay(50)
      assert.equal(modelCalls.length, beforeTurns + turn + 1)
    }
    const requests = modelCalls.slice(beforeTurns)
    assert.equal(requests.length, 2)
    for (const request of requests) {
      const messages = JSON.stringify(request.messages)
      assert.match(messages, /ZX_TEST_PERSONAL/u)
      assert.match(messages, /ZX_TEST_PROJECT_A/u)
      assert.doesNotMatch(messages, /ZX_DOC_BODY/u)
    }
    console.log(JSON.stringify({ check: 'cross-session-injection', passed: true, mockModelRequests: requests.length }))
    await addWorkspace(page, 'ZX workspace B')
    if (!await composer.isVisible()) await workspaceSession.click({ timeout: 8000 })
    await composer.click()
    await page.keyboard.type('ZX workspace isolation test')
    await page.getByRole('button', { name: /^(Send message|发送消息)$/iu }).last().click({ timeout: 10000 })
    const isolationDeadline = Date.now() + 10000
    while (modelCalls.length < beforeTurns + 3 && Date.now() < isolationDeadline) await delay(50)
    assert.equal(modelCalls.length, beforeTurns + 3)
    const differentWorkspace = JSON.stringify(modelCalls.at(-1).messages)
    assert.match(differentWorkspace, /ZX_TEST_PERSONAL/u)
    assert.doesNotMatch(differentWorkspace, /ZX_TEST_PROJECT_A|ZX_DOC_BODY/u)
    console.log(JSON.stringify({ check: 'cross-workspace-isolation', passed: true }))
    if (process.argv.includes('--idle-check')) {
      const count = modelCalls.length
      await delay(35000)
      assert.equal(modelCalls.length, count)
      console.log(JSON.stringify({ check: 'idle-after-conversation', seconds: 35, modelRequests: 0 }))
    }
    await entry().click()
    await page.locator('summary').getByText(/^(Backup and migration|备份与迁移)$/iu).click()
    const [backup] = await Promise.all([
      page.waitForEvent('download', { timeout: 12000 }),
      page.getByRole('button', { name: /^(Export ZIP|导出 ZIP)$/iu }).click(),
    ])
    assert.match(backup.suggestedFilename(), /\.zip$/iu)
    assert.equal(await backup.failure(), null)
    console.log(JSON.stringify({ check: 'local-backup-export', passed: true }))
    if (process.argv.includes('--capacity-check')) {
      await personal.click()
      const pinned = canvas.locator('article[data-target="user"]').filter({ hasText: preference })
      await pinned.getByRole('button', { name: /^(Pin|固定)$/iu }).click()
      await pinned.getByRole('button', { name: /^(Unpin|取消固定)$/iu }).waitFor()
      const longMemory = 'ZX_CAPACITY_START ' + '界'.repeat(1800) + ' ZX_CAPACITY_END'
      await saveMemory(longMemory, true)
      const saved = readFileSync(join(host.home, 'zx-mnemon/runtime/USER.md'), 'utf8')
      assert.ok(saved.includes(longMemory) && Buffer.byteLength(saved) > 1200)
      const before = modelCalls.length
      if (await back.isVisible()) await back.click()
      else await entry().click()
      if (!await composer.isVisible()) await workspaceSession.click({ timeout: 8000 })
      await composer.click()
      await page.keyboard.type('ZX capacity acceptance turn')
      await page.getByRole('button', { name: /^(Send message|发送消息)$/iu }).last().click({ timeout: 10000 })
      const requestDeadline = Date.now() + 12000
      while (modelCalls.length === before && Date.now() < requestDeadline) await delay(50)
      assert.equal(modelCalls.length, before + 1)
      const message = JSON.stringify(modelCalls.at(-1).messages)
      assert.match(message, /PINNED RUNTIME MEMORY[^]*?ZX_TEST_PERSONAL/u)
      assert.match(message, /ZX_CAPACITY_START/u)
      assert.doesNotMatch(message, /ZX_CAPACITY_END/u)
      const projected = (message.match(/界/gu) ?? []).length
      assert.ok(projected > 0 && projected <= 1500)
      console.log(JSON.stringify({ check: 'personal-storage-is-independent-of-injection', savedBytes: Buffer.byteLength(saved), projectedTestCharacters: projected, passed: true }))
    }
  } catch (error) {
    const canvas = page.getByTestId('mnemon-canvas')
    console.error(JSON.stringify({
      check: 'Lite UI', pageErrors,
      mockModelCalls: modelCalls.length,
      tabs: await page.getByRole('tab').allTextContents().catch(() => []),
      canvas: await canvas.first().innerText({ timeout: 800 }).then(text => text.slice(0, 700)).catch(() => ''),
      alerts: await page.getByRole('alert').allTextContents().catch(() => []),
    }))
    throw error
  } finally {
    await browser.close()
  }
}

try {
  const variants = [
    ['base', 'mnemon-preview', false],
    ['full', 'mnemon-preview', true],
    ['lite', 'zx-mnemon-lite', true],
  ]
  for (const [label, preview, enabled] of process.argv.includes('--compare') ? variants : variants.slice(2)) {
    const host = await startHost(label, preview, enabled)
    try {
      console.log(JSON.stringify(host.metrics))
      if (label === 'lite') {
        assert.equal(host.metrics.clientEntries, 3)
        assert.deepEqual(host.diagnostics, [])
        await verifyLite(host)
      }
    } finally {
      await host.close()
    }
  }
} finally {
  model.closeAllConnections()
  await new Promise(resolveClosed => model.close(resolveClosed))
  if (dirname(scratch) === scratchRoot && basename(scratch).startsWith('zx-mnemon-verify-')) rmSync(scratch, { recursive: true, force: true })
}
