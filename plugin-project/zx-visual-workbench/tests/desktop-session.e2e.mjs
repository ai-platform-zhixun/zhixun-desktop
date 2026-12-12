import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { connect, createServer as createTcpServer } from 'node:net'
import { basename, dirname, join, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { assertDraftLayout, assertPendingSources, createMiMoAcceptanceClient, draftCases, draftEvidence, draftSummary } from './draft-acceptance.mjs'
import { galleryState, startGalleryCreation, waitForGalleryBinding, verifyGallery, verifyGalleryWelcome } from './gallery-acceptance.mjs'
import { runThreeTurnSuite } from './draft-three-turn.mjs'

const root = resolve(import.meta.dirname, '../../..')
const installer = resolve(process.env.ZX_VISUAL_DESKTOP_INSTALLER ?? join(root, 'dist/dce-super-harness/DCE SUPER HARNESS.exe'))
const playwright = join(root, 'node_modules/.pnpm/playwright@1.61.1/node_modules/playwright/index.mjs')
const { chromium } = await import(pathToFileURL(playwright).href)
const expectedInstallerHash = process.env.ZX_VISUAL_DESKTOP_EXPECTED_SHA256?.toLowerCase()
const resultTimeout = process.argv[2] === '--gallery-three-turn' && process.env.ZX_DRAFT_ACCEPTANCE_TIMEOUT_MS === '55000' ? 55000 : 30000
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const idleDeadline = ms => new Promise(resolve => setTimeout(resolve, ms).unref())
const testName = '数图验收' + new Date().toISOString().slice(11, 19).replaceAll(':', '')
const singleTitle = '验收部门占比'
const groupTitle = '验收部门占比及明细'
const employeeTitle = '验收员工画像'
const filename = 'workbench-acceptance.csv'
const rows = Buffer.from('name,empId,dept,people,title\n周甲,E001,研发,2,工程师\n林乙,E002,质量,1,专员\n何丙,E003,研发,1,分析师\n', 'utf8')
const attachmentId = 'sha256:' + createHash('sha256').update(rows).digest('hex')
const marker = ['数图验收单图', '数图验收改图', '数图验收员工画像']
const owner = '172.55.209.31:8780'
const observed = new Set()
let prior
let app
let cdp
let startupOutput = ''
let originalLibraryPreference
let preferenceTab
const acceptancePrefix = 'dce-preview-acceptance-'
let acceptanceProfile
const [, , mode, recordedName, recordedRevision] = process.argv
const projectMode = mode === '--project'
const draftSaveMode = mode === '--gallery-draft-save'
const resizeMode = mode === '--gallery-resize'
const usageMode = mode === '--gallery-usage'
const threeTurnMode = mode === '--gallery-three-turn'
const historyTitlesMode = mode === '--gallery-history-titles'
const componentGalleryMode = mode === '--gallery-components'
const materialsMode = mode === '--gallery-materials'
const startupPreferenceMode = mode === '--startup-preference'
const galleryMode = mode === '--gallery' || componentGalleryMode || materialsMode || startupPreferenceMode || draftSaveMode || resizeMode || usageMode || threeTurnMode || historyTitlesMode
const threeTurnModel = threeTurnMode ? process.env.ZX_DRAFT_MIMO_MODEL ?? 'mimo-v2.6-flash' : undefined
const usageLiveModel = (usageMode && process.argv.includes('--mimo')) || threeTurnMode
const relayMiMo = usageLiveModel ? await createMiMoAcceptanceClient(threeTurnModel) : undefined
const modelRequests = []
const projectMarker = '数图项目对话验收'
const projectName = '项目' + testName
const projectChart = '项目数据部门占比'
const galleryVagueInstruction = draftCases.clarify.input[0]
const galleryReply = draftCases.clarify.questions[0]
const questionPanel = page => page.locator('[data-question-key]').filter({ visible: true }).last()
async function answerQuestion(page, name) {
  const panel = questionPanel(page)
  await panel.getByRole('radio', { name, exact: typeof name === 'string' }).click({ timeout: resultTimeout })
  await panel.locator('footer').getByRole('button').last().click({ timeout: resultTimeout })
}
const refinedSuggestion = '建议突出岗位积压排行和岗位明细。'
const galleryDraftInstruction = '用环形图展示部门占比，用明细列表展示部门明细，生成浅色主题的待绑定草稿。'
const galleryEditInstruction = '把选中的部门占比卡片拉宽并改名为组织结构'
const galleryDraftTitle = '部门分析待绑定草稿'
const cancellationPrompt = '把当前草稿标题改为「项目排期复核」，方便在周会上审阅。'
const attendancePrompt = '我想制作一个员工出勤情况的图'
const attritionFixture = '做一份员工离职看板，主图展示各部门离职率对比，辅助展示月度离职趋势。'
const resizePrompt = '生成一份项目数图，使用图标、下拉选择和交叉表。'
const largeIconPrompt = '用图标和折线图做一份项目状态草稿，图标使用 96 像素大小和圆形底框。'
let galleryDraft
const galleryScenarios = [
  { prompt: galleryVagueInstruction, answer: galleryReply },
  { prompt: galleryDraftInstruction, args: { kind: 'draft', title: galleryDraftTitle, themeMode: 'light', charts: [
    { componentId: 'chart.pie', variant: 'donut', title: '部门占比' }, { componentId: 'ui.detail-list', title: '部门明细' },
  ] } },
  { prompt: galleryEditInstruction },
  { prompt: draftCases.clarify.input[1], answer: draftCases.clarify.questions[1] },
  { prompt: draftCases.quick.input[0], args: { kind: 'draft', planId: 'hiring', title: '招聘转化' } },
  { prompt: '（overview）', args: { kind: 'draft', planId: 'overview', title: '现状概览' } },
  { prompt: draftCases.focus.input[0], args: { kind: 'draft', planId: 'hiring', title: '招聘阶段流失' } },
  { prompt: draftCases.textOnly.input[0], answer: '提示词：请按岗位对比招聘积压，使用排名和明细说明待办事项。' },
  { prompt: draftCases.textOnly.input[1], answer: '布局建议：左侧使用排行，右侧展示待处理岗位明细。' },
  { prompt: draftCases.components.input[0], args: { kind: 'draft', charts: [{ componentId: 'chart.bar', variant: 'horizontal' }] } },
  { prompt: draftCases.components.input[1], args: { kind: 'draft', charts: [
    { componentId: 'chart.bar', variant: 'horizontal' }, { componentId: 'chart.line' }, { componentId: 'ui.table' },
  ] } },
  { prompt: draftCases.dense.input[0], args: { kind: 'draft', charts: [
    { componentId: 'chart.bar', variant: 'grouped', title: draftCases.dense.input[0].split('「')[1].split('」')[0], columns: 1, rows: 3 },
    { componentId: 'ui.pivot-table', title: '待办交叉表', columns: 2, rows: 3 },
  ] } },
  { prompt: draftCases.recover.input[0], args: { kind: 'draft', charts: [{ componentId: draftCases.recover.invalidComponent }] } },
  { prompt: draftCases.components.input[2], args: { kind: 'draft' } },
  { prompt: draftCases.theme.input[0], args: { kind: 'draft', themeMode: 'dark' } },
  { prompt: cancellationPrompt, hold: true },
  { prompt: attritionFixture, args: { kind: 'draft', title: '员工离职分析', charts: [
    { componentId: 'chart.bar', title: '各部门离职率对比', role: 'main' },
    { componentId: 'chart.line', title: '月度离职趋势' },
  ] } },
  { prompt: attendancePrompt, args: { kind: 'draft', title: '数图草稿', charts: [
    { componentId: 'chart.line', title: '折线图' }, { componentId: 'dsh-context.donut' }, { componentId: 'ui.table' },
  ] } },
  { prompt: '做一个出差统计，重点看各省份出差次数', args: { kind: 'draft', planId: 'travel-count', title: '各省出差次数统计' } },
  { prompt: '做一个出差次数统计，按事由展示', args: { kind: 'draft', planId: 'travel-count', title: '出差次数统计' } },
  { prompt: '看看每个月的销售额走势', args: { kind: 'draft', planId: 'sales-trend', title: '销售额趋势' } },
  { prompt: resizePrompt, args: { kind: 'draft', title: '项目进展尺寸验收', charts: [
    { componentId: 'ui.icon', columns: 12, rows: 24 }, { componentId: 'ui.select', columns: 12, rows: 24 },
    { componentId: 'ui.pivot-table', columns: 12, rows: 12 },
  ] } },
  { prompt: largeIconPrompt, args: { kind: 'draft', title: '项目状态图标', charts: [
    { componentId: 'ui.icon', props: { size: 96, boxed: true } }, { componentId: 'chart.line' },
  ] } },
]
const prompts = galleryMode ? galleryScenarios.map(({ prompt }) => prompt) : projectMode ? [projectMarker] : marker
let projectSourceId

function textOf(message) {
  if (typeof message?.content === 'string') return message.content
  if (Array.isArray(message?.content)) return message.content.map(part => part.text ?? '').join('\n')
  return ''
}

function respondStream(response, model, delta, stopped) {
  response.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' })
  const chunk = choices => ({ id: 'chatcmpl-workbench-acceptance', object: 'chat.completion.chunk', model, created: 1, choices })
  response.write('data: ' + JSON.stringify(chunk([{ index: 0, delta: { role: 'assistant', ...delta }, finish_reason: null }])) + '\n\n')
  response.write('data: ' + JSON.stringify(chunk([{ index: 0, delta: {}, finish_reason: stopped }])) + '\n\n')
  response.end('data: [DONE]\n\n')
}

const model = createServer(async (request, response) => {
  if (request.method === 'GET' && request.url?.endsWith('/models')) {
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ object: 'list', data: [{ id: 'dsv4', object: 'model' }] }))
    return
  }
  if (request.method !== 'POST' || !request.url?.endsWith('/chat/completions')) {
    response.writeHead(404).end()
    return
  }
  try {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks))
    const messages = body.messages ?? []
    if (relayMiMo && body.stream && body.tools?.some(item => item.function?.name === 'visual_workbench')) {
      const latestUser = messages.findLastIndex(message => message.role === 'user')
      const afterSave = messages.slice(latestUser + 1).some(message => message.role === 'tool' && textOf(message).startsWith('已生成样式草稿「'))
      const attempt = { started: performance.now(), firstResponseMs: undefined, afterSave,
        ...(threeTurnMode ? { feedback: messages.slice(latestUser + 1).filter(message => message.role === 'tool')
          .slice(-4).map(message => textOf(message).slice(0, 500)) } : {}) }
      modelRequests.push(attempt)
      const controller = new AbortController()
      response.once('close', () => { if (!response.writableFinished) controller.abort() })
      const reply = await relayMiMo({ messages, tools: body.tools, stream: true },
        AbortSignal.any([controller.signal, AbortSignal.timeout(resultTimeout)]))
      attempt.firstResponseMs = Math.round(performance.now() - attempt.started)
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      await pipeline(Readable.fromWeb(reply.body), response)
      return
    }
    if (galleryMode && messages.some(message => message.role === 'system' && textOf(message).includes('Suggest a short editable brief for a visual workbench draft'))) {
      assert.equal(body.tools?.length ?? 0, 0)
      respondStream(response, body.model, { content: JSON.stringify({ suggestion: refinedSuggestion }) }, 'stop')
      return
    }
    const exactUserIndex = galleryMode ? messages.findLastIndex(message => message.role === 'user'
      && prompts.some(text => textOf(message).trim() === text.trim())) : -1
    const userIndex = exactUserIndex >= 0 ? exactUserIndex
      : messages.findLastIndex(message => message.role === 'user' && prompts.some(text => textOf(message).includes(text)))
    const requestIndex = prompts.findIndex(text => textOf(messages[userIndex]).includes(text))
    const hasTool = body.tools?.some(item => item.function?.name === 'visual_workbench')
    if (requestIndex >= 0 || (body.tools?.length ?? 0) > 0) {
      console.log('Fixture request', JSON.stringify({
        requestIndex, stream: body.stream === true, model: body.model, roles: messages.map(message => message.role),
        toolNames: (body.tools ?? []).map(item => item.function?.name),
        hasVisualInstructions: messages.some(message => message.role === 'system' && /visual_workbench/u.test(textOf(message))),
      }))
    }
    if (galleryMode && requestIndex >= 0 && requestIndex !== 2 && hasTool && body.stream) {
      const draftTool = body.tools.find(item => item.function.name === 'visual_workbench').function.parameters
      assert.deepEqual(draftTool.properties.kind.enum, ['draft'])
      assert.equal(draftTool.properties.source, undefined)
      assert.equal(draftTool.properties.charts.items.properties.mapping, undefined)
      assert.ok(draftTool.properties.charts.items.properties.componentId.enum.includes('chart.line'))
      assert.ok(messages.some(message => message.role === 'system' && textOf(message).includes('主页阶段不要要求上传数据')))
    }
    const scenario = galleryMode ? galleryScenarios[requestIndex] : undefined
    if (scenario?.hold && hasTool && body.stream) {
      const pending = { id: 'chatcmpl-acceptance-cancel', object: 'chat.completion.chunk', model: body.model, created: 1,
        choices: [{ index: 0, delta: { role: 'assistant', content: '正在准备草稿' }, finish_reason: null }] }
      response.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' })
      response.write('data: ' + JSON.stringify(pending) + '\n\n')
      return
    }
    if (scenario?.answer && hasTool && body.stream) {
      observed.add(requestIndex)
      respondStream(response, body.model, { content: scenario.answer }, 'stop')
      return
    }
    if (requestIndex < 0 || !hasTool) {
      if (body.stream) respondStream(response, body.model, { content: testName }, 'stop')
      else {
        response.writeHead(200, { 'content-type': 'application/json' })
        response.end(JSON.stringify({ id: 'chatcmpl-title', object: 'chat.completion', created: 1, model: body.model,
          choices: [{ index: 0, message: { role: 'assistant', content: testName }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }))
      }
      return
    }
    if (messages.slice(userIndex + 1).some(message => message.role === 'tool')) {
      respondStream(response, body.model, { content: '已生成数图成果。' }, 'stop')
      return
    }
    const donut = { componentId: 'dsh-context.donut', title: '部门占比', mapping: { category: 'dept', value: 'people' }, props: { unit: '人' } }
    const source = { attachmentId }
    if (projectMode) {
      assert.deepEqual(body.tools.map(item => item.function.name).sort(), ['visual_workbench', 'visual_workbench_catalog'])
      assert.ok(messages.some(message => message.role === 'system' && textOf(message).includes('数图工作台的项目助手')), 'project prompt missing')
      assert.ok(projectSourceId && messages.some(message => textOf(message).includes(projectSourceId) && textOf(message).includes('people')), 'project data schema missing')
      assert.ok(messages.some(message => textOf(message).includes(filename)), 'native composer did not submit the file attachment')
    }
    if (galleryMode && requestIndex === 2) {
      const context = messages.find(message => textOf(message).includes(galleryDraft.receipt.artifactId)
        && textOf(message).includes('selectedBlockIds'))
      assert.ok(context, 'The embedded canvas chat provides the artifact ID and selected IDs')
      assert.ok(textOf(context).includes(galleryDraft.doc.pages[0].blocks[0].id))
    }
    const args = galleryMode
      ? scenario.args ?? { kind: 'edit', artifactId: galleryDraft.receipt.artifactId, revisionId: galleryDraft.receipt.revisionId,
        pageId: galleryDraft.doc.pages[0].id, edits: [{ blockId: galleryDraft.doc.pages[0].blocks[0].id, width: 730, title: '组织结构' }] }
      : projectMode ? { kind: 'group', title: projectChart, source: { projectSourceId }, charts: [
      donut, { componentId: 'ui.detail-list', title: '项目人员明细', mapping: { label: 'name', detail: 'title', group: 'dept' } },
    ] }
      : requestIndex === 0 ? { kind: 'chart', title: singleTitle, source, charts: [donut] }
      : requestIndex === 1 ? {
        kind: 'group', title: groupTitle, source, artifactId: prior.artifactId, revisionId: prior.revisionId,
        charts: [donut, { componentId: 'ui.detail-list', title: '部门明细', mapping: { label: 'dept', detail: 'people' } }],
      } : { kind: 'employee', title: employeeTitle, source }
    observed.add(requestIndex)
    respondStream(response, body.model, { tool_calls: [{
      index: 0, id: 'call_workbench_' + requestIndex, type: 'function',
      function: { name: 'visual_workbench', arguments: JSON.stringify(args) },
    }] }, 'tool_calls')
  } catch (error) {
    console.error('Fixture request failed:', String(error))
    if (!response.headersSent) response.writeHead(500)
    response.end()
  }
})

