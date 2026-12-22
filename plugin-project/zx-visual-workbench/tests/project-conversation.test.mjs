import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const esbuild = createRequire(import.meta.url)(join(root, '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'))
const core = resolve(root, '../../packages/core')
const sheetjs = resolve(root, '../../node_modules/.pnpm/xlsx@https+++cdn.sheetjs.com+xlsx-0.20.3+xlsx-0.20.3.tgz/node_modules/xlsx/xlsx.mjs')
const toolsPackage = join(core, 'tools/lib/index.js')
const pipelinePackage = join(core, 'tools/lib/pipeline.js')
const llmPackage = resolve(root, '../../packages/llm/llm/lib/index.js')

test('a complete progressive plan survives a provider quoting it with an extra array closer', async t => {
  const { normalizeDraftDesignArguments } = await fixture(t)
  const design = { action: 'plan', width: 1440, height: 1800, scroll: true,
    areas: [{ id: 'staff', title: '人员结构', weight: 3 }, { id: 'changes', title: '人员变动', weight: 2 }] }
  for (const serialized of [JSON.stringify(design), JSON.stringify(design) + ']']) {
    const raw = JSON.stringify({ kind: 'draft', title: '人力看板', design: serialized })
    assert.deepEqual(JSON.parse(normalizeDraftDesignArguments(raw)), { kind: 'draft', title: '人力看板', design })
  }
  for (const invalid of ['{"action":"plan","areas":[', '[{"action":"frame"}]', JSON.stringify(design) + ']]']) {
    const raw = JSON.stringify({ kind: 'draft', design: invalid })
    assert.equal(normalizeDraftDesignArguments(raw), raw)
  }
  const view = { areaId: 'staff', componentId: 'chart.bar', dataset: 'staff', dimension: '部门', measure: '人数' }
  const submitted = JSON.stringify({ kind: 'draft', design: { action: 'plan', purpose: '看部门人数', views: [view],
    areas: [{ id: 'staff', title: '人员结构', answer: '由模型代填', question: '用哪个口径？', options: ['全员', '在岗'] }] } })
  assert.deepEqual(JSON.parse(normalizeDraftDesignArguments(submitted)), {
    kind: 'draft', purpose: '看部门人数', views: [view], design: { action: 'plan',
      areas: [{ id: 'staff', title: '人员结构', question: '用哪个口径？', options: ['全员', '在岗'] }] },
  })
  assert.deepEqual(JSON.parse(normalizeDraftDesignArguments(submitted, true)), {
    kind: 'draft', purpose: '看部门人数', design: { action: 'plan',
      areas: [{ id: 'staff', title: '人员结构', question: '用哪个口径？', options: ['全员', '在岗'] }] },
  })
  const nested = { componentId: 'chart.bar', dataset: 'staff', dimension: '岗位',
    calculation: { method: 'sum', value: '人数', groupBy: '部门', output: '合计' } }
  const compact = JSON.parse(normalizeDraftDesignArguments(JSON.stringify({ kind: 'draft', views: [nested] })))
  assert.deepEqual(compact.views, [{ componentId: 'chart.bar', dataset: 'staff', dimension: '岗位', measure: '人数',
    calculation: { method: 'sum', result: '合计' } }])
})

test('progressive layout selections preserve the business goal and confirmed choices separately', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const sessionId = 'progressive-layout'
  const request = '给管理层看部门差距'
  const intent = evaluateDraftTurn([], request, false)
  const goal = { ...intent.goal, focus: '比较部门人数' }
  gallery.beginDraftTurn(sessionId, 1, { ...intent, goal, outlineOnly: true })
  gallery.confirmModelDraftFocus(sessionId, 1, '组织与人员现状')
  gallery.confirmModelDraftFocus(sessionId, 1, '管理长页 1440×2200')
  const turn = gallery.draftTurnFor(sessionId)
  assert.deepEqual(turn.intent.goal, goal)
  assert.equal(turn.intent.constraints, intent.constraints)
  assert.equal(turn.confirmedFocus, '组织与人员现状 · 管理长页 1440×2200')
})

test('gallery draft policy stops clarifying after two questions and retains the supplied answers', async t => {
  const { evaluateDraftTurn } = await fixture(t)
  const history = [
    { role: 'user', text: '给我做一张招聘数图' },
    { role: 'assistant', text: '这张图要突出哪个招聘环节？' },
    { role: 'user', text: '重点看各岗位积压排名' },
    { role: 'assistant', text: '你希望用什么风格？' },
  ]
  const result = evaluateDraftTurn(history, '浅色通栏', false)
  assert.equal(result.remainingQuestions, 0)
  assert.equal(result.force, true)
  assert.equal(result.local, true)
  assert.match(result.requirements, /各岗位积压排名/)
  assert.match(result.requirements, /浅色通栏/)
  assert.equal(evaluateDraftTurn(history, '请只写提示词，不要生成草稿。', false).draft, false)
  assert.equal(evaluateDraftTurn(history, '今天上海天气如何？', false).draft, false)
  assert.equal(evaluateDraftTurn(history, '招聘数图应该怎么选图？', false).draft, false)
  assert.equal(evaluateDraftTurn([], '只要一张横向柱状图，比较各部门的待办数。', false).force, true)
  assert.equal(evaluateDraftTurn([], '请根据当前会话里已经确认的需求，按你的推荐方案直接生成数图草稿。', false).force, true)
  assert.equal(evaluateDraftTurn([{ role: 'user', text: '做张图' }], '做张图', false).remainingQuestions, 2)
})

test('a draft with no topic or components asks one focused question', async t => {
  const { evaluateDraftTurn } = await fixture(t)
  const request = '帮我做一张图'
  const initial = evaluateDraftTurn([], request, false)
  assert.equal(initial.force, false)
  assert.match(initial.question, /趋势.*排名/u)
  const answered = evaluateDraftTurn([{ role: 'user', text: request }, { role: 'assistant', text: initial.question }], '第二个', false)
  assert.equal(answered.force, true)
  assert.equal(answered.remainingQuestions, 1)
  assert.equal(answered.goal.focus, '不同对象的对比排名')
  assert.match(answered.requirements, /不同对象的对比排名/u)
  assert.equal(evaluateDraftTurn([], '只讨论招聘看板设计方案', false).mode, 'design')
  assert.equal(evaluateDraftTurn([], '做一个招聘看板', false).force, true)
  assert.equal(evaluateDraftTurn([], '做一个招聘看板，重点看按月变化趋势', false).force, true)
  assert.equal(evaluateDraftTurn([], request, false, true).force, true)
  const assisted = evaluateDraftTurn([], '请直接生成数图样式草稿。我的原始需求\n只要横向柱状图。\n\n可调整的构图建议\n增加折线图查看趋势。', false)
  assert.match(assisted.requirements, /折线图/u)
  assert.equal(assisted.constraints, '只要横向柱状图。')
})

test('the reported attendance request generates a viable first draft in ordinary language', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  const text = '我想制作一个员工出勤情况的图'
  const intent = evaluateDraftTurn([], text, false)
  assert.equal(intent.draft, true)
  assert.equal(intent.force, true)
  assert.equal(intent.question, undefined)
  assert.equal(intent.goal.subject, '员工出勤情况')
  assert.equal(draftFallbackInput(intent, false).planId, 'attendance')
  assert.equal(evaluateDraftTurn([], '我想制作一个员工出勤情况的图，先只给我设计建议。', false).draft, false)
})

test('an all-options answer resumes the earlier draft request from existing conversations', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  const history = [
    { role: 'user', text: '我想制作一个员工出勤情况的图' },
    { role: 'assistant', text: '最想让人第一眼看到什么？\n1. **变化趋势**\n2. **对比排名**\n3. **状态构成**\n4. **整体概览**' },
  ]
  const intent = evaluateDraftTurn(history, '都要', false)
  assert.equal(intent.force, true)
  assert.match(intent.constraints, /员工出勤情况/u)
  assert.equal(draftFallbackInput(intent, false).planId, 'attendance')
  assert.equal(evaluateDraftTurn([], '都要', false).draft, false)
  assert.equal(evaluateDraftTurn([{ role: 'user', text: '只讨论员工出勤可视化设计。' }, history[1]], '都要', false).draft, false)
})

test('ordinary presentation instructions create drafts when the leading need is clear', async t => {
  const { evaluateDraftTurn } = await fixture(t)
  for (const text of ['请显示销售额按月份变化', '让负责人定位招聘卡在哪些岗位']) {
    const intent = evaluateDraftTurn([], text, false)
    assert.equal(intent.draft, true, text)
    assert.equal(intent.force, true, text)
  }
  assert.equal(evaluateDraftTurn([], '请分析销售额走势，先别生成草稿。', false).draft, false)
})

test('locked component creation accepts new business topics and leaves consultation read-only', async t => {
  const { evaluateDraftTurn } = await fixture(t)
  const original = '我要做一个出差统计，用这几个插件'
  const intent = evaluateDraftTurn([], original, false, true)
  assert.ok(intent.draft && intent.force && intent.local)
  assert.equal(intent.goal.subject, '出差统计')
  for (const prompt of ['用刚才选的组件做一份差旅报销汇总', '帮我拿这些组件搭一个实验记录概览',
    '来一份供应商结构统计', 'I want to build a travel expense summary with these components']) {
    assert.ok(evaluateDraftTurn([], prompt, false, true).force, prompt)
  }
  assert.ok(evaluateDraftTurn([], '我要做一个出差统计概览', false).force)
  for (const prompt of ['这几个图怎么用？', '怎么用这些组件做出差统计？', '用这几个组件做出差统计，先不用生成',
    '请用选中的组件做出差统计，我现在只要提示词', '帮我做一份天气预报']) {
    assert.equal(evaluateDraftTurn([], prompt, false, true).draft, false, prompt)
  }
  const retry = evaluateDraftTurn([{ role: 'user', text: original }], '重新生成', false, true)
  assert.ok(retry.force && retry.local)
  assert.equal(retry.latestRequirement, original)
  assert.equal(evaluateDraftTurn([{ role: 'user', text: '请只讨论设计' }], '重新生成', false, true).draft, false)
})

