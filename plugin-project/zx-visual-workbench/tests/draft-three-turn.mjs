import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { assertDraftLayout, assertPendingSources, draftSummary } from './draft-acceptance.mjs'
import { heldOutDraftCases, unseenDraftCases } from './draft-unseen-cases.mjs'
import { productionDraftCases } from './draft-production-cases.mjs'

const MAX_TURNS = 3
const METRIC = ['离职人数', '离职率', '两者都看']
const attrition = metric => ({
  id: `attrition-${METRIC.indexOf(metric) + 1}`,
  label: `部门离职对比 · ${metric}`,
  prompt: '对比各部门离职情况，使用浅色主题',
  choices: [metric],
  requiredChoices: 1,
  expected: { theme: 'light', exact: metric === '两者都看' ? ['chart.bar', 'chart.bar'] : ['chart.bar'],
    titles: metric === '两者都看' ? ['离职人数', '离职率'] : [metric],
    measures: metric === '两者都看' ? ['离职人数', '离职率'] : [metric], mark: 'svg rect.zx-item' },
})
const chartSeed = '生成一页招聘看板，必须同时使用横向柱状图、折线图和明细表格，依次呈现岗位积压排名、周趋势及待办明细。'
const flowSeed = '用流程图画出提交申请、主管审批和财务报销的先后顺序'
const note = '审批结束后，由财务在两个工作日内处理。'

export const threeTurnCases = [
  { id: 'vague-ranking', label: '没有明确目标 · 点选适合的展示方向', prompt: '帮我做一张图',
    choices: ['不同对象的对比排名'], requiredChoices: 1, expected: { first: ['chart.bar', 'ui.rank-list'] } },
  { id: 'ranking-refinement', label: '三轮任务 · 先选排名，再要求浅色通栏', prompt: '帮我做一张图',
    choices: ['不同对象的对比排名'], requiredChoices: 1, followUp: '把当前草稿改成浅色通栏',
    expected: { first: ['chart.bar', 'ui.rank-list'], theme: 'light', layout: 'rows', sameWork: true } },
  ...METRIC.map(attrition),
  { id: 'clear-horizontal', label: '明确单图 · 横向柱图对比待办',
    prompt: '只要一张横向柱状图，比较各部门的待办数。',
    repair: ['重做整页，只保留一张横向柱图，比较研发、运营和客服的待办数，用示意数据。',
      '只要一张横向柱状图，标题为「各部门待办数」，示意数据是研发 28 项、运营 16 项、客服 11 项。'],
    expected: { exact: ['chart.bar'], props: { orientation: 'horizontal' }, titles: ['待办'], mark: 'svg rect.zx-item' } },
  { id: 'plain-hiring', label: '开放表达 · 招聘岗位积压', prompt: '让负责人定位招聘卡在哪些岗位',
    choices: [/岗位积压|待处理岗位|待办排行/u], repair: ['用一张横向柱状图，按岗位对比待处理候选人数，只保留这张图。'],
    expected: { first: ['chart.bar', 'ui.rank-list'], titles: ['岗位', '待'], mark: 'svg rect, svg text' } },
  { id: 'travel-map', label: '差旅目的地 · 最终保留地图', prompt: '做一个出差统计，重点看各省份出差次数',
    choices: [/目的地|省份|地区分布/u], repair: ['只保留中国地图，按各省份展示出差次数，其他都不要。',
      '重做整页，只用一张真实中国地图，标题为「各省出差次数」，示意数据是江苏 26 次、广东 18 次、四川 12 次。'],
    expected: { first: ['chart.map'], titles: ['出差', '次数'], mark: '[data-map="province"]:not([data-level="0"])' } },
  { id: 'travel-focus-choice', label: '差旅方向 · 点选省份次数后生成地图', prompt: '我要做一个出差统计，浅色主题',
    choices: ['各省份出差次数'], requiredChoices: 1,
    expected: { first: ['chart.map'], theme: 'light', titles: ['出差', '次数'], mark: '[data-map="province"]:not([data-level="0"])' } },
  { id: 'supplier-metric-choice', label: '陌生业务 · 先确认供应商主图的指标',
    prompt: '做一页供应商看板，主图只能放一张。按供应商对比，我还没决定主图看交付及时率还是质检不合格率，先问我再画。',
    choices: [/不合格率/u], requiredChoices: 1,
    expected: { first: ['chart.bar', 'ui.rank-list'], titles: ['不合格率'], measures: ['不合格率'], mark: 'svg rect, svg text' } },
  { id: 'employee-scope-choice', label: '复现原话 · 点选个人档案',
    prompt: '我要做一个人员基本信息的组合图', choices: ['单个员工的基本信息'], requiredChoices: 1,
    expected: { exact: ['widget.employee-basic'], titles: ['基本信息'], visibleText: ['示例员工', '学历', '工作地'] } },
  { id: 'employee-scope-correction', label: '复现原话 · 组织页纠正为单人档案',
    seed: '请按推荐直接生成一页组织人员结构草稿，浅色主题。',
    prompt: '现在的是组织的人员信息，我要的是个人的基本信息',
    expected: { exact: ['widget.employee-basic'], titles: ['基本信息'], theme: 'light', sameWork: true, visibleText: ['示例员工', '学历'] } },
  { id: 'project-dependency', label: '任务依赖 · 节点和两条连线',
    prompt: '做一张门店开业项目的任务依赖图，先完成选址再装修，最后验收',
    expected: { exact: ['process.dependency-graph'], nodes: ['选址', '装修', '验收'], mark: 'svg path[marker-end]', marks: 2 } },
  { id: 'open-procurement-flow', label: '开放表达 · 采购验收的业务流程',
    prompt: '做一张业务流程图说明采购验收。只展示到货登记、检验质量、仓库签收。到货登记结束后转交质检，质检结束后由仓库签收。',
    choices: [/流程|验收/u], repair: ['用流程图画出到货登记、检验质量和仓库签收的先后顺序'],
    expected: { first: ['process.flow-chart'], nodes: ['到货登记', '检验质量', '仓库签收'], mark: 'svg path[marker-end]', marks: 2 } },
  { id: 'ambiguous-edit', label: '歧义改图 · 点选第 2 张后保留其他卡片', seed: chartSeed,
    prompt: '换成环形图', choices: [/^第 2 张/u], requiredChoices: 1,
    expected: { sameWork: true, selectedIndex: 1, componentId: 'chart.pie', props: { mode: 'donut' }, mark: 'svg path' } },
  { id: 'append-note', label: '文字框 · 原文和原流程图都可见', seed: flowSeed,
    prompt: '保留当前流程图，再加一个文字框，标题叫处理口径，写「审批结束后，由财务在两个工作日内处理。」',
    expected: { sameWork: true, appendText: note, first: ['process.flow-chart'], mark: 'svg path[marker-end]', marks: 2 } },
  { id: 'development-scope', label: '边界对照 · 系统部署图提示独立工具',
    prompt: '请用部署拓扑展示机房、网关和应用节点', notice: /请使用独立的技术制图工具/u },
]