const proxy = createServer((request, response) => {
  const target = new URL(request.url ?? '/', 'http://' + owner)
  if (target.host !== owner) { response.writeHead(502).end(); return }
  request.url = target.pathname + target.search
  model.emit('request', request, response)
})
proxy.on('connect', (request, socket, head) => {
  if (request.url !== owner) { socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n'); return }
  const peer = connect(model.address().port, '127.0.0.1', () => {
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
    if (head.length > 0) peer.write(head)
    socket.pipe(peer).pipe(socket)
  })
  peer.on('error', () => socket.destroy())
  socket.on('error', () => peer.destroy())
  socket.on('close', () => peer.destroy())
})

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}

async function freePort() {
  const listener = createTcpServer()
  const port = await listen(listener)
  const closed = once(listener, 'close')
  listener.close()
  await closed
  return port
}

async function start(proxyPort) {
  startupOutput = ''
  const port = await freePort()
  const safe = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/KEY|TOKEN|SECRET|PASSWORD|^DSH_|^NODE_OPTIONS$|^ELECTRON_RUN_AS_NODE$|_PROXY$/iu.test(key)))
  const endpoint = 'http://127.0.0.1:' + port
  const fixtureProxy = 'http://127.0.0.1:' + proxyPort
  const args = ['--import', 'tsx', 'apps/desktop/scripts/preview-pilot.ts', '--installer', installer]
  if (acceptanceProfile !== undefined) args.push('--preview-root', acceptanceProfile)
  app = spawn(process.execPath, args, {
    cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...safe, DSH_PREVIEW_DEBUG_PORT: String(port), DSH_TELEMETRY_DISABLED: '1',
      HTTP_PROXY: fixtureProxy, HTTPS_PROXY: fixtureProxy, NO_PROXY: '127.0.0.1,localhost',
      DCE_LITELLM_API_KEY: 'local-workbench-test-key' },
  })
  for (const stream of [app.stdout, app.stderr]) stream.on('data', data => { startupOutput += data })
  for (let attempt = 0; attempt < 130; attempt++) {
    if (app.exitCode !== null) throw new Error('Official preview exited with ' + app.exitCode)
    const version = await fetch(endpoint + '/json/version', { signal: AbortSignal.timeout(1000) }).catch(() => undefined)
    if (version?.ok) {
      cdp = await chromium.connectOverCDP(endpoint, { timeout: 6000 })
      break
    }
    await pause(350)
  }
  if (cdp === undefined) throw new Error('Official preview did not expose its renderer')
  for (let attempt = 0; attempt < 100; attempt++) {
    for (const page of cdp.contexts().flatMap(context => context.pages())) {
      try {
        const skip = page.locator('#preview-skip, #skip-key').first()
        if (await skip.isVisible()) await skip.click({ timeout: 3000 }).catch(() => {})
        if (await page.locator('[data-composer-input]').first().isVisible()
          || (projectMode || galleryMode) && await page.locator('.vw-gallery-shell, .vw-workspace-header').first().isVisible()) {
          if (expectedInstallerHash !== undefined) {
            const actualHash = /Preview installer SHA256 ([0-9a-f]{64})/iu.exec(startupOutput)?.[1]?.toLowerCase()
            assert.equal(actualHash, expectedInstallerHash, 'The preview must use the exact approved installer on every launch')
          }
          return page
        }
      } catch (error) {
        if (!page.isClosed() || !cdp.isConnected()) throw error
      }
    }
    await pause(300)
  }
  throw new Error('The delivered desktop did not reach its conversation composer')
}

async function stop() {
  const pid = Number(/started with Electron PID (\d+)/u.exec(startupOutput)?.[1])
  if (cdp?.isConnected()) {
    if (process.platform === 'win32' && Number.isSafeInteger(pid) && app?.pid !== undefined) {
      const closeScript = [
        "$ProgressPreference = 'SilentlyContinue'",
        `$entry = Get-CimInstance Win32_Process -Filter 'ProcessId=${pid} AND ParentProcessId=${app.pid}'`,
        "if ($entry -and $entry.ExecutablePath -like '*\\DCE-Preview-*\\DCE SUPER HARNESS.exe')",
        `{ [void](Get-Process -Id ${pid}).CloseMainWindow() }`,
      ].join('\n')
      execFileSync('powershell.exe', ['-NoProfile', '-EncodedCommand', Buffer.from(closeScript, 'utf16le').toString('base64')], {
        windowsHide: true, timeout: 5000,
      })
      for (let step = 0; step < 35 && cdp.isConnected(); step++) {
        const pages = cdp.contexts().flatMap(context => context.pages())
        for (const page of pages) {
          const exit = page.getByRole('button', { name: /^(直接退出|Exit)$/u }).first()
          if (await exit.isVisible().catch(() => false)) await exit.click({ timeout: 1800 }).catch(() => {})
        }
        if (app.exitCode !== null) break
        await pause(150)
      }
    }
    if (cdp.isConnected() && app?.exitCode === null) {
      const session = await cdp.newBrowserCDPSession().catch(() => undefined)
      if (session) await Promise.race([session.send('Browser.close').catch(() => {}), pause(1000)])
    }
  }
  cdp = undefined
  if (app && app.exitCode === null) {
    const closed = once(app, 'close')
    await Promise.race([closed, idleDeadline(acceptanceProfile === undefined ? 55000 : 8000)])
    if (app.exitCode === null && acceptanceProfile !== undefined && process.platform === 'win32' && Number.isSafeInteger(pid) && app.pid !== undefined) {
      const closeTree = [
        "$ProgressPreference = 'SilentlyContinue'",
        `$entry = Get-CimInstance Win32_Process -Filter 'ProcessId=${pid} AND ParentProcessId=${app.pid}'`,
        "if ($entry -and $entry.Name -eq 'DCE SUPER HARNESS.exe' -and $entry.ExecutablePath -like '*\\DCE-Preview-*\\DCE SUPER HARNESS.exe') {",
        `  & (Join-Path $env:SystemRoot 'System32/taskkill.exe') /PID ${pid} /T /F`,
        '  exit $LASTEXITCODE',
        '}',
      ].join('\n')
      try {
        execFileSync('powershell.exe', ['-NoProfile', '-EncodedCommand', Buffer.from(closeTree, 'utf16le').toString('base64')], {
          windowsHide: true, timeout: 8000,
        })
      } catch (error) {
        if (app.exitCode === null) console.error('Could not stop the isolated preview process tree:', error.message)
      }
      await Promise.race([closed, idleDeadline(45000)])
    }
    if (app.exitCode === null) throw new Error('Official preview failed to close its staged renderer')
  }
  app = undefined
}

async function useTestModel(page, scope = page) {
  const picker = scope.getByRole('button', { name: /选择模型|Select model/i }).first()
  await picker.click()
  const modelSection = page.getByRole('menuitem', { name: /^(模型|Model)\b|^模型/u }).first()
  if (await modelSection.isVisible()) await modelSection.click()
  const modelChoice = page.getByRole('menuitemradio', { name: /^dsv4$/iu }).first()
  if (await modelChoice.isVisible()) await modelChoice.click()
  else await page.getByText('dsv4', { exact: true }).last().click()
  await scope.getByRole('button', { name: /dsv4/i }).first().waitFor()
}

async function send(page, index) {
  const input = page.locator('[data-composer-input][contenteditable="true"]').first()
  await input.fill(marker[index] + '，请用当前附件和数图工作台生成可交互成果。')
  const button = page.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first()
  await button.click({ timeout: 12000 })
}

function card(page, title) {
  return page.locator('.vw-result-card').filter({ has: page.getByText(title, { exact: true }) })
}

async function readPreview(page, title, entry = card(page, title)) {
  const button = entry.getByRole('button', { name: /^(预览|Preview)$/iu })
  await revealResultButton(page, entry, button)
  const result = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/zx-visual-workbench/session-artifact-get', { timeout: 12000 })
  await button.click()
  const loaded = await (await result).json()
  assert.equal(loaded.ok, true)
  await entry.locator('.vw-result-body').waitFor()
  return loaded
}

async function revealResultButton(page, entry, button) {
  const group = entry.locator('xpath=ancestor::*[@data-step-process][1]')
  const end = Date.now() + resultTimeout
  while (Date.now() < end && !await button.isVisible()) {
    const turn = await group.count() > 0 ? await group.getAttribute('data-chat-turn') : null
    if (turn !== null && /^\d+$/u.test(turn)) {
      const outer = page.locator(`[data-chat-flow-kind="turn-process"][data-chat-turn="${turn}"] button[aria-expanded="false"]:visible`).first()
      if (await outer.count() > 0) await outer.click({ timeout: 1500 }).catch(() => {})
    }
    const collapsed = group.locator('button[data-process-activity][aria-expanded="false"]:visible').first()
    if (await collapsed.count() > 0) await collapsed.click({ timeout: 1500 }).catch(() => {})
    await pause(250)
  }
  await button.waitFor({ timeout: 2500 })
}

async function verifyReopen(page, name, revisionId) {
  const old = card(page, singleTitle)
  if (await old.count() === 0) await page.getByText(name, { exact: true }).first().click({ timeout: 16000 })
  const historic = await readPreview(page, singleTitle)
  assert.equal(historic.receipt.revisionId, revisionId)
  assert.equal(historic.doc.pages[0].blocks.length, 1)
  console.log('Final desktop: reopening the Session recovered the immutable original chart revision.')
}

async function openWorkbenchPanel(page, capture) {
  const panel = page.locator('.vw-gallery-shell, .vw-canvas-shell').first()
  if (!await panel.isVisible()) {
    const name = /^(数图工作台|Visual Workbench)$/iu
    const drawer = page.locator('.dsh-wt_publishedDrawer')
    await drawer.waitFor({ timeout: 10000 })
    const more = page.getByRole('button', { name: /^(更多|More)$/iu }).and(page.locator('button[aria-haspopup="menu"]')).first()
    if (await more.isVisible()) {
      await more.click({ timeout: 8000 })
      await page.getByRole('menuitem').first().waitFor({ timeout: 8000 })
      assert.equal(await page.getByRole('menuitem', { name }).count(), 0, '数图工作台 must not also appear in the top More menu')
      await page.keyboard.press('Escape')
    }
    const catalog = drawer.getByRole('navigation', { name: /^(工作台|Worktable)$/iu })
    const entry = catalog.getByRole('button', { name })
    if (!await entry.isVisible()) {
      await drawer.getByRole('button', { name: /^(工作台|Worktable)$/iu }).click({ timeout: 8000 })
    }
    assert.equal(await catalog.getByRole('button', { name: /^(总控台|Console)$/iu }).count(), 0)
    await entry.waitFor()
    const fills = await entry.locator('svg rect[fill]').evaluateAll(shapes => shapes.map(shape => shape.getAttribute('fill')))
    assert.equal(new Set(fills).size, 4, 'The original four colors must appear in the Worktable icon')
    const edges = await drawer.locator('.dsh-wt_layoutName:visible').evaluateAll(labels => labels.map(label => label.getBoundingClientRect().left))
    if (edges.length > 1) assert.ok(Math.max(...edges) - Math.min(...edges) <= 0.5, 'Drawer labels must share a leading edge')
    if (capture) await capture('drawer', drawer)
    await entry.click({ timeout: 8000 })
    await panel.waitFor({ timeout: 10000 })
    await page.waitForFunction(() => {
      const frame = document.querySelector('[data-sidebar-collapsed]')
      return frame && getComputedStyle(frame).gridTemplateColumns.startsWith('0px ')
    }, undefined, { timeout: 10000 })
  }
}

async function openWorkbench(page) {
  await openWorkbenchPanel(page)
  const gallery = page.locator('.vw-gallery-shell')
  if (await gallery.isVisible()) {
    await waitForGalleryBinding(page)
    await startGalleryCreation(page, '空白画布')
  }
  const header = page.getByRole('navigation', { name: /^(数图工作台|Visual Workbench)$/iu })
  await header.waitFor({ timeout: 10000 })
  return header
}