test('unfamiliar language can use the model without enabling writes for explicit consultation', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const { activeSessionId: sessionId } = await gallery.open('Draft', t.signal)
  const intent = evaluateDraftTurn([], '用刚才选的，给财务看差旅花在哪儿', false, true)
  assert.equal(intent.semantic, true)
  assert.equal(intent.local, false)
  gallery.beginDraftTurn(sessionId, 1, intent)
  gallery.bindLocalDraft(sessionId, 1, t.signal)
  assert.equal(gallery.localDraftFor(sessionId, t.signal), undefined)
  const save = async () => ({ receipt: { sessionId, artifactId: 'travel', revisionId: 'saved' }, doc: {} })
  await gallery.runDraft(sessionId, { kind: 'draft', title: '差旅费用' }, t.signal, save)
  assert.deepEqual(gallery.localDraftFor(sessionId, t.signal), { completed: true, updated: false })
  for (const prompt of ['第一张图如果换成饼图，信息会丢掉什么？', '把“数图工作台”翻译成英文',
    'Can you explain how a pie chart works?', '我在学图表，讲讲横向柱和竖向柱适合什么情况']) {
    const read = evaluateDraftTurn([], prompt, true)
    assert.equal(read.semantic, undefined, prompt)
    assert.equal(read.draft, false, prompt)
  }
})

test('a rejected model draft uses its scoped fallback once and then reports a specific failure', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const { activeSessionId: sessionId } = await gallery.open('Draft', t.signal)
  const intent = evaluateDraftTurn([], '生成招聘看板，首要看各阶段转化，辅助展示岗位待办', false)
  gallery.beginDraftTurn(sessionId, 1, intent)
  gallery.bindLocalDraft(sessionId, 1, t.signal)
  const fallback = { kind: 'draft', planId: 'hiring' }
  const fail = () => Promise.reject(new Error('草稿写入失败'))
  gallery.prepareDraftFallback(sessionId, fallback, fail)
  await assert.rejects(gallery.runDraft(sessionId, { kind: 'draft', charts: [] }, t.signal, fail))
  assert.deepEqual(gallery.localDraftFor(sessionId, t.signal), { input: fallback })
  await assert.rejects(gallery.runDraft(sessionId, fallback, t.signal, fail))
  assert.match(gallery.localDraftFor(sessionId, t.signal).text, /草稿写入失败/u)
  assert.equal(gallery.draftStatus(sessionId).state, 'failed')
  assert.equal(gallery.draftStatus(sessionId).receipt, undefined)
})

test('recognized open briefs provide a local reference while the model chooses components', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  for (const [text, plan] of [['我想制作一个员工出勤情况的图', 'attendance'], ['看看每个月的销售额走势', 'sales-trend'],
    ['招聘看板，重点看各岗位积压排名', 'hiring-backlog']]) {
    const intent = evaluateDraftTurn([], text, false)
    assert.ok(intent.force && intent.semantic && !intent.local, text)
    assert.equal(intent.selectionPlan, plan, text)
    assert.equal(draftFallbackInput(intent, false).planId, plan, text)
  }
  const custom = evaluateDraftTurn([], '生成招聘看板，首要展示候选人流失，辅助展示待办和月度变化。', false)
  assert.equal(custom.local, false)
  assert.equal(evaluateDraftTurn([], '看看每个月的销售额走势，先别生成草稿', false).draft, false)
})

test('an open draft lets the model fix a rejected selection before using its fallback', async t => {
  const { gallery, evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  const { activeSessionId: sessionId } = await gallery.open('Draft', t.signal)
  const intent = evaluateDraftTurn([], '我要做一个出差统计概览', false)
  const fallback = draftFallbackInput(intent, false)
  gallery.beginDraftTurn(sessionId, 1, intent)
  gallery.prepareDraftFallback(sessionId, fallback, async () => {
    throw new Error('The fallback runs through the draft tool')
  })
  gallery.bindLocalDraft(sessionId, 1, t.signal)
  assert.equal(gallery.localDraftFor(sessionId, t.signal), undefined)
  assert.equal(gallery.localDraftFor(sessionId, t.signal, { toolError: '需要调整组件字段。' }), undefined)
  assert.deepEqual(gallery.localDraftFor(sessionId, t.signal, { toolError: '仍缺少字段。' }), { input: fallback })
})

test('the combined appearance and an ordinary rename prepare scoped edits', async t => {
  const { readDraftEdit, evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  assert.deepEqual(readDraftEdit('把当前草稿改成浅色通栏'), { kind: 'appearance', themeMode: 'light', layout: 'rows' })
  assert.deepEqual(readDraftEdit('把第一张图改名为「部门考勤率」'), { kind: 'rename', target: '第一张图', title: '部门考勤率' })
  assert.deepEqual(readDraftEdit('把这份草稿改名为「出勤概览」'), { kind: 'appearance', title: '出勤概览' })
  const draft = draftFallbackInput(evaluateDraftTurn([], '生成出勤看板，标题为「深色通栏一览」，实际用浅色网格。', false), false)
  assert.equal(draft.title, '深色通栏一览')
  assert.equal(draft.themeMode, 'light')
  assert.equal(draft.layout, 'grid')
})

test('a model-built draft completes locally only after its store operation succeeds', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const { activeSessionId: sessionId } = await gallery.open('Draft', t.signal)
  const intent = evaluateDraftTurn([], '生成招聘看板，首要看各阶段转化，辅助展示岗位待办', false)
  assert.equal(intent.local, false)
  gallery.beginDraftTurn(sessionId, 1, intent)
  gallery.bindLocalDraft(sessionId, 1, t.signal)
  const saved = Promise.withResolvers()
  const pending = gallery.runDraft(sessionId, { kind: 'draft' }, t.signal, () => saved.promise)
  assert.equal(gallery.localDraftFor(sessionId, t.signal), undefined)
  saved.resolve({ receipt: { sessionId, artifactId: 'draft', revisionId: 'saved' }, doc: {} })
  await pending
  assert.deepEqual(gallery.localDraftFor(sessionId, t.signal), { completed: true, updated: false })
  assert.equal(gallery.localDraftFor(sessionId, new AbortController().signal), undefined)
})

test('重新生成 retries the most recent unsaved direct edit in the previous conversation', async t => {
  const { evaluateDraftTurn } = await fixture(t)
  const original = { role: 'user', text: '我只要一个柱图' }
  const reply = { role: 'assistant', text: '这轮无法保存，请回复重新生成。' }
  const retry = { role: 'user', text: '重新生成' }
  const saved = { role: 'draft', text: '已生成样式草稿「离职分析」。' }
  const history = [saved, original, reply, retry, reply]
  const intent = evaluateDraftTurn(history, retry.text, true)
  assert.equal(intent.force, true)
  assert.equal(intent.local, true)
  assert.equal(intent.newArtifact, false)
  assert.equal(intent.latestRequirement, original.text)
  assert.equal(evaluateDraftTurn([...history, saved], retry.text, true).draft, false)
  assert.equal(evaluateDraftTurn([...history, { role: 'user', text: '上海天气如何？' }], retry.text, true).draft, false)
  const replacement = { role: 'user', text: '把「各部门离职率对比」换成饼图' }
  assert.equal(evaluateDraftTurn([saved, replacement, reply], retry.text, true).latestRequirement, replacement.text)
})

test('an answer cannot apply a card choice after the user changes the reviewed page', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const signal = AbortSignal.timeout(5000)
  const { activeSessionId: sessionId } = await gallery.open('Draft', signal)
  const target = { artifactId: 'work', revisionId: 'base', pageId: 'first' }
  await gallery.setDraftTarget(sessionId, target)
  gallery.beginTurnScope(sessionId, 1, { reviewed: target })
  gallery.beginDraftTurn(sessionId, 1, evaluateDraftTurn([], '换成饼图', true))
  let accepted = false
  gallery.prepareDraftChoice(sessionId, { question: '选择图表', options: [{ label: '部门', requirement: '把「block-1」换成饼图' }] },
    () => { accepted = true })
  gallery.bindLocalDraft(sessionId, 1, signal)
  assert.equal(gallery.draftChoiceFor(sessionId, signal).options.length, 1)
  await gallery.setDraftTarget(sessionId, { ...target, pageId: 'second' })
  assert.equal(gallery.answerDraftChoice(sessionId, signal, '部门'), 'stale')
  assert.equal(accepted, false)
  assert.equal(gallery.draftStatus(sessionId).receipt, undefined)
})