function draftWatcher(page, sessionId) {
  const revisions = new Map()
  async function onResponse(response) {
    if (!new URL(response.url()).pathname.endsWith('/session-artifact-get') || !response.ok()
      || response.request().postDataJSON()?.sessionId !== sessionId) return
    const result = await response.json().catch(() => undefined)
    if (result?.ok && result.receipt?.revisionId) revisions.set(result.receipt.revisionId, result)
  }
  page.on('response', onResponse)
  return { revisions, dispose: () => page.off('response', onResponse) }
}

async function outcome({ preview, notice, questionPanel, consumed, revisions, excluded, timeout }) {
  const until = performance.now() + timeout
  while (performance.now() < until) {
    const revision = await preview.getAttribute('data-draft-revision', { timeout: 200 }).catch(() => undefined)
    const saved = revision && !excluded.has(revision) && revisions.get(revision)
    if (saved) return { saved }
    if (notice && await notice.isVisible()) return { notice: true }
    if (await questionPanel.isVisible()) {
      const key = await questionPanel.getAttribute('data-question-key').catch(() => undefined)
      if (key && !consumed.has(key)) return { key }
    }
    await delay(100)
  }
  return {}
}

function verifyDraftIntent(result, expected, baseline) {
  const doc = result.doc
  assertPendingSources(doc)
  assertDraftLayout(doc)
  const blocks = doc.pages.find(page => page.id === result.receipt.pageId)?.blocks ?? doc.pages[0].blocks
  if (expected.exact) assert.deepEqual(blocks.map(block => block.componentId), expected.exact, '组件数量和类型')
  if (expected.exactCount) assert.equal(blocks.length, expected.exactCount, '保留用户指定的图数')
  if (expected.first) assert.ok(expected.first.includes(blocks[0]?.componentId), '主图应回答用户的问题')
  if (expected.includes) assert.ok(blocks.slice(1).some(block => expected.includes.includes(block.componentId)), '应包含所需的辅助视图')
  if (expected.theme) assert.equal(doc.theme.mode, expected.theme, '草稿主题')
  if (expected.layout) assert.equal(doc.pages[0].layout, expected.layout, '草稿布局')
  if (expected.sameWork) assert.equal(result.receipt.artifactId, baseline?.receipt.artifactId, '修改应保存在同一作品')
  if (expected.titles) for (const text of expected.titles) {
    assert.ok(blocks.some(block => block.title?.includes(text)), `业务标题应体现 ${text}`)
  }
  if (expected.measures) {
    const samples = expected.measures.map(measure => {
      const example = blocks.find(block => block.title?.includes(measure))?.draftExample
      const values = example?.rows.map(row => row[example.mapping.value]) ?? []
      assert.ok(values.length >= 2 && values.every(value => Number.isFinite(value) && value >= 0
        && (measure === '离职人数' ? Number.isInteger(value) : value <= 100)), `示意数据应符合 ${measure} 的数值口径`)
      return values
    })
    if (samples.length > 1) assert.notDeepEqual(samples[0], samples[1], '人数和比例应使用各自的示意数据')
  }
  if (expected.selectedIndex !== undefined) {
    const before = baseline.doc.pages[0].blocks
    const index = expected.selectedIndex
    assert.equal(blocks[index].id, before[index].id, '沿用所选卡片 ID')
    assert.equal(blocks[index].componentId, expected.componentId)
    assert.deepEqual(blocks.filter((_, position) => position !== index), before.filter((_, position) => position !== index), '其余卡片应保持原样')
  }
  const main = blocks[expected.selectedIndex ?? 0]
  if (expected.preserveMain) {
    const original = baseline.doc.pages[0].blocks.find(block => block.componentId === main.componentId)
    assert.equal(main.id, original.id)
    assert.deepEqual(main.props, original.props, '优先沿用已有柱图配置')
    assert.deepEqual(main.draftExample, original.draftExample)
  }
  if (expected.confirmedFocus) {
    assert.match(doc.pages[0].draftContext?.confirmedFocus ?? '', expected.confirmedFocus, '保存实际点选的统计口径')
  }
  if (expected.reconciliation) {
    const chart = main.draftExample
    const detail = blocks.find(block => expected.includes.includes(block.componentId))?.draftExample
    assert.ok(chart?.rows.length >= 2 && detail?.rows.length >= 2, '主图和明细都有示意数据')
    const columns = Object.keys(detail.rows[0])
    const category = chart.mapping.category
    const inputs = columns.filter(name => name !== category && name !== chart.mapping.value)
    const numerator = inputs.find(name => expected.reconciliation.numerator.test(name))
    const denominator = inputs.find(name => expected.reconciliation.denominator.test(name))
    assert.ok(numerator && denominator && numerator !== denominator && columns.includes(category),
      `明细应包含分组、分子和分母列（分组：${category}，明细：${columns.join('、')}）`)
    for (const row of chart.rows) {
      const records = detail.rows.filter(item => item[category] === row[category])
      const total = records.reduce((sum, item) => sum + item[numerator], 0)
      const weight = records.reduce((sum, item) => sum + item[denominator], 0)
      assert.ok(weight > 0 && Math.abs(total / weight - row[chart.mapping.value]) < 0.005, '图表数值可以从明细复算')
    }
  }
  for (const term of expected.goal ?? []) {
    assert.match(main.title ?? '', term, '主图标题应体现业务目标')
  }
  for (const [role, field] of Object.entries(expected.fields ?? {})) {
    const example = main.draftExample
    const column = example?.mapping[role]
    assert.match(column ?? '', field, `主图 ${role} 的示意字段应符合业务口径（实际：${column ?? '空'}）`)
    assert.ok(example.rows.filter(row => typeof row[column] === 'number' && Number.isFinite(row[column])).length >= 2,
      `主图 ${role} 应包含可绘制的示意数据`)
  }
  for (const [name, value] of Object.entries(expected.props ?? {})) assert.equal(main.props[name], value)
  if (expected.appendText) {
    assert.deepEqual(blocks.slice(0, -1), baseline.doc.pages[0].blocks, '追加文字时原流程保持原样')
    assert.equal(blocks.at(-1).props.text, expected.appendText)
  }
}