async function verifyStartupPreference(proxyPort, page) {
  const currentSession = page => page.evaluate(() => {
    const stored = localStorage.getItem('dsh.sessions.current')
    return stored && JSON.parse(stored).sessionId
  })
  const selectStartup = async (page, label, value) => {
    const accountMenu = page.getByRole('button', { name: '账号菜单', exact: true })
    if (await accountMenu.isVisible()) {
      await accountMenu.click()
      await page.getByRole('menuitem', { name: '设置', exact: true }).click()
    } else {
      await page.locator('button[aria-description="打开设置"], button[data-signed-out][aria-label="设置"]').first().click()
    }
    await page.getByText('通用设置', { exact: true }).first().click()
    const row = page.getByText('启动时打开的页面', { exact: true }).locator('xpath=../..')
    await row.getByRole('button').click()
    await page.getByRole('menuitem', { name: label, exact: true }).click()
    await page.waitForFunction(next => JSON.parse(localStorage.getItem('dsh.workspace.startupSession')) === next, value)
  }
  const composer = page.locator('[data-composer-input][contenteditable="true"]').first()
  const marker = '启动时打开页面的隔离验收'
  await composer.fill(marker)
  await page.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().click()
  await page.getByText(marker, { exact: true }).last().waitFor()
  const restoredId = await currentSession(page)
  assert.ok(restoredId)
  await selectStartup(page, '上次的会话', 'last-session')
  await stop()
  page = await start(proxyPort)
  await page.getByLabel('会话层级').getByText(marker, { exact: true }).waitFor()
  assert.equal(await currentSession(page), restoredId)
  await selectStartup(page, '欢迎页', 'welcome')
  await stop()
  page = await start(proxyPort)
  await page.waitForFunction(previous => {
    const selected = JSON.parse(localStorage.getItem('dsh.sessions.current'))?.sessionId
    return selected && selected !== previous
  }, restoredId, { timeout: 15000 })
  await page.getByLabel('会话层级').getByText(marker, { exact: true }).waitFor({ state: 'hidden' })
  console.log('Installed preview: both startup pages worked after a full restart.')
}

async function verifyInstalledGallery(page, proxyPort) {
  const capture = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1'
    ? (name, element) => element.screenshot({
      path: join(componentGalleryMode ? dirname(installer) : join(root, 'dist/dce-super-harness'), `zx-visual-workbench-gallery-${name}.png`), scale: 'css',
    })
    : undefined
  await openWorkbenchPanel(page, capture)
  if (capture) {
    await waitForGalleryBinding(page)
    await capture('sidebar-hidden', page.locator('[data-sidebar-collapsed]').first())
  }
  const reopen = async () => {
    await page.reload()
    await openWorkbenchPanel(page)
  }
  const sessions = await verifyGallery(page, {
    reopen, capture,
    switchTheme: colorScheme => page.emulateMedia({ colorScheme }),
  })
  console.log('Final desktop: the workbench reopened the same blank Session, preserved its unsent draft, and passed the component gallery checks.')
  if (componentGalleryMode) {
    await page.getByRole('button', { name: '关闭会话', exact: true }).click()
    await page.getByRole('navigation', { name: '数图分类', exact: true }).getByRole('button', { name: '组件库', exact: true }).click()
    await page.locator('[data-chart-group="bar"]').click()
    await page.locator('[data-chart-facet="bar3D"]').click()
    await page.locator('[data-component-id="chart.bar-3d"]:not([data-component-variant])')
      .getByRole('button', { name: '查看详情', exact: true }).click()
    const detail = page.getByRole('dialog', { name: '三维柱状图' })
    await detail.locator('[data-chart-renderer="webgl"] canvas').first().waitFor()
    await page.waitForFunction(() => [...document.querySelectorAll('dialog[open] [data-chart-renderer="webgl"] canvas')].some(canvas => {
      const gl = canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl')
      if (!gl) return false
      const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels.some((value, index) => index % 4 === 3 && value > 0)
    }), undefined, { timeout: 10000 })
    if (capture) await capture('3d-bar', detail)
    console.log('Installed preview: the 3D column generated visible WebGL pixels.')
    if (process.argv.includes('--official-examples')) {
      await detail.getByRole('button', { name: '关闭详情' }).click()
      await verifyInstalledOfficialExamples(page, capture)
    }
    return
  }
  const pane = page.getByRole('complementary', { name: '会话', exact: true })
  await useTestModel(page, pane)
  await pane.locator('[data-composer-input][contenteditable="true"]').first().fill(galleryVagueInstruction)
  await pane.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().click({ timeout: 12000 })
  await pane.getByText(galleryReply, { exact: true }).first().waitFor({ timeout: resultTimeout })
  await questionPanel(page).getByRole('button', { name: '跳过', exact: true }).click()
  await pane.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().waitFor({ timeout: resultTimeout })
  assert.equal(observed.size, 0, 'The gallery asks its first clarification locally')
  const firstHistoryRow = page.locator(`[data-gallery-session-id=${JSON.stringify(sessions.firstSession.id)}]`)
  await firstHistoryRow.and(page.locator('[aria-label]:not([aria-label="新会话"])')).waitFor({ timeout: resultTimeout })
  const generatedTitle = await firstHistoryRow.getAttribute('aria-label')
  assert.ok(generatedTitle && generatedTitle !== '新会话')
  if (capture) await capture('transcript', page.locator('.vw-gallery-shell'))
  await pane.getByRole('button', { name: '关闭会话', exact: true }).click()
  const nativeNew = page.locator('button[aria-label="新建会话"]')
  await nativeNew.click({ timeout: 10000 })
  await page.locator('.vw-gallery-shell').waitFor({ state: 'hidden', timeout: 10000 })
  await page.waitForFunction(async firstId => {
    const response = await fetch('api/zx-visual-workbench/gallery-workspace-state', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
    })
    const result = await response.json()
    return result.ok && result.sessions.some(session => session.id !== firstId)
  }, sessions.firstSession.id, { timeout: resultTimeout, polling: 300 })
  const externalBlank = (await galleryState(page)).sessions.find(session => session.id !== sessions.firstSession.id)
  assert.ok(externalBlank, 'Native New Session opens a separate blank after a prompt starts a turn')
  await page.locator(`[data-row-key=${JSON.stringify('session:' + externalBlank.id)}][aria-selected="true"]`).waitFor()
  await openWorkbenchPanel(page)
  await waitForGalleryBinding(page)
  const history = page.getByRole('region', { name: '历史会话', exact: true })
  const historyToggle = history.getByRole('button', { name: '历史会话', exact: true })
  if (await historyToggle.getAttribute('aria-expanded') !== 'true') await historyToggle.click()
  await history.locator(`[data-gallery-session-id=${JSON.stringify(externalBlank.id)}][aria-pressed="true"]`).waitFor()
  await startGalleryCreation(page)
  await page.locator('.vw-gallery-create:enabled').waitFor()
  const nextBlank = history.locator('[data-gallery-session-id][aria-pressed="true"]').and(history.getByRole('button', { name: '新会话', exact: true }))
  await nextBlank.waitFor()
  const blankId = await nextBlank.getAttribute('data-gallery-session-id')
  assert.equal(blankId, externalBlank.id, 'Workbench New Session reuses the blank opened outside the workbench')
  console.log('Final desktop: both native and workbench New Session opened the same Session ID.')
  await firstHistoryRow.click()
  await firstHistoryRow.and(history.locator('[aria-pressed="true"]')).waitFor()
  await nextBlank.waitFor({ state: 'hidden' })
  await stop()
  const restarted = await start(proxyPort)
  await openWorkbenchPanel(restarted)
  const persisted = await waitForGalleryBinding(restarted)
  assert.deepEqual(persisted.sessions.map(session => session.id).sort(), [sessions.firstSession.id, blankId].sort())
  assert.equal(await restarted.getByRole('dialog').count(), 0)
  const selected = persisted.sessions.find(session => session.id === sessions.firstSession.id)
  assert.equal(selected?.name, generatedTitle)
  const restoredHistory = restarted.getByRole('region', { name: '历史会话', exact: true })
  const restoredToggle = restoredHistory.getByRole('button', { name: '历史会话', exact: true })
  if (await restoredToggle.getAttribute('aria-expanded') !== 'true') await restoredToggle.click()
  const restoredRow = restoredHistory.getByRole('button', { name: selected.name, exact: true })
  await restoredRow.click()
  await restoredRow.and(restarted.locator('[aria-pressed="true"]')).waitFor()
  const restoredPane = restarted.getByRole('complementary', { name: '会话', exact: true })
  await restoredPane.getByText(galleryVagueInstruction, { exact: false }).first().waitFor({ timeout: resultTimeout })
  const composer = '[data-composer-input][contenteditable="true"]'
  const sendButton = /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu
  if (!await restoredPane.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(restarted, restoredPane)
  await restoredPane.locator(composer).first().fill(galleryDraftInstruction)
  const draftResponse = routeResponse(restarted, 'session-artifact-get')
  await restoredPane.getByRole('button', { name: sendButton }).first().click()
  const preview = restoredPane.getByRole('complementary', { name: '草稿预览', exact: true })
  await preview.locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
  await preview.getByText('效果示意', { exact: true }).waitFor()
  galleryDraft = await (await draftResponse).json()
  assert.equal(galleryDraft.ok, true)
  assert.equal(galleryDraft.doc.dataSources[0].classification, 'pending')
  assert.equal(galleryDraft.doc.theme.mode, 'light')
  assert.equal(await preview.getAttribute('data-draft-revision'), galleryDraft.receipt.revisionId)
  assert.match(await restoredPane.locator('.vw-gallery-draft-guide').textContent(), /进入画布编辑/u)
  if (capture) await capture('draft-preview', restoredPane)
  await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
  const canvas = restarted.locator('.vw-workspace-canvas')
  const panel = canvas.getByRole('region', { name: '部门占比', exact: true })
  await panel.getByText('待绑定数据', { exact: true }).waitFor()
  await panel.getByText('部门占比', { exact: true }).click()
  const chat = restarted.locator('.vw-chat-overlay')
  await chat.getByText('作用范围 · 已选 1 张卡片', { exact: true }).waitFor()
  await chat.locator(composer).first().fill(galleryEditInstruction)
  await chat.getByRole('button', { name: sendButton }).first().click()
  const revisedCard = card(restarted, galleryDraftTitle).last()
  await card(restarted, galleryDraftTitle).nth(1).waitFor({ state: 'attached', timeout: resultTimeout })
  // The native conversation folds completed tool groups when the turn finishes.
  await chat.getByRole('button', { name: sendButton }).first().waitFor({ timeout: resultTimeout })
  const proposed = await readPreview(restarted, galleryDraftTitle, revisedCard)
  assert.equal(proposed.receipt.artifactId, galleryDraft.receipt.artifactId)
  assert.equal(proposed.doc.pages[0].blocks[0].width, 730)
  assert.equal(proposed.doc.pages[0].blocks[1].title, '部门明细')
  await revisedCard.getByRole('button', { name: '打开画布', exact: true }).click()
  await restarted.getByRole('button', { name: '应用到画布', exact: true }).click()
  await canvas.getByRole('region', { name: '组织结构', exact: true }).waitFor()
  await restarted.getByRole('button', { name: '撤销上次生成', exact: true }).click()
  await panel.waitFor()
  await revisedCard.getByRole('button', { name: '打开画布', exact: true }).click()
  await restarted.getByRole('button', { name: '应用到画布', exact: true }).click()
  const saving = routeResponse(restarted, 'session-artifact-save')
  await restarted.getByRole('button', { name: '保存新版本', exact: true }).click()
  const saved = await (await saving).json()
  assert.equal(saved.ok, true)
  assert.equal(saved.receipt.artifactId, galleryDraft.receipt.artifactId)
  assert.notEqual(saved.receipt.revisionId, galleryDraft.receipt.revisionId)
  await restarted.getByRole('button', { name: '返回作品', exact: true }).click()
  await restarted.getByLabel('数图分类').getByRole('button', { name: '我的数图', exact: true }).click()
  const work = restarted.locator(`[data-artifact-id=${JSON.stringify(saved.receipt.artifactId)}]`)
  await work.locator('[data-preview-state="ready"]').waitFor()
  await work.getByRole('button', { name: '查看详情', exact: true }).click()
  await restarted.getByRole('dialog').getByRole('button', { name: '继续编辑', exact: true }).click()
  await canvas.getByRole('region', { name: '组织结构', exact: true }).waitFor()
  await restarted.getByRole('button', { name: '返回作品', exact: true }).click()
  await startGalleryCreation(restarted)
  const recommended = restarted.getByRole('complementary', { name: '会话', exact: true })
  const recommendedSession = await recommended.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation')
  assert.notEqual(recommendedSession, galleryDraft.receipt.sessionId)
  await recommended.locator(composer).first().fill(draftCases.focus.input[1])
  const recommendationPreview = recommended.getByRole('complementary', { name: '草稿预览', exact: true })
  const recommendationResponse = routeResponse(restarted, 'session-artifact-get')
  await recommended.getByRole('button', { name: '按推荐生成', exact: true }).click()
  await recommendationPreview.locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
  const recommendation = await (await recommendationResponse).json()
  assert.equal(recommendation.receipt.sessionId, recommendedSession)
  assert.ok(recommendation.doc.pages[0].blocks.some(block => block.componentId === 'chart.bar'))
  assert.ok(recommendation.doc.pages[0].blocks.every(block => block.componentId !== 'chart.funnel'))
  assert.ok(recommendation.doc.dataSources.every(source => source.rows.length === 0))
  assertPendingSources(saved.doc)
  draftEvidence('desktop', draftCases.illustration, { previewLabel: '效果示意', canvasLabel: '待绑定数据',
    original: draftSummary(galleryDraft.doc, galleryDraft.receipt), saved: draftSummary(saved.doc, saved.receipt) })
  if (capture) await capture('draft-recommendation', recommended)
  console.log('Final desktop: direct recommendation produced a recruiting backlog draft with empty business sources in its original Session.')
  console.log('Final desktop: gallery draft preserved its native chat, generated a scoped resize proposal and restored the original after undo.')
  console.log('Final desktop: work details opened independently, new chats opened directly, and the native title and transcript were restored after restart.')
  await verifyDesktopDraftMatrix(restarted, capture, recommendation)
}