test('clicking a card choice keeps the write bound to the reviewed revision', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const signal = AbortSignal.timeout(5000)
  const { activeSessionId: sessionId } = await gallery.open('Draft', signal)
  const target = { artifactId: 'work', revisionId: 'base', pageId: 'first' }
  await gallery.setDraftTarget(sessionId, target)
  gallery.beginTurnScope(sessionId, 1, { reviewed: target })
  gallery.beginDraftTurn(sessionId, 1, evaluateDraftTurn([], '删除卡片', true))
  const requirement = '删除「block-1」'
  gallery.prepareDraftChoice(sessionId, { question: '选择卡片', options: [{ label: '部门', requirement }] },
    selected => gallery.resumeDraftTurn(sessionId, 1, evaluateDraftTurn([], selected, true)))
  gallery.bindLocalDraft(sessionId, 1, signal)
  assert.equal(gallery.answerDraftChoice(sessionId, signal, '部门'), 'accepted')
  const conflict = new Error('当前作品已有新版本')
  await assert.rejects(gallery.runDraft(sessionId, { kind: 'draft' }, signal, async (input, historical) => {
    assert.deepEqual(input, { kind: 'draft', ...target })
    assert.equal(historical, false)
    throw conflict
  }), conflict)
  assert.equal(gallery.draftStatus(sessionId).receipt, undefined)
})

test('direct draft edits leave compound instructions for the shared tool', async t => {
  const { readDraftEdit } = await fixture(t)
  for (const prompt of ['添加折线图和柱状图', '换成折线图或饼图', '只保留柱状图和折线图', '标题改为「概览」，再添加折线图']) {
    assert.equal(readDraftEdit(prompt), undefined, prompt)
  }
  assert.deepEqual(readDraftEdit('把各部门离职率对比卡片的标题改为「部门现状」，其余卡片保持不变。'),
    { kind: 'rename', target: '各部门离职率对比', title: '部门现状' })
})

test('spoken card edits preserve the target and only reuse a verified prior edit on correction', async t => {
  const { evaluateDraftTurn, readDraftEdit } = await fixture(t)
  for (const text of ['把它横过来，其他别动', '请帮我把这张图改成横着的，其余卡片保持不变', '转成横向']) {
    assert.deepEqual(readDraftEdit(text), { kind: 'orientation', target: undefined, orientation: 'horizontal' }, text)
  }
  const prior = '把「部门对比」换成饼图'
  for (const text of ['不对，换成折线图', '不是饼图，是折线图', '还是改成折线图吧']) {
    const intent = evaluateDraftTurn([], text, true, false, prior)
    assert.equal(intent.local, true, text)
    assert.deepEqual(readDraftEdit(intent.latestRequirement), { kind: 'replace', target: '部门对比', component: '折线图' }, text)
  }
  assert.equal(readDraftEdit(evaluateDraftTurn([], '换成折线图', true, false, prior).latestRequirement).target, undefined)
  assert.equal(readDraftEdit('把它横过来，然后删掉第二张图'), undefined)
  assert.equal(readDraftEdit('先不要把它横过来'), undefined)
})

test('department attrition asks about a material metric once and preserves user requirements', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  for (const text of ['对比各部门离职情况', '看看哪个部门离职更严重，浅色主题', '想看看各部门的员工流失差异']) {
    const intent = evaluateDraftTurn([], text, false)
    assert.equal(intent.force, false, text)
    assert.deepEqual(intent.questionOptions, ['离职人数', '离职率', '两者都看'], text)
  }
  const current = '请直接生成数图样式草稿。\n对比各部门离职情况，浅色主题。\n重点展示离职率。'
  const chosen = evaluateDraftTurn([], current, false)
  assert.equal(chosen.question, undefined)
  assert.equal(chosen.local, true)
  assert.equal(draftFallbackInput(chosen, false).themeMode, 'light')
  assert.deepEqual(draftFallbackInput(chosen, false).charts.map(card => card.title), ['各部门离职率对比'])
  const both = evaluateDraftTurn([], '比较各部门的离职人数和离职率', false)
  assert.deepEqual(draftFallbackInput(both, false).charts.map(card => card.title), ['各部门离职人数对比', '各部门离职率对比'])
  const refined = '请直接生成数图样式草稿。\n我的原始需求\n比较各部门离职情况\n\n可调整的构图建议\n建议用离职人数。'
  assert.equal(evaluateDraftTurn([], refined, false).questionKind, 'attrition-metric')
  const correction = evaluateDraftTurn([{ role: 'user', text: '比较各部门离职率，使用深色主题' }], '不对，改看离职人数', false)
  assert.equal(draftFallbackInput(correction, false).themeMode, 'dark')
  assert.deepEqual(draftFallbackInput(correction, false).charts.map(card => card.title), ['各部门离职人数对比'])
  assert.equal(evaluateDraftTurn([], '只提供各部门离职情况的设计建议', false).question, undefined)
})

test('the brief clarifies competing draft directions and preserves explicit user choices', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  const request = '我要做一个出差统计，浅色主题'
  for (const text of [request, '帮我生成一个差旅看板', 'Make a travel dashboard']) {
    const intent = evaluateDraftTurn([], text, false)
    assert.equal(intent.questionKind, 'travel-focus', text)
    assert.equal(intent.force, false, text)
    assert.equal(intent.local, false, text)
    assert.equal(intent.questionOptions.length, 3, text)
  }
  for (const text of ['我要做一个出差统计，重点看各省份出差次数', '帮我做一个差旅概览',
    '直接生成出差统计，按你的推荐', '用选中的折线图做差旅看板']) {
    assert.equal(evaluateDraftTurn([], text, false).question, undefined, text)
  }
  assert.equal(evaluateDraftTurn([], request, false, true).question, undefined)
  const refined = `根据这份需求生成数图草稿。\n\n我的原始需求\n${request}\n\n可调整的构图建议\n可以看差旅费用趋势。`
  const unresolved = evaluateDraftTurn([], refined, false)
  assert.equal(unresolved.questionKind, 'travel-focus')
  assert.equal(unresolved.constraints, request)
  const accepted = evaluateDraftTurn([], `请根据当前会话里已经确认的需求，按你的推荐方案直接生成数图草稿。\n${request}\n重点展示各省份出差次数。`, false)
  assert.equal(accepted.local, true)
  assert.equal(draftFallbackInput(accepted, false).planId, 'travel-count')
  assert.equal(draftFallbackInput(accepted, false).themeMode, 'light')
  const prior = [{ role: 'user', text: request }, { role: 'assistant', text: '', asked: true },
    { role: 'assistant', text: '', asked: true }]
  assert.equal(evaluateDraftTurn(prior, request, false).allowQuestion, false)
  const onlyAdvice = refined.replace(request, '只提供差旅看板的设计建议')
  assert.equal(evaluateDraftTurn([], onlyAdvice, false).draft, false)
})

test('the reported staff brief asks about scope and its correction recomposes the current page', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  const first = '我要做一个人员基本信息的组合图'
  const second = '现在的是组织的人员信息，我要的是个人的基本信息'
  assert.equal(evaluateDraftTurn([], first, false).questionKind, 'staff-scope')
  const accepted = evaluateDraftTurn([], `请直接生成数图样式草稿。\n${first}\n重点展示单个员工的基本信息。`, false)
  assert.equal(accepted.local, true)
  assert.equal(draftFallbackInput(accepted, false).planId, 'employee-basic')
  const correction = evaluateDraftTurn([], second, true)
  assert.equal(correction.newArtifact, false)
  assert.equal(correction.local, true)
  assert.equal(draftFallbackInput(correction, true).planId, 'employee-basic')
  const toOrganization = evaluateDraftTurn([], '现在的是个人的基本信息，我要的是组织的人员信息', true)
  assert.equal(draftFallbackInput(toOrganization, true).planId, 'organization')
  assert.equal(evaluateDraftTurn([], `${second}，保留其他卡片。`, true).profilePlan, undefined)
  assert.equal(evaluateDraftTurn([], '做一张柱线组合图，展示各部门的人员基本信息分布', false).question, undefined)
  assert.equal(evaluateDraftTurn([], '做一张个人基本信息档案，使用浅色主题', false).profilePlan, 'employee-basic')
  assert.equal(evaluateDraftTurn([], '做一张个人基本信息档案，必须包含姓名和工号', false).profilePlan, undefined)
})

test('conversational corrections can reuse only the immediately preceding saved card edit in the same scope', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const { activeSessionId: sessionId } = await gallery.open('Draft', t.signal)
  const target = { artifactId: 'work', revisionId: 'before', pageId: 'first' }
  const request = '把「部门对比」换成饼图'
  await gallery.setDraftTarget(sessionId, target)
  gallery.beginTurnScope(sessionId, 1, { reviewed: target })
  gallery.beginDraftTurn(sessionId, 1, evaluateDraftTurn([], request, true))
  await gallery.runDraft(sessionId, { kind: 'draft' }, t.signal, async () => ({
    receipt: { ...target, sessionId, revisionId: 'saved' }, doc: {},
  }))
  const saved = { ...target, revisionId: 'saved' }
  assert.equal(gallery.lastSavedDraftEdit(sessionId, 2, saved), request)
  assert.equal(gallery.lastSavedDraftEdit(sessionId, 3, saved), undefined)
  for (const other of [target, { ...saved, pageId: 'other' }, { ...saved, artifactId: 'other' }]) {
    assert.equal(gallery.lastSavedDraftEdit(sessionId, 2, other), undefined)
  }
})

test('draft fallback keeps original appearance when a refinement suggests a conflicting theme', async t => {
  const { evaluateDraftTurn, draftFallbackInput } = await fixture(t)
  const input = '请直接生成数图样式草稿。我的原始需求\n用深色主题和通栏，标题为「月度销售」。\n\n可调整的构图建议\n建议浅色主题和网格，标题为「销售概览」。'
  const fallback = draftFallbackInput(evaluateDraftTurn([], input, false), false)
  assert.equal(fallback.themeMode, 'dark')
  assert.equal(fallback.layout, 'rows')
  assert.equal(fallback.title, '月度销售')
})

