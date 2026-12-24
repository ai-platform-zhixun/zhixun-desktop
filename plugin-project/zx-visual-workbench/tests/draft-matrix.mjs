import assert from 'node:assert/strict'
import { cp, mkdtemp, realpath, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { assertDraftLayout, assertPendingSources, createMiMoAcceptanceClient, draftCases, draftEvidence, draftSummary } from './draft-acceptance.mjs'

const realModel = process.argv.includes('--mimo')
const attendanceOnly = process.argv.includes('--attendance')
const replacementOnly = process.argv.includes('--replacement')
const refinementOnly = process.argv.includes('--refinement')
assert.ok(!refinementOnly || realModel, '--refinement requires --mimo')
const forceReplacementModel = process.argv.includes('--model-replacement')
const host = realModel ? 'mimo-host' : 'host'
const root = resolve(import.meta.dirname, '..')
const repo = resolve(root, '../..')
const modules = join(repo, 'node_modules/.pnpm')
const require = createRequire(import.meta.url)
const esbuild = require(join(modules, 'esbuild@0.28.2/node_modules/esbuild'))
const imports = {
  '@deepseek-ai/dsh-llm': 'packages/llm/llm/lib/index.js',
  '@deepseek-ai/dsh-tools': 'packages/core/tools/lib/index.js',
  '@deepseek-ai/dsh-tools/pipeline': 'packages/core/tools/lib/pipeline.js',
}
const fromRepo = path => import(pathToFileURL(join(repo, path)).href)
const tempParent = await realpath(tmpdir())
const tempPrefix = 'zx-draft-matrix-'
const temp = await mkdtemp(join(tempParent, tempPrefix))

const questions = process.argv.includes('--pilot-questions')
const corrections = process.argv.includes('--pilot-corrections')
const pilot = process.argv.includes('--pilot') || questions || corrections
const usage = { total: 0, reserved: 0, unknown: 0, calls: 0, stopped: false }
async function liveProvider() {
  const send = await createMiMoAcceptanceClient(pilot ? 'mimo-v2.6-flash' : undefined)
  return async (messages, tools, signal = AbortSignal.timeout(120000), maxTokens = 6000) => {
    const reserve = Buffer.byteLength(JSON.stringify({ messages, tools })) + maxTokens + 4096
    if (pilot && (usage.stopped || usage.total + usage.unknown + usage.reserved + reserve > 2_000_000)) {
      usage.stopped = true
      throw new Error('Pilot budget reached')
    }
    usage.reserved += reserve
    usage.calls++
    let result
    try {
      result = await (await send({ messages, tools, maxTokens }, signal)).json()
      const tokens = result.usage?.total_tokens
      if (pilot && !(Number.isSafeInteger(tokens) && tokens > 0)) throw Error('Missing usage')
      usage.total += tokens ?? 0
    } catch (error) {
      usage.unknown += reserve
      if (pilot && /HTTP 40|Missing usage|HTTP 429|fetch failed/u.test(error.message)) usage.stopped = true
      throw error
    } finally {
      usage.reserved -= reserve
    }
    assert.ok(result.choices?.[0]?.message, 'MiMo response did not include a message')
    return result.choices[0].message
  }
}

async function runtime() {
  const bundle = join(temp, 'matrix.mjs')
  await cp(join(root, 'dist/assets'), join(temp, 'assets'), { recursive: true })
  await esbuild.build({
    stdin: { resolveDir: root, contents: `
      export * from './src/host/gallery-draft-intent'
      export { CanvasSessions } from './src/host/canvas-sessions'
      export * from './src/host/draft-refinement'
      export * from './src/host/gallery-workspace'
      export * from './src/host/project-conversation-native'
      export * from './src/host/projects'
      export * from './src/host/routes'
      export * from './src/host/session-artifacts'
      export * from './src/host/session-tools'
      export * from './src/host/session-workbench'
      export * from './src/host/storage'
      export * from './src/host/templates'
      export * from './src/shared/workbenchScope'
      export * from './src/shared/draftBusinessCandidates'
      export * from './src/shared/draftComponentGuidance'
      export * from './src/host/draft-aggregation'
      export * from './src/host/draft-facts'
      export * from './src/shared/draftRegions'
    ` },
    outfile: bundle, bundle: true, platform: 'node', format: 'esm', loader: { '.md': 'text' },
    alias: { xlsx: join(modules, 'xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs') },
    plugins: [{ name: 'workbench-runtime', setup(build) {
      // The pilot only exercises registered draft components, never the external example gallery.
      if (pilot) build.onLoad({ filter: /vendor[\\/]echarts-examples[\\/]manifest\.json$/ }, () => ({
        contents: '{"entries":[],"commit":"pilot"}', loader: 'json',
      }))
      if (pilot) build.onResolve({ filter: /vendor[\\/]echarts-examples[\\/]manifest\.json$/ }, () => ({
        path: join(root, 'vendor/echarts-examples/manifest.json'),
      }))
      build.onResolve({ filter: /^@deepseek-ai\/dsh-(llm|tools(?:\/pipeline)?)$/ }, ({ path }) => ({
        path: pathToFileURL(join(repo, imports[path])).href, external: true,
      }))
    } }],
  })
  return Promise.all([
    import(pathToFileURL(bundle).href),
    fromRepo('vendor/cordis/lib/index.js'),
    fromRepo('packages/core/system-prompt/lib/index.js'),
    fromRepo(imports['@deepseek-ai/dsh-tools']),
    fromRepo('packages/core/scope/lib/index.js'),
    fromRepo(imports['@deepseek-ai/dsh-llm']),
  ])
}

let ctx
let artifacts
try {
  if (questions || corrections) {
    const { readFile } = await import('node:fs/promises')
    const previous = JSON.parse(await readFile(join(repo, 'dist/draft-six-20261212', corrections ? 'questions' : 'real', 'usage.json'), 'utf8'))
    if (!previous.finished) {
      const log = await readFile(join(repo, 'dist/draft-six-20261212/pilot.log'), 'utf8')
      assert.ok(log.trimEnd().endsWith('Finished { total: ' + previous.total + ', reserved: 0, unknown: 0, calls: ' +
        previous.calls + ', stopped: false }'), 'Wait for the main run to finish')
    }
    Object.assign(usage, previous)
  }
  const ask = realModel ? await liveProvider() : undefined
  const [source, { Context }, { default: SystemPrompt }, { default: Tools, validateJsonSchemaValue },
    { createScope, scopeTarget }, { default: Llm, createUserMessage, markAgentLoopRequest }] = await runtime()
  const { GalleryWorkspaceStore, ProjectStore, SessionArtifactStore, draftFallbackInput, evaluateDraftTurn, allowsWorkbenchComponent,
    executeVisualWorkbench, loadBundledTemplates, loadCatalog, mountRoutes, refineGalleryBrief, registerProjectConversationScope,
    registerVisualWorkbenchTools, storageRootOf } = source
  const storage = storageRootOf(join(temp, 'profile'))
  const limits = { maxDocumentBytes: 1024 * 1024, maxRevisions: 20 }
  artifacts = new SessionArtifactStore(storage, limits)
  const catalog = await loadCatalog()
  assert.ok(catalog.length >= 80)
  const componentIds = new Set(catalog.map(item => item.id))
  const projects = { findBySession: async () => undefined, canvas: new source.CanvasSessions() }
  const sessions = new Map()
  const workspace = { id: 'matrix-workspace', name: '数图工作区', get sessionIds() { return [...sessions.keys()] } }
  const cwd = storage.resolve('gallery-workspace/workspace')
  const gallery = new GalleryWorkspaceStore(storage, {
    findWorkspace: async id => id === workspace.id ? workspace : undefined,
    createWorkspace: async () => workspace,
    createOrRecoverSession: async (_workspace, id, name) => sessions.set(id, name),
    listSessions: async () => [...sessions].map(([id, name]) => ({ id, name })),
    async renameSessionTitle(_workspace, id, previous, title) {
      if (sessions.get(id) !== previous) return false
      sessions.set(id, title)
      return true
    },
  })
  const templates = await loadBundledTemplates()
  const template = templates.find(doc => doc.id === 'template-monthly')
  assert.ok(template?.pages.length > 1 && template.pages[1].blocks.length)
  const routes = new Map()
  mountRoutes({ effect: effect => effect() }, { fetch: { register(route) { routes.set(route.path, route.fetch); return () => {} } } },
    { store: new ProjectStore(storage, limits), storage, sessions: artifacts, galleryWorkspace: gallery,
      templates: () => templates, componentIds: async () => componentIds })
  async function post(route, body) {
    const path = '/api/zx-visual-workbench/' + route
    const response = await routes.get(path)(new Request('http://localhost' + path, { method: 'POST', body: JSON.stringify(body) }))
    const result = await response.json()
    assert.equal(result.ok, true, JSON.stringify(result))
    return result
  }
  ctx = new Context()
  const runtimePackage = name => import(pathToFileURL(resolve(import.meta.dirname, '../../../packages', name, 'lib/index.js')))
  const { ToolStep } = await import(pathToFileURL(resolve(import.meta.dirname, '../../../packages/core/tools/lib/pipeline.js')))
  await ctx.plugin((await runtimePackage('session/session-data-persisted')).default)
  await ctx.plugin((await runtimePackage('session/session-projection')).default)
  await ctx.plugin(SystemPrompt, {})
  await ctx.plugin(Tools)
  await ctx.plugin(await runtimePackage('core/tool-registry-native'))
  await ctx.plugin(Llm)
  await ctx.plugin({ inject: ['tools'], apply: owner => {
    registerVisualWorkbenchTools(owner, artifacts, projects, gallery)
    registerProjectConversationScope(owner, projects, gallery, async () => componentIds, {
      artifacts, run: (input, owner) => executeVisualWorkbench(artifacts, input, owner),
    })
  } })

  if (questions || corrections) (await fromRepo('packages/interaction/tool-ask-user/lib/index.js')).apply(ctx)

  async function open(name, template) {
    const signal = AbortSignal.timeout(120000)
    const { activeSessionId: id } = sessions.size === 0
      ? await gallery.open(name, signal) : await gallery.createSession(name, signal)
    if (template) await post('gallery-creation-context', { sessionId: id, components: [], templateId: template.id })
    const history = []
    const agent = { id, session: { id, header: { cwd }, readonlyView() { return this }, deriveMessages: () => history } }
    await ctx.plugin({ inject: ['tools', 'systemPrompt'], apply: owner => { agent.ctx = createScope(owner, agent).ctx } })
    await ctx.serial(scopeTarget(agent), 'agent/created', { agent, source: 'new', signal })
    return { agent, history, conversation: [], turn: 0 }
  }

  async function turn(state, prompt, controlled, options = {}) {
    const started = performance.now()
    const { agent, history, conversation } = state
    const sessionId = agent.session.id
    const signal = AbortSignal.timeout(120000)
    const message = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: prompt }] })
    const turnNumber = ++state.turn
    ctx.emit(scopeTarget(agent, agent), 'agent/inbox/claimed', { agent, message, turn: turnNumber })
    const resolved = ToolStep.capture(ctx.tools, agent)
    const assembly = await ctx.systemPrompt.assemble({ scope: agent, toolStep: resolved, signal })
    const intent = gallery.draftTurnFor(sessionId).intent
    const schema = assembly.tools.find(tool => tool.name === 'visual_workbench')?.parameters
    assert.equal(Boolean(schema), !intent.needsUserChoice && (intent.draft || intent.semantic === true), 'The model tool set follows the draft turn policy')
    if (schema) {
      assert.equal(schema.properties.source, undefined)
      assert.deepEqual(schema.properties.kind.enum, ['draft'])
      assert.ok(schema.properties.charts.items.properties.componentId.enum.includes('chart.bar'))
    }
    const system = assembly.sections.map(section => section.text).concat(options.extra ?? []).join('\n')
    assert.match(system, /主页阶段不要要求上传数据/u)
    const context = assembly.contexts.map(section => section.text).filter(Boolean).join('\n')
    history.push(message)
    conversation.push({ role: 'user', content: prompt })
    const askModel = ask && (!intent.local || options.forceModel) && !intent.question && !options.controlled
    const tools = assembly.tools.map(tool => ({ type: 'function', function: tool }))
    let actual
    let modelCalls = 0
    let assistantText = ''
    const wireCalls = []
    if (askModel) {
      while (modelCalls < (options.maxModelCalls ?? 7) && !actual) {
        modelCalls++
        const result = await ask([{ role: 'system', content: system }, { role: 'user', content: context }, ...conversation], tools)
        assistantText = result.content ?? ''
        if (!result.tool_calls?.length) break
        conversation.push({ role: 'assistant', content: result.content ?? null, tool_calls: result.tool_calls,
          ...(result.reasoning_content ? { reasoning_content: result.reasoning_content } : {}) })
        for (const call of result.tool_calls) {
          const { name, arguments: argumentsJson } = call.function
          const args = JSON.parse(argumentsJson)
          wireCalls.push({ name, args })
          if (pilot && name === 'ask_user_question') {
            assistantText = JSON.stringify(args)
            break
          }
          const tool = ctx.tools.get(name)
          assert.ok(tool && assembly.tools.some(item => item.name === name), name)
          const violations = validateJsonSchemaValue(assembly.tools.find(item => item.name === name).parameters, args, '')
          try {
            assert.deepEqual(violations, [], 'Model arguments match the registered schema')
            const output = await tool.execute(args, { agent, signal })
            if (name === 'visual_workbench') actual = artifacts.get(sessionId, output.artifactId, output.revisionId)
            conversation.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(output) })
          } catch (error) {
            wireCalls.at(-1).error = error.message
            conversation.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify({ error: error.message }) })
          }
        }
        if (pilot && wireCalls.at(-1)?.name === 'ask_user_question') break
      }
    } else if (!options.controlled && (intent.local || intent.question)) {
      const scope = scopeTarget(agent, agent)
      const modelSelection = { provider: 'acceptance', model: 'acceptance' }
      await ctx.waterfall(scope, 'agent/pre-step', { agent, turn: turnNumber, step: 1, signal, messages: [message], modelSelection },
        async () => ({ kind: 'enter', messages: [message] }))
      const chunks = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({
        ...modelSelection, sessionId, messages: [message], tools: assembly.tools, signal,
      })))
      const block = chunks.find(chunk => chunk.type === 'block-end')?.block
      assert.ok(block, 'The local draft turn emitted a model block')
      if (block.type === 'text') assistantText = block.text
      else {
        assert.equal(block.name, 'visual_workbench')
        const output = await ctx.tools.get(block.name).execute(JSON.parse(block.arguments), { agent, signal })
        actual = artifacts.get(sessionId, output.artifactId, output.revisionId)
      }
    } else if (typeof controlled === 'object') {
      const output = await ctx.tools.get('visual_workbench').execute(controlled, { agent, signal })
      actual = artifacts.get(sessionId, output.artifactId, output.revisionId)
    } else {
      assistantText = controlled ?? ''
    }
    if (actual) {
      assertPendingSources(actual.doc)
      if (!options.template) assertDraftLayout(actual.doc)
      history.push({ role: 'tool', content: [{ type: 'text', text: '已生成样式草稿「' + actual.doc.name + '」。' }] })
      if (!askModel) conversation.push({ role: 'assistant', content: '已生成样式草稿「' + actual.doc.name + '」。' })
    } else if (assistantText) {
      history.push({ role: 'assistant', content: [{ type: 'text', text: assistantText }] })
      conversation.push({ role: 'assistant', content: assistantText })
    }
    gallery.endDraftTurn(sessionId, turnNumber, 'done')
    return { actual, evidence: { modelCalls, elapsedMs: Math.round(performance.now() - started), origin: askModel ? 'MiMo' : intent.question ? 'local clarification'
      : intent.local ? 'local recommendation' : 'controlled',
      remainingQuestions: intent.remainingQuestions, wireCalls, assistantText } }
  }

  const expectDraft = (result, predicate) => {
    assert.ok(result.actual, `No saved draft. ${JSON.stringify(result.evidence)}`)
    assert.ok(predicate(result.actual.doc), `Unexpected saved draft. ${JSON.stringify(draftSummary(result.actual.doc, result.actual.receipt))}`)
    return { ...result.evidence, ...draftSummary(result.actual.doc, result.actual.receipt) }
  }
  const run = async (scenario, check) => {
    if (attendanceOnly && scenario.id !== 'attendance-first-turn') return
    if (replacementOnly && scenario.id !== 'replace-current-card') return
    if (refinementOnly && scenario.id !== 'ai-refine') return
    try {
      draftEvidence(host, scenario, { result: 'pass', ...(await check()) })
    } catch (error) {
      draftEvidence(host, scenario, { result: 'fail', error: error.message })
      process.exitCode = 1
    }
  }
  const generate = async (name, prompt) => turn(await open(name), prompt, draftFallbackInput(evaluateDraftTurn([], prompt, false), false))
  const contains = (doc, componentId, props = {}) => doc.pages[0].blocks.some(block => block.componentId === componentId
    && Object.entries(props).every(([key, value]) => block.props[key] === value))

  if (pilot) {
    assert.ok(realModel)
    const { runPilot } = await import('./draft-pilot.mjs')
    await runPilot({ open, turn, usage, root, questions, corrections, artifacts, executeVisualWorkbench, reopen: (id, receipt) =>
      new SessionArtifactStore(storage, limits).get(id, receipt.artifactId, receipt.revisionId).doc })
  } else if (process.argv.includes('--replay')) {
    const { replay } = await import('./draft-replay.mjs')
    await replay({ artifacts, executeVisualWorkbench, catalog, source })
  } else if (process.argv.includes('--guided')) {
    const { guided } = await import('./draft-guided.mjs')
    await guided({ open, turn, catalog, source, artifacts, reopen: (id, receipt) =>
      new SessionArtifactStore(storage, limits).get(id, receipt.artifactId, receipt.revisionId).doc })
  } else if (process.argv.includes('--selection')) {
    if (realModel) {
      const { compareLive } = await import('./selection-live.mjs')
      await compareLive({ open, turn, catalog, source, usage, root,
        reopen: (id, receipt) => new SessionArtifactStore(storage, limits).get(id, receipt.artifactId, receipt.revisionId).doc })
    } else {
      const { compareLocal } = await import('./selection-local.mjs')
      await compareLocal({ catalog, source, artifacts })
    }
  } else await runMatrix()

  async function runMatrix() {
  await run({ id: 'replace-current-card', input: ['把「各部门离职率对比」换成饼图'],
    expected: '在同一作品的新版本中替换指定图卡。' }, async () => {
    const state = await open('example-replacement')
    const original = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '员工离职分析',
      charts: [{ componentId: 'chart.bar', title: '各部门离职率对比' }, { componentId: 'chart.line', title: '月度离职趋势' }] },
    { sessionId: state.agent.id, attachments: [], galleryDraft: true, signal: AbortSignal.timeout(5000) })
    const prompt = '把「各部门离职率对比」换成饼图'
    const result = await turn(state, prompt, { kind: 'draft', replaceBlocks: [{ blockId: original.doc.pages[0].blocks[0].id, componentId: 'chart.pie' }] },
      { forceModel: forceReplacementModel, maxModelCalls: 3 })
    const evidence = expectDraft(result, doc => contains(doc, 'chart.pie', { mode: 'pie' }))
    assert.equal(result.actual.receipt.artifactId, original.receipt.artifactId)
    assert.notEqual(result.actual.receipt.revisionId, original.receipt.revisionId)
    assert.deepEqual(result.actual.doc.pages[0].blocks[1], original.doc.pages[0].blocks[1])
    return evidence
  })
  await run(draftCases.quick, async () => ({ turns: 1,
    draft: expectDraft(await generate('direct', draftCases.quick.input[0]), doc => contains(doc, 'chart.funnel')) }))
  await run({ id: 'travel-geographic-selection', input: ['我要做一个出差统计概览', '做一个出差统计，重点看各省份出差次数',
    '做一个出差统计，只看各部门出差费用排名', '做一个出差统计，只看按月出差费用趋势'],
    expected: '通用出差草稿展示国内目的地。重点按省时地图优先，部门排名和月度走势各有对应主图。' }, async () => {
    const cases = [
      ['我要做一个出差统计概览', 'chart.line', true],
      ['做一个出差统计，重点看各省份出差次数', 'chart.map', true],
      ['做一个出差统计，只看各部门出差费用排名', 'chart.bar', false],
      ['做一个出差统计，只看按月出差费用趋势', 'chart.line', false],
    ]
    const drafts = []
    for (const [prompt, primary, includesMap] of cases) {
      const intent = evaluateDraftTurn([], prompt, false)
      const result = await turn(await open('travel-purpose'), prompt, draftFallbackInput(intent, false), { controlled: true })
      const draft = expectDraft(result, doc => contains(doc, primary))
      const blocks = result.actual.doc.pages[0].blocks
      assert.equal(blocks.find(block => block.componentId.startsWith('chart.'))?.componentId, primary)
      assert.equal(blocks.some(block => block.componentId === 'chart.map'), includesMap)
      assert.equal(result.evidence.modelCalls, 0)
      drafts.push(draft)
    }
    return { drafts }
  })
  if (ask) await run({ id: 'model-selected-travel-map',
    input: ['我要给负责人做出差统计，重点想知道员工都去了哪些国内城市，各地有多少次出差。请查一下组件目录再决定。'],
    expected: '模型查目录，选用中国地图展示目的地，并且成果自动保存。' }, async () => {
    const result = await turn(await open('model-selected-travel-map'),
      '我要给负责人做出差统计，重点想知道员工都去了哪些国内城市，各地有多少次出差。请查一下组件目录再决定。')
    const evidence = expectDraft(result, doc => contains(doc, 'chart.map'))
    assert.ok(evidence.modelCalls > 0)
    assert.ok(evidence.wireCalls.some(call => call.name === 'visual_workbench_catalog'))
    return evidence
  })
  await run({ id: 'selected-components-travel', input: ['我要做一个出差统计，用这几个插件'],
    expected: '使用已选组件，首轮直接保存草稿，保留选择顺序和饼图变体。' }, async () => {
    const state = await open('travel-statistics')
    const components = [{ id: 'chart.parallel' }, { id: 'chart.sunburst' }, { id: 'chart.pie', props: { mode: 'pie' } }]
    await post('gallery-creation-context', { sessionId: state.agent.id, components })
    const drafted = await turn(state, '我要做一个出差统计，用这几个插件')
    assert.equal(drafted.evidence.modelCalls, 0)
    const result = expectDraft(drafted, doc => doc.name === '出差统计' && contains(doc, 'chart.pie', { mode: 'pie' }))
    assert.deepEqual(drafted.actual.doc.pages[0].blocks.map(block => block.componentId), components.map(component => component.id))
    assert.ok(drafted.actual.doc.pages[0].blocks.every(block => /出差|差旅/u.test(block.title)))
    return result
  })
  await run({ id: 'custom-goal-examples', input: ['生成实验室检测耗时看板，用柱状图对比不同样本批次的检测分钟数，并用明细表核对同一批次。'],
    expected: '作品和卡片标题能说明检测目标，柱图与表格共享有样本批次和检测分钟数的示意记录。' }, async () => {
    const prompt = '生成实验室检测耗时看板，用柱状图对比不同样本批次的检测分钟数，并用明细表核对同一批次。'
    const result = await turn(await open('custom-goal-examples'), prompt, {
      kind: 'draft', title: '样本检测耗时', draftExamples: [{ id: 'lab', rows: [{ 样本批次: '试验批 A', 检测分钟: 32 }, { 样本批次: '试验批 B', 检测分钟: 48 }] }],
      charts: [
        { componentId: 'chart.bar', title: '各样本批次检测耗时', example: { dataset: 'lab', mapping: { category: '样本批次', value: '检测分钟' } } },
        { componentId: 'ui.table', title: '各样本批次检测耗时明细', example: { dataset: 'lab', mapping: { label: '样本批次', detail: '检测分钟' } } },
      ],
    })
    const evidence = expectDraft(result, doc => /检测|耗时/u.test(doc.name))
    const bar = result.actual.doc.pages[0].blocks.find(block => block.componentId === 'chart.bar')
    const table = result.actual.doc.pages[0].blocks.find(block => block.componentId === 'ui.table')
    assert.ok(/批次|检测|耗时/u.test(bar?.title) && /批次|检测|耗时/u.test(table?.title))
    assert.ok(bar?.draftExample?.rows.length && table?.draftExample?.rows.length, JSON.stringify(evidence.wireCalls))
    const { category, value: measure } = bar.draftExample.mapping
    assert.ok(/批次|batch/iu.test(category), category)
    assert.ok(/分钟|耗时|用时|minute|duration/iu.test(measure), measure)
    const tableDimension = table.draftExample.mapping.label ?? table.draftExample.mapping.category ?? category
    const tableMeasure = Object.keys(table.draftExample.rows[0]).find(column => column === measure)
      ?? Object.keys(table.draftExample.rows[0]).find(column => /分钟|耗时|用时|minute|duration/iu.test(column))
    const byBatch = (rows, dimension, metric) => rows.map(row => {
      assert.ok(typeof row[dimension] === 'string' && typeof row[metric] === 'number')
      return [row[dimension], row[metric]]
    }).sort(([a], [b]) => a.localeCompare(b))
    assert.deepEqual(byBatch(bar.draftExample.rows, category, measure), byBatch(table.draftExample.rows, tableDimension, tableMeasure))
    return evidence
  })
  await run({ id: 'semantic-selected-brief', input: ['用刚才选的，给财务看差旅花在哪儿'],
    expected: '模型识别未命中关键词的首稿请求，使用已选组件且只保存一次。' }, async () => {
    const state = await open('semantic-travel')
    const components = [{ id: 'chart.bar' }, { id: 'chart.pie', props: { mode: 'pie' } }]
    await post('gallery-creation-context', { sessionId: state.agent.id, components })
    const result = await turn(state, '用刚才选的，给财务看差旅花在哪儿', { kind: 'draft', title: '差旅费用分析' })
    assert.deepEqual(result.actual?.doc.pages[0].blocks.map(block => block.componentId), components.map(component => component.id))
    assert.equal(artifacts.list(state.agent.id).length, 1)
    return expectDraft(result, doc => /差旅|出差|费用/u.test(doc.name))
  })
  await run({ id: 'semantic-reorder-and-consult', input: ['把第二张放到最前面', '第一张图如果换成饼图，信息会丢掉什么？'],
    expected: '同一版本链重新排序，假设性咨询不提交修改。' }, async () => {
    const state = await open('semantic-order')
    const owner = { sessionId: state.agent.id, attachments: [], galleryDraft: true, signal: AbortSignal.timeout(5000) }
    const before = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '部门分析', charts: [
      { componentId: 'chart.bar', title: '各部门离职率' }, { componentId: 'chart.line', title: '月度离职趋势' },
      { componentId: 'ui.table', title: '部门明细' },
    ] }, owner)
    const [first, second, third] = before.doc.pages[0].blocks.map(block => block.id)
    const moved = await turn(state, '把第二张放到最前面', { kind: 'draft', moveBlock: { blockId: second, position: 1 } })
    assert.deepEqual(moved.actual?.doc.pages[0].blocks.map(block => block.id), [second, first, third])
    assert.equal(moved.actual.receipt.artifactId, before.receipt.artifactId)
    const consult = await turn(state, '第一张图如果换成饼图，信息会丢掉什么？', '饼图会弱化时间顺序。')
    assert.equal(consult.actual, undefined)
    assert.equal(artifacts.get(state.agent.id, before.receipt.artifactId).receipt.revisionId, moved.actual.receipt.revisionId)
    return { moved: expectDraft(moved, () => true), consult: consult.evidence }
  })
  await run({ id: 'semantic-ambiguous-target', input: ['我想把那块改得更简短些'],
    expected: '模型猜到卡片也须等待用户选定，提交时只改该选项。' }, async () => {
    const { agent } = await open('semantic-target')
    const signal = AbortSignal.timeout(15000)
    const before = await executeVisualWorkbench(artifacts, { kind: 'draft', title: '部门分析', charts: [
      { componentId: 'chart.bar', title: '各部门离职率' }, { componentId: 'chart.line', title: '月度离职趋势' },
    ] }, { sessionId: agent.id, attachments: [], galleryDraft: true, signal })
    const [first, second] = before.doc.pages[0].blocks
    const message = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '我想把那块改得更简短些' }] })
    ctx.emit(scopeTarget(agent, agent), 'agent/inbox/claimed', { agent, message, turn: 1 })
    gallery.bindLocalDraft(agent.id, 1, signal)
    const tool = ctx.tools.get('visual_workbench')
    await assert.rejects(tool.execute({ kind: 'draft', updateBlocks: [{ blockId: first.id, title: '趋势' }] }, { agent, signal }), /选择本轮要修改/u)
    assert.equal(artifacts.get(agent.id, before.receipt.artifactId).receipt.revisionId, before.receipt.revisionId)
    const choice = gallery.draftChoiceFor(agent.id, signal)
    assert.deepEqual(choice.options.map(option => option.requirement), [first.id, second.id])
    assert.equal(gallery.answerDraftChoice(agent.id, signal, choice.options[1].label), 'accepted')
    const planned = gallery.localDraftFor(agent.id, signal).input
    const receipt = await tool.execute(planned, { agent, signal })
    const after = artifacts.get(agent.id, receipt.artifactId)
    assert.equal(after.receipt.artifactId, before.receipt.artifactId)
    assert.notEqual(after.receipt.revisionId, before.receipt.revisionId)
    assert.deepEqual(after.doc.pages[0].blocks[0], first)
    assert.equal(after.doc.pages[0].blocks[1].title, '趋势')
    return { selected: choice.options[1].label, draft: draftSummary(after.doc, after.receipt) }
  })
  await run({ id: 'attendance-first-turn', input: ['我想制作一个员工出勤情况的图'],
    expected: '首轮直接保存带业务标题的草稿，每张卡片说明展示内容，业务数据源为空。' }, async () => ({ turns: 1,
    draft: expectDraft(await generate('attendance', '我想制作一个员工出勤情况的图'), doc => /出勤|考勤/u.test(doc.name)
      && doc.pages[0].blocks.every(block => block.title && !/^(?:折线图|柱状图|表格|数据表格|环形图|指标卡|卡片)$/u.test(block.title))
      && doc.dataSources.every(source => source.rows.length === 0)) }))
  if (ask) await run({ id: 'ai-refine', input: ['让负责人定位招聘卡在哪些岗位'],
    expected: '模型返回可编辑的构图建议，包含招聘岗位方向，不生成作品、不要求上传。' }, async () => {
    const state = await open('refine')
    let providerFailure
    const services = {
      agents: { get: () => ({ model: { current: () => ({ provider: 'mimo-token-plan', model: 'mimo' }) } }) },
      llm: { async *stream(options) {
        const messages = [{ role: 'system', content: options.system }, ...options.messages.map(message => ({
          role: message.role, content: message.content.map(part => part.text).join('\n'),
        }))]
        const result = await ask(messages, [], options.signal, options.maxTokens).catch(error => {
          providerFailure = error instanceof Error ? error.message : String(error)
          throw error
        })
        assert.ok(result.content, 'MiMo returned no refinement text')
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield { type: 'text-delta', index: 0, text: result.content }
        yield { type: 'block-end', index: 0, block: { type: 'text', text: result.content } }
      } },
    }
    const suggestion = await refineGalleryBrief({ get: key => services[key] }, state.agent.id,
      { text: '让负责人定位招聘卡在哪些岗位', componentIds: [], lang: 'zh' }, AbortSignal.timeout(30000)).catch(error => {
      if (providerFailure) throw new Error(`Refinement provider failed: ${providerFailure}`, { cause: error })
      throw error
    })
    assert.match(suggestion, /招聘|岗位/u)
    assert.doesNotMatch(suggestion, /上传|附件/u)
    assert.deepEqual(artifacts.list(state.agent.id), [])
    return { suggestion, savedDrafts: 0 }
  })
  await run(draftCases.focus, async () => ({ turns: [1, 1],
    conversion: expectDraft(await generate('conversion', draftCases.focus.input[0]), doc => contains(doc, 'chart.funnel')),
    backlog: expectDraft(await generate('backlog', draftCases.focus.input[1]), doc => contains(doc, 'chart.bar', { orientation: 'horizontal' })
      && !contains(doc, 'chart.funnel')) }))
  await run(draftCases.clarify, async () => {
    const state = await open('clarification')
    const first = await turn(state, draftCases.clarify.input[0], draftCases.clarify.questions[0])
    const second = await turn(state, draftCases.clarify.input[1], draftCases.clarify.questions[1])
    for (const [index, result] of [first, second].entries()) {
      assert.ok(!result.actual, `Turn ${index + 1} wrote an unsolicited draft: ${JSON.stringify(result.evidence)}`)
      assert.match(result.evidence.assistantText, /[?？]/u)
      assert.doesNotMatch(result.evidence.assistantText, /上传|附件/u)
    }
    const final = await turn(state, draftCases.clarify.input[2])
    assert.equal(final.evidence.remainingQuestions, 0)
    const early = await open('early-recommendation')
    const recommended = await turn(early, draftCases.clarify.input[3] + '\n' + draftCases.focus.input[1])
    return { turns: 3, questions: [first.evidence.assistantText, second.evidence.assistantText],
      confirmed: expectDraft(final, doc => doc.theme.mode === 'light' && doc.pages[0].layout === 'rows' && contains(doc, 'chart.bar')),
      recommended: expectDraft(recommended, doc => contains(doc, 'chart.bar')) }
  })
  await run(draftCases.textOnly, async () => {
    const outputs = []
    for (const [index, prompt] of draftCases.textOnly.input.entries()) {
      const state = await open('text-only-' + index)
      const result = await turn(state, prompt, '建议让招聘看板先呈现岗位积压，再呈现阶段流失。')
      assert.equal(result.actual, undefined)
      assert.equal(result.evidence.wireCalls.filter(call => call.name === 'visual_workbench').length, 0)
      assert.ok(result.evidence.assistantText.length > 12)
      outputs.push(result.evidence)
    }
    return { turns: [1, 1], outputs }
  })
  await run(draftCases.components, async () => {
    const single = await generate('single-variant', draftCases.components.input[0])
    const multi = await turn(await open('multi-component'), draftCases.components.input[1], { kind: 'draft', charts: [
      { componentId: 'chart.bar', variant: 'horizontal' }, { componentId: 'chart.line' }, { componentId: 'ui.table' },
    ] })
    const selected = await turn(await open('multipage', template), draftCases.components.input[2], { kind: 'draft' }, { template: true })
    return {
      single: expectDraft(single, doc => doc.pages[0].blocks.length === 1 && contains(doc, 'chart.bar', { orientation: 'horizontal' })),
      multi: expectDraft(multi, doc => ['chart.bar', 'chart.line', 'ui.table'].every(id => contains(doc, id))
        && contains(doc, 'chart.bar', { orientation: 'horizontal' })),
      template: expectDraft(selected, doc => doc.pages.length === template.pages.length),
    }
  })
  await run(draftCases.dense, async () => {
    const dense = await turn(await open('dense'), draftCases.dense.input[0], { kind: 'draft', charts: [
      { componentId: 'chart.bar', variant: 'grouped', title: draftCases.dense.input[0].split('「')[1].split('」')[0], columns: 1, rows: 3 },
      { componentId: 'ui.pivot-table', title: '待办交叉表', columns: 2, rows: 3 },
    ] })
    return { turns: 1, draft: expectDraft(dense, doc => contains(doc, 'chart.bar', { mode: 'grouped' })
      && contains(doc, 'ui.pivot-table') && doc.pages[0].blocks.every(block => block.w > 2)) }
  })
  await run(draftCases.recover, async () => {
    const state = await open('invalid-component')
    const prompt = draftCases.recover.input[0]
    const invalid = { kind: 'draft', charts: [{ componentId: draftCases.recover.invalidComponent }] }
    await assert.rejects(turn(state, prompt, invalid, { controlled: true }), /未注册|暂不可用/u)
    const beforeRetry = artifacts.list(state.agent.id)
    assert.deepEqual(beforeRetry, [])
    const signal = AbortSignal.timeout(5000)
    await gallery.retryDraft(state.agent.id, state.turn, signal)
    const resolved = gallery.draftStatus(state.agent.id).receipt
    const recovered = artifacts.get(state.agent.id, resolved.artifactId, resolved.revisionId)
    assert.ok(contains(recovered.doc, 'process.gantt'))
    const repeated = await turn(state, prompt, { kind: 'draft', planId: 'project' }, { controlled: true })
    assert.equal(repeated.actual?.receipt.revisionId, resolved.revisionId)
    assert.equal(artifacts.list(state.agent.id).length, 1)
    const cancellation = new AbortController()
    const started = Promise.withResolvers()
    const release = Promise.withResolvers()
    gallery.beginDraftTurn(state.agent.id, ++state.turn, evaluateDraftTurn([], draftCases.recover.input[1], true), {
      artifactId: resolved.artifactId, revisionId: resolved.revisionId, pageId: recovered.doc.pages[0].id,
    })
    const pending = gallery.runDraft(state.agent.id, { kind: 'draft' }, cancellation.signal, async (_input, _historical, draftSignal) => {
      started.resolve()
      await release.promise
      draftSignal.throwIfAborted()
      throw new Error('Cancelled draft reached a write')
    })
    await started.promise
    const other = await open('recovery-other-session')
    await gallery.selectSession(other.agent.id, signal)
    cancellation.abort()
    release.resolve()
    await assert.rejects(pending, { name: 'AbortError' })
    gallery.endDraftTurn(state.agent.id, state.turn, 'cancelled')
    assert.equal(artifacts.list(state.agent.id)[0].revisionId, resolved.revisionId)
    assert.deepEqual(artifacts.list(other.agent.id), [])
    return { invalid: draftCases.recover.invalidComponent, writesAfterFailure: beforeRetry.length,
      recovered: draftSummary(recovered.doc, recovered.receipt), duplicateRevision: repeated.actual.receipt.revisionId,
      retainedRevisionAfterCancellation: resolved.revisionId, otherSessionWrites: 0 }
  })
  await run(draftCases.history, async () => {
    const state = await open('history', template)
    const original = await turn(state, draftCases.components.input[2], { kind: 'draft' }, { template: true })
    assert.ok(original.actual)
    const second = original.actual.doc.pages[1]
    const blockId = second.blocks[0].id
    const latest = await turn(state, draftCases.theme.input[0], { kind: 'draft', themeMode: 'dark' }, { template: true })
    assert.ok(latest.actual)
    const { artifactId, revisionId } = original.actual.receipt
    await post('gallery-draft-target', { sessionId: state.agent.id, artifactId, revisionId, pageId: second.id })
    const updated = await turn(state, draftCases.history.input[1], { kind: 'draft', updateBlocks: [{ blockId, title: '岗位待办' }] }, { template: true })
    assert.ok(updated.actual)
    assert.notEqual(updated.actual.receipt.artifactId, artifactId)
    assert.deepEqual(updated.actual.doc.pages[0], original.actual.doc.pages[0])
    assert.deepEqual(updated.actual.doc.pages[1].blocks.slice(1), second.blocks.slice(1))
    assert.equal(updated.actual.doc.pages[1].blocks[0].title, '岗位待办')
    assert.equal(artifacts.get(state.agent.id, artifactId, latest.actual.receipt.revisionId).doc.theme.mode, 'dark')
    return { originalRevision: revisionId, currentRevision: latest.actual.receipt.revisionId, editedPage: second.id,
      edited: draftSummary(updated.actual.doc, updated.actual.receipt) }
  })
  await run(draftCases.illustration, async () => {
    const result = await turn(await open('illustration'), draftCases.illustration.input[0], { kind: 'draft', charts: [
      { componentId: 'dsh-context.donut' }, { componentId: 'ui.detail-list' },
    ] })
    return { saved: expectDraft(result, doc => doc.dataSources.every(source => source.rows.length === 0)) }
  })
  if (!realModel) await run(draftCases.catalog, async () => {
    let variants = 0
    for (const component of catalog.filter(component => allowsWorkbenchComponent(component.id))) {
      for (const variant of [undefined, ...component.draftVariants ?? []]) {
        const result = await executeVisualWorkbench(artifacts, { kind: 'draft', charts: [{ componentId: component.id,
          ...(variant ? { variant: variant.id } : {}) }] }, { sessionId: `draft-catalog/${component.id}`, attachments: [],
          galleryDraft: true, signal: AbortSignal.timeout(5000) }, undefined, catalog)
        assertPendingSources(result.doc)
        const [block] = result.doc.pages[0].blocks
        assert.equal(block.componentId, component.id)
        if (variant) {
          for (const [key, value] of Object.entries(variant.props)) assert.deepEqual(block.props[key], value, `${component.id}:${variant.id}.${key}`)
          variants++
        }
      }
    }
    return { registeredComponents: catalog.filter(component => allowsWorkbenchComponent(component.id)).length, registeredVariants: variants }
  })
  for (const [scenario, component] of [[draftCases.correlation, 'chart.scatter'], [draftCases.regional, 'chart.map']]) {
    await run(scenario, async () => ({ turns: 1,
      draft: expectDraft(await generate(scenario.id, scenario.input[0]), doc => contains(doc, component)) }))
  }
  }
} finally {
  try {
    await ctx?.fiber.dispose()
  } finally {
    const directory = await realpath(temp)
    if (dirname(directory) !== tempParent || !basename(directory).startsWith(tempPrefix)) {
      throw new Error('Refusing to remove an unexpected acceptance directory: ' + directory)
    }
    await rm(directory, { recursive: true, force: true })
  }
}