async function verifyInstalledMaterials(page) {
  await openWorkbenchPanel(page)
  const nav = page.getByRole('navigation', { name: '数图分类', exact: true })
  await nav.getByRole('button', { name: '组件库', exact: true }).click()
  const catalog = page.getByRole('region', { name: '组件目录', exact: true })
  const capture = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1'
    ? (name, element) => element.screenshot({ path: join(dirname(installer), `materials-${name}.png`), scale: 'css' })
    : undefined
  const entries = [
    ['line', 'chart.line', 'reference-target', '目标线预设'],
    ['line', 'chart.line', 'reference-baseline', '基准线预设'],
    ['line', 'chart.line', 'reference-band', '参考区间预设'],
    ['line', 'chart.line', 'anomaly-points', '异常点标注'],
    ['materials', 'ui.section-heading', undefined, '分区标题'],
    ['materials', 'ui.status-marker', undefined, '状态标记'],
    ['combo', 'chart.linked-ranking-trend', undefined, '排行＋趋势'],
    ['combo', 'chart.linked-status-details', undefined, '状态分布＋明细'],
  ]
  let activeGroup
  for (const [group, id, preset, name] of entries) {
    if (activeGroup !== group) {
      if (group === 'materials') {
        await nav.getByRole('button', { name: '全部组件', exact: true }).click()
        await catalog.locator('[data-chart-facet="materials"]').click()
      } else await nav.locator(`[data-chart-group="${group}"]`).click()
      activeGroup = group
    }
    const selector = `[data-component-id="${id}"]${preset ? `[data-component-variant="${preset}"]` : ''}`
    const card = catalog.locator(selector)
    await card.getByRole('heading', { name, exact: true }).waitFor()
    await card.getByRole('button', { name: '查看详情', exact: true }).click()
    const dialog = page.getByRole('dialog')
    if (preset) await dialog.locator('[data-chart-engine] canvas').first().waitFor()
    if (id === 'ui.section-heading') await dialog.getByText('经营概览', { exact: true }).waitFor()
    if (id === 'ui.status-marker') await dialog.getByText('异常', { exact: true }).waitFor()
    if (id === 'chart.linked-ranking-trend') {
      await dialog.getByRole('combobox', { name: '排行', exact: true }).selectOption('华南')
      await dialog.getByText('华南 · 趋势', { exact: true }).waitFor()
      if (capture) await capture('ranking', dialog)
    }
    if (id === 'chart.linked-status-details') {
      await dialog.getByRole('combobox', { name: '状态分布', exact: true }).selectOption('异常')
      await dialog.getByText('异常 · 1 条', { exact: true }).waitFor()
      assert.deepEqual(await dialog.getByRole('table').locator('tbody tr td:first-child').allTextContents(), ['TK-106'])
      if (capture) await capture('status', dialog)
      await dialog.getByRole('button', { name: '添加到画布', exact: true }).click()
      const canvas = page.locator('.vw-canvas-shell')
      await canvas.getByRole('combobox', { name: '状态分布', exact: true }).selectOption('预警')
      await canvas.getByText('预警 · 2 条', { exact: true }).waitFor()
    } else await dialog.getByRole('button', { name: '关闭详情', exact: true }).click()
  }
  console.log('Installed preview: eight component cards render and both linked compositions work in the component library. The status composition also works after adding it to the canvas.')
}

async function verifyInstalledOfficialExamples(page, capture) {
  await page.getByRole('button', { name: '全部组件', exact: true }).click()
  assert.equal(await page.locator('[data-official-example]').count(), 329)
  const covered = new Set()
  await page.getByRole('button', { name: '更多图型', exact: true }).click()
  for (const group of await page.locator('[data-chart-group]').all()) {
    await group.click()
    for (const id of await page.locator('[data-official-example]').evaluateAll(cards => cards.map(card => card.dataset.officialExample))) {
      covered.add(id)
    }
  }
  for (const feature of ['materials', 'dataset', 'dataZoom']) {
    await page.getByRole('button', { name: '全部组件', exact: true }).click()
    await page.locator(`[data-chart-facet="${feature}"]`).click()
    for (const id of await page.locator('[data-official-example]').evaluateAll(cards => cards.map(card => card.dataset.officialExample))) {
      covered.add(id)
    }
  }
  assert.equal(covered.size, 329)
  await page.locator('[data-chart-group="line"]').click()
  await page.locator('[data-official-example="line-step"]').getByRole('button', { name: '查看详情' }).click()
  const documentedSample = page.getByRole('dialog', { name: '阶梯折线图', exact: true })
  await documentedSample.locator('iframe').contentFrame().locator('html[data-state="ready"]').waitFor()
  assert.equal(await documentedSample.getByText('样例特点', { exact: true }).isVisible(), false)
  await documentedSample.getByText('样例说明', { exact: true }).click()
  await documentedSample.getByText(/样例对照了三种阶梯转折位置/u).waitFor()
  await documentedSample.getByRole('button', { name: '用自己的数据', exact: true }).click()
  const target = page.getByRole('dialog', { name: '折线图', exact: true })
  await target.getByText('使用说明', { exact: true }).click()
  await target.getByText('数据绑定', { exact: true }).waitFor()
  await target.getByRole('button', { name: '关闭详情', exact: true }).click()
  await page.locator('[data-chart-group="graph"]').click()
  await page.locator('[data-chart-facet="graph"]').click()
  assert.ok(await page.locator('[data-component-id="chart.graph"]').count())
  assert.equal(await page.locator('[data-official-example]').count(), 13)
  await page.locator('[data-official-example="graph-force"]').getByRole('button', { name: '查看详情' }).click()
  const graph = page.getByRole('dialog', { name: '力引导布局', exact: true })
  await graph.getByText('内置样例数据', { exact: true }).waitFor()
  await graph.locator('iframe').contentFrame().locator('html[data-state="ready"]').waitFor()
  await graph.getByText('样例说明', { exact: true }).click()
  await graph.getByText('数据来源', { exact: true }).waitFor()
  await graph.getByText(/在同类图型中选一张可绑定组件/u).waitFor()
  assert.equal(await graph.getByRole('button', { name: '用自己的数据', exact: true }).count(), 0)
  await graph.getByRole('button', { name: '查看同类可绑定组件' }).click()
  await page.getByRole('button', { name: '可绑定数据', exact: true, pressed: true }).waitFor()
  assert.ok(await page.locator('[data-component-id="chart.graph"]').count())
  assert.equal(await page.locator('[data-official-example]').count(), 0)

  await page.getByRole('button', { name: '全部组件', exact: true }).click()
  await page.getByRole('button', { name: '内置样例', exact: true }).click()
  const search = page.getByRole('searchbox', { name: '搜索组件' })
  for (const [id, title, option] of [
    ['line-simple', '折线图'], ['line-smooth', '折线图', '平滑曲线'], ['area-stack', '折线图', '堆叠'],
    ['bar-simple', '柱状图', '纵向'], ['pie-roseType', '饼图', '南丁格尔玫瑰图'], ['scatter-simple', '散点图'],
    ['bubble-gradient', '散点图', '气泡图'], ['funnel', '漏斗图'], ['sankey-simple', '桑基图'],
  ]) {
    await search.fill(id)
    await page.locator(`[data-official-example="${id}"]`).getByRole('button', { name: '查看详情' }).click()
    const sample = page.getByRole('dialog')
    await sample.locator('iframe').contentFrame().locator('html[data-state="ready"]').waitFor()
    await sample.getByRole('button', { name: '用自己的数据', exact: true }).click()
    const component = page.getByRole('dialog', { name: title, exact: true })
    await component.locator('.vw-gallery-component-render').locator('canvas, svg').first().waitFor()
    if (option) await component.getByRole('button', { name: option, exact: true, pressed: true }).waitFor()
    await component.getByRole('button', { name: '关闭详情' }).click()
  }
  await search.fill('关键帧描边动画')
  const stroke = page.locator('[data-official-example="graphic-stroke-animation"]')
  const thumbnail = stroke.locator('img')
  await page.waitForFunction(img => img.complete && img.naturalWidth === 384, await thumbnail.elementHandle())
  await stroke.getByRole('button', { name: '查看详情' }).click()
  const strokeDetail = page.getByRole('dialog', { name: '关键帧描边动画', exact: true })
  const strokeFrame = strokeDetail.locator('iframe').contentFrame()
  await strokeFrame.locator('html[data-state="ready"]').waitFor()
  const strokeText = await strokeFrame.locator('#chart').evaluate(element =>
    window.echarts.getInstanceByDom(element).getOption().graphic[0].elements[0].style.text)
  assert.equal(strokeText, 'CHART SAMPLE')
  await strokeDetail.getByRole('button', { name: '关闭详情' }).click()

  await search.fill('scatterGL-gps')
  const gpsResponse = page.waitForResponse(response => {
    const file = new URL(response.url()).searchParams.get('file')
    return file?.startsWith('data/asset/data/gps/gps_') && response.ok()
  })
  await page.locator('[data-official-example="scatterGL-gps"]').getByRole('button', { name: '查看详情' }).click()
  const gps = page.getByRole('dialog')
  await gps.locator('iframe').contentFrame().locator('html[data-state="ready"]').waitFor()
  await gpsResponse
  await gps.getByRole('button', { name: '关闭详情' }).click()

  await page.locator('[data-chart-group="combo"]').click()
  await page.locator('[data-official-example="mix-line-bar"]').getByRole('button', { name: '查看详情' }).click()
  const combination = page.getByRole('dialog', { name: '折柱混合', exact: true })
  const frame = combination.locator('iframe').contentFrame()
  await frame.locator('html[data-state="ready"]').waitFor()
  const chart = frame.locator('#chart')
  const x = await chart.evaluate(element => window.echarts.getInstanceByDom(element).convertToPixel({ xAxisIndex: 0 }, 'Thu'))
  const bounds = await chart.boundingBox()
  await page.mouse.move(bounds.x + x, bounds.y + bounds.height / 2)
  await frame.getByText(/Temperature.*4\.5/).waitFor()
  if (capture) await capture('official-combination', combination)
  await combination.getByRole('button', { name: '添加到画布' }).click()
  await page.locator('.zx-compact iframe[data-official-example-frame="mix-line-bar"]').contentFrame()
    .locator('html[data-state="ready"]').waitFor()
  console.log('Installed preview: 329 chart samples, 13 graphs, packaged GPS data, pointer tooltip, and insertion into the canvas passed.')
}