test('gallery fences duplicate writes to the reviewed revision and cancels work that changes to canvas', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const signal = AbortSignal.timeout(5000)
  const { activeSessionId: sessionId } = await gallery.open('Test', signal)
  const target = { artifactId: 'artifact', revisionId: 'reviewed', pageId: 'page-two' }
  await gallery.setDraftTarget(sessionId, target)
  const intent = evaluateDraftTurn([], '切换到浅色布局', true)
  gallery.beginDraftTurn(sessionId, 1, intent)
  let writes = 0
  const operation = async (args, historical) => {
    writes++
    assert.deepEqual(args, { kind: 'draft', ...target })
    assert.equal(historical, true)
    return { receipt: { sessionId, artifactId: 'new-artifact', revisionId: 'new-revision', title: 'Draft', updatedAt: '' }, doc: {} }
  }
  const [first, second] = await Promise.all([
    gallery.runDraft(sessionId, { kind: 'draft', artifactId: 'wrong', pageId: 'page-one' }, signal, operation),
    gallery.runDraft(sessionId, { kind: 'draft' }, signal, operation),
  ])
  assert.equal(writes, 1)
  assert.equal(first, second)
  gallery.beginDraftTurn(sessionId, 2, intent)
  assert.equal(await gallery.runDraft(sessionId, { kind: 'draft' }, signal, operation), first)
  assert.equal(writes, 1)

  gallery.beginDraftTurn(sessionId, 3, evaluateDraftTurn([], '改成深色图表', true))
  const started = Promise.withResolvers()
  const save = Promise.withResolvers()
  const writing = gallery.runDraft(sessionId, { kind: 'draft' }, signal, async (_args, _historical, draftSignal) => {
    started.resolve()
    await save.promise
    draftSignal.throwIfAborted()
    return first
  })
  await started.promise
  await gallery.setCanvas(sessionId, { ...target, selectedBlockIds: [], blocks: [], sources: [] })
  save.resolve()
  await assert.rejects(writing, { name: 'AbortError' })
})

test('projects get separate native Session bindings that survive reload and share one concurrent create', async t => {
  const { store, reopen, native } = await fixture(t)
  const [one, alsoOne, two] = await Promise.all([store.open('one'), store.open('one'), store.open('two')])
  assert.deepEqual(one, alsoOne)
  assert.notEqual(one.workspaceId, two.workspaceId)
  assert.notEqual(one.sessionId, two.sessionId)
  assert.equal(native.created.size, 2)
  assert.deepEqual(await reopen().open('one'), one)
  assert.equal((await reopen().findBySession(two.sessionId)).projectId, 'two')
  assert.equal(await store.findBySession('ordinary-session'), undefined)
  await assert.rejects(store.open('unknown'), { code: 'not-found' })
  assert.equal(native.created.size, 2)
})

test('retry replays the same structural operation and reviewed target after a transient write failure', async t => {
  const { gallery, evaluateDraftTurn } = await fixture(t)
  const signal = AbortSignal.timeout(5000)
  const { activeSessionId: sessionId } = await gallery.open('Retry', signal)
  const reviewed = { artifactId: 'artifact', revisionId: 'reviewed', pageId: 'page-one' }
  await gallery.setDraftTarget(sessionId, reviewed)
  gallery.beginDraftTurn(sessionId, 7, evaluateDraftTurn([], '删除卡片 block-1', true))
  const request = { kind: 'draft', removeBlockIds: ['block-1'] }
  const calls = []
  const operation = async args => {
    calls.push(args)
    if (calls.length === 1) throw new Error('temporary write failure')
    return { doc: {}, receipt: { ...reviewed, revisionId: 'recovered' } }
  }
  await assert.rejects(gallery.runDraft(sessionId, request, signal, operation), /temporary write failure/u)
  await gallery.setDraftTarget(sessionId, { ...reviewed, revisionId: 'another', pageId: 'page-two' })
  await gallery.retryDraft(sessionId, 7, signal)
  assert.deepEqual(calls, [{ ...request, ...reviewed }, { ...request, ...reviewed }])
  assert.equal(gallery.draftStatus(sessionId).receipt.revisionId, 'recovered')
})

test('batch area repairs retain approved proposals and reject changes to their shared sample', async t => {
  const { gallery, evaluateDraftTurn, DraftAreaError } = await fixture(t)
  const signal = t.signal
  const { activeSessionId: sessionId } = await gallery.open('补齐', signal)
  const target = { artifactId: 'work', revisionId: 'base', pageId: 'page-1' }
  const request = '按推荐补齐其余区域'
  await gallery.setDraftTarget(sessionId, target)
  gallery.beginDraftTurn(sessionId, 1, { ...evaluateDraftTurn([], request, true), draft: true })
  const valid = { areaId: 'trend', componentId: 'chart.line', dataset: 'hours' }
  const initial = { kind: 'draft', views: [valid, { areaId: 'risk', componentId: 'ui.table', dataset: 'hours' }],
    draftExamples: [{ id: 'hours', rows: [{ 项目: '甲', 用时: 5 }] }] }
  let saved
  const operation = async input => {
    if (input.views.some(view => view.componentId === 'ui.table')) throw new DraftAreaError('bad-request', 'risk', '需要 272 像素高')
    saved = input
    return { doc: {}, receipt: { ...target, revisionId: 'complete' } }
  }
  await assert.rejects(gallery.runDraft(sessionId, initial, signal, operation), /repairAreaId="risk"/u)
  const repair = { kind: 'draft', repairAreaId: 'risk', views: [{ componentId: 'chart.bar', dataset: 'hours' }] }
  assert.throws(() => gallery.runDraft(sessionId, { ...repair,
    draftExamples: [{ id: 'hours', rows: [{ 项目: '甲', 用时: 50 }] }] }, signal, operation), /也被其他区域引用/u)
  await gallery.runDraft(sessionId, repair, signal, operation)
  assert.deepEqual(saved.views, [valid, { ...repair.views[0], areaId: 'risk' }])
  assert.deepEqual(saved.draftExamples, initial.draftExamples)
  assert.equal(saved.revisionId, 'base')
})

test('a refused project context and a context from a different project do not pollute the bound AI', async t => {
  const { store } = await fixture(t)
  const one = await store.open('one')
  const two = await store.open('two')
  const context = { pageId: 'page-one', pageName: 'First', selectedComponentId: 'chart.bar', sources: [{ id: 'real-source', name: 'Private data', fields: ['count'] }] }
  await assert.rejects(store.setContext('two', one.sessionId, context), { code: 'not-found' })
  await store.setContext('one', one.sessionId, context)
  assert.match(store.contextFor(one.sessionId), /page-one|First/)
  assert.match(store.contextFor(one.sessionId), /real-source|count/)
  assert.doesNotMatch(store.contextFor(two.sessionId), /real-source/)
  assert.equal((await store.readProjectSource(one.sessionId, 'real-source')).rows[0].count, 9)
  await assert.rejects(store.readProjectSource(two.sessionId, 'real-source'), { code: 'not-found' })
})

test('a native Session matching an unclaimed project identity cannot be adopted', async t => {
  const { store, native } = await fixture(t)
  native.hasSession = async () => true
  await assert.rejects(store.open('one'), { code: 'conflict' })
  assert.equal(native.created.size, 0)
})

