import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { connect, createServer as createTcpServer } from 'node:net'
import { basename, dirname, join, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { zstdDecompressSync } from 'node:zlib'
import { assertDraftLayout, assertPendingSources, createMiMoAcceptanceClient, draftCases, draftEvidence, draftSummary } from './draft-acceptance.mjs'
import { galleryState, startGalleryCreation, waitForGalleryBinding, verifyGallery, verifyGalleryEntry, verifyHomeTransitions } from './gallery-acceptance.mjs'
import { runThreeTurnSuite } from './draft-three-turn.mjs'
import { buttonContrast, fixture as kilnFixture } from './canvas-fixture.mjs'
import { verifyStudioFlow } from './studio-acceptance.mjs'

const root = resolve(import.meta.dirname, '../../..')
const installer = resolve(process.env.ZX_VISUAL_DESKTOP_INSTALLER ?? join(root, 'dist/dce-super-harness/DCE SUPER HARNESS.exe'))
const playwright = join(root, 'node_modules/.pnpm/playwright@1.61.1/node_modules/playwright/index.mjs')
const { chromium } = await import(pathToFileURL(playwright).href)
const expectedInstallerHash = process.env.ZX_VISUAL_DESKTOP_EXPECTED_SHA256?.toLowerCase()
const recoveryMode = process.argv[2] === '--draft-recovery'
const nativeProgressiveMode = process.argv[2] === '--native-progressive'
const aiChartMode = process.argv[2] === '--studio-ai'
const nativeDraftMode = aiChartMode || process.argv[2] === '--native-draft' || nativeProgressiveMode
const nativeDraftModel = process.env.ZX_VISUAL_DRAFT_MODEL === 'flash' ? /MiMo[- ]V2\.6[- ]Flash/iu : /MiMo[- ]V2\.6[- ]Pro/iu
const resultTimeout = recoveryMode ? 165000 : process.argv[2] === '--gallery-complex-live' ? 82000
  : process.argv[2] === '--gallery-three-turn' && process.env.ZX_DRAFT_ACCEPTANCE_TIMEOUT_MS === '55000' ? 55000 : 30000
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
const pendingGeneration = Promise.withResolvers()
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
const canvasMode = mode === '--canvas'
const datasetTemplateMode = mode === '--dataset-templates'
const projectDashboardMode = mode === '--project-dashboard'
const complexMode = mode === '--gallery-complex-live'
const progressiveMode = mode === '--gallery-progressive'
const calls = []
let unexpectedDraftRequests = 0
const askDesign = (question, labels, multi = false) => calls.push(['ask_user_question', { questions: [
  { id: 'scope', question, options: labels.map(label => ({ label })), multi_select: multi },
] }])
const saveDesign = (design, patch = {}) => calls.push(['visual_workbench', { kind: 'draft', design, ...patch }])
const designMode = nativeDraftMode || recoveryMode || complexMode || progressiveMode || datasetTemplateMode || projectDashboardMode || mode === '--gallery-design' || canvasMode
const componentGalleryMode = mode === '--gallery-components'
const galleryHomeMode = mode === '--gallery-home'
const materialsMode = mode === '--gallery-materials'
const startupPreferenceMode = mode === '--startup-preference'
const studioMode = mode === '--studio'
const galleryMode = designMode || mode === '--gallery' || galleryHomeMode || componentGalleryMode || materialsMode || startupPreferenceMode || studioMode || draftSaveMode || resizeMode || usageMode || threeTurnMode || historyTitlesMode
const threeTurnModel = threeTurnMode ? process.env.ZX_DRAFT_MIMO_MODEL ?? 'mimo-v2.6-flash' : undefined
const usageLiveModel = complexMode || (usageMode && process.argv.includes('--mimo')) || threeTurnMode
// A disposable desktop profile needs its own identity endpoint as well as the model fixture.
const localIdentity = !nativeDraftMode && !usageLiveModel && (startupPreferenceMode || projectMode || galleryMode)
const relayMiMo = usageLiveModel ? await createMiMoAcceptanceClient(threeTurnModel ?? (complexMode ? 'mimo-v2.6-flash' : undefined)) : undefined
const modelRequests = []
const recoveryPrompt = '我想做包装质检风险看板。先让我选择比较口径，再用示意数据出图。'
const recoveryQuestion = '你想按哪个维度比较缺陷率？'
const recoveryChoice = '按产线比较缺陷率'
const recoveryTitle = '包装质检风险看板'
const recoveryReasoning = '已读取选中的产线口径'
let recoveryRequests = 0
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
const canvasReviewPrompt = '请分别用一句话给运营负责人和新同事写一个阅读导语。'
const processEvidence = '先核对主图和明细表用途'
const reasoningObserved = Promise.withResolvers()
const reviewEvidence = '先看主图区的风险排序，再用明细定位批次。'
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
  { prompt: draftCases.quick.input[0], args: { kind: 'draft', title: '招聘转化', charts: [{ componentId: 'chart.funnel', title: '各阶段人数', role: 'main' }, { componentId: 'ui.table', title: '待处理事项' }] } },
  { prompt: '（overview）', args: { kind: 'draft', planId: 'overview', title: '现状概览' } },
  { prompt: draftCases.focus.input[0], args: { kind: 'draft', title: '招聘阶段流失', charts: [{ componentId: 'chart.funnel', title: '招聘阶段流失', role: 'main' }, { componentId: 'ui.table', title: '岗位明细' }] } },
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
  { prompt: draftCases.focus.input[1], args: { kind: 'draft', title: '岗位积压分析', charts: [
    { componentId: 'chart.bar', variant: 'horizontal', title: '各岗位待处理人数', role: 'main' },
    { componentId: 'ui.table', title: '岗位积压明细' },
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

function startFixtureStream(response, model) {
  response.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' })
  return (delta, stop = null) => response.write('data: ' + JSON.stringify({
    id: 'chatcmpl-workbench-acceptance', object: 'chat.completion.chunk', model, created: 1,
    choices: [{ index: 0, delta, finish_reason: stop }],
  }) + '\n\n')
}
function respondStream(response, model, delta, stopped) {
  const write = startFixtureStream(response, model)
  write({ role: 'assistant', ...delta })
  write({}, stopped)
  response.end('data: [DONE]\n\n')
}
function fixtureTool(name, args, id) {
  return { tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }
}

const model = createServer(async (request, response) => {
  if (localIdentity && request.method === 'GET' && request.url === '/v1/market/me') {
    if (request.headers.authorization !== 'Bearer local-workbench-test-key') {
      response.writeHead(401).end()
      return
    }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ id: 'startup-fixture', name: '启动页测试' }))
    return
  }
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
    if (recoveryMode && body.stream && body.tools?.some(tool => ['ask_user_question', 'visual_workbench'].includes(tool.function.name))
      && messages.some(message => message.role === 'user' && textOf(message).includes(recoveryPrompt))) {
      const tools = body.tools.map(tool => tool.function.name)
      const result = messages.findLast(message => message.role === 'tool')
      if (!result) {
        assert.ok(tools.includes('ask_user_question'))
        respondStream(response, body.model, fixtureTool('ask_user_question', { questions: [
          { id: 'quality-scope', question: recoveryQuestion, options: [{ label: recoveryChoice }, { label: '按周查看缺陷率' }] },
        ] }, 'recovery-question'), 'tool_calls')
        return
      }
      assert.match(textOf(result), new RegExp(recoveryChoice, 'u'))
      assert.ok(tools.includes('visual_workbench'))
      recoveryRequests++
      const write = startFixtureStream(response, body.model)
      assert.equal(recoveryRequests, 1)
      const started = performance.now()
      write({ role: 'assistant', reasoning_content: recoveryReasoning + '\n\n' })
      await pause(76000)
      if (response.destroyed) return
      write({ reasoning_content: '按产线汇总并提交草稿。' })
      const draft = {
        kind: 'draft', title: recoveryTitle,
        draftExamples: [{ id: 'defect-rates', rows: [{ 产线: '一线', 缺陷率: 2 }, { 产线: '二线', 缺陷率: 4 }] }],
        charts: [{ componentId: 'chart.bar', title: '各产线缺陷率', role: 'main',
          example: { dataset: 'defect-rates', mapping: { category: '产线', value: '缺陷率' } } }],
      }
      write(fixtureTool('visual_workbench', draft, 'recovered-draft'))
      write({}, 'tool_calls')
      response.end('data: [DONE]\n\n')
      console.log('Original model request completed after', Math.round((performance.now() - started) / 1000), 'seconds')
      return
    }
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
      if (complexMode) console.log('MiMo draft response headers in', attempt.firstResponseMs, 'ms')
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
    if (canvasMode && body.stream && messages.some(message =>
      message.role === 'user' && textOf(message).includes(canvasReviewPrompt))) {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
      const write = (delta, finish_reason = null) => response.write('data: ' + JSON.stringify({
        id: 'chatcmpl-canvas-reasoning', object: 'chat.completion.chunk', model: body.model, created: 1,
        choices: [{ index: 0, delta, finish_reason }],
      }) + '\n\n')
      write({ role: 'assistant', reasoning_content: processEvidence + '\n\n随后核对两种读者的需要。' })
      await Promise.race([reasoningObserved.promise, idleDeadline(12000)])
      if (response.destroyed) return
      write({ content: reviewEvidence })
      write({}, 'stop')
      response.end('data: [DONE]\n\n')
      return
    }
    const requestIndex = prompts.findIndex(text => textOf(messages[userIndex]).includes(text))
    const hasTool = body.tools?.some(item => item.function?.name === 'visual_workbench')
    if ((progressiveMode || datasetTemplateMode || projectDashboardMode) && body.stream && (hasTool || body.tools?.some(t => t.function.name === 'ask_user_question'))) {
      const call = calls.shift()
      if (!call) {
        unexpectedDraftRequests++
        console.log('Unexpected planning request', textOf(messages.at(-1)).slice(0, 230))
        respondStream(response, body.model, { content: '请检查规划请求' }, 'stop')
        return
      }
      console.log('Planning', call[0], call[1].design?.action)
      assert.ok(body.tools.some(t => t.function.name === call[0]))
      respondStream(response, body.model, { tool_calls: [{ index: 0, id: 'call_' + Date.now(), type: 'function',
        function: { name: call[0], arguments: JSON.stringify(call[1]) } }] }, 'tool_calls')
      return
    }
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
      pendingGeneration.resolve(true)
      return
    }
    const catalogOnly = body.tools?.some(item => item.function?.name === 'visual_workbench_catalog') && !hasTool
    if (scenario?.answer && (hasTool || catalogOnly) && body.stream) {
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
    const results = messages.slice(userIndex + 1).filter(message => message.role === 'tool')
    if (scenario?.prompt === draftCases.recover.input[0] && results.length === 1) {
      // A semantic request has no implicit local plan. Correct the rejected call in the same turn.
      const args = { kind: 'draft', title: '项目排期', charts: [
        { componentId: 'process.gantt', role: 'main', title: '里程碑甘特图' },
        { componentId: 'ui.table', title: '风险和待办' },
      ] }
      assert.match(textOf(results[0]), /未注册|暂不可用|unknown.component|无效|invalid|error|失败|不支持|acceptance-unknown/iu)
      respondStream(response, body.model, { tool_calls: [{
        index: 0, id: 'call_workbench_repair', type: 'function',
        function: { name: 'visual_workbench', arguments: JSON.stringify(args) },
      }] }, 'tool_calls')
      return
    }
    if (results.length) {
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
      ...(nativeDraftMode ? { MIMO_API_KEY: nativeMiMoKey() } : {
        HTTP_PROXY: fixtureProxy, HTTPS_PROXY: fixtureProxy, NO_PROXY: '127.0.0.1,localhost',
        DCE_LITELLM_API_KEY: 'local-workbench-test-key',
        ...(localIdentity ? { ZHIXUN_MARKET_URL: 'http://127.0.0.1:' + model.address().port } : {}),
      }), },
  })
  for (const stream of [app.stdout, app.stderr]) stream.on('data', data => { startupOutput += data })
  for (let attempt = 0; attempt < 130; attempt++) {
    if (app.exitCode !== null) throw new Error('Official preview exited with ' + app.exitCode)
    // Electron exposes the browser socket before the unpacked app has a renderer.
    const targets = await fetch(endpoint + '/json/list', { signal: AbortSignal.timeout(1000) })
      .then(response => response.ok ? response.json() : []).catch(() => [])
    if (targets.some(target => target.type === 'page' && (target.url.startsWith('dsh-app://app/') || target.url.includes('/welcome.html')))) {
      cdp = await chromium.connectOverCDP(endpoint, { timeout: 30000 })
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

function nativeMiMoKey() {
  const key = process.env.MIMO_API_KEY?.trim() || execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    "[Console]::Write([Environment]::GetEnvironmentVariable('MIMO_API_KEY', 'User'))"],
  { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  assert.ok(key, 'Native MiMo credentials are required')
  return key
}

async function useTestModel(page, scope = page, name = /^dsv4$/iu) {
  const picker = scope.getByRole('button', { name: /选择模型|Select model/i }).first()
  await picker.click()
  const modelSection = page.getByRole('menuitem', { name: /^(模型|Model)\b|^模型/u }).first()
  if (await modelSection.isVisible()) await modelSection.click()
  const modelChoice = page.getByRole('menuitemradio', { name }).first()
  if (await modelChoice.isVisible()) await modelChoice.click()
  else await page.getByText(name).last().click()
  const selected = new RegExp(name.source.replace(/^\^|\$$/gu, ''), name.flags)
  await scope.getByRole('button', { name: selected }).first().waitFor()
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
    // The composer shell appears before the initial workspace and session finish restoring.
    if (localIdentity) {
      await page.waitForFunction(() => {
        const selection = localStorage.getItem('dsh.sessions.current')
        return selection && JSON.parse(selection).sessionId && document.querySelector('[data-composer-input][contenteditable=true]')
      }, undefined, { timeout: 20000 })
    }
    const name = /^(数图工作台|Visual Workbench)$/iu
    const catalog = page.getByRole('navigation', { name: /^(全局面板|Global panels)$/iu })
    const entry = catalog.getByRole('button', { name })
    const expand = page.getByRole('button', { name: /^(打开侧边栏|展开侧边栏|展开侧栏|Open sidebar|Expand sidebar)$/iu }).first()
    if (await expand.isVisible()) await expand.click()
    await entry.waitFor()
    assert.equal(await entry.count(), 1)
    assert.equal(await page.locator('.dsh-wt_publishedDrawer').count(), 0)
    assert.equal(await entry.locator('svg').count(), 1)
    const edges = await catalog.locator('button svg').evaluateAll(icons => icons.map(icon => icon.getBoundingClientRect().left))
    assert.ok(Math.max(...edges) - Math.min(...edges) <= 0.5, 'Panel icons must share a leading edge')
    if (capture) await capture('navigation', catalog)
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

async function verifyInstalledStudio(page, proxyPort) {
  await openWorkbenchPanel(page)
  await waitForGalleryBinding(page)
  const readWork = async name => page.evaluate(async title => {
    const request = async (action, body) => {
      const response = await fetch('api/zx-visual-workbench/' + action, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      })
      const result = await response.json()
      if (!response.ok || !result.ok) throw new Error('Workbench request failed: ' + action)
      return result
    }
    const { projects } = await request('projects-list', {})
    const project = projects.find(item => item.name === title)
    if (!project) throw new Error('Saved project is missing: ' + title)
    return (await request('project-get', { id: project.id })).doc
  }, name)
  const capture = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT_DIR
  if (aiChartMode) {
    const action = (name,scope=page)=>scope.getByRole('button',{name,exact:true})
    const screenshot = async name => {
      if (capture) await page.locator('.zx-studio').screenshot({path:join(capture,name+'.png'),timeout:6000})
    }
    await action('制作一张图').click()
    const pane = page.locator('.zx-chart-chat')
    try {
      const input=pane.locator('[data-composer-input][contenteditable=true]').first()
      await input.waitFor({timeout:25000})
      if (!await pane.getByRole('button',{name:nativeDraftModel}).first().isVisible()) await useTestModel(page,pane,nativeDraftModel)
      await screenshot('native-initial')
      const {roster}=JSON.parse(await readFile(new URL('../skills/visual-echarts-data/assets/hr-fixture.json',import.meta.url),'utf8'))
      const csv=['工号,部门,任职状态',...[...roster,roster[0]].map(row=>[row.工号,row.部门,row.任职状态].join(','))].join('\n')
      await page.getByLabel('上传表格',{exact:true}).setInputFiles({name:'合成人力名册.csv',mimeType:'text/csv',buffer:Buffer.from(csv)})
      await page.locator('.zx-author-source').getByText('合成人力名册.csv').waitFor()
      await page.locator('.zx-chart-brief').getByRole('button',{name:'发送并生成图表'}).waitFor({timeout:12000})
      console.log('Ready for native AI chart request')
      await input.fill('按部门统计在职人数，按工号去重，用横向条形图从高到低展示，分析哪个部门人数最多。')
      await pane.getByRole('button',{name:/^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu}).first().click()
      const plot=page.locator('.zx-studio-stage')
      await plot.locator('[data-chart-engine=echarts] svg').first().waitFor({timeout:85000})
      await pane.getByText(/合计 6 人/).filter({visible:true}).first().waitFor({timeout:15000})
      assert.doesNotMatch(await pane.innerText(),/模型暂不可用/)
      const notes=page.locator('.zx-chart-readout')
      assert.match(await notes.innerText(),/合计 6 人.*销售部.*3 人.*50[.]0%/)
      await notes.locator('summary').click()
      assert.deepEqual(await notes.locator('tbody tr').allTextContents(),['销售部3','研发部2','财务部1'])
      await notes.locator('summary').click()
      await screenshot('native-chart')
      console.log('Verified real model, filtered distinct counts, chart and native chat analysis')
      const options=page.getByRole('complementary',{name:'图表设置'})
      await action('环形图',options).click()
      await action('方形',options).click()
      const widths=await page.locator('.zx-author-paper').evaluate(async paper=>{
        const values=[]
        for(let index=0;index<20;index++){
          await new Promise(resolve=>requestAnimationFrame(resolve))
          values.push(paper.clientWidth)
        }
        return values
      })
      console.log('Chart panel widths after resize:',widths.join(','))
      assert.equal(new Set(widths.slice(-6)).size,1,'Chart layout must settle after resize')
      await action('中性灰',options).click()
      await action('保存当前视图').click()
      await action('保存到我的数图').click()
      const dialog=page.getByRole('dialog')
      await dialog.getByLabel('名称',{exact:true}).fill('合成人力月报')
      await dialog.getByLabel('我的说明').fill('按工号去重，核实部门人数')
      assert.ok(await dialog.getByLabel('AI 说明').inputValue())
      await action('确认保存',dialog).click()
      await page.getByRole('status').filter({hasText:'已保存到'}).waitFor()
      const doc=await readWork('合成人力月报')
      assert.equal(doc.pages[0].blocks[0].componentId,'chart.pie')
      assert.equal(doc.pages[0].blocks[0].style.accent,'#526479')
      assert.equal(doc.studio.width,720)
      assert.equal(doc.studio.views.length,1)
      assert.equal(doc.description,'按工号去重，核实部门人数')
      await screenshot('native-saved')
      await stop()
      page=await start(proxyPort)
      await openWorkbenchPanel(page)
      await waitForGalleryBinding(page)
      await action('单图',page.locator('.vw-welcome-bar nav')).click()
      await action('继续编辑',page.locator('[data-project-id="'+doc.id+'"]')).click()
      await page.locator('.zx-studio-stage [data-chart-echarts-pie] canvas').first().waitFor()
      assert.match(await page.locator('.zx-studio-stage').innerText(),/销售部[\s\S]*50%/)
      assert.match(await page.locator('.zx-chart-readout').innerText(),/合计 6 人/)
      assert.deepEqual(await readWork(doc.name),doc)
      await page.locator('.zx-chart-chat').getByText(/合计 6 人/).filter({visible:true}).first().waitFor({timeout:15000})
      await screenshot('native-restored')
      console.log('Native chart and chat restored after restart')
    } catch(error) {
      await screenshot('native-error').catch(()=>{})
      console.log('Chart status:',await page.locator('.zx-studio').innerText({timeout:1200}).then(text=>text.slice(-620)).catch(()=>'not mounted'))
      throw error
    }
    return
  }
  const works = await verifyStudioFlow(page, { readWork, capture })
  console.log('Installed desktop: CSV produced two chart views, the chart was reused in a linked group, and board positioning was saved.')
  await stop()
  page = await start(proxyPort)
  await openWorkbenchPanel(page)
  await waitForGalleryBinding(page)
  const recent = page.locator('.vw-gallery-welcome')
  await recent.getByRole('searchbox', { name: '搜索作品名称' }).fill(works.board.name)
  await recent.locator('[data-project-id="' + works.board.id + '"]').click()
  await page.getByRole('button', { name: '整体预览', exact: true }).waitFor()
  assert.deepEqual(await readWork(works.board.name), works.board)
  await page.locator('.vw-gallery-home').click()
  console.log('Installed desktop: search reopened the saved board from the home list after restart.')
  for (const [category, work] of [['单图', works.chart], ['图组', works.group], ['看板', works.board]]) {
    const nav = page.locator('.vw-gallery-side-nav')
    await nav.getByRole('button', { name: category, exact: true }).click()
    const card = page.locator(`[data-project-id="${work.id}"]`)
    await card.getByRole('heading', { name: work.name, exact: true }).waitFor()
    await card.getByRole('button', { name: '继续编辑', exact: true }).click()
    await page.getByRole('button', { name: '整体预览', exact: true }).click()
    const preview = page.getByRole('dialog', { name: '整体预览' })
    const panels = preview.locator('.zx-panel')
    await panels.nth(work.pages[0].blocks.length - 1).waitFor()
    assert.equal(await panels.count(), work.pages[0].blocks.length)
    assert.deepEqual(await readWork(work.name), work)
    await page.keyboard.press('Escape')
    if (capture) await page.locator('.zx-studio').screenshot({ path: join(capture, `reopened-${work.studio.kind}.png`) })
    await page.locator('.vw-gallery-home').click()
  }
  console.log('Installed desktop: all three saved works reopened from their respective categories after a full client restart.')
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
  if (galleryHomeMode) {
    await waitForGalleryBinding(page)
    await verifyGalleryEntry(page, capture)
  }
  const { firstSession } = galleryHomeMode ? { firstSession: (await galleryState(page)).sessions[0] } : await verifyGallery(page, {
    reopen, capture,
    switchTheme: colorScheme => page.emulateMedia({ colorScheme }),
  })
  assert.ok(firstSession)
  if (!galleryHomeMode) console.log('Final desktop: the workbench reopened the same blank Session, preserved its unsent draft, and passed the component gallery checks.')
  if (componentGalleryMode) {
    await page.getByRole('button', { name: '关闭会话', exact: true }).click()
    await verifyHomeTransitions(page, firstSession.id, capture)
    console.log('Installed preview passed the home navigation, component selection and draft preservation checks.')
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
  const firstHistoryRow = page.locator(`[data-gallery-session-id=${JSON.stringify(firstSession.id)}]`)
  await firstHistoryRow.and(page.locator('[aria-label]:not([aria-label="新会话"])')).waitFor({ timeout: resultTimeout })
  const generatedTitle = await firstHistoryRow.getAttribute('aria-label')
  assert.ok(generatedTitle && generatedTitle !== '新会话')
  if (capture) await capture('transcript', page.locator('.vw-gallery-shell'))
  await pane.getByRole('button', { name: '关闭会话', exact: true }).click()
  // Ordinary chat and the visual workspace now keep separate histories and drafts.
  await waitForGalleryBinding(page)
  const back = page.locator('.vw-welcome-bar').getByRole('button', { name: '返回智询', exact: true })
  if (!await back.isVisible()) await page.locator('.vw-gallery-create:enabled').click({ timeout: 8000 })
  await back.click({ timeout: 8000 })
  await page.locator('.vw-gallery-shell').waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: '新建会话', exact: true }).last().click({ timeout: 8000 })
  const mainComposer = page.locator('[data-composer-input][contenteditable="true"]:visible').first()
  await mainComposer.waitFor()
  const mainDraft = '只保留在普通聊天中的输入'
  await mainComposer.fill(mainDraft)
  const workbenchRow = page.locator('[data-row-key=' + JSON.stringify('session:' + firstSession.id) + ']')
  await workbenchRow.waitFor({ state: 'detached', timeout: 5000 }).catch(async () => {
    assert.fail('Workbench chat in ordinary history: ' + JSON.stringify(await workbenchRow.evaluate(row => ({
      branded: !!document.querySelector('meta[name="dsh-desktop-pilot-version"]'),
      reserved: row.dataset.rowKey?.startsWith('session:session-vw-'),
      onScreen: row.getClientRects().length > 0, inTree: !!row.closest('[role=tree]'),
    }))))
  })
  assert.deepEqual((await galleryState(page)).sessions.map(session => session.id), [firstSession.id])
  await openWorkbenchPanel(page)
  await waitForGalleryBinding(page)
  await startGalleryCreation(page)
  const history = page.getByRole('region', { name: '历史会话', exact: true })
  const historyToggle = history.getByRole('button', { name: '历史会话', exact: true })
  assert.equal(await historyToggle.getAttribute('aria-expanded'), 'true')
  const nextBlank = history.locator('[data-gallery-session-id][aria-pressed="true"]').and(history.getByRole('button', { name: '新会话', exact: true }))
  await nextBlank.waitFor()
  const blankId = await nextBlank.getAttribute('data-gallery-session-id')
  assert.ok(blankId && blankId !== firstSession.id)
  const input = page.locator('.vw-gallery-chat [data-gallery-conversation="' + blankId + '"] [data-composer-input]')
  await input.waitFor()
  assert.equal((await input.innerText()).trim(), '', 'Main chat draft must stay outside the workbench')
  const visualDraft = '比较本月各部门投入工时，按项目列出明细'
  await input.fill(visualDraft)
  await page.locator('.vw-gallery-create:enabled').click()
  await page.locator('.vw-gallery-welcome').waitFor()
  await startGalleryCreation(page)
  await input.waitFor()
  assert.equal((await input.innerText()).trim(), visualDraft)
  assert.equal((await galleryState(page)).sessions.length, 2)
  assert.equal(await nextBlank.getAttribute('data-gallery-session-id'), blankId)
  console.log('Final desktop: the main session stayed separate and the visual draft reopened in its original blank.')
  await firstHistoryRow.click()
  await firstHistoryRow.and(history.locator('[aria-pressed="true"]')).waitFor()
  await nextBlank.waitFor({ state: 'hidden' })
  await stop()
  const restarted = await start(proxyPort)
  await openWorkbenchPanel(restarted)
  const persisted = await waitForGalleryBinding(restarted)
  assert.deepEqual(persisted.sessions.map(session => session.id).sort(), [firstSession.id, blankId].sort())
  assert.equal(await restarted.getByRole('dialog').count(), 0)
  const selected = persisted.sessions.find(session => session.id === firstSession.id)
  assert.equal(selected?.name, generatedTitle)
  await startGalleryCreation(restarted)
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
  await preview.getByRole('button', { name: '进入画布编辑', exact: true }).waitFor()
  if (capture) await capture('draft-preview', restoredPane)
  await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
  const canvas = restarted.locator('.vw-workspace-canvas')
  const panel = canvas.getByRole('region', { name: '部门占比', exact: true })
  await panel.getByText('效果示意', { exact: true }).waitFor()
  await panel.getByText('部门占比', { exact: true }).click()
  const chat = restarted.locator('.vw-chat-overlay')
  await chat.getByText(/作用范围 · 已选 1 张卡片/u).first().waitFor()
  await chat.locator(composer).first().fill(galleryEditInstruction)
  await chat.getByRole('button', { name: sendButton }).first().click()
  const renamed = canvas.getByRole('region', { name: '组织结构', exact: true })
  await renamed.waitFor({ timeout: resultTimeout })
  const tools = restarted.locator('.vw-workspace-header')
  await tools.getByText('未保存', { exact: true }).waitFor()
  await tools.getByRole('button', { name: '撤销', exact: true }).click()
  await panel.waitFor()
  await tools.getByRole('button', { name: '重做', exact: true }).click()
  await renamed.waitFor()
  const saving = routeResponse(restarted, 'session-artifact-save')
  await restarted.getByRole('button', { name: '保存新版本', exact: true }).click()
  const saved = await (await saving).json()
  assert.equal(saved.ok, true)
  assert.equal(saved.receipt.artifactId, galleryDraft.receipt.artifactId)
  assert.equal(saved.doc.pages[0].blocks[0].width, 730)
  assert.equal(saved.doc.pages[0].blocks[1].title, '部门明细')
  assert.notEqual(saved.receipt.revisionId, galleryDraft.receipt.revisionId)
  await restarted.getByRole('button', { name: '返回作品', exact: true }).click()
  const home = restarted.locator('.vw-gallery-welcome')
  await home.getByRole('button', { name: '会话作品', exact: true }).click()
  await home.locator('[data-artifact-id="' + saved.receipt.artifactId + '"]').click()
  await canvas.getByRole('region', { name: '组织结构', exact: true }).waitFor()
  await restarted.getByRole('button', { name: '返回作品', exact: true }).click()
  await restarted.locator('.vw-gallery-shell').getByRole('button', { name: '我的数图', exact: true }).click()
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
  const [recommendationResponse] = await Promise.all([
    routeResponse(restarted, 'session-artifact-get'),
    recommended.getByRole('button', { name: '按推荐生成', exact: true }).click(),
  ])
  await recommendationPreview.locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
  const recommendation = await recommendationResponse.json()
  assert.equal(recommendation.receipt.sessionId, recommendedSession)
  assert.ok(recommendation.doc.pages[0].blocks.some(block => block.componentId === 'chart.bar'))
  assert.ok(recommendation.doc.pages[0].blocks.every(block => block.componentId !== 'chart.funnel'))
  assert.ok(recommendation.doc.dataSources.every(source => source.rows.length === 0))
  assertPendingSources(saved.doc)
  draftEvidence('desktop', draftCases.illustration, { previewLabel: '效果示意', canvasLabel: '效果示意',
    original: draftSummary(galleryDraft.doc, galleryDraft.receipt), saved: draftSummary(saved.doc, saved.receipt) })
  if (capture) await capture('draft-recommendation', recommended)
  console.log('Final desktop: direct recommendation produced a recruiting backlog draft with empty business sources in its original Session.')
  console.log('Final desktop: gallery draft preserved native chat, applied a scoped resize directly and restored the original after undo.')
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

function auditComplexDraft(id, cards) {
  const sample = component => cards.find(card => card.componentId === component)?.draftExample
  const table = sample('ui.table') ?? sample('ui.sortable-table')
  assert.ok(table?.rows.length >= (id === 'delivery' ? 2 : 6), 'Missing auditable detail records')
  if (id === 'delivery') {
    const gantt = sample('process.gantt')
    assert.ok(gantt, 'Missing delivery schedule')
    for (const milestone of ['需求', '原型', '开发', '联调', '灰度', '验收']) {
      const row = gantt.rows.find(record => String(record[gantt.mapping.label]).includes(milestone))
      assert.ok(row, 'Missing milestone ' + milestone)
      const start = Date.parse(row[gantt.mapping.time])
      const finish = Date.parse(row[gantt.mapping.detail])
      assert.ok(Number.isFinite(start) && finish >= start, 'Invalid dates for ' + milestone)
    }
    const flow = sample('process.flow-chart')
    assert.ok(flow, 'Missing review workflow')
    const { node, relation, label } = flow.mapping
    const names = new Map(flow.rows.filter(row => row.type === 'node').map(row => [row[node], String(row[label])]))
    const edges = flow.rows.filter(row => row.type === 'link' && /评审|审核/u.test(names.get(row[node]) ?? ''))
    assert.ok(edges.some(row => (names.get(row[relation]) ?? '').includes('开发')), 'Review must be able to proceed to development')
    assert.ok(edges.some(row => (names.get(row[relation]) ?? '').includes('原型')), 'Review must be able to return to prototype')
    return 'six dated milestones and both review branches'
  }
  function groups(rows, key, numerator, denominator) {
    const totals = new Map()
    for (const row of rows) {
      assert.notEqual(row[key], undefined, 'Missing ' + key)
      assert.ok(Number.isFinite(row[numerator]), 'Missing ' + numerator)
      if (denominator) assert.ok(Number.isFinite(row[denominator]) && row[denominator] > 0, 'Invalid ' + denominator)
      const previous = totals.get(String(row[key])) ?? [0, 0]
      totals.set(String(row[key]), [previous[0] + row[numerator], previous[1] + (denominator ? row[denominator] : 0)])
    }
    return totals
  }
  const rateMatches = (shown, expected) => Math.abs(shown - expected) <= 0.000051 ||
    Math.abs(shown - 100 * expected) <= 0.0051
  function reconcile(example, key, count, base) {
    const { category, value } = example.mapping
    const expected = groups(table.rows, key, count, base)
    assert.equal(example.rows.length, expected.size, 'Incomplete or repeated groups for ' + key)
    for (const row of example.rows) {
      const group = String(row[category])
      const [numerator, denominator] = expected.get(group) ?? []
      assert.ok(base ? rateMatches(row[value], numerator / denominator) : row[value] === numerator,
        'Numerator, denominator, or total disagrees with detail for ' + group)
      expected.delete(group)
    }
  }
  if (id === 'logistics') {
    const rank = sample('chart.bar')
    const trend = sample('chart.line')
    const share = sample('chart.pie') ?? sample('dsh-context.donut') ?? sample('chart.treemap')
    reconcile(rank, '仓库', '待处理量')
    reconcile(trend, '月份', '订单量')
    reconcile(share, '仓库', '订单量')
    const metrics = cards.filter(card => card.componentId === 'ui.metric-card')
    for (const field of ['订单量', '待处理量']) {
      const total = table.rows.reduce((sum, row) => sum + row[field], 0)
      assert.ok(metrics.some(card => card.title?.replace(/总计|合计|总/gu, '').includes(field) &&
        card.draftExample.rows.length === 1 && card.draftExample.rows[0][card.draftExample.mapping.value] === total),
      'Incorrect metric total for ' + field + ' (expected ' + total + ')')
    }
    return 'two totals and three groupings reconcile with detail'
  }
  assert.ok(!cards.some(card => ['chart.pie', 'dsh-context.donut'].includes(card.componentId)), 'Independent rates cannot be plotted as a share')
  reconcile(sample('chart.bar'), '产线', '缺陷件数', '抽检件数')
  reconcile(sample('chart.line'), '周', '缺陷件数', '抽检件数')
  const scatter = sample('chart.scatter')
  assert.equal(scatter.rows.length, table.rows.length)
  const unmatched = [...table.rows]
  for (const row of scatter.rows) {
    const index = unmatched.findIndex(record => record.温度 === row[scatter.mapping.x] &&
      rateMatches(row[scatter.mapping.y], record.缺陷件数 / record.抽检件数))
    assert.ok(index >= 0, 'Scatter observations must carry paired values from the same batch')
    unmatched.splice(index, 1)
  }
  return 'verified two weighted rates and all scatter pairs'
}

async function collectNativeDraftSteps(sessionId) {
  if (!acceptanceProfile) return undefined
  const sessions = join(acceptanceProfile, 'local-data', 'profile', 'sessions')
  const workspaces = await readdir(sessions).catch(() => [])
  for (const workspace of workspaces.filter(name => name.includes('gallery-workspace'))) {
    for (const folder of [sessionId, 'session-' + sessionId.replace(/^session-/u, '')]) {
      const recorded = await readFile(join(sessions, workspace, folder, 'session.v4.jsonl.zstd')).catch(() => undefined)
      if (!recorded) continue
      const events = zstdDecompressSync(recorded).toString('utf8').trim().split('\n').map(line => JSON.parse(line))
      const starts = new Map(events.filter(event => event.type === 'turn/start').map(event => [event.data.turn, event.time]))
      const toolCalls = new Map(events.filter(event => event.type === 'tool/call').map(event => [event.data.callId, event]))
      const outcomes = new Map(events.filter(event => event.type === 'tool/result').map(event => [event.data.message.toolCallId, event]))
      const messages = events.filter(event => event.type === 'assistant/message')
      const calls = messages.flatMap(({ data, time }) =>
        data.message.content.filter(block => block.type === 'tool-call').map(block => ({
          name: block.name, turn: data.turn, step: data.step, model: data.message.source.model, id: block.id, time, usage: data.usage,
        })))
      return {
        calls: calls.map(({ id, time, ...call }) => {
          const start = starts.get(call.turn)
          const requested = toolCalls.get(id)
          const outcome = outcomes.get(id)
          let args
          try { args = JSON.parse(requested?.data.arguments ?? '{}') }
          catch { args = {} }
          let design = args?.design
          if (typeof design === 'string') {
            try { design = JSON.parse(design) }
            catch { design = undefined }
          }
          const drawings = args?.views ?? args?.charts ?? design?.views ?? design?.charts
          return { ...call, turnStartEpochMs: start, requestMs: start === undefined ? undefined : (requested?.time ?? time) - start,
            resultMs: start === undefined || !outcome ? undefined : outcome.time - start,
            executionMs: requested && outcome ? outcome.time - requested.time : undefined,
            compactViews: args?.views?.length ?? args?.options?.filter(option => option?.views)?.length,
            planAction: design?.action, plannedAreas: Array.isArray(design?.areas) ? design.areas.map(area => area?.id) : undefined,
            drawingAreas: Array.isArray(drawings) ? drawings.map(item => item?.areaId) : undefined,
            error: outcome?.data.message.isError, errorCode: outcome?.data.error?.code, reason: outcome?.data.error?.reason?.slice(0, 240) }
        }),
        systemPromptChars: events.filter(event => event.type === 'system/message').map(event => ({
          turn: event.data.turn, step: event.data.step, chars: JSON.stringify(event.data.message.content).length,
        })),
        retryCodes: events.filter(event => event.type === 'llm/retry').map(event => event.data.failure?.code),
      }
    }
  }
  return undefined
}

async function observeNativeProgressive(page, restart) {
  const output = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT_DIR
  assert.ok(output, 'A local output directory is required')
  const inbox = join(output, 'next.json')
  const pane = () => page.getByRole('complementary', { name: '会话', exact: true })
  const preview = () => pane().getByRole('complementary', { name: '草稿预览', exact: true })
  const flow = () => preview().locator('[data-design-flow]')
  const composer = () => pane().locator('[data-composer-input][contenteditable="true"]').first()
  const modelPicker = pane().getByRole('button', { name: nativeDraftModel }).first()
  if (!await modelPicker.isVisible()) await useTestModel(page, pane(), nativeDraftModel)
  const session = () => pane().locator('[data-gallery-conversation]')
  let sessionId = await session().getAttribute('data-gallery-conversation')
  const evidence = []
  let lastRevision

  async function inspect() {
    const panel = questionPanel(page)
    const question = await panel.isVisible() ? {
      text: (await panel.innerText()).trim(),
      options: await panel.getByRole('radio').or(panel.getByRole('checkbox')).evaluateAll(items => items.map(item =>
        item.getAttribute('aria-label') || item.querySelector('[data-question-label]')?.textContent || item.textContent.trim())),
    } : undefined
    const state = await page.evaluate(async sessionId => (await fetch('api/zx-visual-workbench/gallery-draft-state', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId }),
    })).json(), sessionId)
    assert.ok(state.ok, JSON.stringify(state.error))
    const receipt = state.request?.receipt
    let design
    if (receipt) {
      const result = await page.evaluate(async receipt => (await fetch('api/zx-visual-workbench/session-artifact-get', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(receipt),
      })).json(), receipt)
      if (result.ok) {
        const { blocks, draftContext } = result.doc.pages[0]
        const outline = draftContext?.design
        design = outline && { title: result.doc.name, width: outline.width, height: outline.height,
          scroll: outline.scroll, layoutId: outline.layoutId, layoutConfirmed: outline.layoutConfirmed, checked: outline.checked,
          areas: outline.areas.map(area => ({ id: area.id, title: area.title, intent: area.intent, role: area.role,
            suggestion: area.suggestion, question: area.question, options: area.options, deferred: area.deferred,
            blocks: blocks.filter(block => area.blockIds.includes(block.id))
              .map(({ id, title, componentId, x, y, width, height }) => ({ id, title, componentId, x, y, width, height })) })) }
        if (lastRevision !== receipt.revisionId) {
          lastRevision = receipt.revisionId
          await writeFile(join(output, `draft-${lastRevision}.json`), JSON.stringify(result, null, 2) + '\n')
        }
      }
    }
    const recent = (await pane().innerText()).slice(-1600)
    const busy = await pane().getByRole('button', { name: /^(停止生成|Stop generating)$/iu }).isVisible()
    return { request: state.request && { state: state.request.state, error: state.request.error, revision: receipt?.revisionId }, question, design, busy, recent }
  }

  console.log('Live progressive session ready', JSON.stringify({ sessionId, model: await modelPicker.innerText() }))
  while (!page.isClosed()) {
    const raw = await readFile(inbox, 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error })
    if (!raw) { await pause(300); continue }
    await rm(inbox)
    const command = JSON.parse(raw)
    if (command.action === 'finish') {
      const trace = await collectNativeDraftSteps(sessionId)
      await writeFile(join(output, 'native-tools.json'), JSON.stringify(trace ?? {}, null, 2) + '\n')
      return
    }
    let outcome
    try {
      if (command.action === 'new') {
        const questions = questionPanel(page)
        if (await questions.isVisible()) await questions.getByRole('button', { name: /^(跳过|Skip)$/u }).click()
        const stopTurn = pane().getByRole('button', { name: /^(停止生成|Stop generating)$/iu })
        if (await stopTurn.isVisible()) await stopTurn.click()
        const trace = await collectNativeDraftSteps(sessionId)
        if (trace) await writeFile(join(output, 'native-tools-' + sessionId + '.json'), JSON.stringify(trace, null, 2) + '\n')
        if (!await pane().locator('.vw-gallery-objective').isVisible()) {
          await startGalleryCreation(page)
          await page.waitForFunction(previous => {
            const current = document.querySelector('.vw-gallery-chat [data-gallery-conversation]')?.getAttribute('data-gallery-conversation')
            return current && current !== previous
          }, sessionId)
        }
        sessionId = await session().getAttribute('data-gallery-conversation')
        lastRevision = undefined
        if (!await pane().getByRole('button', { name: nativeDraftModel }).first().isVisible()) {
          await useTestModel(page, pane(), nativeDraftModel)
        }
        outcome = { sessionId }
      } else if (command.action === 'send') {
        assert.ok(typeof command.text === 'string' && command.text.trim() && command.text.length <= 44, 'Enter a short user message')
        await composer().fill(command.text)
        await pane().getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().click({ timeout: 7000 })
      } else if (command.action === 'choose') {
        const panel = questionPanel(page)
        for (const name of command.options) {
          const choice = panel.getByRole('radio', { name, exact: true }).or(panel.getByRole('checkbox', { name, exact: true }))
          if (await choice.count() === 1) await choice.click({ timeout: 5000 })
          else await panel.getByRole('radio').or(panel.getByRole('checkbox')).filter({ hasText: name }).click({ timeout: 5000 })
        }
        await panel.locator('footer').getByRole('button').last().click({ timeout: 5000 })
      } else if (command.action === 'capture') {
        assert.match(command.name, /^[a-z0-9-]+$/u)
        if (command.view) await flow().getByRole('button', { name: command.view, exact: true }).click({ timeout: 5000 })
        await settleScreen(page)
        await page.screenshot({ path: join(output, command.name + '.png'), scale: 'css' })
      } else if (command.action === 'reopen') {
        page = await restart()
        await openWorkbenchPanel(page)
        await waitForGalleryBinding(page)
        await page.setViewportSize({ width: 1480, height: 1000 })
        const sidebar = page.getByRole('button', { name: /^(展开侧栏|展开侧边栏)$/u })
        if (await sidebar.isVisible()) await sidebar.click()
        const history = page.getByRole('region', { name: '历史会话', exact: true })
        const toggle = history.getByRole('button', { name: '历史会话', exact: true })
        if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
        await history.locator('[data-gallery-session-id=' + JSON.stringify(sessionId) + ']').click()
        await flow().waitFor({ timeout: 12000 })
        const lastMessage = evidence.findLast(step => step.command.action === 'send')?.command.text
        if (lastMessage) await pane().getByText(lastMessage, { exact: true }).first().waitFor({ timeout: 12000 })
      } else if (command.action === 'canvas') {
        await preview().getByRole('button', { name: '进入画布编辑', exact: true }).click({ timeout: 5000 })
        const canvas = page.locator('.vw-canvas-shell')
        await canvas.waitFor()
        await canvas.locator('[data-canvas-block]').first().waitFor()
        await settleScreen(page)
        assert.equal(await page.getByText(/历史加载失败|stored session .* is corrupt/iu).count(), 0)
        outcome = { blocks: await canvas.locator('[data-canvas-block]').evaluateAll(elements => elements.map(element => element.getAttribute('data-canvas-block'))) }
        await page.screenshot({ path: join(output, 'canvas.png'), scale: 'css' })
      } else assert.equal(command.action, 'inspect')
      outcome ??= command.action === 'send' || command.action === 'choose' ? { submitted: true } : await inspect()
    } catch (error) {
      outcome = { error: String(error).slice(0, 1200) }
    }
    const entry = { at: new Date().toISOString(), command, ...outcome }
    if (command.action !== 'inspect') evidence.push(entry)
    await writeFile(join(output, 'transcript.json'), JSON.stringify(evidence, null, 2) + '\n')
    await writeFile(join(output, 'latest.json'), JSON.stringify(entry, null, 2) + '\n')
    console.log('Live step', JSON.stringify(entry))
  }
}