async function verifyDesktopDraftMatrix(page, capture, recommendation, restart) {
  const pane = page.getByRole('complementary', { name: '会话', exact: true })
  const composer = pane.locator('[data-composer-input][contenteditable="true"]').first()
  const send = pane.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first()
  const preview = pane.getByRole('complementary', { name: '草稿预览', exact: true })
  const openNew = async () => {
    const current = pane.locator('[data-gallery-conversation]')
    const previous = await current.count() ? await current.first().getAttribute('data-gallery-conversation') : null
    await startGalleryCreation(page)
    await page.waitForFunction(previous => {
      const id = document.querySelector('.vw-gallery-chat [data-gallery-conversation]')?.getAttribute('data-gallery-conversation')
      return Boolean(id && id !== previous)
    }, previous, { timeout: resultTimeout })
    await composer.waitFor()
    if (!await pane.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, pane)
    return current.getAttribute('data-gallery-conversation')
  }
  const enter = async text => {
    await page.waitForFunction(() => {
      const editor = document.querySelector('.vw-gallery-chat [data-composer-input][contenteditable="true"]')
      return editor && !editor.closest('[inert]')
    }, undefined, { timeout: resultTimeout })
    await composer.fill(text)
    await send.click({ timeout: resultTimeout })
  }
  const receive = async (sessionId, trigger, previousRevision) => {
    const response = page.waitForResponse(candidate => {
      if (!new URL(candidate.url()).pathname.endsWith('/session-artifact-get')) return false
      const request = candidate.request().postDataJSON()
      return request.sessionId === sessionId && request.revisionId !== previousRevision
    }, { timeout: resultTimeout })
    await trigger()
    const result = await (await response).json()
    assert.ok(result.ok, JSON.stringify(result.error))
    await preview.and(page.locator(`[data-draft-revision="${result.receipt.revisionId}"]`))
      .locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
    assertPendingSources(result.doc)
    return result
  }

  if (historyTitlesMode) {
    const openHistory = async target => {
      const history = target.getByRole('region', { name: '历史会话', exact: true })
      const toggle = history.getByRole('button', { name: '历史会话', exact: true })
      if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
      return history
    }
    const ready = async (history, id, name) => {
      const row = history.locator(`[data-gallery-session-id="${id}"]`)
      await row.and(history.getByRole('button', { name, exact: true })).waitFor({ timeout: resultTimeout })
      return row
    }
    const first = await openNew()
    await receive(first, () => enter(attendancePrompt))
    await ready(await openHistory(page), first, testName)
    const second = await openNew()
    await receive(second, () => enter('看看每个月的销售额走势'))
    const history = await openHistory(page)
    const duplicate = await ready(history, second, `${testName} (2)`)
    assert.equal(await duplicate.locator('.vw-gallery-chat-suffix').textContent(), '(2)')
    const saved = await galleryState(page)
    assert.equal(saved.sessions.find(chat => chat.id === first)?.name, testName)
    assert.equal(saved.sessions.find(chat => chat.id === second)?.name, `${testName} (2)`)
    await (await ready(history, first, testName)).click()
    await pane.locator(`[data-gallery-conversation="${first}"]`).waitFor({ timeout: resultTimeout })
    const reopened = await restart()
    await openWorkbenchPanel(reopened)
    await waitForGalleryBinding(reopened)
    const reopenedHistory = await openHistory(reopened)
    await ready(reopenedHistory, first, testName)
    await (await ready(reopenedHistory, second, `${testName} (2)`)).click()
    await reopened.locator(`[data-gallery-conversation="${second}"]`).waitFor({ timeout: resultTimeout })
    console.log('Final desktop: duplicate automatic titles persisted as two distinct names and reopened the original sessions after restart.')
    return
  }

  if (threeTurnMode) {
    await runThreeTurnSuite({ page, pane, preview, openNew, enter, receive, questionPanel,
      answerQuestion, modelRequests, model: threeTurnModel, timeout: resultTimeout })
    return
  }

  if (usageMode) {
    const failures = []
    const observe = async (id, sessionId, text, verify, previousRevision) => {
      const base = modelRequests.length
      const started = performance.now()
      let result
      try {
        result = await receive(sessionId, () => enter(text), previousRevision)
        await preview.locator('.zx-infinite-card').first().waitFor({ timeout: resultTimeout })
        const previewMs = Math.round(performance.now() - started)
        await verify(result)
        await send.waitFor({ timeout: resultTimeout })
        const requests = modelRequests.slice(base)
        console.log(JSON.stringify({ surface: 'desktop-usage', id, result: 'pass', ms: previewMs,
          readyToContinueMs: Math.round(performance.now() - started), modelRequests: requests.map(({ firstResponseMs }) => firstResponseMs),
          afterSaveModelRequests: requests.filter(entry => entry.afterSave).length, draft: draftSummary(result.doc, result.receipt) }))
        if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1' && (id === 'spoken-sales' || id === 'rename')) {
          await preview.screenshot({ path: join(dirname(installer), `usage-${id}.png`), scale: 'css' })
        }
        return result
      } catch (error) {
        const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
        failures.push(id)
        console.log(JSON.stringify({ surface: 'desktop-usage', id, result: 'fail', ms: Math.round(performance.now() - started),
          modelRequests: modelRequests.slice(base).map(({ firstResponseMs }) => firstResponseMs), error: message,
          ...(result ? { draft: draftSummary(result.doc, result.receipt) } : {}) }))
        return undefined
      }
    }
    const attendance = await openNew()
    const first = await observe('attendance', attendance, attendancePrompt, result => {
      assert.match(result.doc.name, /出勤|考勤/u)
      assert.ok(result.doc.pages[0].blocks.some(card => card.componentId === 'chart.line'))
    })
    if (first) {
      let current = first
      const edits = [
        ['keep-one', '我只想要一个柱状图，其他都不要', async result => {
          assert.deepEqual(result.doc.pages[0].blocks.map(card => card.componentId), ['chart.bar'])
          const toolbar = preview.getByRole('toolbar', { name: '草稿视图' })
          await toolbar.getByRole('button', { name: '适应整页' }).click()
          await toolbar.getByRole('button', { name: '适应整页', pressed: true }).waitFor()
          await toolbar.getByRole('button', { name: '恢复原始大小' }).click()
          assert.equal(await toolbar.getByLabel('草稿缩放比例').textContent(), '100%')
          await toolbar.getByRole('button', { name: '适应宽度' }).click()
          assert.equal(await preview.getAttribute('data-draft-revision'), result.receipt.revisionId)
        }],
        ['append', '再加一张明细表', result => assert.deepEqual(result.doc.pages[0].blocks.map(card => card.componentId), ['chart.bar', 'ui.table'])],
        ['presentation', '把当前草稿改成浅色通栏', result => {
          assert.equal(result.doc.theme.mode, 'light')
          assert.equal(result.doc.pages[0].layout, 'rows')
          assert.deepEqual(result.doc.pages[0].blocks.map(card => card.id), current.doc.pages[0].blocks.map(card => card.id))
        }],
        ['rename', '把第一张图改名为「部门考勤率」', result => assert.equal(result.doc.pages[0].blocks[0].title, '部门考勤率')],
      ]
      for (const [id, text, verify] of edits) {
        const result = await observe(id, attendance, text, saved => {
          assert.equal(saved.receipt.artifactId, first.receipt.artifactId)
          assert.notEqual(saved.receipt.revisionId, current.receipt.revisionId)
          verify(saved)
        }, current.receipt.revisionId)
        if (result) current = result
      }
    }
    await observe('recruiting', await openNew(), draftCases.quick.input[0], result => {
      assert.equal(result.doc.pages[0].blocks[0].componentId, 'chart.funnel')
    })
    await observe('spoken-sales', await openNew(), '看看每个月的销售额走势', async result => {
      assert.match(result.doc.name, /销售/u)
      assert.equal(result.doc.pages[0].blocks[0].componentId, 'chart.line')
      const table = preview.locator('.zx-infinite-card').filter({ hasText: '各期销售额明细' })
      await table.getByText('月份', { exact: true }).waitFor({ timeout: resultTimeout })
      await table.getByText('1月', { exact: true }).waitFor({ timeout: resultTimeout })
    })
    const components = [{ id: 'chart.parallel' }, { id: 'chart.sunburst' }, { id: 'chart.pie', props: { mode: 'pie' } }]
    const selectComponents = async sessionId => page.evaluate(async ({ sessionId, components }) => {
      const result = await fetch('/api/zx-visual-workbench/gallery-creation-context', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId, components }),
      })
      return result.json()
    }, { sessionId, components })
    const travelSession = await openNew()
    assert.equal((await selectComponents(travelSession)).ok, true)
    const beforeTravelRequests = modelRequests.length
    await observe('selected-components-travel', travelSession, '我要做一个出差统计，用这几个插件', result => {
      assert.equal(result.doc.name, '出差统计')
      assert.deepEqual(result.doc.pages[0].blocks.map(card => card.componentId), components.map(component => component.id))
      assert.equal(result.doc.pages[0].blocks[2].props.mode, 'pie')
      assert.ok(result.doc.pages[0].blocks.every(card => /出差|差旅/u.test(card.title)))
    })
    assert.equal(modelRequests.length, beforeTravelRequests)
    await observe('travel-geographic-map', await openNew(), '做一个出差统计，重点看各省份出差次数', async result => {
      assert.ok(result.doc.pages[0].blocks.some(card => card.componentId === 'chart.map' && /省份/u.test(card.title)))
      await preview.locator('[data-chart-engine][aria-label="真实中国地图"] svg path[fill]:not([fill="none"])').first()
        .waitFor({ state: 'attached', timeout: resultTimeout })
      assert.equal(await preview.getByRole('button', { name: /保存.*草稿|保存新版本/u }).count(), 0)
      await preview.getByRole('button', { name: '进入画布编辑', exact: true }).waitFor({ timeout: resultTimeout })
    })
    await observe('travel-count-example', await openNew(), '做一个出差次数统计，按事由展示', async result => {
      const table = result.doc.pages[0].blocks.find(card => card.componentId === 'ui.table')
      assert.match(table?.title, /出差次数/u)
      const detail = preview.locator('.zx-infinite-card').filter({ hasText: table.title })
      await detail.getByText('出差事由', { exact: true }).waitFor({ timeout: resultTimeout })
      await detail.getByText('次数', { exact: true }).waitFor({ timeout: resultTimeout })
      assert.equal(await detail.getByText('费用（元）', { exact: true }).count(), 0)
    })
    if (usageLiveModel) {
      const interpretedSession = await openNew()
      assert.equal((await selectComponents(interpretedSession)).ok, true)
      const interpreted = await observe('semantic-travel', interpretedSession, '用刚才选的，给财务看差旅花在哪儿', result => {
        assert.match(result.doc.name, /差旅|出差|费用/u)
        assert.deepEqual(result.doc.pages[0].blocks.map(card => card.componentId), components.map(component => component.id))
      })
      if (interpreted) {
        const [first, second, third] = interpreted.doc.pages[0].blocks.map(card => card.id)
        await observe('semantic-reorder', interpretedSession, '把第二张放到最前面', result => {
          assert.equal(result.receipt.artifactId, interpreted.receipt.artifactId)
          assert.deepEqual(result.doc.pages[0].blocks.map(card => card.id), [second, first, third])
        }, interpreted.receipt.revisionId)
      }
    }
    const scopeSession = await openNew()
    await enter('生成一个系统架构图')
    await pane.getByText(/系统架构、部署拓扑和 UML 等开发图请使用独立的技术制图工具/u).first().waitFor({ timeout: resultTimeout })
    assert.equal(await preview.count(), 0)
    await observe('business-after-development-diagram', scopeSession, '做一个出差次数统计，按事由展示', result => {
      assert.match(result.doc.name, /出差/u)
      assert.ok(result.doc.pages[0].blocks.some(card => card.componentId === 'ui.table'))
    })
    const relationSessions = [
      ['org-tree', '给运营中心画一张组织架构图，包含客服组和渠道组', 'process.org-tree', '客服组', 'svg path[fill="none"]'],
      ['project-dependency', '做一张门店开业项目的任务依赖图，先完成选址再装修，最后验收', 'process.dependency-graph', '装修', 'svg path[marker-end]'],
      ['supplier-flow', '用一张业务流程图说明供应商入驻。环节叫「资料提交」「合规复核」「建档启用」；提交后复核，复核完成才建档，只保留流程图。',
        'process.flow-chart', '合规复核', 'svg path[marker-end]'],
      ['approval-flow', '用流程图画出提交申请、主管审批和财务报销的先后顺序', 'process.flow-chart', '主管审批', 'svg path[marker-end]'],
    ]
    for (const [id, prompt, componentId, label, edge] of relationSessions) {
      const relationshipSession = await openNew()
      const requestsBefore = modelRequests.length
      const relationship = await observe(id, relationshipSession, prompt, async result => {
        assert.equal(result.doc.pages[0].blocks[0].componentId, componentId)
        await preview.locator('[data-preview-review]:not([data-preview-review="checking"])').waitFor({ timeout: resultTimeout })
        const stage = preview.locator('.vw-gallery-preview-stage')
        await stage.locator('svg text').filter({ hasText: label }).first().waitFor({ timeout: resultTimeout })
        assert.ok(await stage.locator(edge).count() >= 2, 'Business nodes remain connected in the settled preview')
      })
      if (relationship && id === 'approval-flow') {
        const note = '审批结束后，由财务在两个工作日内处理。'
        await observe('append-explicit-note', relationshipSession,
          '保留当前流程图，再加一个文字框，标题叫处理口径，写「审批结束后，由财务在两个工作日内处理。」', async result => {
            assert.equal(result.receipt.artifactId, relationship.receipt.artifactId)
            assert.deepEqual(result.doc.pages[0].blocks[0], relationship.doc.pages[0].blocks[0])
            assert.equal(result.doc.pages[0].blocks[1].props.text, note)
            const stage = preview.locator('.vw-gallery-preview-stage')
            await stage.getByText(note, { exact: true }).waitFor({ timeout: resultTimeout })
            assert.ok(await stage.locator(edge).count() >= 2)
          }, relationship.receipt.revisionId)
      }
      assert.equal(modelRequests.length, requestsBefore, 'Explicit nodes, edges and text should use the local draft operation')
    }
    assert.deepEqual(failures, [])
    return
  }

  if (resizeMode) {
    const sessionId = await openNew()
    const original = await receive(sessionId, () => enter(resizePrompt))
    const cards = original.doc.pages[0].blocks
    assert.deepEqual(cards.map(block => [block.componentId, block.w, block.h]),
      [['ui.icon', 3, 4], ['ui.select', 8, 5], ['ui.pivot-table', 12, 12]])
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await preview.screenshot({ path: join(dirname(installer), 'component-size-draft.png'), scale: 'css' })
    }
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
    const canvas = page.locator('.vw-workspace-canvas')
    await canvas.getByRole('region', { name: '无限画布', exact: true }).waitFor()
    await setChatVisible(page, false)
    await canvas.getByRole('button', { name: '适应画布', exact: true }).click()
    const cardOnCanvas = id => canvas.locator(`[data-canvas-block=${JSON.stringify(id)}]`)
    const readSize = id => cardOnCanvas(id).evaluate(node => [parseFloat(node.style.width), parseFloat(node.style.height)])
    const drag = async (id, dx, dy) => {
      const handle = cardOnCanvas(id).locator('[data-canvas-resize="se"]')
      const { x, y, width, height } = await handle.boundingBox()
      await page.mouse.move(x + width / 2, y + height / 2)
      await page.mouse.down()
      await page.mouse.move(x + width / 2 + dx, y + height / 2 + dy, { steps: 7 })
      await page.mouse.up()
    }
    const [icon, filter, table] = cards
    await drag(icon.id, 220, 180)
    assert.deepEqual(await readSize(icon.id), [262, 132])
    const iconHandle = cardOnCanvas(icon.id).locator('[data-canvas-resize="se"]')
    await iconHandle.press('ArrowRight')
    await iconHandle.press('ArrowDown')
    assert.deepEqual(await readSize(icon.id), [262, 132])
    await drag(icon.id, -140, -90)
    assert.deepEqual(await readSize(icon.id), [172, 97])
    await drag(table.id, -420, -260)
    assert.deepEqual(await readSize(table.id), [802, 342])
    assert.deepEqual(await readSize(filter.id), [712, 167])
    const written = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/session-artifact-save'))
    const saving = routeResponse(page, 'session-artifact-save')
    await page.getByRole('button', { name: '保存新版本', exact: true }).click()
    assert.deepEqual((await written).postDataJSON().doc.pages[0].blocks.map(({ width, height }) => [width, height]),
      [[172, 97], [undefined, undefined], [802, 342]])
    const saved = await (await saving).json()
    assert.ok(saved.ok)
    assert.notEqual(saved.receipt.revisionId, original.receipt.revisionId)
    assert.equal(saved.receipt.artifactId, original.receipt.artifactId)
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await canvas.getByRole('region', { name: '无限画布', exact: true }).screenshot({ path: join(dirname(installer), 'component-size-canvas.png'), scale: 'css' })
    }
    console.log('Final desktop: compact components stayed within their size ceilings, the pivot table stopped at its readable minimum, and the same work saved the new sizes.')
    await page.getByRole('button', { name: '返回作品', exact: true }).click()
    await page.getByLabel('数图分类').getByRole('button', { name: '我的数图', exact: true }).click()
    const work = page.locator(`[data-artifact-id=${JSON.stringify(saved.receipt.artifactId)}]`)
    await work.getByRole('button', { name: '查看详情', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '继续编辑', exact: true }).click()
    assert.deepEqual(await readSize(icon.id), [172, 97])
    assert.deepEqual(await readSize(table.id), [802, 342])
    await page.getByRole('button', { name: '返回作品', exact: true }).click()
    const largeIcon = await receive(await openNew(), () => enter(largeIconPrompt))
    const configured = largeIcon.doc.pages[0].blocks.find(block => block.componentId === 'ui.icon')
    assert.ok(configured)
    assert.equal(configured.props.size, 96)
    assert.equal(configured.props.boxed, true)
    assert.ok(configured.h >= 7)
    const glyph = preview.getByRole('img', { name: 'user', exact: true })
    const glyphFits = await glyph.evaluate(node => {
      const glyph = node.getBoundingClientRect()
      const body = node.closest('.zx-panel-body').getBoundingClientRect()
      return glyph.height > 0 && glyph.top >= body.top && glyph.bottom <= body.bottom
    })
    assert.ok(glyphFits)
    console.log('Final desktop: saved sizes survived reopening, and the configured large boxed icon had enough space in the draft preview.')
    return
  }

  if (draftSaveMode) {
    const sessionId = await openNew()
    const before = await receive(sessionId, () => enter(draftCases.components.input[1]))
    const originalBar = before.doc.pages[0].blocks.find(block => block.componentId === 'chart.bar')
    assert.ok(originalBar)
    assert.ok(before.doc.pages[0].blocks.length > 1)
    const prompt = '我只要一个柱图'
    const completion = pane.getByText('草稿修改已保存，可以在左侧审阅。', { exact: true })
    const failure = pane.getByRole('alert').filter({ hasText: '数图存档暂时繁忙，请稍后重试。' })
    const key = value => createHash('sha256').update(value).digest('hex')
    const storage = join(acceptanceProfile, 'local-data/profile/zx-visual-workbench')
    const index = join(storage, 'session-artifacts-v1', key(sessionId), key(before.receipt.artifactId), 'index.json')
    const currentRevision = async () => JSON.parse(await readFile(index, 'utf8')).head
    await assert.rejects(readFile(join(storage, 'session-workbench.sqlite')), { code: 'ENOENT' })
    assert.equal(await currentRevision(), before.receipt.revisionId)
    await writeFile(index + '.lock', String(process.pid) + '\n', { flag: 'wx' })
    try {
      await enter(prompt)
      assert.equal(await completion.count(), 0)
      await failure.waitFor({ timeout: resultTimeout })
      assert.equal(await completion.count(), 0)
      assert.equal(await preview.getAttribute('data-draft-revision'), before.receipt.revisionId)
      assert.equal(await currentRevision(), before.receipt.revisionId)
    } finally {
      await rm(index + '.lock')
    }
    await page.reload()
    await openWorkbenchPanel(page)
    await waitForGalleryBinding(page)
    const history = page.getByRole('region', { name: '历史会话', exact: true })
    const toggleHistory = history.getByRole('button', { name: '历史会话', exact: true })
    if (await toggleHistory.getAttribute('aria-expanded') !== 'true') await toggleHistory.click()
    await history.locator(`[data-gallery-session-id="${sessionId}"]`).click()
    await preview.and(page.locator(`[data-draft-revision="${before.receipt.revisionId}"]`)).locator('[data-preview-state="ready"]').waitFor()
    await pane.getByText(prompt, { exact: true }).first().waitFor({ timeout: resultTimeout })
    if (!await pane.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, pane)
    const saved = await receive(sessionId, () => enter('重新生成'), before.receipt.revisionId)
    assert.equal(saved.receipt.artifactId, before.receipt.artifactId)
    assert.deepEqual(saved.doc.pages[0].blocks, [{ ...originalBar, x: 0, y: 0, w: 12 }])
    await completion.waitFor({ timeout: resultTimeout })
    assert.equal(await preview.locator('.zx-infinite-card').count(), 1)
    for (const sidebarOpen of [true, false]) {
      const boundaries = await preview.evaluate(node => {
        const main = node.closest('.vw-gallery-main').getBoundingClientRect()
        const draft = node.getBoundingClientRect()
        const chat = node.nextElementSibling.getBoundingClientRect()
        return [Math.abs(draft.left - main.left), Math.abs(draft.right - chat.left), Math.abs(draft.bottom - main.bottom)]
      })
      assert.ok(boundaries.every(gap => gap <= 1), `Draft has a gutter with sidebar open=${sidebarOpen}: ${boundaries}`)
      await page.getByRole('button', { name: sidebarOpen ? '收起侧栏' : '展开侧栏', exact: true }).click()
    }
    console.log('Final desktop: the draft filled the workbench area left of the conversation with the sidebar expanded and collapsed.')
    console.log('Final desktop: 我只要一个柱图 targeted the current draft. After a save failure, reopening the session and sending 重新生成 kept the existing bar in a new version of the same work.')
    const palettes = []
    for (const colorScheme of ['light', 'dark', 'light']) {
      await page.emulateMedia({ colorScheme })
      await page.locator(`.vw-gallery-shell[data-preview-theme="${colorScheme}"]`).waitFor({ timeout: resultTimeout })
      const palette = await preview.locator('.vw-gallery-preview-stage > .zx-compact').evaluate(node => {
        const style = getComputedStyle(node)
        return { mode: style.colorScheme, background: style.backgroundColor, ink: style.color }
      })
      assert.equal(palette.mode, colorScheme)
      assert.equal(await preview.getAttribute('data-draft-revision'), saved.receipt.revisionId)
      if (palettes.length < 2 && process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
        await preview.screenshot({ path: join(dirname(installer), `draft-preview-${colorScheme}.png`), scale: 'css' })
      }
      palettes.push(palette)
    }
    assert.notEqual(palettes[0].background, palettes[1].background)
    assert.notEqual(palettes[0].ink, palettes[1].ink)
    assert.deepEqual(palettes[0], palettes[2])
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
    const canvasTheme = page.locator('.vw-workspace-canvas > .zx-compact')
    await canvasTheme.waitFor({ timeout: resultTimeout })
    assert.equal(await canvasTheme.evaluate(node => getComputedStyle(node).colorScheme), saved.doc.theme.mode)
    console.log('Final desktop: the draft chart and background followed light, dark, and light again. The canvas opened with the saved work theme.')
    await page.getByRole('button', { name: '返回作品', exact: true }).click()
    const replacementSession = await openNew()
    const previous = await receive(replacementSession, () => enter(attritionFixture))
    const originalCard = previous.doc.pages[0].blocks.find(block => block.title === '各部门离职率对比')
    assert.equal(originalCard?.componentId, 'chart.bar')
    const switched = await receive(replacementSession, () => enter('把「各部门离职率对比」换成饼图'), previous.receipt.revisionId)
    assert.equal(switched.receipt.artifactId, previous.receipt.artifactId)
    const pie = switched.doc.pages[0].blocks.find(block => block.id === originalCard.id)
    assert.equal(pie?.componentId, 'chart.pie')
    assert.equal(pie.props.mode, 'pie')
    assert.deepEqual(switched.doc.pages[0].blocks.filter(block => block.id !== pie.id),
      previous.doc.pages[0].blocks.filter(block => block.id !== pie.id))
    await preview.getByText(/各组比率有各自的分母/u).waitFor()
    const departmentSlice = preview.locator('svg path').filter({ has: page.locator('title', { hasText: '研发部 · 7.2' }) })
    await departmentSlice.first().waitFor()
    await completion.waitFor({ timeout: resultTimeout })
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await preview.screenshot({ path: join(dirname(installer), 'attrition-pie-preview.png'), scale: 'css' })
    }
    console.log('Final desktop: the exact replacement kept the card ID, saved a standard pie in the same work, and rendered labeled department examples without binding data.')
    await enter('换成环形图')
    const chooseCard = questionPanel(page)
    await chooseCard.getByRole('radio', { name: /第 2 张.*月度离职趋势/u }).waitFor({ timeout: resultTimeout })
    assert.equal(await preview.getAttribute('data-draft-revision'), switched.receipt.revisionId)
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await chooseCard.screenshot({ path: join(dirname(installer), 'draft-card-choices.png'), scale: 'css' })
    }
    const choiceResult = await receive(replacementSession, () => answerQuestion(page, /第 2 张.*月度离职趋势/u), switched.receipt.revisionId)
    assert.equal(choiceResult.receipt.artifactId, switched.receipt.artifactId)
    assert.deepEqual(choiceResult.doc.pages[0].blocks[0], switched.doc.pages[0].blocks[0])
    assert.equal(choiceResult.doc.pages[0].blocks[1].componentId, 'chart.pie')
    assert.equal(choiceResult.doc.pages[0].blocks[1].props.mode, 'donut')
    await enter('删除卡片')
    await questionPanel(page).getByRole('button', { name: '跳过', exact: true }).click({ timeout: resultTimeout })
    await pane.getByText('已跳过本轮草稿操作。', { exact: true }).waitFor({ timeout: resultTimeout })
    assert.equal(await preview.getAttribute('data-draft-revision'), choiceResult.receipt.revisionId)

    const replacements = [
      ['折线图', 'chart.line', {}, 'canvas'],
      ['散点图', 'chart.scatter', {}, 'svg path[fill]'],
      ['热力图（矩阵热力图）', 'chart.heatmap', { mode: 'matrix' }, 'svg path[fill]'],
      ['Box plot', 'chart.boxplot', {}, 'svg path[fill]'],
      ['树图（纵向）', 'chart.tree', { orientation: 'vertical' }, 'svg path[fill]'],
      ['桑基图', 'chart.sankey', {}, 'svg path[fill]'],
      ['真实中国地图', 'chart.map', {}, 'svg path[fill]'],
      ['横向柱状图', 'chart.bar', { orientation: 'horizontal' }, 'svg path[fill]:not([fill="none"])'],
    ]
    let current = choiceResult
    for (const [name, type, props, mark] of replacements) {
      const changed = await receive(replacementSession,
        () => enter(`把「各部门离职率对比」改成${name}`), current.receipt.revisionId)
      const [card, sibling] = changed.doc.pages[0].blocks
      assert.equal(changed.receipt.artifactId, current.receipt.artifactId, name)
      assert.equal(card.id, originalCard.id, name)
      assert.equal(card.componentId, type, name)
      for (const [key, value] of Object.entries(props)) assert.deepEqual(card.props[key], value, `${name}: ${key}`)
      assert.deepEqual(sibling, choiceResult.doc.pages[0].blocks[1], name)
      const visual = preview.locator('.zx-infinite-card').filter({ hasText: originalCard.title }).locator('[data-chart-engine="echarts"]')
      await visual.first().waitFor({ timeout: resultTimeout })
      await visual.locator(mark).first().waitFor({ state: 'attached', timeout: resultTimeout })
      current = changed
      console.log(`Final desktop: ${name} saved and rendered a data mark.`)
    }

    const guided = await openNew()
    await enter('帮我做一张图')
    await questionPanel(page).getByRole('radio', { name: '不同对象的对比排名' }).waitFor({ timeout: resultTimeout })
    const created = await receive(guided, () => answerQuestion(page, '不同对象的对比排名'))
    assert.ok(created.doc.pages[0].blocks.some(block => block.componentId === 'chart.bar'))
    console.log('Final desktop: native clickable choices resolved the exact card or first draft focus, and skipping an edit kept the saved revision.')

    const metricSession = await openNew()
    await enter('对比各部门离职情况，使用浅色主题')
    const metricOptions = questionPanel(page)
    await metricOptions.getByRole('radio', { name: '离职人数', exact: true }).waitFor({ timeout: resultTimeout })
    await metricOptions.getByRole('radio', { name: '离职率', exact: true }).waitFor({ timeout: resultTimeout })
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await metricOptions.screenshot({ path: join(dirname(installer), 'attrition-metric-choices.png'), scale: 'css' })
    }
    const compared = await receive(metricSession, () => answerQuestion(page, '两者都看'))
    assert.equal(compared.doc.theme.mode, 'light')
    assert.deepEqual(compared.doc.pages[0].blocks.map(block => block.title), ['各部门离职人数对比', '各部门离职率对比'])
    await enter('把它竖过来，其他别动')
    const orientations = questionPanel(page)
    await orientations.getByRole('radio', { name: /第 2 张.*各部门离职率对比/u }).waitFor({ timeout: resultTimeout })
    assert.equal(await preview.getAttribute('data-draft-revision'), compared.receipt.revisionId)
    const vertical = await receive(metricSession, () => answerQuestion(page, /第 2 张.*各部门离职率对比/u), compared.receipt.revisionId)
    assert.equal(vertical.receipt.artifactId, compared.receipt.artifactId)
    const [count, rate] = compared.doc.pages[0].blocks
    assert.deepEqual(vertical.doc.pages[0].blocks, [count, { ...rate, props: { ...rate.props, orientation: 'vertical' } }])
    const correction = await receive(metricSession, () => enter('不对，换成折线图'), vertical.receipt.revisionId)
    const [correctedCount, correctedRate] = correction.doc.pages[0].blocks
    assert.equal(correction.receipt.artifactId, compared.receipt.artifactId)
    assert.deepEqual(correctedCount, count)
    assert.equal(correctedRate.id, rate.id)
    assert.equal(correctedRate.componentId, 'chart.line')
    console.log('Final desktop: metric choice, spoken orientation and follow-up correction saved the intended cards.')

    const exactSession = await openNew()
    const exactBefore = await receive(exactSession, () => enter(draftCases.components.input[1]))
    const exactBar = exactBefore.doc.pages[0].blocks.find(block => block.componentId === 'chart.bar')
    assert.ok(exactBar && exactBefore.doc.pages[0].blocks.length > 1)
    const exactSaved = await receive(exactSession, () => enter('我只想要一个柱状图，其他都不要'), exactBefore.receipt.revisionId)
    assert.equal(exactSaved.receipt.artifactId, exactBefore.receipt.artifactId)
    assert.deepEqual(exactSaved.doc.pages[0].blocks, [{ ...exactBar, x: 0, y: 0, w: 12 }])
    await completion.waitFor({ timeout: resultTimeout })
    console.log('Final desktop: the exact original request saved only the existing bar chart with its original configuration.')
    return
  }

  const directSession = await openNew()
  await composer.fill(draftCases.quick.input[0])
  const improvePrompt = pane.getByRole('button', { name: '优化提示词', exact: true })
  await improvePrompt.click()
  const refinement = page.getByRole('dialog', { name: '优化提示词' })
  await refinement.getByText(draftCases.quick.input[0], { exact: true }).waitFor()
  await refinement.getByText('AI 构图建议', { exact: true }).waitFor({ timeout: resultTimeout })
  assert.equal(await refinement.getByRole('textbox', { name: /推荐方案/u }).inputValue(), refinedSuggestion)
  await refinement.getByRole('button', { name: '取消', exact: true }).click()
  assert.equal(await composer.textContent(), draftCases.quick.input[0])
  const direct = await receive(directSession, () => enter(draftCases.quick.input[0]))
  await composer.fill('把当前草稿改成浅色通栏')
  await improvePrompt.click()
  await refinement.getByText('把当前草稿改成浅色通栏', { exact: true }).waitFor()
  await refinement.getByRole('button', { name: '取消', exact: true }).click()
  assert.equal(await composer.textContent(), '把当前草稿改成浅色通栏')
  const attendanceSession = await openNew()
  const attendance = await receive(attendanceSession, () => enter(attendancePrompt))
  assert.match(attendance.doc.name, /员工(?:出勤|考勤)/u)
  assert.ok(attendance.doc.pages[0].blocks.length >= 3)
  for (const block of attendance.doc.pages[0].blocks) {
    assert.ok(block.title && !['折线图', '环形图', '表格', '数据表格'].includes(block.title), block.componentId)
    await preview.getByText(block.title, { exact: true }).first().waitFor({ timeout: resultTimeout })
  }
  const attendanceChat = pane.locator('.vw-gallery-draft-chat')
  assert.ok((await preview.boundingBox()).x < (await attendanceChat.boundingBox()).x)
  if (capture) await capture('attendance-first-draft', pane)
  console.log('Final desktop: the original attendance request produced one titled draft immediately with three purpose-specific cards and the native conversation on the right.')
  const quickSession = await openNew()
  await composer.fill('这些是稍后要发送的独立要求')
  const quick = await receive(quickSession, () => pane.getByRole('button', { name: '现状概览', exact: true }).click())
  assert.equal(await composer.textContent(), '这些是稍后要发送的独立要求')
  draftEvidence('desktop', draftCases.quick, { turns: [1, 1], refinedSuggestion, unsentTextRetained: true,
    direct: draftSummary(direct.doc, direct.receipt), quick: draftSummary(quick.doc, quick.receipt) })
  const conversionSession = await openNew()
  const conversion = await receive(conversionSession, () => enter(draftCases.focus.input[0]))
  assert.equal(conversion.doc.pages[0].blocks[0].componentId, 'chart.funnel')
  const ranking = recommendation.doc.pages[0].blocks.find(block => block.componentId === 'chart.bar')
  assert.equal(ranking.props.orientation, 'horizontal')
  draftEvidence('desktop', draftCases.focus, { conversion: draftSummary(conversion.doc, conversion.receipt),
    backlog: draftSummary(recommendation.doc, recommendation.receipt) })

  const clarifySession = await openNew()
  await enter(draftCases.clarify.input[0])
  await pane.getByText(draftCases.clarify.questions[0], { exact: true }).first().waitFor({ timeout: resultTimeout })
  assert.equal(await preview.count(), 0)
  const clarified = await receive(clarifySession, () => answerQuestion(page, '不同对象的对比排名'))
  assert.ok(clarified.doc.pages[0].blocks.some(block => block.componentId === 'chart.bar'))
  draftEvidence('desktop', draftCases.clarify, { turns: 1, selectedOption: '不同对象的对比排名',
    confirmed: draftSummary(clarified.doc, clarified.receipt), recommended: draftSummary(recommendation.doc, recommendation.receipt) })

  const texts = []
  for (const prompt of draftCases.textOnly.input) {
    await openNew()
    await enter(prompt)
    const answer = galleryScenarios.find(scenario => scenario.prompt === prompt).answer
    await pane.getByText(answer, { exact: true }).first().waitFor({ timeout: resultTimeout })
    await send.waitFor({ timeout: resultTimeout })
    assert.equal(await preview.count(), 0)
    texts.push(answer)
  }
  draftEvidence('desktop', draftCases.textOnly, { turns: [1, 1], texts, savedDrafts: 0 })

  const singleSession = await openNew()
  const single = await receive(singleSession, () => enter(draftCases.components.input[0]))
  assert.deepEqual(single.doc.pages[0].blocks.map(({ componentId, props }) => [componentId, props.orientation]),
    [['chart.bar', 'horizontal']])
  const multiSession = await openNew()
  const multi = await receive(multiSession, () => enter(draftCases.components.input[1]))
  assert.deepEqual(multi.doc.pages[0].blocks.map(block => block.componentId), ['chart.bar', 'chart.line', 'ui.table'])
  assert.equal(multi.doc.pages[0].blocks[0].props.orientation, 'horizontal')

  const denseSession = await openNew()
  const dense = await receive(denseSession, () => enter(draftCases.dense.input[0]))
  assertDraftLayout(dense.doc)
  assert.deepEqual(dense.doc.pages[0].blocks.map(block => block.w), [12, 12])
  const title = dense.doc.pages[0].blocks[0].title
  const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))
  const renderChecks = []
  try {
    for (const [size, dimensions] of [['regular', viewport], ['narrow', { width: 748, height: 860 }]]) {
      await page.setViewportSize(dimensions)
      for (const theme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: theme })
        await preview.getByText(title, { exact: true }).waitFor()
        await preview.getByText('待办交叉表', { exact: true }).waitFor()
        const screenshot = 'matrix-dense-' + size + '-' + theme
        if (capture) await capture(screenshot, preview)
        renderChecks.push({ size, ...dimensions, theme, ...(capture ? { screenshot } : {}) })
      }
    }
  } finally {
    await page.setViewportSize(viewport)
  }
  draftEvidence('desktop', draftCases.dense, { renderChecks,
    result: draftSummary(dense.doc, dense.receipt) })

  const failedSession = await openNew()
  const recovered = await receive(failedSession, () => enter(draftCases.recover.input[0]))
  assert.ok(recovered.doc.pages[0].blocks.some(block => block.componentId === 'process.gantt'))
  assert.ok(recovered.doc.pages[0].blocks.every(block => block.componentId !== draftCases.recover.invalidComponent))
  const stopGeneration = pane.getByRole('button', { name: '停止生成', exact: true })
  await stopGeneration.waitFor({ state: 'hidden', timeout: resultTimeout })
  await enter(cancellationPrompt)
  await pane.getByText('正在准备草稿', { exact: true }).waitFor({ timeout: resultTimeout })
  await stopGeneration.click()
  await pane.getByText('已取消生成草稿', { exact: true }).waitFor({ timeout: resultTimeout })
  assert.equal(await preview.getAttribute('data-draft-revision'), recovered.receipt.revisionId)
  const retry = pane.getByRole('status').filter({ hasText: '已取消生成草稿' }).getByRole('button', { name: '重试', exact: true })
  const retried = await receive(failedSession, () => retry.click(), recovered.receipt.revisionId)
  assert.equal(retried.doc.name, '项目排期复核')
  assert.deepEqual(retried.doc.pages, recovered.doc.pages)
  const nextSession = await openNew()
  assert.notEqual(nextSession, failedSession)
  assert.equal(await preview.count(), 0)
  const history = page.getByRole('region', { name: '历史会话', exact: true })
  const toggle = history.getByRole('button', { name: '历史会话', exact: true })
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
  await history.locator(`[data-gallery-session-id="${failedSession}"]`).click()
  await preview.and(page.locator(`[data-draft-revision="${retried.receipt.revisionId}"]`))
    .locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
  draftEvidence('desktop', draftCases.recover, { invalidComponent: draftCases.recover.invalidComponent,
    fallback: draftSummary(recovered.doc, recovered.receipt), cancellationPrompt, retainedRevision: recovered.receipt.revisionId,
    retriedRevision: retried.receipt.revisionId, originalSession: failedSession, switchedSession: nextSession })

  await startGalleryCreation(page, '从模板创建')
  await page.getByRole('button', { name: '会议汇报', exact: true }).click()
  const meeting = page.locator('.vw-gallery-card').filter({ has: page.getByRole('heading', { name: /会议/u }) }).first()
  await meeting.getByRole('button', { name: '使用模板', exact: true }).click()
  await composer.waitFor()
  if (!await pane.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, pane)
  const templateId = await pane.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation')
  assert.ok(templateId)
  const templateDraft = await receive(templateId, () => enter(draftCases.components.input[2]))
  assert.ok(templateDraft.doc.pages.length > 1)
  draftEvidence('desktop', draftCases.components, { single: draftSummary(single.doc, single.receipt),
    multi: draftSummary(multi.doc, multi.receipt), template: draftSummary(templateDraft.doc, templateDraft.receipt) })
  const secondPage = templateDraft.doc.pages[1]
  const pagePicker = preview.getByRole('combobox', { name: '预览页面' })
  await pagePicker.selectOption(secondPage.id)
  const newest = await receive(templateId, () => enter(draftCases.theme.input[0]), templateDraft.receipt.revisionId)
  assert.equal(newest.doc.theme.mode, 'dark')
  assert.deepEqual(newest.doc.pages, templateDraft.doc.pages)
  await preview.getByRole('button', { name: '收起草稿预览', exact: true }).click()
  const previous = pane.locator('.vw-result-card').filter({ hasText: templateDraft.receipt.title }).first()
  const previousButton = previous.getByRole('button', { name: '查看草稿', exact: true })
  await revealResultButton(page, previous, previousButton)
  await previousButton.click()
  await preview.and(page.locator(`[data-draft-revision="${templateDraft.receipt.revisionId}"]`))
    .locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
  await pagePicker.selectOption(secondPage.id)
  await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
  await page.getByRole('button', { name: secondPage.name, exact: true, pressed: true }).waitFor({ timeout: resultTimeout })
  await page.locator(`.vw-chat-overlay [data-gallery-conversation="${templateId}"]`).waitFor({ timeout: resultTimeout })
  draftEvidence('desktop', draftCases.history, { previousRevision: templateDraft.receipt.revisionId, latestRevision: newest.receipt.revisionId,
    canvasPage: secondPage.id, canvasPageName: secondPage.name, sessionId: templateId, pages: newest.doc.pages.length })
}