async function verifyRenderedDraft(expected, preview) {
  const settled = preview.locator('[data-preview-review]:not([data-preview-review="checking"])')
  await settled.waitFor({ timeout: 8_000 })
  const mode = await settled.getAttribute('data-preview-review')
  assert.notEqual(mode, 'outline', '排版稳定后应显示图表或文字卡片')
  const card = settled.locator('.zx-infinite-card').nth(expected.selectedIndex ?? 0)
  await card.waitFor({ timeout: 4_000 })
  assert.equal(await card.getByText('暂无数据', { exact: true }).count(), 0, '主图不能只显示空数据状态')
  if (expected.mark) assert.ok(await card.locator(expected.mark).count() >= (expected.marks ?? 1), '主图应出现预期数据图元')
  for (const node of expected.nodes ?? []) {
    assert.ok(await card.locator('svg text').filter({ hasText: node }).count(), `应显示节点 ${node}`)
  }
  for (const text of expected.visibleText ?? []) {
    const label = card.getByText(text, { exact: true }).filter({ visible: true }).first()
    await label.waitFor({ timeout: 4_000 }).catch(error => {
      throw new Error(`个人档案应显示“${text}”`, { cause: error })
    })
  }
  if (expected.appendText) await settled.getByText(expected.appendText, { exact: true }).waitFor({ timeout: 4_000 })
  if (expected.visibleNote) await settled.getByText(expected.visibleNote, { exact: true }).waitFor({ timeout: 4_000 })
  return mode
}