test('native Agent scope exposes workbench tools only in bound projects and the gallery workspace', async t => {
  const { store, gallery, galleryPath, registerScope } = await fixture(t)
  const [{ Context }, { default: SystemPrompt }, { default: Tools, defineTool }, Native, { createScope, scopeTarget }, { default: Llm, createUserMessage, markAgentLoopRequest }] = await Promise.all([
    import(pathToFileURL(resolve(root, '../../vendor/cordis/lib/index.js'))),
    import(pathToFileURL(join(core, 'system-prompt/lib/index.js'))),
    import(pathToFileURL(toolsPackage)),
    import(pathToFileURL(join(core, 'tool-registry-native/lib/index.js'))),
    import(pathToFileURL(join(core, 'scope/lib/index.js'))),
    import(pathToFileURL(llmPackage)),
  ])
  const ctx = new Context()
  const declaration = name => defineTool({ name, description: name, parameters: {}, output: {
    schema: { type: 'string' }, render: () => [],
  }, execute: async () => 'ok' })
  const signal = new AbortController().signal
  try {
    for (const name of ['session-data-persisted', 'session-projection']) {
      await ctx.plugin((await import(pathToFileURL(join(core, '../session', name, 'lib/index.js')))).default)
    }
    const { ToolStep } = await import(pathToFileURL(pipelinePackage))
    await ctx.plugin(SystemPrompt, {})
    await ctx.plugin(Tools)
    await ctx.plugin(Native)
    await ctx.plugin(Llm)
    for (const name of ['visual_workbench', 'visual_workbench_catalog', 'ask_user_question', 'pwsh']) ctx.tools.register(declaration(name))
    let fallbackResult
    await ctx.plugin(owner => registerScope(owner, store, gallery, async () => new Set(['chart.bar', 'chart.line']), {
      artifacts: { list: () => [] },
      catalog: async () => [{ id: 'chart.bar', name: { zh: '柱状图' }, fields: [], events: [], propsSchema: {
        type: 'object', properties: { orientation: { type: 'enum', options: [{ value: 'horizontal' }, { value: 'vertical' }] } },
      } }],
      async run(input, owner) {
        fallbackResult = { input, sessionId: owner.sessionId }
        return { receipt: { sessionId: owner.sessionId, artifactId: 'draft', revisionId: 'draft-revision', title: 'Draft', updatedAt: '' }, doc: {} }
      },
    }))
    const bound = await store.open('one')
    const galleryState = await gallery.open('首个图表', signal)
    const formerlyQueued = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '将首张卡片改成浅色主题' }] })
    const emitEvent = (target, session, input) => {
      const event = { ...input, seq: session.events.length }
      session.events.push(event)
      ctx.emit(target, 'session/event', session, event)
    }
    const makeAgent = async (id, cwd, nextTurn = []) => {
      const agent = { id, session: {
        id, header: { id, cwd }, events: [], inheritedEventCount: 0,
        readonlyView() { return this },
        snapshotEvents(from, to) { return this.events.slice(from, to) },
      }, inbox: { nextStep: [], nextTurn } }
      await ctx.plugin({ inject: ['tools', 'systemPrompt'], apply: owner => {
        agent.ctx = createScope(owner, agent).ctx
        agent.ctx.tools.register(declaration('local_terminal'))
      } })
      await ctx.serial(scopeTarget(agent), 'agent/created', { agent, source: 'new', signal })
      return agent
    }
    const project = await makeAgent(bound.sessionId)
    const galleryAgent = await makeAgent(galleryState.activeSessionId, galleryPath, [formerlyQueued])
    // Native Session creation emits agent/created before attaching workspace membership.
    const creatingGalleryAgent = await makeAgent('native-gallery-creating', galleryPath)
    const normal = await makeAgent('regular-session')
    const projectToolSet = ToolStep.capture(ctx.tools, project)
    const galleryToolSet = ToolStep.capture(ctx.tools, galleryAgent)
    const creatingGalleryToolSet = ToolStep.capture(ctx.tools, creatingGalleryAgent)
    const normalToolSet = ToolStep.capture(ctx.tools, normal)
    const projectAssembly = await ctx.systemPrompt.assemble({ scope: project, toolStep: projectToolSet })
    const galleryAssembly = await ctx.systemPrompt.assemble({ scope: galleryAgent, toolStep: galleryToolSet })
    const creatingGalleryAssembly = await ctx.systemPrompt.assemble({ scope: creatingGalleryAgent, toolStep: creatingGalleryToolSet })
    const normalAssembly = await ctx.systemPrompt.assemble({ scope: normal, toolStep: normalToolSet })
    const workbenchTools = ['visual_workbench', 'visual_workbench_catalog']
    assert.deepEqual(projectAssembly.tools.map(tool => tool.name).sort(), workbenchTools)
    const galleryTools = ['ask_user_question', ...workbenchTools]
    assert.deepEqual(galleryAssembly.tools.map(tool => tool.name).sort(), galleryTools)
    assert.deepEqual(creatingGalleryAssembly.tools.map(tool => tool.name).sort(), galleryTools)
    assert.ok(normalAssembly.tools.some(tool => tool.name === 'pwsh'))
    assert.ok(normalAssembly.tools.some(tool => tool.name === 'local_terminal'))
    assert.match(projectAssembly.sections[0].text, /数图工作台的项目助手/)
    assert.match(galleryAssembly.sections[0].text, /当前对话属于数图工作区/)
    const galleryParameters = galleryAssembly.tools.find(tool => tool.name === 'visual_workbench').parameters
    assert.deepEqual(galleryParameters.properties.kind.enum, ['draft'])
    assert.ok(galleryParameters.properties.planId.enum.includes('hiring'))
    assert.equal(galleryParameters.properties.source, undefined)
    assert.equal(galleryParameters.properties.charts.items.properties.mapping, undefined)
    assert.deepEqual(galleryParameters.properties.charts.items.properties.componentId.enum, ['chart.bar', 'chart.line'])
    assert.match(galleryAssembly.sections[0].text, /主页阶段不要要求上传数据/u)
    assert.match(galleryAssembly.sections[0].text, /只在尚未明确.*会改变主图或结果时/u)
    assert.ok(ctx.tools.checkGuards({ name: 'local_terminal', agent: project }))
    assert.ok(ctx.tools.checkGuards({ name: 'local_terminal', agent: creatingGalleryAgent }))
    assert.equal(ctx.tools.checkGuards({ name: 'visual_workbench', agent: project }), undefined)
    assert.equal(ctx.tools.checkGuards({ name: 'local_terminal', agent: normal }), undefined)

    const savedEvents = []
    galleryAgent.session.append = (type, data) => {
      savedEvents.push({ type, data })
      return { seq: savedEvents.length }
    }
    const design = { action: 'plan', areas: [{ id: 'staff', title: '部门人员' }] }
    const raw = JSON.stringify({ kind: 'draft', design: JSON.stringify(design) })
    let received
    const stopWatching = galleryAgent.ctx.tools.guard(execution => {
      if (execution.name === 'visual_workbench') received = execution.arguments
    })
    try {
      await ctx.tools.execute({ calls: [{ type: 'tool-call', id: 'serialized-design', name: 'visual_workbench', arguments: raw }],
        agent: galleryAgent, toolStep: galleryToolSet, signal, log: { turn: 1, step: 1 } })
      assert.equal(savedEvents.find(event => event.type === 'tool/call')?.data.arguments, raw)
      assert.deepEqual(received, { kind: 'draft', design })
    } finally { stopWatching() }

    const initial = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '我想制作一个员工出勤情况的图' }] })
    const modelSelection = { provider: 'nobody', model: 'nobody' }
    const turnSignal = new AbortController().signal
    const galleryTarget = scopeTarget(galleryAgent, galleryAgent)
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: initial, turn: 1 })
    await ctx.waterfall(galleryTarget, 'agent/pre-step', { agent: galleryAgent, turn: 1, step: 1, signal: turnSignal, messages: [initial], modelSelection }, async () => ({ kind: 'enter', messages: [initial] }))
    const request = { ...modelSelection, sessionId: galleryAgent.session.id, messages: [initial], tools: galleryAssembly.tools, signal: turnSignal }
    const quickAgent = await makeAgent('native-gallery-quick-test', galleryPath)
    const quickTarget = scopeTarget(quickAgent, quickAgent)
    const quickSignal = new AbortController().signal
    const quick = createUserMessage({ source: { kind: 'user' },
      content: [{ type: 'text', text: '请使用「现状概览」方案（overview），直接生成一页数图草稿。' }] })
    ctx.emit(quickTarget, 'agent/inbox/claimed', { agent: quickAgent, message: quick, turn: 1 })
    await ctx.waterfall(quickTarget, 'agent/pre-step', {
      agent: quickAgent, turn: 1, step: 1, signal: quickSignal, messages: [quick], modelSelection,
    }, async () => ({ kind: 'enter', messages: [quick] }))
    const quickResult = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({
      ...request, sessionId: quickAgent.session.id, messages: [quick], signal: quickSignal,
    })))
    const quickCall = quickResult.find(chunk => chunk.type === 'block-end')?.block
    assert.equal(quickCall?.name, 'visual_workbench')
    assert.deepEqual(JSON.parse(quickCall.arguments), { kind: 'draft', planId: 'overview' })
    assert.equal(quickResult.at(-1)?.reason.kind, 'tool-calls')
    const ordinary = await Array.fromAsync(ctx.llm.stream(request))
    assert.equal(ordinary.at(-1)?.reason.kind, 'error')
    const local = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest(request)))
    const tool = local.find(chunk => chunk.type === 'block-end').block
    assert.equal(tool.name, 'visual_workbench')
    assert.equal(JSON.parse(tool.arguments).planId, 'attendance')
    assert.equal(local.at(-1)?.reason.kind, 'tool-calls')
    await ctx.serial(galleryTarget, 'agent/turn-stopping', { agent: galleryAgent, turn: 1, signal: turnSignal })
    assert.equal(fallbackResult.sessionId, galleryAgent.session.id)
    assert.equal(gallery.draftStatus(galleryAgent.session.id).receipt.revisionId, 'draft-revision')

    const supplier = createUserMessage({ source: { kind: 'user' }, content: [{
      type: 'text', text: '做一个供应商来货质量统计看板，按供应商比较缺陷率',
    }] })
    const slowSignal = new AbortController().signal
    const creatingTarget = scopeTarget(creatingGalleryAgent, creatingGalleryAgent)
    ctx.emit(creatingTarget, 'agent/inbox/claimed', { agent: creatingGalleryAgent, message: supplier, turn: 1 })
    assert.equal(gallery.draftStatus(creatingGalleryAgent.session.id).retry, false, '新业务缺少专用示意方案时不可重试通用模板')
    await ctx.waterfall(creatingTarget, 'agent/pre-step', {
      agent: creatingGalleryAgent, turn: 1, step: 1, signal: slowSignal, messages: [supplier], modelSelection,
    }, async () => ({ kind: 'enter', messages: [supplier] }))
    const id = creatingGalleryAgent.session.id
    const draftTool = { type: 'tool-call', id: 'supplier-draft', name: 'visual_workbench', arguments: JSON.stringify({
      kind: 'draft', charts: [{ componentId: 'chart.bar', title: '供应商缺陷率' }],
    }) }
    const paused = Promise.withResolvers()
    const resume = Promise.withResolvers()
    const providerClosed = Promise.withResolvers()
    const stopSlowAdapter = ctx.on('llm/stream', async function* (options, next) {
      if (options.provider !== 'slow-fixture') return yield* next()
      try {
        yield { type: 'block-start', index: 0, blockType: 'reasoning' }
        yield { type: 'reasoning-delta', index: 0, text: 'Visible provider explanation' }
        paused.resolve()
        await resume.promise
        yield { type: 'block-end', index: 0, block: { type: 'reasoning', text: 'Visible provider explanation' } }
        yield { type: 'block-start', index: 1, blockType: 'tool-call' }
        yield { type: 'tool-call-delta', index: 1, id: draftTool.id, name: draftTool.name, argumentsDelta: draftTool.arguments }
        yield { type: 'block-end', index: 1, block: draftTool }
        yield { type: 'finish', reason: { kind: 'tool-calls' } }
      } finally { providerClosed.resolve() }
    })
    const nativeSetTimeout = globalThis.setTimeout
    const forbiddenTimers = []
    const deadlineProbe = t.mock.method(globalThis, 'setTimeout', (fn, delay, ...args) => {
      if ([55_000, 70_000, 240_000].includes(delay)) forbiddenTimers.push(delay)
      return nativeSetTimeout(fn, delay, ...args)
    })
    const stream = (sessionId, signal) => Array.fromAsync(ctx.llm.stream(markAgentLoopRequest(Object.freeze({ ...request,
      provider: 'slow-fixture', sessionId, messages: [supplier], signal }))))
    const reading = stream(id, slowSignal)
    try {
      await paused.promise
      assert.deepEqual(forbiddenTimers, [], 'The workbench does not schedule a draft deadline')
      assert.equal(gallery.draftStatus(id).state, 'running')
      resume.resolve()
      const completed = await reading
      assert.equal(completed[1].text, 'Visible provider explanation')
      assert.deepEqual(completed.find(chunk => chunk.type === 'block-end' && chunk.block.type === 'tool-call')?.block, draftTool)
      const receipt = { sessionId: id, artifactId: 'supplier-artifact', revisionId: 'supplier-revision' }
      await gallery.runDraft(id, JSON.parse(draftTool.arguments), slowSignal, async () => ({ receipt }))
      assert.deepEqual(gallery.draftStatus(id).receipt, receipt)
      await providerClosed.promise
    } finally {
      resume.resolve()
      deadlineProbe.mock.restore()
      stopSlowAdapter()
    }
    const cancelledAgent = await makeAgent('native-gallery-user-stop', galleryPath)
    const cancelledTarget = scopeTarget(cancelledAgent, cancelledAgent)
    const userStop = new AbortController()
    ctx.emit(cancelledTarget, 'agent/inbox/claimed', { agent: cancelledAgent, message: supplier, turn: 1 })
    await ctx.waterfall(cancelledTarget, 'agent/pre-step', { agent: cancelledAgent, turn: 1, step: 1,
      signal: userStop.signal, messages: [supplier], modelSelection }, async () => ({ kind: 'enter', messages: [supplier] }))
    const requested = Promise.withResolvers()
    const completeLate = Promise.withResolvers()
    const closedLate = Promise.withResolvers()
    const stopCancelledAdapter = ctx.on('llm/stream', async function* (options, next) {
      if (options.provider !== 'slow-fixture') return yield* next()
      try {
        requested.resolve()
        await completeLate.promise
        yield { type: 'block-end', index: 0, block: draftTool }
        yield { type: 'finish', reason: { kind: 'tool-calls' } }
      } finally { closedLate.resolve() }
    })
    try {
      const cancelled = assert.rejects(stream(cancelledAgent.session.id, userStop.signal), { name: 'AbortError' })
      await requested.promise
      userStop.abort()
      await cancelled
      completeLate.resolve()
      await closedLate.promise
      assert.equal(gallery.draftStatus(cancelledAgent.session.id).receipt, undefined)
    } finally {
      completeLate.resolve()
      stopCancelledAdapter()
    }
    ctx.emit(creatingTarget, 'agent/inbox/claimed', { agent: creatingGalleryAgent, message: supplier, turn: 2 })
    const invalidQuestion = { role: 'assistant', content: [{ type: 'tool-call', id: 'incomplete-question',
      name: 'ask_user_question', arguments: '{}' }] }
    assert.ok(ctx.tools.checkGuards({ name: 'ask_user_question', agent: creatingGalleryAgent, callId: 'incomplete-question', arguments: {} }))
    const invalidAnswer = { role: 'tool', toolCallId: 'incomplete-question', isError: true,
      content: [{ type: 'text', text: 'Error: 请提供可点击选项。' }] }
    const unregisterRepair = ctx.on('llm/stream', async function* (options, next) {
      if (options.provider !== 'question-repair-fixture') return yield* next()
      yield { type: 'finish', reason: { kind: 'stop' } }
    })
    try {
      const repair = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, provider: 'question-repair-fixture',
        sessionId: creatingGalleryAgent.session.id, messages: [supplier, invalidQuestion, invalidAnswer], signal: new AbortController().signal })))
      assert.equal(repair.at(-1)?.reason.failure?.code, 'VISUAL_DRAFT_RESTART')
    } finally {
      unregisterRepair()
    }
    const supplierQuestion = { questions: [{ id: 'supplier-metric', question: '比较哪一个供应商指标？',
      options: [{ label: '缺陷率' }, { label: '交付及时率' }] }] }
    assert.equal(ctx.tools.checkGuards({ name: 'ask_user_question', agent: creatingGalleryAgent, callId: 'supplier-metric-question',
      arguments: supplierQuestion }), undefined)
    assert.equal(gallery.draftProgress(creatingGalleryAgent.session.id).question, '比较哪一个供应商指标？')
    emitEvent(creatingTarget, creatingGalleryAgent.session, { type: 'tool/result', data: { turn: 2, message: {
      toolCallId: 'supplier-metric-question', content: [{ type: 'text',
        text: JSON.stringify({ answers: [{ id: 'supplier-metric', selected: ['缺陷率'] }] }) }],
    } } })
    const confirmed = gallery.draftTurnFor(creatingGalleryAgent.session.id)
    assert.equal(confirmed.intent.confirmedFocus, '缺陷率')
    assert.equal(confirmed.intent.goal.focus, '缺陷率')
    assert.match(confirmed.intent.constraints, /重点展示缺陷率/u)
    assert.equal(confirmed.fallback, undefined)
    assert.equal(gallery.draftProgress(creatingGalleryAgent.session.id).focus, '缺陷率')
    assert.ok(ctx.tools.checkGuards({ name: 'ask_user_question', agent: creatingGalleryAgent, callId: 'supplier-duplicate',
      arguments: supplierQuestion }), 'An answered question cannot be asked again')
    assert.equal(ctx.tools.checkGuards({ name: 'ask_user_question', agent: creatingGalleryAgent, callId: 'supplier-period',
      arguments: { questions: [{ id: 'supplier-period', question: '缺陷率要比较哪一个统计期间？',
        options: [{ label: '本月' }, { label: '本季度' }] }] } }), undefined)
    emitEvent(creatingTarget, creatingGalleryAgent.session, { type: 'tool/result', data: { turn: 2, message: {
      toolCallId: 'supplier-period', content: [{ type: 'text',
        text: JSON.stringify({ answers: [{ id: 'supplier-period', selected: [], custom: '最近八周' }] }) }],
    } } })
    assert.match(gallery.draftTurnFor(creatingGalleryAgent.session.id).intent.constraints, /缺陷率[\s\S]*最近八周/u)

    const warehouseText = '我要比较三座仓库的人均分拣件数。分母是全体员工还是只算上岗的？这件事先让我选，确认前不要生成。'
    const warehouse = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: warehouseText }] })
    const warehouseSignal = new AbortController().signal
    const creatingId = creatingGalleryAgent.session.id
    ctx.emit(creatingTarget, 'agent/inbox/claimed', { agent: creatingGalleryAgent, message: warehouse, turn: 3 })
    const beforeChoice = ToolStep.capture(ctx.tools, creatingGalleryAgent)
    const promptBefore = await ctx.systemPrompt.assemble({ scope: creatingGalleryAgent, toolStep: beforeChoice })
    assert.deepEqual(promptBefore.tools.map(item => item.name), ['ask_user_question'])
    await ctx.waterfall(creatingTarget, 'agent/pre-step', { agent: creatingGalleryAgent, turn: 3, step: 1,
      signal: warehouseSignal, messages: [warehouse], modelSelection }, async () => ({ kind: 'enter', messages: [warehouse] }))
    const ask = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, sessionId: creatingId,
      tools: promptBefore.tools, messages: [warehouse], signal: warehouseSignal })))
    const askCall = ask.find(chunk => chunk.type === 'block-end').block
    assert.equal(askCall.name, 'ask_user_question')
    assert.deepEqual(JSON.parse(askCall.arguments).questions[0].options.map(item => item.label), ['全体员工', '只算上岗的'])
    assert.equal(gallery.draftStatus(creatingId), undefined)
    assert.throws(() => gallery.runDraft(creatingId, {}, warehouseSignal, () => assert.fail('unexpected write')))
    emitEvent(creatingTarget, creatingGalleryAgent.session, { type: 'tool/result', data: { turn: 3, message: {
      toolCallId: askCall.id, content: [{ type: 'text', text: JSON.stringify({
        answers: [{ id: 'visual-draft-choice', selected: ['只算上岗的'] }],
      }) }],
    } } })
    assert.equal(gallery.draftTurnFor(creatingId).intent.confirmedFocus, '只算上岗的')
    const afterChoice = ToolStep.capture(ctx.tools, creatingGalleryAgent)
    const promptAfter = await ctx.systemPrompt.assemble({ scope: creatingGalleryAgent, toolStep: afterChoice })
    assert.ok(promptAfter.tools.some(tool => tool.name === 'visual_workbench'))
    const explore = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '我们托育中心想做点东西，先给我几个方向选，别画。' }] })
    ctx.emit(creatingTarget, 'agent/inbox/claimed', { agent: creatingGalleryAgent, message: explore, turn: 4 })
    gallery.confirmModelDraftFocus(creatingId, 4, '入园与出勤')
    assert.throws(() => gallery.runDraft(creatingId, {}, warehouseSignal, () => assert.fail('unexpected write')), /只讨论选项/u)

    const vague = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '帮我做一张图' }] })
    const vagueSignal = new AbortController().signal
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: vague, turn: 2 })
    await ctx.waterfall(galleryTarget, 'agent/pre-step', { agent: galleryAgent, turn: 2, step: 1, signal: vagueSignal, messages: [vague], modelSelection }, async () => ({ kind: 'enter', messages: [vague] }))
    const question = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, messages: [vague], signal: vagueSignal })))
    const questionCall = question.find(chunk => chunk.type === 'block-end').block
    assert.equal(questionCall.name, 'ask_user_question')
    const [choice] = JSON.parse(questionCall.arguments).questions
    assert.deepEqual(choice.options.map(option => option.label), ['随时间变化的趋势', '不同对象的对比排名'])
    assert.equal(question.at(-1)?.reason.kind, 'tool-calls')
    assert.equal(gallery.draftStatus(galleryAgent.session.id), undefined)
    const answer = { role: 'tool', toolCallId: questionCall.id, content: [{
      type: 'text', text: JSON.stringify({ answers: [{ id: choice.id, selected: [choice.options[1].label] }] }),
    }] }
    const resumed = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, messages: [vague, answer], signal: vagueSignal })))
    assert.equal(resumed.find(chunk => chunk.type === 'block-end').block.name, 'visual_workbench')

    const attrition = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '看看各部门的离职情况，浅色主题' }] })
    const metricSignal = new AbortController().signal
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: attrition, turn: 3 })
    await ctx.waterfall(galleryTarget, 'agent/pre-step', { agent: galleryAgent, turn: 3, step: 1, signal: metricSignal, messages: [attrition], modelSelection }, async () => ({ kind: 'enter', messages: [attrition] }))
    const askMetric = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, messages: [attrition], signal: metricSignal })))
    const metricCall = askMetric.find(chunk => chunk.type === 'block-end').block
    assert.equal(metricCall.name, 'ask_user_question')
    const [metricQuestion] = JSON.parse(metricCall.arguments).questions
    assert.deepEqual(metricQuestion.options.map(option => option.label), ['离职人数', '离职率', '两者都看'])
    const metricAnswer = { role: 'tool', toolCallId: metricCall.id, content: [{ type: 'text',
      text: JSON.stringify({ answers: [{ id: metricQuestion.id, selected: ['两者都看'] }] }) }] }
    const metricResult = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, messages: [attrition, metricAnswer], signal: metricSignal })))
    const metricSave = metricResult.find(chunk => chunk.type === 'block-end').block
    assert.equal(metricSave.name, 'visual_workbench')
    const metricArgs = JSON.parse(metricSave.arguments)
    assert.equal(metricArgs.themeMode, 'light')
    assert.deepEqual(metricArgs.charts.map(chart => chart.title), ['各部门离职人数对比', '各部门离职率对比'])

    const consult = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '怎么用这些组件做出差统计？' }] })
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: consult, turn: 4 })
    const consultToolSet = ToolStep.capture(ctx.tools, galleryAgent)
    const consultAssembly = await ctx.systemPrompt.assemble({ scope: galleryAgent, toolStep: consultToolSet })
    assert.deepEqual(consultAssembly.tools.map(tool => tool.name), ['visual_workbench_catalog'])
    assert.ok(ctx.tools.checkGuards({ name: 'visual_workbench', agent: galleryAgent }))

    const compose = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '看看每个月的销售额走势' }] })
    const composeSignal = new AbortController().signal
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: compose, turn: 5 })
    await ctx.waterfall(galleryTarget, 'agent/pre-step', { agent: galleryAgent, turn: 5, step: 1, signal: composeSignal, messages: [compose], modelSelection },
      async () => ({ kind: 'enter', messages: [compose] }))
    const rejectedCall = { role: 'assistant', content: [{ type: 'tool-call', id: 'invalid-draft-args', name: 'visual_workbench', arguments: '{}' }] }
    const rejection = { role: 'tool', toolCallId: 'invalid-draft-args', isError: true, content: [{ type: 'text', text: 'Error: 组件字段无效' }] }
    const recovered = await Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request,
      messages: [compose, rejectedCall, rejection], signal: composeSignal })))
    assert.equal(recovered.find(chunk => chunk.type === 'block-end').block.name, 'visual_workbench')
    assert.equal(gallery.draftStatus(galleryAgent.session.id).error, '组件字段无效')

    const simplify = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '我只要一个柱图' }] })
    const current = { artifactId: 'draft', revisionId: 'draft-revision', pageId: 'first' }
    await gallery.setDraftTarget(galleryAgent.session.id, current)
    for (const [turn, saved] of [[20, false], [21, true]]) {
      const editSignal = new AbortController().signal
      ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: simplify, turn })
      await ctx.waterfall(galleryTarget, 'agent/pre-step', { agent: galleryAgent, turn, step: 1, signal: editSignal, messages: [simplify], modelSelection }, async () => ({ kind: 'enter', messages: [simplify] }))
      const stream = () => Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({ ...request, messages: [simplify], signal: editSignal })))
      const beforeSave = await stream()
      const call = beforeSave.find(chunk => chunk.type === 'block-end')?.block
      assert.equal(call?.type, 'tool-call')
      assert.equal(call.name, 'visual_workbench')
      assert.equal(beforeSave.some(chunk => chunk.type === 'text-delta'), false)
      const saving = Promise.withResolvers()
      const write = gallery.runDraft(galleryAgent.session.id, JSON.parse(call.arguments), editSignal, args => {
        assert.deepEqual(args, { kind: 'draft', ...current })
        return saving.promise
      })
      assert.equal(gallery.draftStatus(galleryAgent.session.id).receipt, undefined)
      if (saved) {
        saving.resolve({ receipt: { ...current, sessionId: galleryAgent.session.id, revisionId: 'saved-single-chart' } })
        await write
      } else {
        saving.reject(new Error('磁盘写入失败'))
        await assert.rejects(write, /磁盘写入失败/u)
      }
      const afterSave = await stream()
      assert.equal(afterSave.some(chunk => chunk.type === 'text-delta' && chunk.text.includes('已保存')), saved)
      assert.equal(gallery.draftStatus(galleryAgent.session.id).receipt?.revisionId, saved ? 'saved-single-chart' : undefined)
      emitEvent(galleryTarget, galleryAgent.session, { type: 'turn/end', data: { turn, reason: { kind: 'completed' } } })
    }

    const sessionId = galleryAgent.session.id
    const first = { artifactId: 'draft', revisionId: 'history', pageId: 'first' }
    const second = { ...first, pageId: 'second' }
    const queued = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '改为浅色主题' }] })
    await gallery.setDraftTarget(sessionId, second)
    ctx.emit(galleryTarget, 'agent/inbox/inserted', { agent: galleryAgent, message: queued })
    await gallery.setDraftTarget(sessionId, first)
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: queued, turn: 3 })
    assert.deepEqual(gallery.draftTurnFor(sessionId).target, second)
    emitEvent(galleryTarget, galleryAgent.session, { type: 'turn/end', data: { turn: 3, reason: { kind: 'completed' } } })

    const canvas = { ...second, selectedBlockIds: ['first-card'], blocks: [], sources: [] }
    await gallery.setCanvas(sessionId, canvas)
    ctx.emit(galleryTarget, 'agent/inbox/inserted', { agent: galleryAgent, message: queued })
    await gallery.setCanvas(sessionId, { ...canvas, ...first, selectedBlockIds: ['second-card'] })
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: queued, turn: 4 })
    assert.deepEqual(gallery.canvasForTurn(sessionId), canvas)
    assert.equal(gallery.turnScopeConflict(sessionId), false)
    ctx.emit(galleryTarget, 'agent/inbox/inserted', { agent: galleryAgent, message: initial })
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: initial, turn: 4 })
    assert.equal(gallery.turnScopeConflict(sessionId), true)
    emitEvent(galleryTarget, galleryAgent.session, { type: 'turn/end', data: { turn: 4, reason: { kind: 'completed' } } })
    assert.equal(gallery.turnScopeConflict(sessionId), false)
    assert.equal(gallery.canvasForTurn(sessionId).pageId, 'first')
    // Both native surfaces use the working copy even when the configured provider is unavailable.
    for (const agent of [project, galleryAgent]) {
      const ownerId = agent.session.id
      const target = scopeTarget(agent, agent)
      const doc = { id: agent === project ? 'one' : 'draft', name: '画布', description: '', version: '1', theme: { mode: 'light' },
        dependencies: {}, interactions: [], pages: [{ id: 'first', name: '第一页', layout: 'grid', filters: [],
          blocks: ['first-card', 'second-card'].map((id, i) => ({ id, title: '销售额', componentId: 'chart.bar',
            x: 400 * i, y: 0, w: 4, h: 5, height: 281, props: {}, style: {}, binding: { sourceId: 'actual', mapping: {}, transforms: [] } })) }],
        dataSources: [{ id: 'actual', name: '销售', fields: ['销售额'], rows: [{ 销售额: 'private-row-value' }] }] }
      const clientId = 'active'
      const publish = (ids, revision) => store.canvas.prepare(ownerId, doc.id, 'history', 'first', ids,
        { doc, revision, clientId }, 50_000).commit()
      const token = publish([], 1)
      const tools = ToolStep.capture(ctx.tools, agent)
      const assembly = await ctx.systemPrompt.assemble({ scope: agent, toolStep: tools })
      const parameters = assembly.tools.find(tool => tool.name === 'visual_workbench').parameters
      assert.deepEqual(parameters.properties.kind.enum, ['edit'])
      assert.ok(parameters.properties.actions)
      assert.equal(parameters.properties.source, undefined)
      assert.ok(assembly.tools.some(tool => tool.name === 'ask_user_question'))
      assert.doesNotMatch(JSON.stringify(assembly), /private-row-value/)
      const ask = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '横过来' }] })
      const turn = 81
      const turnSignal = new AbortController().signal
      ctx.emit(target, 'agent/inbox/inserted', { agent, message: ask })
      assert.equal(publish(['second-card'], 1), token)
      ctx.emit(target, 'agent/inbox/claimed', { agent, message: ask, turn })
      const stream = messages => Array.fromAsync(ctx.llm.stream(markAgentLoopRequest({
        ...modelSelection, sessionId: ownerId, messages, tools: assembly.tools, signal: turnSignal,
      })))
      await ctx.waterfall(target, 'agent/pre-step', { agent, turn, step: 1, signal: turnSignal, messages: [ask], modelSelection },
        async () => ({ kind: 'enter', messages: [ask] }))
      const question = (await stream([ask])).find(chunk => chunk.type === 'block-end').block
      assert.equal(question.name, 'ask_user_question')
      const { questions: [choice] } = JSON.parse(question.arguments)
      assert.equal(choice.options.length, 2)
      const answer = { role: 'tool', toolCallId: question.id, isError: false, content: [{ type: 'text',
        text: JSON.stringify({ answers: [{ id: choice.id, selected: [choice.options[0].label] }] }) }] }
      const chunks = await stream([ask, { role: 'assistant', content: [question] }, answer])
      const edit = chunks.find(chunk => chunk.type === 'block-end').block
      assert.equal(edit.name, 'visual_workbench')
      const active = store.canvas.turn(ownerId)
      assert.equal(store.canvas.takeLocalResult(active, 'unknown-call-id'), undefined)
      const proposed = store.canvas.takeLocalResult(active, edit.id)
      const message = store.canvas.deliver(active, proposed)
      assert.match(message, /已调整/)
      assert.throws(() => store.canvas.takeLocalResult(active, edit.id), /画布已更改/u)
      const settled = await stream([ask, { role: 'assistant', content: [edit] }])
      assert.equal(settled.find(chunk => chunk.type === 'text-delta').text, message)
      const result = await store.canvas.result(ownerId, clientId, token, undefined, AbortSignal.timeout(500))
      assert.equal(result.doc.pages[0].blocks[0].props.orientation, 'horizontal')
      assert.equal(result.doc.pages[0].blocks[0].height, 281)
      assert.equal(result.doc.pages[0].blocks[1].props.orientation, undefined)
      emitEvent(target, agent.session, { type: 'turn/end', data: { turn, reason: { kind: 'completed' } } })
      assert.equal(store.canvas.turn(ownerId), undefined)
      const reviewToken = publish(['first-card'], 2)
      const review = createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: '评审一下，先别改' }] })
      ctx.emit(target, 'agent/inbox/claimed', { agent, message: review, turn: turn + 1 })
      await ctx.waterfall(target, 'agent/pre-step', { agent, turn: turn + 1, step: 1, signal: turnSignal, messages: [review], modelSelection },
        async () => ({ kind: 'enter', messages: [review] }))
      const feedback = await stream([review])
      const audit = feedback.find(chunk => chunk.type === 'block-end').block
      assert.equal(audit.name, 'visual_workbench')
      const reviewTurn = store.canvas.turn(ownerId)
      const inspected = store.canvas.takeLocalResult(reviewTurn, audit.id)
      store.canvas.deliver(reviewTurn, inspected)
      const checked = await store.canvas.result(ownerId, clientId, reviewToken, undefined, AbortSignal.timeout(500))
      assert.equal(checked.kind, 'review')
      assert.deepEqual(checked.doc, doc)
      emitEvent(target, agent.session, { type: 'turn/end', data: { turn: turn + 1, reason: { kind: 'completed' } } })
      store.canvas.release(ownerId, clientId)
    }
    ctx.emit(galleryTarget, 'agent/inbox/claimed', { agent: galleryAgent, message: formerlyQueued, turn: 5 })
    assert.equal(gallery.turnScopeConflict(sessionId), true, 'Restored queued edits with no acknowledged scope cannot target a new page')
  } finally {
    await ctx.fiber.dispose()
  }
})