function routeResponse(page, route) {
  return page.waitForResponse(response => new URL(response.url()).pathname === `/api/zx-visual-workbench/${route}`, { timeout: 14000 })
}

function chatControl(page) {
  return page.getByRole('button', { name: /^(AI 对话|AI chat)$/iu })
}

function libraryControl(page) {
  const library = page.getByRole('region', { name: /^(组件库|Component library)$/iu })
  return {
    dock: page.locator('.vw-library-dock'), library,
    expand: page.getByRole('button', { name: /^(展开组件库|Expand component library)$/iu }),
    collapse: library.getByRole('button', { name: /^(收起组件库|Collapse component library)$/iu }),
  }
}

async function settleScreen(page, overlay) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  if (overlay) await overlay.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished.catch(() => {}))))
}

async function setChatVisible(page, visible) {
  const chat = chatControl(page)
  if ((await chat.getAttribute('aria-pressed') === 'true') !== visible) await chat.click()
  await page.locator(`.vw-workspace-stage[data-chat-open="${visible}"]`).waitFor()
  const overlay = page.locator('.vw-chat-overlay')
  if (visible) {
    await overlay.waitFor()
    await settleScreen(page, overlay)
    assert.equal(await overlay.getAttribute('aria-hidden'), 'false')
  } else if (await overlay.count() > 0) {
    await overlay.waitFor({ state: 'hidden' })
    assert.equal(await overlay.getAttribute('aria-hidden'), 'true')
  }
  return overlay
}