async function verifyDesktopDraftMatrix(page, capture, recommendation, restart) {
  const pane = page.getByRole('complementary', { name: '会话', exact: true })
  const composer = pane.locator('[data-composer-input][contenteditable="true"]').first()
  const send = pane.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first()
  const preview = pane.getByRole('complementary', { name: '草稿预览', exact: true })
  const openNew = async () => {
    const current = pane.locator('[data-gallery-conversation]')
    const previous = await current.count() ? await current.first().getAttribute('data-gallery-conversation') : null
    const readyBlank = previous && await pane.locator('.vw-gallery-objective').isVisible()
    if (!readyBlank) {
      await startGalleryCreation(page)
      await page.waitForFunction(previous => {
        const id = document.querySelector('.vw-gallery-chat [data-gallery-conversation]')?.getAttribute('data-gallery-conversation')
        return Boolean(id && id !== previous)
      }, previous, { timeout: resultTimeout })
    }
    await composer.waitFor()
    const model = nativeDraftMode ? nativeDraftModel : /dsv4/iu
    if (!await pane.getByRole('button', { name: model }).first().isVisible()) await useTestModel(page, pane, model)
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
    const [artifact] = await Promise.all([response, trigger()])
    const result = await artifact.json()
    assert.ok(result.ok, JSON.stringify(result.error))
    await preview.and(page.locator(`[data-draft-revision="${result.receipt.revisionId}"]`))
      .locator('[data-preview-state="ready"]').waitFor({ timeout: resultTimeout })
    if (datasetTemplateMode || projectDashboardMode) {
      assert.ok(result.doc.dataSources.every(source => source.rows.length && source.classification === 'sample' && source.dataset?.version))
    } else assertPendingSources(result.doc)
    return result
  }
  const useTemplate = async (category, title, id) => {
    await startGalleryCreation(page, '从模板创建')
    await page.getByRole('button', { name: category, exact: true }).click()
    const tile = page.locator('.vw-gallery-card').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    await tile.getByRole('button', { name: '使用模板', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('.vw-gallery-chat [data-composer-input]')?.textContent?.includes('沿用模板的布局和组件'))
    const session = await pane.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation')
    if (!await pane.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, pane)
    const result = await receive(session, () => send.click({ timeout: resultTimeout }))
    assert.equal(result.doc.templateId, id)
    assert.equal(unexpectedDraftRequests, 0)
    await preview.locator('.zx-panel').first().waitFor()
    return result
  }

  if (nativeProgressiveMode) {
    await page.setViewportSize({ width: 1480, height: 1000 })
    await observeNativeProgressive(page, restart)
    return
  }

  if (projectDashboardMode) {
    const output = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT_DIR
    const capture = (filename, target = page) => output && target.screenshot({ path: join(output, filename + '.png'), scale: 'css' })
    await page.setViewportSize({ width: 1480, height: 980 })
    await page.emulateMedia({ colorScheme: 'light' })
    const libraryEntry = process.argv.includes('--gallery-entry')
    const sessionId = libraryEntry ? undefined : await openNew()
    const started = performance.now()
    const result = libraryEntry
      ? await useTemplate('项目流程', '项目交付总览', 'template-project-delivery')
      : await receive(sessionId, () => enter('生成项目交付总览'))
    const saveMs = Math.round(performance.now() - started)
    const original = result.doc.pages[0]
    assert.equal(result.doc.templateId, 'template-project-delivery')
    assert.equal(original.positioning, 'freeform')
    assert.equal(original.blocks.length, 9)
    const stage = preview.locator('[data-preview-layout="fixed"][data-preview-review="checked"]')
    const kpi = (target = preview) => target.locator('.zx-panel[aria-label="六月新立项"]')
    const verifyPreview = async () => {
      await stage.waitFor()
      const panels = stage.locator('.zx-panel')
      assert.equal(await panels.count(), original.blocks.length)
      assert.ok(await panels.evaluateAll(items => {
        const positions = items.map(item => item.getBoundingClientRect())
        return Math.abs(positions[0].y - positions[3].y) < 2 && Math.abs(positions[6].y - positions[8].y) < 2
          && positions[3].x > positions[2].x && positions[8].x > positions[7].x
      }), 'The report keeps the horizontal design in the draft preview')
    }
    await kpi().getByText('22', { exact: true }).first().waitFor()
    await verifyPreview()
    await capture('project-draft-desktop')
    await capture('project-draft', preview)
    await page.setViewportSize({ width: 900, height: 900 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.locator('.vw-gallery-shell[data-preview-theme="dark"]').waitFor()
    await verifyPreview()
    await capture('project-draft-narrow-dark')
    await page.setViewportSize({ width: 1480, height: 980 })
    await page.emulateMedia({ colorScheme: 'light' })
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
    const canvas = page.locator('.vw-canvas-shell')
    await canvas.waitFor()
    await kpi(canvas).getByText('22', { exact: true }).first().waitFor()
    const shapes = await canvas.locator('[data-canvas-block]').evaluateAll(items =>
      items.map(item => ({ id: item.getAttribute('data-canvas-block'), x: parseFloat(item.style.left), y: parseFloat(item.style.top),
        width: parseFloat(item.style.width), height: parseFloat(item.style.height) })))
    assert.deepEqual(shapes.map(({ id, x, y, width, height }) => [id, x, y, width, height]),
      original.blocks.map(({ id, x, y, width, height }) => [id, x, y, width, height]))
    await canvas.getByRole('combobox', { name: '项目组合', exact: true }).selectOption('平台建设')
    await kpi(canvas).getByText('8', { exact: true }).first().waitFor()
    await canvas.getByRole('button', { name: '适应画布', exact: true }).click()
    const budget = canvas.locator('[data-canvas-block="budget"] [data-chart-engine="echarts"]')
    await budget.locator('svg').waitFor()
    const endingBar = await budget.locator('svg path[fill]').evaluateAll(items => items
      .filter(item => !['none', 'transparent'].includes(item.getAttribute('fill')))
      .map(item => item.getBoundingClientRect())
      .filter(rect => rect.width > 10 && rect.height > 6)
      .sort((a, b) => b.x - a.x)
      .map(rect => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }))[0])
    assert.ok(endingBar, 'Expected a visible ending-balance bar')
    await page.mouse.move(endingBar.x, endingBar.y)
    await budget.locator('svg text').filter({ hasText: /\b161\b/u }).waitFor({ timeout: 5000 })
    const allocation = canvas.locator('[data-canvas-block="allocation"] svg')
    await allocation.locator('text').filter({ hasText: '数据平台' }).waitFor()
    await allocation.locator('text').filter({ hasText: '渠道接入' }).waitFor({ state: 'hidden' })
    await page.mouse.move(12, 110)
    await capture('project-canvas-filtered')
    assert.equal(unexpectedDraftRequests, 0)
    if (output) await writeFile(join(output, 'editable-draft.json'), JSON.stringify(result.doc, null, 2) + '\n')
    console.log(`Project dashboard: saved in ${saveMs} ms with nine editable blocks and no model request. Preview preserves rows across widths. Canvas filtering updates new projects from 22 to 8 and closing budget to 161.`)
    return
  }

  if (nativeDraftMode) {
    const inputPath = process.env.ZX_VISUAL_DRAFT_BRIEF_FILE
    const outputDir = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT_DIR
    assert.ok(inputPath && outputDir, 'The native run requires a brief file and an output directory')
    const brief = JSON.parse(await readFile(inputPath, 'utf8'))
    assert.ok(Array.isArray(brief.areas) && brief.areas.length && typeof brief.prompt === 'string')
    await page.setViewportSize({ width: 1480, height: 1000 })
    const reopenFile = process.env.ZX_VISUAL_DRAFT_REOPEN_RECEIPT
    let result
    if (reopenFile) {
      const receipt = JSON.parse(await readFile(reopenFile, 'utf8'))
      const state = await waitForGalleryBinding(page)
      const session = state.sessions.find(item => item.id === receipt.sessionId)
      assert.ok(session, 'The draft session is still in the desktop workbench history')
      const sidebar = page.getByRole('button', { name: /^(展开侧栏|展开侧边栏)$/iu })
      if (await sidebar.isVisible()) await sidebar.click()
      const history = page.getByRole('region', { name: '历史会话', exact: true })
      const toggle = history.getByRole('button', { name: '历史会话', exact: true })
      if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
      await history.locator(`[data-gallery-session-id=${JSON.stringify(session.id)}]`).click()
      result = await page.evaluate(async receipt => (await fetch('api/zx-visual-workbench/session-artifact-get', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(receipt),
      })).json(), receipt)
      assert.ok(result.ok)
      assert.equal(result.receipt.revisionId, receipt.revisionId)
      await preview.and(page.locator(`[data-draft-revision="${receipt.revisionId}"]`))
        .locator('[data-preview-state="ready"]').waitFor({ timeout: 30000 })
      console.log('Native draft reopened', result.doc.name, receipt.revisionId)
    }
    const sessionId = result?.receipt.sessionId ?? await openNew()
    const failures = []
    const snapshot = () => page.evaluate(async sessionId => (await fetch('api/zx-visual-workbench/gallery-draft-state', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId }),
    })).json(), sessionId)
    const observedTurns = []
    for (const text of reopenFile ? [] : [brief.prompt, ...(brief.followups ?? [])]) {
      const before = await snapshot()
      const started = performance.now()
      await enter(text)
      const stop = pane.getByRole('button', { name: /^(停止生成|Stop generating)$/iu })
      let request
      let running = false
      do {
        await pause(1000)
        const state = await snapshot()
        if (!state.ok) throw Error(JSON.stringify(state.error))
        request = state.request?.requestId !== before.request?.requestId ? state.request : undefined
        const active = await stop.isVisible()
        if (request && ['done', 'failed', 'cancelled'].includes(request.state) || running && !active && !request) break
        running ||= active
      } while (!page.isClosed())
      observedTurns.push({ ms: Math.round(performance.now() - started), state: request?.state, saved: Boolean(request?.receipt),
        persistedAt: request?.receipt?.updatedAt })
      if (!request?.receipt) {
        const message = request?.error ?? await pane.locator('.vw-project-conversation').innerText()
        failures.push(message.slice(-500))
        console.log('Native draft result', request?.state, message.slice(-500))
        if (request?.state === 'cancelled') break
        continue
      }
      const receipt = request.receipt
      result = await page.evaluate(async receipt => (await fetch('api/zx-visual-workbench/session-artifact-get', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(receipt),
      })).json(), receipt)
      assert.ok(result.ok)
      await preview.and(page.locator(`[data-draft-revision="${receipt.revisionId}"]`))
        .locator('[data-preview-state="ready"]').waitFor({ timeout: 30000 })
      const pageContent = result.doc.pages[0]
      const areas = pageContent.draftContext?.design?.areas ?? []
      console.log('Native draft saved', JSON.stringify({ id: receipt.artifactId, rev: receipt.revisionId,
        areas: areas.map(area => [area.title, area.blockIds.length]), blocks: pageContent.blocks.length, title: result.doc.name }))
      if (brief.areas.every(id => areas.some(area => area.id === id && area.blockIds.length))) break
    }
    if (!reopenFile) {
      const switches = pane.getByRole('button', { name: /^(停止生成|Stop generating)$/iu })
      await switches.waitFor({ state: 'hidden', timeout: 12000 }).catch(() => {})
      const trace = await collectNativeDraftSteps(sessionId)
      await writeFile(join(outputDir, 'native-timing.json'), JSON.stringify({ turns: observedTurns, ...trace }, null, 2) + '\n', 'utf8')
    }
    if (result) await writeFile(join(outputDir, 'editable-draft.json'), JSON.stringify(result.doc, null, 2) + '\n', 'utf8')
    if (result) await writeFile(join(outputDir, 'draft-receipt.json'), JSON.stringify(result.receipt, null, 2) + '\n', 'utf8')
    assert.ok(result, JSON.stringify(failures))
    const drafted = result.doc.pages[0]
    const design = drafted.draftContext?.design
    assert.ok(design?.scroll && design.height > design.width, 'The saved draft must use a scrolling portrait frame')
    assert.ok(brief.areas.every(id => design.areas.some(area => area.id === id && area.blockIds.length)), 'All requested areas must be rendered')
    const currentDesign = preview.locator('[data-design-flow]')
    const previewTab = currentDesign.getByRole('button', { name: '预览', exact: true })
    const outlineTab = currentDesign.getByRole('button', { name: '设计大纲', exact: true })
    if (reopenFile) {
      await page.emulateMedia({ colorScheme: 'light' })
      await page.locator('.vw-gallery-shell[data-preview-theme="light"]').waitFor()
    }
    const viewport = currentDesign.locator('.vw-flow-window')
    const dimensions = await viewport.evaluate(stage => ({
      available: stage.clientWidth - Number.parseFloat(getComputedStyle(stage).paddingLeft) - Number.parseFloat(getComputedStyle(stage).paddingRight),
      paper: stage.querySelector('.vw-flow-paper')?.getBoundingClientRect().width ?? 0,
      scrollable: stage.scrollHeight > stage.clientHeight,
    }))
    assert.ok(dimensions.scrollable && Math.abs(Math.min(design.width, dimensions.available) - dimensions.paper) <= 2, JSON.stringify(dimensions))
    console.log('Native preview width:', Math.round(dimensions.paper), 'px at', Math.round(dimensions.paper / design.width * 100) + '%')
    await page.screenshot({ path: join(outputDir, 'desktop-draft.png'), scale: 'css' })
    if (reopenFile) {
      await outlineTab.click()
      await currentDesign.getByRole('list', { name: '设计进度', exact: true }).waitFor()
      assert.equal(await currentDesign.locator('.vw-flow-areas > li').count(), design.areas.length)
      assert.equal(await currentDesign.locator('.vw-flow-steps button').count(), 0)
      await page.screenshot({ path: join(outputDir, 'desktop-outline.png'), scale: 'css' })
      await page.setViewportSize({ width: 870, height: 820 })
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.locator('.vw-gallery-shell[data-preview-theme="dark"]').waitFor()
      await page.screenshot({ path: join(outputDir, 'desktop-outline-dark.png'), scale: 'css' })
      await currentDesign.locator('.vw-flow-area-link').last().click()
      await page.waitForFunction(() => {
        const stage = document.querySelector('.vw-flow-window')
        return stage && stage.scrollTop > 0
      })
      await page.screenshot({ path: join(outputDir, 'desktop-draft-narrow-dark.png'), scale: 'css' })
      await page.setViewportSize({ width: 1480, height: 1000 })
      await page.emulateMedia({ colorScheme: 'light' })
      await previewTab.click()
    }
    await currentDesign.locator('summary[aria-label="草稿视图"]').click()
    await currentDesign.getByRole('button', { name: '恢复原始大小', exact: true }).click()
    const paper = preview.locator('.vw-flow-paper')
    const natural = await paper.boundingBox()
    assert.ok(natural && natural.height > natural.width && natural.width >= design.width)
    await page.setViewportSize({ width: Math.max(1480, Math.ceil(natural.width) + 560), height: Math.ceil(natural.height) + 420 })
    const viewOnly = await page.addStyleTag({ content: '.vw-flow-window, .vw-gallery-draft-scroll { overflow: visible !important; }' })
    try {
      await paper.screenshot({ path: join(outputDir, 'people-long-draft.png'), scale: 'css', timeout: 30000 })
    } finally {
      await viewOnly.evaluate(element => element.remove())
      await page.setViewportSize({ width: 1480, height: 1000 })
    }
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
    const canvas = page.locator('.vw-canvas-shell')
    for (const block of drafted.blocks) {
      await canvas.locator('[data-canvas-block=' + JSON.stringify(block.id) + ']').waitFor({ state: 'attached', timeout: 15000 })
    }
    await page.screenshot({ path: join(outputDir, 'desktop-canvas.png'), scale: 'css' })
    console.log('Native draft complete: original MiMo route, all areas saved, and original structures opened in canvas.')
    return
  }

  if (recoveryMode) {
    const sessionId = await openNew()
    await enter(recoveryPrompt)
    await questionPanel(page).getByText(recoveryQuestion, { exact: true }).waitFor({ timeout: 12000 })
    const result = await receive(sessionId, () => answerQuestion(page, recoveryChoice))
    assert.equal(recoveryRequests, 1)
    assert.equal(result.doc.name, recoveryTitle)
    assert.equal(result.doc.pages[0].blocks[0].title, '各产线缺陷率')
    await preview.getByRole('region', { name: '各产线缺陷率', exact: true }).waitFor()
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await page.screenshot({ path: join(dirname(installer), 'draft-recovery.png'), scale: 'css' })
    }
    console.log('The original slow model response saved one draft using the native selection.')
    return
  }

  if (datasetTemplateMode) {
    assert.ok(restart, 'Installed template acceptance requires the real restart path')
    await page.setViewportSize({ width: 1480, height: 900 })
    const imageDirectory = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT_DIR ??
      (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1' ? dirname(installer) : undefined)
    const saveImage = async (name, target = page) => {
      if (imageDirectory) await target.screenshot({ path: join(imageDirectory, name + '.png'), scale: 'css' })
    }
    const panel = (target, title) => target.getByRole('region', { name: title, exact: true })
    const employee = target => target.getByRole('combobox', { name: '员工编号', exact: true })
    const checkEmployee = async (target, id, role, achievement) => {
      assert.equal(await employee(target).inputValue(), id)
      await panel(target, '员工资料').getByText(role, { exact: true }).waitFor()
      await panel(target, '经历与成果明细').getByText(achievement, { exact: true }).waitFor()
    }
    const openCanvas = async () => {
      await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
      const canvas = page.locator('.vw-canvas-shell')
      await canvas.waitFor()
      return canvas
    }
    const returnToWorkbench = async canvas => {
      await canvas.getByRole('button', { name: '返回会话', exact: true }).click()
      await openWorkbenchPanel(page)
    }
    const profile = await useTemplate('人力资源', '员工画像', 'template-employee-portrait')
    await preview.locator('.zx-panel[aria-label="员工资料"]').getByText('运营分析师', { exact: true }).waitFor()
    await preview.locator('.zx-panel[aria-label="经历与成果明细"]').getByText('改造工单核数流程', { exact: true }).waitFor()
    await saveImage('template-portrait-draft', preview)

    const canvas = await openCanvas()
    await checkEmployee(canvas, 'ZX-E01', '运营分析师', '改造工单核数流程')
    await employee(canvas).selectOption('ZX-E02')
    await checkEmployee(canvas, 'ZX-E02', '产品经理', '上线反馈闭环看板')
    assert.equal(await panel(canvas, '经历与成果明细').getByText('改造工单核数流程', { exact: true }).count(), 0)
    assert.equal(await panel(canvas, '经历与成果明细').getByTitle('清除联动筛选').count(), 0)
    await canvas.getByRole('button', { name: '数据', exact: true }).click()
    await canvas.getByRole('combobox', { name: '选择通用示例数据集', exact: true }).selectOption('example-regional-sales')
    const addDataset = canvas.getByRole('button', { name: '添加数据集', exact: true })
    await addDataset.click()
    await addDataset.click()
    const data = canvas.locator('.vw-dataset')
    await data.getByText('华东', { exact: true }).first().waitFor()
    await canvas.getByRole('button', { name: '数据', exact: true }).click()
    await page.emulateMedia({ colorScheme: 'dark' })
    await saveImage('template-portrait-canvas-dark', canvas)
    await page.emulateMedia({ colorScheme: 'light' })
    const savedResponse = routeResponse(page, 'session-artifact-save')
    await page.getByRole('button', { name: '保存新版本', exact: true }).click()
    const saved = await (await savedResponse).json()
    assert.ok(saved.ok, JSON.stringify(saved.error))
    assert.equal(saved.receipt.artifactId, profile.receipt.artifactId)
    assert.notEqual(saved.receipt.revisionId, profile.receipt.revisionId)
    assert.equal(saved.doc.dataSources.length, profile.doc.dataSources.length + 1)
    assert.deepEqual(saved.doc.dataSources.slice(0, 3), profile.doc.dataSources)
    assert.equal(saved.doc.dataSources.at(-1).dataset.datasetId, 'example-regional-sales')
    assert.deepEqual(saved.doc.pages[0].blocks.map(block => block.binding), profile.doc.pages[0].blocks.map(block => block.binding))
    await returnToWorkbench(canvas)

    await openNew()
    await useTemplate('人力资源', '组织人员概览', 'template-staffing-overview')
    await saveImage('template-staffing-draft', preview)
    const staffing = await openCanvas()
    await panel(staffing, '在职人数').getByText('4', { exact: true }).waitFor()
    await staffing.getByRole('combobox', { name: '部门', exact: true }).selectOption('交付支持')
    await panel(staffing, '在职人数').getByText('2', { exact: true }).waitFor()
    await returnToWorkbench(staffing)

    await openNew()
    await useTemplate('人力资源', '团队工时周报', 'template-team-hours')
    const hours = await openCanvas()
    await panel(hours, '实际工时').getByText('160', { exact: true }).waitFor()
    await panel(hours, '核定加班').getByText('12', { exact: true }).waitFor()
    await hours.getByRole('combobox', { name: '部门', exact: true }).selectOption('产品运营')
    await panel(hours, '实际工时').getByText('80', { exact: true }).waitFor()
    await panel(hours, '核定加班').getByText('8', { exact: true }).waitFor()
    await saveImage('template-hours-filtered', hours)
    await returnToWorkbench(hours)

    await openNew()
    await useTemplate('概览汇报', '区域经营达成', 'template-region-attainment')
    const sales = await openCanvas()
    await panel(sales, '整体达成率').getByText('90.00%', { exact: true }).waitFor()
    await panel(sales, '收入目标').getByText('400', { exact: true }).waitFor()
    await panel(sales, '实际收入').getByText('360', { exact: true }).waitFor()
    await sales.getByRole('combobox', { name: '月份', exact: true }).selectOption('2026-10-01')
    await panel(sales, '收入目标').getByText('420', { exact: true }).waitFor()
    await panel(sales, '实际收入').getByText('391', { exact: true }).waitFor()
    await saveImage('template-sales-filtered', sales)

    const reopened = await restart()
    await openWorkbenchPanel(reopened)
    const state = await waitForGalleryBinding(reopened)
    const session = state.sessions.find(item => item.id === profile.receipt.sessionId)
    assert.ok(session)
    const history = reopened.getByRole('region', { name: '历史会话', exact: true })
    const historyToggle = history.getByRole('button', { name: '历史会话', exact: true })
    if (await historyToggle.getAttribute('aria-expanded') !== 'true') await historyToggle.click()
    await history.getByRole('button', { name: session.name, exact: true }).click()
    const revision = reopened.locator(`[data-draft-revision="${saved.receipt.revisionId}"]`)
    await revision.locator('.zx-panel[aria-label="员工资料"]').getByText('运营分析师', { exact: true }).waitFor()
    await revision.locator('.zx-panel[aria-label="经历与成果明细"]').getByText('改造工单核数流程', { exact: true }).waitFor()
    await saveImage('template-portrait-reopened', revision)
    console.log('Final desktop: all four reusable dataset templates rendered with exact filtered values, no model calls, and the portrait revision reopened.')
    return
  }

  if (complexMode) {
    await page.setViewportSize({ width: 1480, height: 944 })
    const cases = [
      { id: 'logistics', views: [['ui.metric-card'], ['chart.bar'], ['chart.line'], ['dsh-context.donut', 'chart.pie', 'chart.treemap'], ['ui.table', 'ui.sortable-table']],
        prompt: '直接生成一页给物流主管看的出库监控看板，不用追问。第一行要并排放两张不同的指标卡，分别命名为订单量合计、待处理量合计。再展示按仓库的待处理量排行、逐月订单走势、订单量在各仓库的占比、以及逐仓逐月明细。用同一份仓库×月份明细编制少量示意记录，明细列名为月份、仓库、订单量、待处理量，单位为单。指标卡标题包含对应指标名。不同维度的同一指标总和要一致。浅色。' },
      { id: 'quality', views: [['chart.bar'], ['chart.line'], ['chart.scatter'], ['ui.table', 'ui.sortable-table']],
        prompt: '直接生成一页包装质检风险看板，不用追问。分别回答各产线哪条缺陷率最高、缺陷率按周怎么走、单批封口温度和缺陷率有无关系，以及需要复查哪些批次。缺陷率等于缺陷件数除以抽检件数，排行和周趋势都用合计之比，不能用平均批次比例，也不要用扇区图。散点用同批温度和本批比例。用一张明细表展示同一份逐批记录，至少六个批次，包含批号、产线、周、温度、缺陷件数、抽检件数六个原名列。' },
      { id: 'delivery', views: [['process.gantt'], ['process.flow-chart'], ['ui.table']],
        prompt: '直接生成跨团队应用改版的交付看板，不用追问。把需求、原型、开发、联调、灰度、验收六个里程碑的时间区间做成甘特图，另用业务流程图单独表达评审通过进开发、退回进原型的分支，再给一份风险和负责人明细。采用业务示意数据，名称与阶段语义保持一致。保留这三个不同区域。' },
    ]
    const requested = process.argv.find(arg => arg.startsWith('--case='))?.slice('--case='.length)
    const scenarios = requested ? cases.filter(item => item.id === requested) : cases
    assert.ok(scenarios.length > 0, 'Unknown complex draft case')
    const failures = []
    const files = process.env.ZX_VISUAL_DESKTOP_SCREENSHOT_DIR ?? dirname(installer)
    for (const scenario of scenarios) {
      const started = performance.now()
      try {
        const session = await openNew()
        const { doc, receipt } = await receive(session, () => enter(scenario.prompt))
        assertDraftLayout(doc)
        const cards = doc.pages[0].blocks
        const captured = cards.map(card => ({ title: card.title, componentId: card.componentId,
          exampleRows: card.draftExample?.rows?.length ?? 0, mapping: card.draftExample?.mapping }))
        const covered = scenario.views.map(ids => cards.some(card => ids.includes(card.componentId)))
        await preview.locator('.zx-panel').nth(cards.length - 1).waitFor({ timeout: 15000 })
        for (const card of cards) {
          await preview.getByRole('region', { name: card.title, exact: true }).first().locator('.zx-panel-body')
            .waitFor({ timeout: 8000 })
        }
        if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
          await page.screenshot({ path: join(files, 'complex-' + scenario.id + '.png'), scale: 'css' })
        }
        console.log('Complex result', JSON.stringify({ id: scenario.id, name: doc.name, covered, cards: captured,
          seconds: Math.round((performance.now() - started) / 100) / 10, revision: receipt.revisionId }))
        assert.ok(covered.every(Boolean), 'Missing one or more analysis views')
        assert.ok(cards.every(card => card.draftExample?.rows?.length > 0), 'Business examples missing from one or more cards')
        console.log('Complex check', scenario.id, auditComplexDraft(scenario.id, cards))
        if (scenario.id === 'logistics') {
          assert.ok(cards.filter(card => card.componentId === 'ui.metric-card').length >= 2)
          const docTitle = doc.name
          await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
          await page.locator('.vw-canvas-shell [data-canvas-block]').nth(cards.length - 1).waitFor({ state: 'attached', timeout: 15000 })
          assert.equal(await page.getByLabel('工作台名称').inputValue(), docTitle)
          if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
            await page.screenshot({ path: join(files, 'complex-logistics-canvas.png'), scale: 'css' })
          }
          await page.getByRole('button', { name: '返回会话', exact: true }).click()
          await openWorkbenchPanel(page)
          await pane.waitFor()
        }
      } catch (error) {
        failures.push(scenario.id + ' · ' + String(error.message).slice(0, 300))
        console.log('Complex failure', failures.at(-1))
        if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
          await page.screenshot({ path: join(files, 'complex-failed-' + scenario.id + '.png'), scale: 'css' }).catch(() => {})
        }
      }
    }
    assert.deepEqual(failures, [])
    return
  }
  if (canvasMode) {
    await page.setViewportSize({ width: 1680, height: 1024 })
    const direct = await receive(await openNew(), () => enter('会议投屏，比较各实验室耗电量和月度变化，下面放明细'))
    const doc = await kilnFixture()
    doc.id = direct.doc.id
    const { sessionId, artifactId, revisionId } = direct.receipt
    const seeded = await page.evaluate(async body => (await fetch('api/zx-visual-workbench/session-artifact-save', {
      method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body),
    })).json(), { sessionId, artifactId, revisionId, doc })
    assert.ok(seeded.ok, JSON.stringify(seeded.error))
    const reopen = async () => {
      page = await restart()
      await openWorkbenchPanel(page)
      await page.setViewportSize({ width: 1680, height: 1024 })
      await page.locator('.vw-gallery-shell').getByRole('button', { name:'我的数图', exact:true }).click()
      const work = page.locator('[data-artifact-id=' + JSON.stringify(artifactId) + ']')
      await work.getByRole('button', { name:'查看详情', exact:true }).click()
      await page.getByRole('dialog').getByRole('button', { name:'继续编辑', exact:true }).click()
      await page.locator('[data-canvas-block=bar]').waitFor()
      const fold = page.getByRole('button', { name:'收起组件库', exact:true })
      if (await fold.isVisible()) await fold.click()
      await page.locator('[data-canvas-block=detail] tbody tr').nth(7).waitFor()
    }
    await reopen()
    const overlay = await setChatVisible(page,true)
    const toggle = () => page.locator('.vw-insert-toggle')
    if (!await page.locator('.vw-library-dock').isVisible()) await toggle().click()
    const graph = page.locator('[data-canvas-block=bar]')
    const detail = page.locator('[data-canvas-block=detail]')
    const ask = async text => {
      const input = overlay.locator('[data-composer-input][contenteditable=true]').first()
      await input.fill(text)
      await overlay.getByRole('button',{name:/^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu}).first().click()
      console.log('Canvas instruction',text)
    }
    await graph.locator('[data-canvas-grip]').click()
    await overlay.getByText(/作用范围 · 已选 1 张卡片/).first().waitFor()
    const contrast = await overlay.getByRole('button',{name:'清除',exact:true}).evaluate(buttonContrast)
    console.log('Canvas selection contrast',contrast)
    assert.ok(contrast >= 4.5)
    await ask('横过来，按气泡率从高到低')
    const bars = () => graph.locator('svg path').evaluateAll(nodes => nodes.map(n=>{
      const r=n.getBoundingClientRect()
      return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,fill:n.getAttribute('fill')}
    }).filter(r=>r.w>10&&r.h>8&&r.h<70).sort((a,b)=>a.y-b.y))
    const waitBars = async predicate => {
      for(let i=0;i<100;i++) {
        const values=await bars()
        if(values.length===4&&predicate(values)) return values
        await pause(150)
      }
      assert.fail(JSON.stringify(await bars()))
    }
    await waitBars(v=>v[0].w>v[3].w)
    await overlay.locator('[data-step-process]').filter({ visible: true }).last().waitFor({ timeout: 6000 })
    await ask('最高两个标红，其他保留')
    await waitBars(v=>v[0].fill===v[1].fill&&v[0].fill!==v[2].fill)
    const grip=await detail.locator('[data-canvas-resize=se]').boundingBox()
    await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2)
    await page.mouse.down()
    await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2+40,{steps:4})
    await page.mouse.up()
    await overlay.getByRole('button',{name:'清除',exact:true}).click()
    await overlay.getByText('作用范围 · 当前页',{exact:true}).waitFor()
    await ask('为什么1号炉是3%？')
    await page.locator('.vw-dataset-evidence').filter({hasText:/30\s*\/\s*1000\s*=\s*3.00%/}).waitFor()
    await ask('点上面的炉号只筛下面的表，其他别动')
    await page.locator('.vw-generation-strip .vw-btn-primary').click()
    await page.getByRole('button',{name:'数据',exact:true}).click()
    const point=(await waitBars(v=>v[0].w>v[3].w))[2]
    await page.mouse.click(point.x,point.y)
    const records=detail.locator('tbody tr')
    await detail.getByTitle('清除联动筛选').waitFor()
    assert.equal(await records.count(),2)
    await setChatVisible(page,true)
    await ask('上面改成从低到高，其他不动')
    await waitBars(v=>v[0].w<v[3].w&&v[3].fill!==v[0].fill)
    await ask('只把刚才的红色恢复')
    await page.locator('.vw-edit-feedback').filter({hasText:'已恢复颜色'}).waitFor()
    assert.equal(await records.count(),2)
    await detail.getByTitle('清除联动筛选').click()
    await records.nth(7).waitFor()
    await ask(canvasReviewPrompt)
    const reasoning = overlay.locator('[data-variant="think"]').last()
    await reasoning.waitFor({ state: 'attached', timeout: 10000 })
    if (!await reasoning.isVisible()) {
      await reasoning.locator('xpath=ancestor::*[@data-step-process][1]')
        .locator('button[aria-expanded="false"]').first().click()
      await reasoning.waitFor({ timeout: 5000 })
    }
    if (!await reasoning.getByText(processEvidence, { exact: false }).first().isVisible()) {
      await reasoning.getByRole('button').first().click()
    }
    await reasoning.getByText(processEvidence, { exact: false }).first().waitFor({ timeout: 8000 })
    assert.equal(await overlay.getByText(reviewEvidence, { exact: true }).count(), 0, 'Reasoning appears while the final reply is still streaming')
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await page.locator('.vw-canvas-shell').screenshot({path:join(dirname(installer),'canvas-process.png'),scale:'css'})
    }
    reasoningObserved.resolve()
    await overlay.getByText(reviewEvidence, { exact: true }).waitFor({ timeout: 8000 })
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await page.locator('.vw-canvas-shell').screenshot({path:join(dirname(installer),'canvas-evidence.png'),scale:'css'})
    }
    const saving=routeResponse(page,'session-artifact-save')
    await page.getByRole('button',{name:'保存新版本',exact:true}).click()
    const saved=await (await saving).json()
    assert.ok(saved.ok,JSON.stringify(saved.error))
    assert.equal(saved.doc.pages[0].blocks[2].height,324)
    assert.equal(saved.doc.dataSources[0].dataset.version,'v1')
    assert.equal(saved.doc.pages[0].blocks[0].binding.transforms.at(-1).order,'asc')
    assert.equal(saved.doc.interactions.length,1)
    const beforeFold = await page.locator('.vw-workspace-canvas').boundingBox()
    await page.locator('.vw-insert-fold').click()
    await settleScreen(page)
    const folded = await page.locator('.vw-workspace-canvas').boundingBox()
    assert.ok(folded.height >= beforeFold.height + 25)
    assert.equal(await overlay.isVisible(), true)
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await page.locator('.vw-canvas-shell').screenshot({path:join(dirname(installer),'canvas-folded.png'),scale:'css'})
    }
    await reopen()
    assert.equal(await toggle().getAttribute('aria-expanded'), 'false')
    assert.equal(await page.locator('.vw-library-dock').isVisible(),false)
    await toggle().click()
    await page.locator('.vw-insert-list').waitFor()
    console.log('Canvas toolbar restored after restart. Height reclaimed:', folded.height - beforeFold.height)
    await page.locator('[data-canvas-block=metric]').getByText('5.04%',{exact:false}).first().waitFor()
    if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') {
      await setChatVisible(page, true)
      await page.setViewportSize({ width: 900, height: 760 })
      await page.emulateMedia({ colorScheme: 'dark' })
      await settleScreen(page)
      await page.getByRole('heading', { name: '数图画布', exact: true }).waitFor()
      await page.locator('.vw-canvas-shell').screenshot({path:join(dirname(installer),'canvas-900-dark.png'),scale:'css'})
      await page.setViewportSize({ width: 760, height: 690 })
      await settleScreen(page)
      await page.locator('.vw-canvas-shell').screenshot({path:join(dirname(installer),'canvas-760-dark-chat.png'),scale:'css'})
    }
    console.log('Canvas eight steps passed with native conversation, saved version, full restart and eight records.')
    return
  }

  if (designMode) {
    const captureDesign = async name => {
      if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT !== '1') return
      await page.waitForTimeout(420)
      await page.locator('.vw-gallery-shell').screenshot({ path: join(dirname(installer), 'design-' + name + '.png'), scale: 'css' })
    }
    await page.setViewportSize({ width: 1480, height: 944 })
    let session = await openNew()
    if (progressiveMode) {
      const captureFlow = async name => {
        console.log('Checkpoint', name)
        await page.waitForTimeout(450)
        if (process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1') await page.screenshot({ path: join(dirname(installer), 'stage-' + name + '.png'), scale: 'css' })
      }
      const checkFit = async name => {
        await page.getByRole('heading', { name: '数图草稿', exact: true }).waitFor({ timeout: 6000 })
        const currentPreview = page.getByRole('complementary', { name: '草稿预览', exact: true })
        const zoom = currentPreview.locator('summary[aria-label="草稿视图"]')
        await zoom.click()
        await currentPreview.getByRole('button', { name: '适应整页', exact: true }).click()
        await page.waitForFunction(() => {
          const title = document.querySelector('.vw-gallery-draft-title')?.getBoundingClientRect()
          const pane = document.querySelector('.vw-gallery-draft-scroll')?.getBoundingClientRect()
          const paper = document.querySelector('.vw-gallery-draft-scroll :is(.vw-gallery-preview-viewport,.vw-flow-paper)')?.getBoundingClientRect()
          return title && title.top >= 0 && title.bottom > title.top && pane && paper && paper.height > 0 && paper.width > 0
            && paper.left >= pane.left - 1 && paper.top >= pane.top - 1 && paper.right <= pane.right + 1
            && paper.bottom <= pane.bottom + 1 && pane.right <= innerWidth + 1
        }, undefined, { timeout: 6000 })
        await captureFlow(name)
      }
      const flow = () => page.locator('[data-design-flow]')
      const press = async name => {
        const direct = flow().getByRole('button', { name, exact: true }).first()
        if (await direct.isVisible()) { await direct.click({ timeout: 8000 }); return }
        const pageActions = ['规划内容', '选择整体布局', '调整草稿主题', '检查整页', '按推荐补齐']
        if (pageActions.includes(name)) {
          await flow().getByRole('button', { name: '设计大纲', exact: true }).click()
          await flow().locator('summary[aria-label="页面操作"]').click()
        } else {
          await flow().getByRole('button', { name: '预览', exact: true }).click()
          await flow().locator('summary[aria-label="区域操作"]').click()
        }
        await direct.click({ timeout: 8000 })
      }
      let revision
      async function saved(trigger) {
        const response = page.waitForResponse(candidate => {
          if (!new URL(candidate.url()).pathname.endsWith('/session-artifact-get')) return false
          const request = candidate.request().postDataJSON()
          return request.sessionId === session && request.revisionId !== revision
        }, { timeout: 16000 })
        const [artifact] = await Promise.all([response, trigger()])
        const result = await artifact.json()
        assert.ok(result.ok, JSON.stringify(result.error))
        revision = result.receipt.revisionId
        await page.locator('[data-draft-revision="' + revision + '"] [data-design-flow]').waitFor({ timeout: 6000 })
        assert.equal(calls.length, 0)
        return result.doc.pages[0]
      }
      const rows = [{ 部门: '研发', 在岗人数: 92 }, { 部门: '销售', 在岗人数: 54 }, { 部门: '运营', 在岗人数: 41 }, { 部门: '财务', 在岗人数: 13 }]
      const main = { title: '各部门在岗人数（人）', componentId: 'chart.bar', example: { dataset: 'staff', mapping: { category: '部门', value: '在岗人数' } } }
      const table = { areaId: 'detail', componentId: 'ui.table', title: '在岗人数核对', example: { dataset: 'staff', mapping: { rows: '部门', detail: ['部门','在岗人数'] } } }
      const render = { action: 'render', areaId: 'staff' }
      try {
        if (process.env.ZX_DESIGN_MATRIX === '1') {
          const quickPlans = [
            ['现状概览', 'overview'], ['趋势分析', 'trends'], ['对比排名', 'comparison'],
            ['招聘漏斗', 'hiring'], ['组织画像', 'organization'], ['项目进度', 'project'],
          ]
          for (const [name, id] of quickPlans) {
            const startedAt = performance.now()
            const quick = await receive(session, () => pane.getByRole('button', { name, exact: true }).click({ timeout: 8000 }))
            assert.ok(quick.doc.pages[0].blocks.length)
            assert.equal(unexpectedDraftRequests, 0, name + ' must generate without the planning model')
            console.log('Local quick plan:', id, quick.doc.pages[0].blocks.length, 'components in', Math.round(performance.now() - startedAt), 'ms')
            if (id === 'overview') {
              await checkFit('preset-overview')
              await page.setViewportSize({ width: 1024, height: 660 })
              await page.emulateMedia({ colorScheme: 'dark' })
              await checkFit('preset-overview-dark')
              await page.emulateMedia({ colorScheme: 'light' })
              await page.setViewportSize({ width: 1480, height: 944 })
            }
            session = await openNew()
          }
          await startGalleryCreation(page, '从模板创建')
          await page.getByRole('button', { name: '概览汇报', exact: true }).click()
          const monthly = page.locator('.vw-gallery-card').filter({ has: page.getByRole('heading', { name: '月度经营概览', exact: true }) })
          await monthly.getByRole('button', { name: '使用模板', exact: true }).click()
          await page.waitForFunction(() => document.querySelector('.vw-gallery-chat [data-composer-input]')?.textContent?.includes('沿用模板的布局和组件'), undefined, { timeout: 8000 })
          const templateSession = await pane.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation')
          if (!await pane.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, pane)
          const copied = await receive(templateSession, () => send.click({ timeout: resultTimeout }))
          assert.equal(copied.doc.name, '月度经营概览')
          assert.ok(copied.doc.pages.length > 1)
          assert.equal(unexpectedDraftRequests, 0)
          console.log('Local template:', copied.doc.pages.length, 'pages')
          // Its multi-page layout is still inspected using the shared preview.
          await checkFit('preset-template')
          session = await openNew()
          const direct = await receive(session, () => enter('会议投屏，比较各实验室耗电量和月度变化，下面放明细'))
          assert.equal(direct.doc.name, '实验室耗电量分析')
          assert.equal(direct.doc.pages[0].blocks.length, 3)
          await checkFit('00-direct')
          await page.setViewportSize({ width: 1366, height: 720 })
          await checkFit('00-direct-short')
          await page.setViewportSize({ width: 1480, height: 944 })
          session = await openNew()
          const samples = [{ 岩芯: 'X-01', 孔隙率: 16.2 }, { 岩芯: 'X-02', 孔隙率: 10.3 }, { 岩芯: 'X-03', 孔隙率: 21.8 }]
          saveDesign({ action: 'plan', width: 1440, height: 900, areas: [
            { id: 'list', title: '取样记录', columns: 4 },
            { id: 'porosity', title: '孔隙率', columns: 8, suggestion: '按岩芯编号比较孔隙率' },
          ] }, { title: '砂岩岩芯孔隙率' })
          await saved(() => enter('逐步设计砂岩岩芯孔隙率对比，先看分区，左边取样记录，右边比较孔隙率。'))
          await flow().locator('[data-flow-area="porosity"] button').click()
          await press('查看建议')
          saveDesign({ action: 'render', areaId: 'porosity' }, { draftExamples: [{ id: 'cores', rows: samples }],
            charts: [{ title: '孔隙率（%）', componentId: 'chart.bar', example: { dataset: 'cores', mapping: { category: '岩芯', value: '孔隙率' } } }] })
          const other = await saved(() => answerQuestion(page, '采用推荐'))
          assert.equal(other.blocks.length, 1)
          assert.deepEqual(other.blocks[0].draftExample.rows, samples)
          await flow().locator('[data-flow-area="list"][data-empty=true]').waitFor({ timeout: 5000 })
          await captureFlow('00-unfamiliar')
          await flow().locator('[data-flow-area="list"] button').click()
          await press('查看建议')
          const skipped = await saved(() => answerQuestion(page, '稍后处理'))
          assert.ok(skipped.draftContext.design.areas[0].deferred)
          assert.deepEqual(skipped.blocks, other.blocks)
          const continued = await saved(() => press('继续设计'))
          assert.equal(continued.draftContext.design.areas[0].deferred, false)
          assert.deepEqual(continued.blocks, other.blocks)
          session = await openNew()
          revision = undefined
        }
        askDesign('这份看板主要帮谁解决问题？', ['负责人看团队配置','员工核对档案'])
        askDesign('在哪里查看？', ['会议室横屏','手机竖屏'])
        saveDesign({ action: 'frame', width: 1600, height: 900 }, { title: '团队人员配置', purpose: '负责人在例会上核对各部门的人员配置' })
        await enter('我想做一个人力资源看板')
        await questionPanel(page).waitFor({ timeout: 10000 })
        await captureFlow('01-goal')
        await answerQuestion(page, '负责人看团队配置')
        await questionPanel(page).getByText('手机竖屏').waitFor({ timeout: 8000 })
        await captureFlow('02-size')
        const frame = await saved(() => answerQuestion(page, '会议室横屏'))
        assert.equal(frame.blocks.length, 0)
        await captureFlow('03-frame')
        askDesign('要在会上核对哪些内容？', ['部门配置','核对明细','招聘安排'], true)
        saveDesign({ action: 'plan', areas: [
          { id: 'staff', title: '部门配置', role: 'main', columns: 7, intent: '哪个部门在岗人数最多？', suggestion: '条形图便于比较各部门人数', question: '部门配置先看什么？', options: ['在岗人数','编制人数'] },
          { id: 'detail', title: '核对明细', role: 'detail', columns: 5, intent: '各部门人数是多少？', suggestion: '表格方便逐项核对' },
        ] })
        await press('规划内容')
        const panel = questionPanel(page)
        for (const name of ['部门配置','核对明细']) await panel.getByText(name, { exact: true }).click({ timeout: 8000 })
        await captureFlow('04-content')
        await saved(() => panel.locator('footer').getByRole('button').last().click())
        await flow().getByRole('button', { name: '设计大纲', exact: true }).click()
        await captureFlow('05-outline')
        await press('选择整体布局')
        await questionPanel(page).getByText('概览汇报').waitFor({ timeout: 8000 })
        await captureFlow('05-layout')
        const fit = await saved(() => answerQuestion(page, '概览汇报'))
        assert.ok(fit.draftContext.design.layoutConfirmed)
        assert.equal(fit.draftContext.design.layoutId, 'overview')
        assert.equal(fit.blocks.length, 0)
        await press('选择表达')
        await panel.waitFor({ timeout: 8000 })
        await captureFlow('06-question')
        saveDesign(render, { draftExamples: [{ id: 'staff', rows }], charts: [main] })
        const partial = await saved(() => answerQuestion(page, '在岗人数'))
        assert.equal(partial.blocks.length, 1)
        await captureFlow('07-partial')
        page = await restart()
        await openWorkbenchPanel(page)
        await waitForGalleryBinding(page)
        await page.setViewportSize({ width: 1480, height: 944 })
        const history = page.getByRole('region', { name: '历史会话', exact: true })
        const toggle = history.getByRole('button', { name: '历史会话', exact: true })
        if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
        await history.locator('[data-gallery-session-id="' + session + '"]').click({ timeout: 10000 })
        await page.locator('[data-draft-revision="' + revision + '"] [data-flow-area="detail"][data-empty=true]').waitFor({ timeout: 12000 })
        await captureFlow('08-resume')
        const chat = page.getByRole('complementary', { name: '会话', exact: true })
        if (!await chat.getByRole('button', { name: /dsv4/iu }).first().isVisible()) await useTestModel(page, chat)
        saveDesign({ action: 'render', areaId: 'staff' }, { charts: Array.from({ length: 4 }, () => table) })
        calls.push(['visual_workbench', { kind: 'draft', repairAreaId: 'detail', charts: [table] }])
        const full = await saved(() => press('按推荐补齐'))
        assert.deepEqual(full.blocks[0], partial.blocks[0])
        await checkFit('09-complete')
        await page.setViewportSize({ width: 1280, height: 660 })
        await checkFit('09-short')
        await page.getByRole('button', { name: '展开侧栏', exact: true }).click()
        await checkFit('09-sidebar')
        await page.getByRole('button', { name: '收起侧栏', exact: true }).click()
        await page.setViewportSize({ width: 1480, height: 944 })
        const textEdit = await saved(async () => {
          await chat.locator('[data-composer-input][contenteditable="true"]').first().fill('设计区域「部门配置」，换成折线图')
          await chat.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().click()
        })
        assert.equal(textEdit.blocks[0].componentId, 'chart.line')
        assert.deepEqual(textEdit.blocks[0].draftExample, full.blocks[0].draftExample)
        assert.deepEqual(textEdit.blocks[1], full.blocks[1])
        await checkFit('09-text-replacement')
        const staffSelection = flow().locator('[data-flow-area="staff"] > button')
        if (await staffSelection.getAttribute('aria-pressed') !== 'true') await staffSelection.click()
        askDesign('更适合看人数还是占比？', ['横向条形图','环形图看占比'])
        await press('更换组件')
        await questionPanel(page).getByText('环形图看占比').waitFor({ timeout: 8000 })
        await captureFlow('10-variants')
        saveDesign(render, { charts: [{ ...main, title: '在岗人数占比', componentId: 'chart.pie' }] })
        const edited = await saved(() => answerQuestion(page, '环形图看占比'))
        assert.deepEqual(edited.blocks[1], full.blocks[1])
        assert.equal(edited.blocks[0].componentId, 'chart.pie')
        await page.emulateMedia({ colorScheme: 'dark' })
        await press('调整草稿主题')
        await saved(() => answerQuestion(page, '深色'))
        await captureFlow('11-edit-dark')
        await page.setViewportSize({ width: 900, height: 850 })
        await checkFit('12-narrow')
        await page.setViewportSize({ width: 1480, height: 944 })
        await page.emulateMedia({ colorScheme: 'light' })
        await press('调整草稿主题')
        await saved(() => answerQuestion(page, '浅色'))
        const reviewed = await saved(() => press('检查整页'))
        assert.ok(reviewed.draftContext.design.checked)
        await captureFlow('13-review')
        await page.locator('.vw-gallery-draft-preview > footer button').last().click()
        for (const block of edited.blocks) await page.locator('[data-canvas-block="' + block.id + '"]').waitFor({ timeout: 10000 })
        await captureFlow('14-canvas')
      } catch (error) {
        await captureFlow('error')
        console.log((await page.locator('.vw-gallery-chat').innerText().catch(() => '')).slice(-540))
        throw error
      }
      return
    }
    for (const [width, colorScheme] of [[1480, 'light'], [1480, 'dark'], [800, 'light']]) {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme })
      await page.locator('.vw-gallery-shell[data-preview-theme="' + colorScheme + '"]').waitFor()
      await composer.waitFor()
      await captureDesign('entry-' + width + '-' + colorScheme)
      assert.ok(await pane.evaluate(node => node.scrollWidth <= node.clientWidth + 1))
      assert.equal(await pane.locator('[data-gallery-conversation]').getAttribute('data-gallery-conversation'), session)
    }
    await page.setViewportSize({ width: 1480, height: 944 })
    assert.equal(await pane.getByRole('button', { name: '分步设计', exact: true }).count(), 0)
    const first = await receive(session, () => enter('会议投屏，比较各实验室耗电量和月度变化，下面放明细'))
    const cards = first.doc.pages[0].blocks
    assert.deepEqual(cards.map(block => block.componentId), ['chart.bar', 'chart.line', 'ui.table'])
    assert.ok(cards.every(card => card.draftExample?.rows.length))
    const chat = pane.locator('.vw-gallery-draft-chat')
    const check = async () => {
      const draftBounds = await preview.boundingBox()
      const chatBounds = await chat.boundingBox()
      assert.ok(Math.abs(draftBounds.x - chatBounds.x - chatBounds.width) <= 1)
      assert.ok(draftBounds.width > chatBounds.width)
      assert.equal(await preview.getAttribute('data-draft-revision'), first.receipt.revisionId)
    }
    const marks = preview.locator('.zx-infinite-card')
    await marks.nth(2).waitFor({ timeout: resultTimeout })
    await preview.getByText('实验室耗电量分析', { exact: true }).first().waitFor()
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      await page.locator('.vw-gallery-shell[data-preview-theme="' + colorScheme + '"]').waitFor({ timeout: 6000 })
      await check()
      await captureDesign(colorScheme)
    }
    await page.emulateMedia({ colorScheme: 'light' })
    const second = await marks.nth(1).boundingBox()
    await page.mouse.click(second.x + 32, second.y + 18)
    await page.waitForFunction(() => document.querySelector('.vw-gallery-draft-chat [data-composer-input]')?.textContent.includes('只修改第2张'), undefined, { timeout: 5000 })
    await composer.fill('')
    await page.setViewportSize({ width: 936, height: 828 })
    await check()
    await preview.locator('[data-preview-review="reflowed"], [data-preview-review="fallback"]').waitFor({ timeout: 6000 })
    await captureDesign('narrow')
    assert.equal(await preview.locator('.zx-infinite-card').count(), 3)
    assert.ok(await preview.locator('table').evaluate(table => table.parentElement.scrollWidth <= table.parentElement.clientWidth + 2))
    await pane.getByText('草稿已生成，可以在右侧审阅。', { exact: true }).first().waitFor({ timeout: 6000 })
    await page.getByRole('button', { name: '展开侧栏', exact: true }).click()
    await check()
    await page.getByRole('button', { name: '收起侧栏', exact: true }).click()
    await page.setViewportSize({ width: 1480, height: 944 })
    const other = await openNew()
    const direct = await receive(other, () => enter('会议投屏，比较各实验室耗电量和月度变化，下面放明细'))
    assert.equal(direct.doc.name, '实验室耗电量分析')
    assert.ok(direct.doc.pages[0].blocks.every(card => card.draftExample?.rows.length))
    await captureDesign('direct')
    await preview.getByRole('button', { name: '进入画布编辑', exact: true }).click()
    await page.locator('.vw-canvas-shell').waitFor({ timeout: resultTimeout })
    await page.locator('.vw-chat-overlay [data-gallery-conversation="' + other + '"]').waitFor({ timeout: resultTimeout })
    const overlay = page.locator('.vw-chat-overlay')
    const work = page.locator('.vw-workspace-canvas')
    await work.locator('[data-canvas-grip]').first().click()
    const rename = async title => {
      await overlay.getByText(/作用范围 · 已选 1 张卡片/).first().waitFor()
      await overlay.locator('[data-composer-input][contenteditable="true"]').first().fill('标题改为「' + title + '」')
      await overlay.getByRole('button', { name: /^(发送消息|发送|Send(?: message)?)(?:\s|$)/iu }).first().click()
      await work.getByRole('region', { name: title, exact: true }).waitFor({ timeout: resultTimeout })
      await page.locator('.vw-workspace-header').getByText('未保存', { exact: true }).waitFor()
    }
    await rename('本月耗电对比')
    await rename('耗电复核')
    await page.locator('.vw-workspace-header').getByRole('button', { name: '撤销', exact: true }).click()
    await work.getByRole('region', { name: '本月耗电对比', exact: true }).waitFor()
    console.log('Canvas native chat changed the same selected draft twice before saving. Undo restored only the last edit.')
    console.log('Guided draft, direct draft, scoped card click, unbound source, light and dark, responsive layout and canvas handoff passed.')
    return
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
          const menu = toolbar.locator('summary[aria-label="草稿视图"]')
          async function zoom(name) {
            await menu.click()
            await toolbar.getByRole('button', { name, exact: true }).click()
          }
          await zoom('适应整页')
          await zoom('恢复原始大小')
          assert.equal(await menu.locator('span').first().textContent(), '100%')
          await zoom('适应宽度')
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
    await page.locator('.vw-gallery-shell').getByRole('button', { name: '我的数图', exact: true }).click()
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
    const completion = pane.getByText('草稿修改已保存，可以在右侧审阅。', { exact: true })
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
    for (const sidebarOpen of [false, true]) {
      const boundaries = await preview.evaluate(node => {
        const main = node.closest('.vw-gallery-main').getBoundingClientRect()
        const draft = node.getBoundingClientRect()
        const chat = node.nextElementSibling.getBoundingClientRect()
        return [Math.abs(draft.right - main.right), Math.abs(draft.left - chat.right), Math.abs(draft.bottom - main.bottom)]
      })
      assert.ok(boundaries.every(gap => gap <= 1), `Draft has a gutter with sidebar open=${sidebarOpen}: ${boundaries}`)
      await page.getByRole('button', { name: sidebarOpen ? '收起侧栏' : '展开侧栏', exact: true }).click()
    }
    console.log('Final desktop: the draft filled the workbench area right of the conversation with the sidebar expanded and collapsed.')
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
  assert.ok((await preview.boundingBox()).x > (await attendanceChat.boundingBox()).x)
  if (capture) await capture('attendance-first-draft', pane)
  console.log('Final desktop: the original attendance request produced one titled draft immediately with three purpose-specific cards and the native conversation on the left.')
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
        const cards = preview.locator('.zx-infinite-card')
        await cards.getByText(title, { exact: true }).waitFor()
        await cards.getByText('待办交叉表', { exact: true }).waitFor()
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
  assert.equal(await Promise.race([pendingGeneration.promise, idleDeadline(resultTimeout)]), true)
  await stopGeneration.click({ timeout: resultTimeout })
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
    correctedCall: draftSummary(recovered.doc, recovered.receipt), cancellationPrompt, retainedRevision: recovered.receipt.revisionId,
    retriedRevision: retried.receipt.revisionId, originalSession: failedSession, switchedSession: nextSession })

  await startGalleryCreation(page, '从模板创建')
  await page.getByRole('button', { name: '概览汇报', exact: true }).click()
  const monthly = page.locator('.vw-gallery-card').filter({ has: page.getByRole('heading', { name: '月度经营概览', exact: true }) })
  await monthly.getByRole('button', { name: '使用模板', exact: true }).click()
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
  // Applying a theme can initialize the editing context on a template page.
  const pageContent = ({ draftContext, ...content }) => content
  assert.deepEqual(newest.doc.pages.map(pageContent), templateDraft.doc.pages.map(pageContent))
  for (const item of newest.doc.pages) {
    const ids = new Set(item.blocks.map(block => block.id))
    for (const region of item.draftContext?.regions ?? []) {
      assert.ok(region.blockIds.every(id => ids.has(id)), 'Editing regions must reference blocks on the same page')
    }
  }
  // The second preview can be ready before its native transcript has finished folding the tool group.
  const sameTitle = pane.locator('.vw-result-card').filter({ hasText: templateDraft.receipt.title })
  await sameTitle.nth(1).waitFor({ state: 'attached', timeout: resultTimeout })
  await send.waitFor({ timeout: resultTimeout })
  await stopGeneration.waitFor({ state: 'hidden', timeout: resultTimeout })
  await preview.getByRole('button', { name: '收起草稿预览', exact: true }).click()
  const previous = sameTitle.first()
  const previousButton = previous.getByRole('button', { name: '查看草稿', exact: true })
  await revealResultButton(page, previous, previousButton)
  await previousButton.click()
  await preview.waitFor()
  assert.equal(await preview.getAttribute('data-draft-revision'), templateDraft.receipt.revisionId)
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