async function fixture(t) {
  const temporary = await mkdtemp(join(tmpdir(), 'workbench-project-session-'))
  t.after(() => rm(temporary, { recursive: true, force: true }))
  const bundle = join(temporary, 'fixture.mjs')
  await esbuild.build({ stdin: { resolveDir: root, contents: `export * from './src/host/project-conversations'; export * from './src/host/project-conversation-native'; export { draftFallbackInput, readDraftEdit } from './src/host/gallery-draft-intent'; export { normalizeDraftDesignArguments } from './src/host/workbench-tool-schema'; export { DraftAreaError } from './src/host/draft-view'; export * from './src/host/gallery-workspace'; export * from './src/host/storage';` },
    outfile: bundle, bundle: true, format: 'esm', platform: 'node', alias: { xlsx: sheetjs },
    loader: { '.md': 'text' }, plugins: [{ name: 'tools-runtime', setup(build) {
    build.onResolve({ filter: /^@deepseek-ai\/dsh-llm$/ }, () => ({ path: pathToFileURL(llmPackage).href, external: true }))
    build.onResolve({ filter: /^@deepseek-ai\/dsh-tools(\/pipeline)?$/ }, ({ path }) => ({
        path: pathToFileURL(path.endsWith('/pipeline') ? pipelinePackage : toolsPackage).href, external: true,
      }))
    } }] })
  const { GalleryWorkspaceStore, ProjectConversationStore, storageRootOf, registerProjectConversationScope, evaluateDraftTurn, draftFallbackInput, readDraftEdit, normalizeDraftDesignArguments, DraftAreaError } = await import(pathToFileURL(bundle))
  const storage = storageRootOf(join(temporary, 'profile'))
  const projects = new Map([
    ['one', { id: 'one', name: 'One', dataSources: [{ id: 'real-source', name: 'Private data', rows: [{ count: 9 }] }] }],
    ['two', { id: 'two', name: 'Two', dataSources: [] }],
  ])
  const native = {
    created: new Map(),
    async workspace(path) { return { id: path, async attach() {} } },
    async hasSession(id) { return this.created.has(id) },
    async createSession(id, workspaceId) { assert.equal(this.created.has(id), false); this.created.set(id, workspaceId); return id },
  }
  const reopen = () => new ProjectConversationStore(storage, { get: async id => projects.get(id) }, native)
  const galleryPath = storage.resolve('gallery-workspace/workspace')
  const galleryNames = new Map()
  const galleryWorkspace = { id: 'gallery', name: '数图工作区', get sessionIds() { return [...galleryNames.keys()] } }
  const gallery = new GalleryWorkspaceStore(storage, {
    async findWorkspace(id, path) { return id === galleryWorkspace.id && path === galleryPath ? galleryWorkspace : undefined },
    async createWorkspace() { return galleryWorkspace },
    async createOrRecoverSession(_workspace, id, name) { galleryNames.set(id, name) },
    async listSessions() { return [...galleryNames.entries()].map(([id, name]) => ({ id, name })) },
    async renameSessionTitle(_workspace, id, previous, title) {
      if (galleryNames.get(id) !== previous) return false
      galleryNames.set(id, title)
      return true
    },
  })
  return { store: reopen(), reopen, native, gallery, galleryPath, registerScope: registerProjectConversationScope, evaluateDraftTurn, draftFallbackInput, readDraftEdit, normalizeDraftDesignArguments, DraftAreaError }
}