async function openProjectChat(page, previousBinding) {
  await setChatVisible(page, true)
  const conversation = page.locator('.vw-project-conversation')
  const button = page.getByRole('button', { name: /^(开启数图对话|Start project chat)$/iu })
  let state
  if (previousBinding) {
    if (await button.isVisible()) await button.click()
    await conversation.locator('[data-composer-input][contenteditable="true"]').waitFor({ timeout: 16000 })
    state = await page.evaluate(async projectId => {
      const response = await fetch('api/zx-visual-workbench/project-conversation-open', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId }),
      })
      return response.json()
    }, previousBinding.projectId)
  } else {
    const answer = routeResponse(page, 'project-conversation-open')
    await button.click({ timeout: 10000 })
    state = await (await answer).json()
  }
  assert.equal(state.ok, true, JSON.stringify(state.error))
  await conversation.locator('[data-composer-input][contenteditable="true"]').waitFor({ timeout: 16000 })
  assert.equal(await conversation.getAttribute('data-project-conversation'), state.binding.projectId)
  assert.equal(await conversation.locator('[data-conversation-session]').first().getAttribute('data-conversation-session'), state.binding.sessionId)
  return { conversation, binding: state.binding }
}

async function assertWorkspaceGeometry(page, canvas, libraryPreference) {
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  const { dock, library, expand, collapse } = libraryControl(page)
  if (libraryPreference === 'collapsed') await expand.click()
  await library.waitFor()
  assert.equal(await chatControl(page).getAttribute('aria-pressed'), 'false', 'The canvas opens with AI chat closed')
  const sizes = [[{ width: 1160, height: 760 }, true], [{ width: 520, height: 680 }, false]]
  for (const [size, isDocked] of sizes) {
    await page.setViewportSize(size)
    await settleScreen(page)
    if (!await library.isVisible()) await expand.click()
    await library.waitFor()
    await settleScreen(page, library)
    const expandedCanvas = await canvas.boundingBox()
    const libraryRect = await library.boundingBox()
    const shellRect = await page.locator('.vw-canvas-shell').boundingBox()
    assert.ok(expandedCanvas)
    assert.ok(libraryRect && shellRect && libraryRect.x - shellRect.x <= 16 && libraryRect.x >= shellRect.x
      && libraryRect.width <= 266, 'The component library stays compact at the left edge of the workbench')
    await library.getByRole('searchbox').fill('chart.bar')
    await library.locator('.vw-library-preview svg').first().waitFor({ timeout: 6000 })
    await collapse.click()
    await library.waitFor({ state: 'hidden' })
    await expand.waitFor()
    await settleScreen(page)
    const before = await canvas.boundingBox()
    const rail = await dock.boundingBox()
    assert.ok(before && rail && Math.abs(rail.width - 30) <= 1, 'Folding the component library leaves its compact rail')
    if (isDocked) {
      assert.ok(Math.abs(before.width - expandedCanvas.width - 234) <= 1, 'Folding the dock returns its width to the canvas')
      assert.ok(libraryRect.x + libraryRect.width <= expandedCanvas.x + 1, 'The dock and canvas do not cover one another')
    } else {
      assert.deepEqual(expandedCanvas, before, 'At narrow width the library overlays the canvas')
      assert.ok(libraryRect.x + libraryRect.width > expandedCanvas.x, 'The narrow library reaches into the canvas area')
    }
    const chat = await setChatVisible(page, true)
    const chatRect = await chat.boundingBox()
    assert.ok(chatRect && chatRect.x >= before.x && Math.abs(chatRect.x + chatRect.width - before.x - before.width) <= 16,
      'The AI pane belongs on the right edge of the workbench')
    assert.deepEqual(await canvas.boundingBox(), before, 'The AI pane must not reposition or resize the canvas')
    await setChatVisible(page, false)
    assert.equal(await chat.getAttribute('aria-hidden'), 'true')
  }
  await page.setViewportSize(viewport)
  await expand.click()
  await settleScreen(page)
}

async function restoreLibraryPreference(page) {
  if (originalLibraryPreference === undefined) return
  await page.evaluate(value => {
    const key = 'zx-visual-workbench:library'
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  }, originalLibraryPreference)
}