async function assertWorkspaceGeometry(page, canvas) {
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  const { dock, library, expand, collapse } = libraryControl(page)
  if (!await expand.isVisible()) await page.getByRole('button', { name:'组件栏',exact:true }).click()
  if (!await library.isVisible()) await expand.click()
  await library.waitFor()
  assert.equal(await chatControl(page).getAttribute('aria-pressed'), 'false', 'The canvas opens with AI chat closed')
  for (const size of [{ width: 1160, height: 760 }, { width: 520, height: 680 }]) {
    await page.setViewportSize(size)
    await settleScreen(page)
    if (!await library.isVisible()) await expand.click()
    await library.waitFor()
    await settleScreen(page, library)
    const expandedCanvas = await canvas.boundingBox()
    const libraryRect = await library.boundingBox()
    const shellRect = await page.locator('.vw-canvas-shell').boundingBox()
    assert.ok(expandedCanvas)
    assert.ok(libraryRect && shellRect && libraryRect.x >= shellRect.x && libraryRect.width <= 423
      && libraryRect.x+libraryRect.width <= shellRect.x+shellRect.width+1)
    await library.getByRole('searchbox').fill('chart.bar')
    await library.locator('.vw-library-preview svg').first().waitFor({ timeout: 6000 })
    await collapse.click()
    await library.waitFor({ state: 'hidden' })
    await expand.waitFor()
    await settleScreen(page)
    const before = await canvas.boundingBox()
    const toolbar = await dock.boundingBox()
    assert.ok(before && toolbar && toolbar.y + toolbar.height <= libraryRect.y + 1)
    assert.deepEqual(expandedCanvas, before)
    await page.getByRole('button',{name:'收起组件栏',exact:true}).click()
    await settleScreen(page)
    assert.ok((await canvas.boundingBox()).height >= before.height + 25)
    await page.getByRole('button',{name:'组件栏',exact:true}).click()
    await settleScreen(page)
    assert.deepEqual(await canvas.boundingBox(), before)
    const chat = await setChatVisible(page, true)
    const chatRect = await chat.boundingBox()
    const withChat = await canvas.boundingBox()
    assert.ok(chatRect && Math.abs(chatRect.x - shellRect.x) <= 2, 'Chat stays on the left edge')
    if (shellRect.width > 820) assert.ok(Math.abs(withChat.x - chatRect.x - chatRect.width) <= 2)
    else assert.deepEqual(withChat, before, 'Narrow windows open the left drawer over the scene')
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
    const key = 'zx-visual-workbench:insert-bar'
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  }, originalLibraryPreference)
}