test('business decisions outlive styling questions and review never grants write access', async t => {
  const { evaluateDraftTurn } = await fixture(t)
  const history = [
    { role: 'user', text: '做一份部门出差看板' },
    { role: 'assistant', text: '突出哪个方向？' },
    { role: 'user', text: '比较部门' },
    { role: 'assistant', text: '比较哪个指标？' },
  ]
  const question = evaluateDraftTurn(history, '各部门人均出差次数', false)
  assert.deepEqual(question.questionOptions, ['部门全员', '实际出差员工'])
  assert.equal(question.force, false)
  for (const text of ['帮我检查一下这份草稿', '先别画，只讨论', '只优化提示词', '只优化这段话，做个稻谷收储趋势图',
    '只帮我优化这段话，做个粮仓看板', '只润色这段话，做个库存趋势图', '只评审一下，给我改进建议']) {
    const intent = evaluateDraftTurn([], text, true)
    assert.equal(Boolean(intent.semantic || intent.draft), false, text)
  }
  assert.equal(evaluateDraftTurn([], '只画一张图比较各部门本季度出差人次', false).force, true)
  assert.equal(evaluateDraftTurn([], '做一个公司出差看板', false).questionKind, 'travel-focus')
  assert.equal(evaluateDraftTurn([], '做本季度出差分析。先比较各部门人均出差次数，再看国内各省出差人次。我们一步一步来。', false).questionKind, 'population')
  assert.equal(evaluateDraftTurn([], '按全员比较各部门人均出差次数', false).question, undefined)
})