async function verifyProjectConversation(page, proxyPort) {
  const header = await openWorkbench(page)
  const preferences = await page.evaluate(() => ({
    lastProject: localStorage.getItem('zx-visual-workbench:last-project'),
    layout: localStorage.getItem('zx-visual-workbench:layout'),
    library: localStorage.getItem('zx-visual-workbench:library'),
  }))
  originalLibraryPreference = preferences.library
  preferenceTab = page
  await header.getByRole('button', { name: /^(项目管理|Projects)$/iu }).click()
  await page.getByRole('button', { name: /^(新建工作台|New workbench)$/iu }).click()
  await page.getByRole('textbox', { name: /^(工作台名称|Workbench name)$/iu }).fill(projectName)
  const actions = page.getByRole('group', { name: /工作台布局操作|Workspace layout controls/iu })
  const data = actions.getByRole('button', { name: /^(数据|Data)$/iu })
  await data.click()
  const importing = routeResponse(page, 'project-data-import')
  await page.locator('input[type="file"][accept=".csv,.xlsx,.json"]').setInputFiles({ name: filename, mimeType: 'text/csv', buffer: rows })
  const importResult = await (await importing).json()
  assert.equal(importResult.ok, true, JSON.stringify(importResult.error))
  const source = page.getByRole('combobox', { name: /^(数据源|Data source)$/iu })
  await source.waitFor()
  projectSourceId = await source.inputValue()
  assert.ok(projectSourceId)
  const canvas = page.locator('.vw-workspace-canvas')
  await data.click()
  await assertWorkspaceGeometry(page, canvas, preferences.library)
  const canvasBefore = await canvas.boundingBox()
  const { library, expand, collapse } = libraryControl(page)
  await library.waitFor()
  await library.getByRole('searchbox').fill('dsh-context.donut')
  await library.getByText(filename, { exact: false }).first().waitFor({ timeout: 6000 })
  assert.deepEqual(await canvas.boundingBox(), canvasBefore)
  await library.getByRole('button', { name: /添加到画布|Add to canvas/iu }).first().click()
  assert.equal(await library.isVisible(), true, 'Adding a chart keeps the component library open')
  await canvas.locator('.zx-panel').first().waitFor({ timeout: 6000 })
  await collapse.click()
  await library.waitFor({ state: 'hidden' })
  const view = canvas.getByRole('group', { name: /^(画布视图|Canvas view)$/iu })
  const scene = canvas.locator('.zx-infinite-scene')
  const scale = () => scene.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).m11)
  const initialScale = await scale()
  await view.getByRole('button', { name: /^(放大|Zoom in)$/iu }).press('Enter')
  await settleScreen(page)
  assert.ok(await scale() > initialScale, 'The installed canvas can zoom in from the keyboard')
  await view.getByRole('button', { name: /^(重置视图|Reset view)$/iu }).click()
  await settleScreen(page)
  assert.equal(await scale(), initialScale)
  const { conversation, binding } = await openProjectChat(page)
  if (!await conversation.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, conversation)
  await conversation.locator('input[type="file"]').setInputFiles({ name: filename, mimeType: 'text/csv', buffer: rows })
  await conversation.getByTitle(filename).first().waitFor({ timeout: 15000 })
  const editor = conversation.locator('[data-composer-input][contenteditable="true"]')
  const instruction = projectMarker + '，请用当前工作台已导入的数据源生成部门占比。'
  await editor.fill(instruction)
  const preset = actions.getByRole('combobox', { name: /^(布局预设|Layout preset)$/u })
  await preset.selectOption('present')
  await preset.selectOption('create')
  await setChatVisible(page, false)
  await setChatVisible(page, true)
  assert.equal((await editor.innerText()).trim(), instruction)
  await conversation.getByTitle(filename).first().waitFor({ timeout: 6000 })
  await conversation.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().click({ timeout: 12000 })
  const result = await readPreview(page, projectChart)
  assert.equal(result.projectId, binding.projectId)
  assert.equal(result.receipt.sessionId, binding.sessionId)
  assert.deepEqual(result.doc.dataSources[0].provenance, { kind: 'project', projectId: binding.projectId, sourceId: projectSourceId })
  assert.equal(result.doc.pages[0].blocks.length, 2)
  await card(page, projectChart).getByRole('button', { name: /^(打开画布|Open canvas)$/iu }).click()
  await page.getByRole('button', { name: /^(应用到画布|Apply to canvas)$/iu }).click({ timeout: 10000 })
  await setChatVisible(page, false)
  const graph = canvas.getByRole('region', { name: '部门占比', exact: true })
  const details = canvas.getByRole('region', { name: '项目人员明细', exact: true })
  await details.getByText('林乙', { exact: true }).first().waitFor()
  const segment = graph.getByRole('button', { name: /^研发/u }).first()
  await segment.scrollIntoViewIfNeeded()
  const beforeSelection = await graph.boundingBox()
  const beforeClick = await canvas.boundingBox()
  const hit = await segment.boundingBox()
  assert.ok(hit)
  await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2)
  await page.mouse.down()
  try {
    await settleScreen(page)
    assert.deepEqual(await graph.boundingBox(), beforeSelection, 'The graph must stay in place between pointer down and up')
    assert.deepEqual(await canvas.boundingBox(), beforeClick, 'The canvas must stay in place between pointer down and up')
  } finally {
    await page.mouse.up()
  }
  await settleScreen(page)
  assert.deepEqual(await graph.boundingBox(), beforeSelection, 'Selecting a graph must not move the canvas during the click')
  assert.deepEqual(await canvas.boundingBox(), beforeClick, 'Selecting a graph must not resize the canvas')
  await details.getByText('林乙', { exact: true }).first().waitFor({ state: 'hidden' })
  await graph.getByRole('button', { name: /^研发/u }).first().click()
  await details.getByText('林乙', { exact: true }).first().waitFor()
  const graphPosition = target => target.evaluate(node => {
    const block = node.closest('[data-canvas-block]')
    return [Number.parseFloat(block?.style.left), Number.parseFloat(block?.style.top)]
  })
  const previousPosition = await graphPosition(graph)
  await graph.locator('[data-canvas-grip]').press('ArrowRight')
  const finalPosition = await graphPosition(graph)
  assert.deepEqual(finalPosition, [previousPosition[0] + 12, previousPosition[1]])
  const saved = routeResponse(page, 'project-save')
  const committedPosition = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/project-save'))
  await page.getByRole('button', { name: /^(保存|Save)$/iu }).click()
  const submittedPage = (await committedPosition).postDataJSON().doc.pages[0]
  assert.equal(submittedPage.positioning, 'freeform')
  assert.deepEqual([submittedPage.blocks[0].x, submittedPage.blocks[0].y], finalPosition)
  const saveResult = await (await saved).json()
  assert.equal(saveResult.ok, true, JSON.stringify(saveResult.error))
  assert.equal(saveResult.meta.id, binding.projectId)
  assert.equal(observed.size, 1)
  const chat = await setChatVisible(page, true)
  const checkComposerBounds = async () => {
    const pane = await conversation.boundingBox()
    const inputBounds = await editor.boundingBox()
    assert.ok(pane && inputBounds && inputBounds.y + inputBounds.height <= pane.y + pane.height + 1,
      'The native AI composer must stay inside the pane when the transcript grows')
  }
  await checkComposerBounds()
  const colors = await conversation.evaluate(element => {
    const probe = document.createElement('i')
    probe.style.backgroundColor = 'var(--dsw-alias-bg-base)'
    probe.style.color = 'var(--dsw-alias-label-primary)'
    document.body.append(probe)
    const native = getComputedStyle(probe)
    const pane = getComputedStyle(element)
    const values = { pane: [pane.backgroundColor, pane.color], native: [native.backgroundColor, native.color] }
    probe.remove()
    return values
  })
  assert.deepEqual(colors.pane, colors.native, 'Transcript text and the embedded AI surface must share the native colors')
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  await page.setViewportSize({ width: 800, height: 560 })
  await settleScreen(page, chat)
  assert.equal(await page.locator('.vw-workspace-stage').getAttribute('data-chat-open'), 'true')
  await checkComposerBounds()
  await page.setViewportSize(viewport)
  if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
    await page.emulateMedia({ colorScheme: 'dark' })
    await settleScreen(page, chat)
    await chat.screenshot({
      path: join(root, 'dist/dce-super-harness/zx-visual-workbench-ai.png'), scale: 'css',
    })
    await setChatVisible(page, false)
    if (!await library.isVisible()) await expand.click()
    await settleScreen(page, library)
    const shell = page.locator('.vw-canvas-shell')
    await shell.screenshot({
      path: join(root, 'dist/dce-super-harness/zx-visual-workbench-canvas.png'), scale: 'css',
    })
    await library.screenshot({
      path: join(root, 'dist/dce-super-harness/zx-visual-workbench-library.png'), scale: 'css',
    })
    await setChatVisible(page, true)
    await shell.screenshot({
      path: join(root, 'dist/dce-super-harness/zx-visual-workbench-layout.png'), scale: 'css',
    })
    await page.locator('.dsh-wt_publishedDrawer').screenshot({
      path: join(root, 'dist/dce-super-harness/zx-visual-workbench-drawer.png'), scale: 'css',
    })
    await collapse.click()
  }

  await restoreLibraryPreference(page)
  await stop()
  const reopenedPage = await start(proxyPort)
  preferenceTab = reopenedPage
  await openWorkbench(reopenedPage)
  await reopenedPage.waitForFunction(name => document.querySelector('.vw-workspace-controls input')?.value === name, projectName)
  const restoredGraph = reopenedPage.locator('.vw-workspace-canvas').getByRole('region', { name: '部门占比', exact: true })
  await restoredGraph.waitFor()
  assert.deepEqual(await graphPosition(restoredGraph), finalPosition)
  const reopened = await openProjectChat(reopenedPage, binding)
  assert.deepEqual(reopened.binding, binding)
  const history = await readPreview(reopenedPage, projectChart)
  assert.equal(history.receipt.revisionId, result.receipt.revisionId)
  await reopenedPage.evaluate(async ({ preferences, projectId }) => {
    const lastKey = 'zx-visual-workbench:last-project'
    if (localStorage.getItem(lastKey) !== projectId) return
    if (preferences.layout === null) localStorage.removeItem('zx-visual-workbench:layout')
    else localStorage.setItem('zx-visual-workbench:layout', preferences.layout)
    if (preferences.lastProject) {
      const response = await fetch('api/zx-visual-workbench/project-get', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: preferences.lastProject }),
      })
      const result = await response.json()
      if (result.ok && !/^项目数图验收\d{6}$/u.test(result.doc?.name ?? '')) {
        localStorage.setItem(lastKey, preferences.lastProject)
        return
      }
    }
    localStorage.removeItem(lastKey)
  }, { preferences, projectId: binding.projectId })
  console.log('Final desktop: the project retained its native Workspace, nested conversation, saved canvas, and exact historical tool result across restart.')
}

try {
  if (galleryMode || projectMode) acceptanceProfile = await mkdtemp(join(dirname(await realpath(installer)), acceptancePrefix))
  await listen(model)
  const proxyPort = await listen(proxy)
  let page = await start(proxyPort)
  if (mode === '--reopen') {
    assert.ok(recordedName && recordedRevision, 'Reopen requires the previous Session title and original chart revision ID')
    await verifyReopen(page, recordedName, recordedRevision)
  } else if (projectMode) {
    await verifyProjectConversation(page, proxyPort)
  } else if (materialsMode) {
    await verifyInstalledMaterials(page)
  } else if (startupPreferenceMode) {
    await verifyStartupPreference(proxyPort, page)
  } else if (draftSaveMode || usageMode || resizeMode || threeTurnMode || historyTitlesMode) {
    await openWorkbenchPanel(page)
    await waitForGalleryBinding(page)
    await verifyGalleryWelcome(page, process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1'
      ? (name, element) => element.screenshot({ path: join(dirname(installer), `${name}.png`), scale: 'css' }) : undefined)
    console.log('Final desktop: the welcome page opened first and the sidebar and shortcuts worked.')
    await verifyDesktopDraftMatrix(page, undefined, undefined, async () => {
      await stop()
      return start(proxyPort)
    })
  } else if (galleryMode) {
    await verifyInstalledGallery(page, proxyPort)
  } else {
  const newSession = page.getByRole('button', { name: /新(?:建)?(?:会话|对话)|New (?:Session|Chat)/iu }).first()
  await newSession.click({ timeout: 8000 })
  await useTestModel(page)
  await page.locator('input[type="file"]').first().setInputFiles({ name: filename, mimeType: 'text/csv', buffer: rows })
  await page.getByTitle(filename).first().waitFor({ timeout: 15000 })
  await send(page, 0)
  const first = await readPreview(page, singleTitle)
  prior = first.receipt
  assert.equal(first.doc.pages[0].blocks[0].componentId, 'dsh-context.donut')
  await card(page, singleTitle).getByRole('button', { name: /^(打开画布|Open canvas)$/iu }).click()
  await page.getByText('数图工作台', { exact: true }).last().waitFor({ timeout: 12000 })
  await page.getByRole('button', { name: /返回会话|Back to session/iu }).click()
  await send(page, 1)
  const group = await readPreview(page, groupTitle)
  assert.equal(group.receipt.artifactId, prior.artifactId)
  assert.notEqual(group.receipt.revisionId, prior.revisionId)
  assert.equal(group.doc.pages[0].blocks.length, 2)
  const detail = card(page, groupTitle).getByRole('region', { name: '部门明细' })
  await detail.getByText('质量', { exact: true }).first().waitFor({ timeout: 6000 })
  await card(page, groupTitle).getByRole('button', { name: /^研发/u }).first().click()
  await detail.getByText('质量', { exact: true }).first().waitFor({ state: 'hidden', timeout: 6000 })
  await detail.getByText('研发', { exact: true }).first().waitFor({ timeout: 6000 })
  await send(page, 2)
  const employee = await readPreview(page, employeeTitle)
  assert.notEqual(employee.receipt.artifactId, prior.artifactId)
  assert.equal(employee.receipt.sessionId, prior.sessionId)
  assert.ok(employee.doc.pages[0].blocks.length >= 3)
  assert.equal(observed.size, 3)
  console.log('Final desktop: attached CSV generated one chart, a revised chart group, and an employee workbench in the same conversation.')
  await stop()
  page = await start(proxyPort)
  await verifyReopen(page, testName, prior.revisionId)
  }
} catch (error) {
  console.error(error.stack ?? String(error))
  console.error('Mocked model actions:', [...observed])
  for (const page of cdp?.contexts().flatMap(context => context.pages()) ?? []) {
    const controls = await page.getByRole('button').evaluateAll(nodes => nodes
      .map(node => node.getAttribute('aria-label') ?? '')
      .filter(label => /会话|模型|发送|Session|model|Send/u.test(label)).slice(0, 15)).catch(() => [])
    if (controls.length > 0) console.error('Desktop controls:', controls)
    const cards = await page.locator('.vw-result-card').allTextContents().catch(() => [])
    if (cards.length > 0) console.error('Workbench result cards:', cards.map(text => text.slice(0, 130)))
    const process = await page.locator('[data-step-process] button[aria-expanded]').evaluateAll(nodes => nodes.map(node => ({
      expanded: node.getAttribute('aria-expanded'), label: node.getAttribute('aria-label'), text: node.textContent?.trim().slice(0, 40),
    }))).catch(() => [])
    if (process.length > 0) console.error('Process group disclosure:', process.slice(-7))
    const conversation = await page.locator('main').first().innerText({ timeout: 2000 }).catch(() => '')
    const fixtureOffset = conversation.lastIndexOf('数图验收')
    if (fixtureOffset >= 0) console.error('Fixture conversation:', conversation.slice(fixtureOffset, fixtureOffset + 480))
    if (projectMode) {
      const pane = await page.locator('.vw-project-conversation').innerText({ timeout: 1000 }).catch(() => '')
      if (pane) console.error('Fixture project pane:', pane.slice(-650))
    }
  }
  console.error(startupOutput.replace(/([?&]token=)[^&\s]+/g, '$1[redacted]').split(/\r?\n/).slice(-14).join('\n'))
  process.exitCode = 1
} finally {
  if (preferenceTab && !preferenceTab.isClosed()) await restoreLibraryPreference(preferenceTab).catch(error => {
    console.error('Could not restore the preview component library preference:', error.message)
    process.exitCode = 1
  })
  try {
    await stop()
    if (acceptanceProfile !== undefined) {
      const directory = await realpath(acceptanceProfile)
      if (dirname(directory) !== dirname(await realpath(installer)) || !basename(directory).startsWith(acceptancePrefix)) {
        throw new Error('Refusing to remove an unexpected acceptance profile: ' + directory)
      }
      await rm(directory, { recursive: true, force: true, maxRetries: 12, retryDelay: 250 })
    }
  } finally {
    proxy.closeAllConnections()
    model.closeAllConnections()
    await Promise.all([proxy, model].filter(server => server.listening).map(server => new Promise(resolve => server.close(resolve))))
  }
}