export async function runThreeTurnSuite({ page, pane, preview, openNew, enter, receive,
  questionPanel, answerQuestion, modelRequests, model, timeout }) {
  const records = []
  const selectedCases = process.env.ZX_DRAFT_THREE_TURN_CASES?.split(',').map(id => id.trim()).filter(Boolean) ?? []
  const groups = { unseen: unseenDraftCases, holdout: heldOutDraftCases, production: productionDraftCases }
  const allCases = [...threeTurnCases, ...unseenDraftCases, ...heldOutDraftCases, ...productionDraftCases]
  const selected = new Set(selectedCases.flatMap(id => Object.hasOwn(groups, id) ? groups[id].map(scenario => scenario.id) : [id]))
  const cases = selected.size ? allCases.filter(scenario => selected.has(scenario.id)) : threeTurnCases
  assert.ok(cases.length && (!selected.size || cases.length === selected.size), '未知的三轮验收用例 ID')
  for (const scenario of cases) {
    const record = { suite: 'three-turn-draft', id: scenario.id, label: scenario.label, prompt: scenario.prompt,
      kind: scenario.notice ? 'scope' : 'draft', turns: 0, questions: [], repairs: [], model, result: 'fail' }
    let watcher
    let phase = 'setup'
    let started = performance.now()
    let modelStart = modelRequests.length
    try {
      const sessionId = await openNew()
      const seed = scenario.seed && await receive(sessionId, () => enter(scenario.seed))
      started = performance.now()
      modelStart = modelRequests.length
      let baseline = seed
      let failure
      const remainingRepairs = [...(scenario.repair ?? [])]
      const excluded = new Set(seed ? [seed.receipt.revisionId] : [])
      const consumed = new Set()
      watcher = draftWatcher(page, sessionId)
      const notice = scenario.notice && pane.getByText(scenario.notice).first()
      let dispatch = () => enter(scenario.prompt)
      for (let turn = 1; turn <= MAX_TURNS; turn++) {
        record.turns = turn
        phase = 'turn-result'
        await dispatch()
        const result = await outcome({ preview, notice, questionPanel: questionPanel(page), consumed,
          revisions: watcher.revisions, excluded, timeout })
        if (result.notice) {
          assert.equal(watcher.revisions.size, 0, '越界请求应只展示提示')
          assert.equal(await preview.count(), 0)
          record.result = 'pass'
          break
        }
        if (result.key) {
          phase = 'clarification'
          const panel = questionPanel(page)
          const options = await panel.getByRole('radio').evaluateAll(nodes => nodes.map(node =>
            (node.getAttribute('aria-label') ?? node.textContent ?? '').trim()))
          const choice = scenario.choices?.[record.questions.filter(entry => entry.selected !== undefined).length]
          const selected = choice && options.find(option => typeof choice === 'string' ? option === choice : choice.test(option))
          record.questions.push({ afterTurn: turn, prompt: (await panel.innerText()).trim().slice(0, 350), options, selected })
          assert.ok(choice && selected, scenario.requiredChoices ? '追问未提供适合业务目标的选项' : '业务目标明确时出现了额外追问')
          assert.ok(turn < MAX_TURNS, '第 3 轮后仍需要用户回答')
          assert.ok([...watcher.revisions.keys()].every(revision => excluded.has(revision)), '追问未回答前不应保存新版本')
          if (scenario.expected?.planning) await page.locator('[data-draft-planning="true"]').waitFor({ timeout: 4_000 })
          consumed.add(result.key)
          dispatch = () => answerQuestion(page, selected)
          continue
        }
        if (!result.saved && remainingRepairs.length && turn < MAX_TURNS) {
          record.attempts ??= []
          record.attempts.push({ turn, reason: '没有已保存草稿，也没有可点击追问' })
          const repair = remainingRepairs.shift()
          record.repairs.push(repair)
          dispatch = () => enter(repair)
          continue
        }
        assert.ok(result.saved, '没有已保存草稿，也没有可点击追问')
        assert.ok(!scenario.notice, '开发制图请求产生了草稿')
        const saved = result.saved
        excluded.add(saved.receipt.revisionId)
        record.saved = true
        record.draft = draftSummary(saved.doc, saved.receipt)
        if (scenario.followUp && !baseline) {
          baseline = saved
          assert.ok(turn < MAX_TURNS, '首稿后已无轮次完成指定调整')
          record.repairs.push(scenario.followUp)
          dispatch = () => enter(scenario.followUp)
          continue
        }
        phase = 'draft-intent'
        try {
          assert.ok(record.questions.filter(entry => entry.selected !== undefined).length >= (scenario.requiredChoices ?? 0),
            '应先确认关键歧义再保存')
          verifyDraftIntent(saved, scenario.expected, baseline)
          record.intentMatched = true
          phase = 'draft-render'
          record.preview = await verifyRenderedDraft(scenario.expected, preview)
          record.result = 'pass'
          break
        } catch (error) {
          failure = error
          record.attempts ??= []
          record.attempts.push({ turn, reason: error.message.split('\n')[0] })
          if (!remainingRepairs.length || turn === MAX_TURNS) throw error
          const repair = remainingRepairs.shift()
          record.repairs.push(repair)
          dispatch = () => enter(repair)
        }
      }
      assert.equal(record.result, 'pass', failure?.message ?? '三轮内未满足验收目标')
    } catch (error) {
      record.failureStage = phase
      record.error = error.message.split('\n')[0]
    } finally {
      watcher?.dispose()
    }
    record.elapsedMs = Math.round(performance.now() - started)
    record.modelCalls = modelRequests.length - modelStart
    if (record.result !== 'pass') record.modelSteps = modelRequests.slice(modelStart).map(({ firstResponseMs, feedback }) => ({ firstResponseMs, feedback }))
    records.push(record)
    console.log(JSON.stringify(record))
  }
  const drafts = records.filter(record => record.kind === 'draft')
  const passed = drafts.filter(record => record.result === 'pass')
  console.log(JSON.stringify({ suite: 'three-turn-draft-summary', model, total: drafts.length,
    saved: drafts.filter(record => record.saved).length, intentMatched: drafts.filter(record => record.intentMatched).length,
    appropriateChoices: drafts.filter(record => record.questions.some(question => question.selected !== undefined)).length,
    withinThree: passed.length, byTurn: [1, 2, 3].map(turn => passed.filter(record => record.turns === turn).length),
    failed: drafts.filter(record => record.result !== 'pass').map(record => record.id),
    scope: records.filter(record => record.kind === 'scope').map(({ id, result }) => ({ id, result })) }))
  assert.equal(records.filter(record => record.result !== 'pass').length, 0, '三轮出稿验收存在失败，明细见逐例结果')
}