async function verifyProjectConversation(page, proxyPort) {
  const header = await openWorkbench(page)
  const preferences = await page.evaluate(() => ({
    lastProject: localStorage.getItem('zx-visual-workbench:last-project'),
    layout: localStorage.getItem('zx-visual-workbench:layout'),
    library: localStorage.getItem('zx-visual-workbench:insert-bar'),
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
  await assertWorkspaceGeometry(page, canvas)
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
    await page.getByRole('navigation', { name: /^(全局面板|Global panels)$/iu }).screenshot({
      path: join(root, 'dist/dce-super-harness/zx-visual-workbench-navigation.png'), scale: 'css',
    })
    await collapse.click()
  }

  await restoreLibraryPreference(page)
  await stop()
  const reopenedPage = await start(proxyPort)
  preferenceTab = reopenedPage
  const reopenedHeader = await openWorkbench(reopenedPage)
  await reopenedHeader.getByRole('button', { name: /^(项目管理|Projects)$/iu }).click()
  const projectRow = reopenedPage.getByRole('row').filter({ has: reopenedPage.getByTitle(projectName, { exact: true }) })
  await projectRow.getByRole('button', { name: /^(打开|Open)$/iu }).click()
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
  if ((galleryMode || projectMode || startupPreferenceMode) && !(nativeDraftMode && process.env.ZX_VISUAL_DRAFT_PROFILE === 'default')) {
    acceptanceProfile = await mkdtemp(join(dirname(await realpath(installer)), acceptancePrefix))
  }
  let proxyPort
  if (!nativeDraftMode) {
    await listen(model)
    proxyPort = await listen(proxy)
  }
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
  } else if (studioMode || aiChartMode) {
    await verifyInstalledStudio(page, proxyPort)
  } else if (designMode || draftSaveMode || usageMode || resizeMode || threeTurnMode || historyTitlesMode) {
    await openWorkbenchPanel(page)
    await waitForGalleryBinding(page)
    await verifyGalleryEntry(page, process.env.ZX_VISUAL_DESKTOP_SCREENSHOT === '1'
      ? (name, element) => element.screenshot({ path: join(dirname(installer), `${name}.png`), scale: 'css' }) : undefined)
    console.log('Final desktop: the welcome routes opened the native composer, the component picker and the board choices.')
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
    if (acceptanceProfile && (projectMode || galleryMode)) {
      console.error('Desktop gallery state:', await page.evaluate(() => ({
        home: !!document.querySelector('[data-dce-hero-mark]'),
        gallery: !!document.querySelector('.vw-gallery-shell'),
        welcome: !!document.querySelector('.vw-gallery-welcome'),
        actions: document.querySelectorAll('.vw-welcome-action:enabled').length,
        hasError: !!document.querySelector('.vw-gallery-shell [role=alert]'),
      })).catch(() => undefined))
    }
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
