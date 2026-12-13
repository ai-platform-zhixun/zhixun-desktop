import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export async function createMiMoAcceptanceClient(defaultModel) {
  const config = await readFile(resolve(import.meta.dirname, '../../../apps/desktop/resources/desktop-pilot.patch.yml'), 'utf8')
  const lines = config.match(/^      mimo-token-plan:\r?\n((?: {8}[^\r\n]+\r?\n)+)/mu)?.[1]
  const baseURL = lines?.match(/^        baseURL:\s+(https:\/\/[^\s]+)$/mu)?.[1]
  const credentialName = lines?.match(/^        apiKeyEnv:\s+([A-Z_]+)$/mu)?.[1]
  const configuredModel = lines?.match(/^          - id:\s+([^\s]+)$/mu)?.[1]
  assert.ok(baseURL && credentialName === 'MIMO_API_KEY' && configuredModel, 'Read MiMo provider from the desktop pilot patch')
  const model = process.env.ZX_DRAFT_MIMO_MODEL ?? defaultModel ?? configuredModel
  if (process.env.ZX_DRAFT_MIMO_MODEL || defaultModel) assert.match(model, /^mimo-v2\.6-(?:pro|flash)$/u, 'Choose a MiMo acceptance model')
  const apiKey = process.env[credentialName]?.trim() || (process.platform === 'win32'
    ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "[Console]::Write([Environment]::GetEnvironmentVariable('MIMO_API_KEY', 'User'))"],
    { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    : undefined)
  assert.ok(apiKey, 'MiMo verification requires MIMO_API_KEY')
  return async ({ messages, tools, stream = false, maxTokens = 6000 }, signal) => {
    const response = await fetch(baseURL.replace(/\/$/u, '') + '/chat/completions', {
      method: 'POST', headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' }, signal,
      body: JSON.stringify({ model, messages, ...(tools?.length ? { tools } : {}), stream,
        max_completion_tokens: maxTokens, thinking: { type: 'disabled' } }),
    })
    assert.ok(response.ok, `MiMo request returned HTTP ${response.status}`)
    return response
  }
}

const recommend = '请根据当前会话里已经确认的需求，按你的推荐方案直接生成数图草稿。'

export const draftCases = {
  quick: {
    id: 'direct-quick',
    input: ['生成招聘看板，首要展示各阶段候选人流失，辅助展示待处理事项。', '招聘看板'],
    expected: '明确需求或快捷场景在当前会话直接出稿，保留原有未发送内容。',
  },
  focus: {
    id: 'same-topic-focus',
    input: ['招聘看板，首要看哪个阶段流失最多，之后再看岗位明细。', '招聘看板，首要看哪个岗位积压最严重，然后提供岗位明细。'],
    expected: '首要问题分别得到漏斗和横向岗位排行，主图及阅读顺序跟随展示重点。',
  },
  clarify: {
    id: 'clarification',
    input: ['请帮我做一份数图。', '给负责人看。', '重点看各岗位积压排名，浅色通栏。', recommend],
    questions: ['这张数图的主图要突出随时间变化的趋势，还是不同对象的对比排名？',
      '给负责人看的主图应该先回答随时间变化的趋势，还是不同对象的对比排名？'],
    expected: '最多两轮追问。第二次回答或点击推荐后按已有答案出稿。',
  },
  textOnly: {
    id: 'text-only',
    input: ['招聘看板。只写可复用的提示词，不要生成草稿。', '招聘看板。只讨论布局设计，不要生成草稿。'],
    expected: '仅给出提示词或设计建议，会话不产生草稿。',
  },
  components: {
    id: 'components-variants-template',
    input: ['只要一张横向柱状图，比较各部门的待办数。',
      '生成一页招聘看板，必须同时使用横向柱状图、折线图和明细表格，依次呈现岗位积压排名、周趋势及待办明细。',
      '用月度经营概览多页模板生成一份可评审样式草稿，保留每一页。'],
    expected: '保留单图及横向变体、明确指定的多种组件和多页模板。',
  },
  catalog: {
    id: 'registered-catalog-coverage',
    input: ['正式组件目录中的每个组件和每个注册草稿变体'],
    expected: '各种注册配置均能创建草稿，保留组件 ID 和预设属性，业务数据为空。',
  },
  dense: {
    id: 'render-readability',
    input: ['生成招聘看板，主图标题为「各业务部门关键岗位待处理候选人及近四周招聘积压变化情况综合比较」，使用分组柱状图和复杂交叉表。'],
    expected: '长标题、图例及表格在常规和窄窗口可读，布局自动修复，深浅主题均可审阅。',
  },
  recover: {
    id: 'generation-recovery',
    input: ['生成项目进度看板，把里程碑甘特图作为主图，另外列出风险和待办。', '把当前招聘草稿的主卡片标题改为「岗位待办」。'],
    invalidComponent: 'chart.acceptance-unknown',
    expected: '非法组件有错误或可读重试结果。失败、取消、重试、重复提交和会话切换保留最近有效草稿。',
  },
  history: {
    id: 'revision-and-page',
    input: ['历史版本第二页', '只修改第二页的首张卡片标题为「岗位待办」，保留其他卡片和页面。'],
    expected: '历史版本、第二页和原会话一起进入画布，修改限定到指定卡片。',
  },
  illustration: {
    id: 'preview-only-data',
    input: ['部门占比和部门明细的样式草稿', '查看效果示意、进入画布、保存新版本'],
    expected: '只读预览显示适合场景的效果示意，画布及保存版本的业务数据仍待绑定。',
  },
  correlation: {
    id: 'correlation',
    input: ['生成一份数图草稿，重点展示工资与司龄之间的相关性，并补充说明如何阅读。'],
    expected: '使用散点图展示变量关联。',
  },
  regional: {
    id: 'regional',
    input: ['生成一份数图草稿，重点展示各省销售覆盖的区域分布，并补充地区明细。'],
    expected: '使用地图呈现区域分布。',
  },
  theme: {
    id: 'theme-update',
    input: ['将当前草稿更换为深色主题，保留原有图表与布局。'],
    expected: '保留页面构图，只更新草稿主题。',
  },
}

export function draftEvidence(surface, scenario, actual) {
  console.log(JSON.stringify({ matrix: 'draft-11', surface, id: scenario.id,
    input: scenario.input, expected: scenario.expected, actual }))
}

export function assertPendingSources(doc) {
  assert.ok(doc.dataSources.length > 0, 'Draft has business sources awaiting binding')
  for (const source of doc.dataSources) {
    assert.equal(source.classification, 'pending')
    assert.deepEqual(source.rows, [], source.id)
  }
}

export function assertDraftLayout(doc) {
  for (const page of doc.pages) {
    const design = page.draftContext?.design
    const freeform = page.positioning === 'freeform'
    const maxWidth = freeform ? design?.width ?? Infinity : 12
    const maxHeight = freeform && design && !design.scroll ? design.height : Infinity
    const boxes = page.blocks.map(({ id, x, y, w, h, width, height }) => ({
      id, x, y, w: freeform ? width : w, h: freeform ? height : h,
    }))
    for (const [index, box] of boxes.entries()) {
      assert.ok(box.x >= 0 && box.y >= 0 && box.w > 0 && box.h > 0 &&
        box.x + box.w <= maxWidth && box.y + box.h <= maxHeight, box.id)
      for (const other of boxes.slice(0, index)) {
        const overlap = box.x < other.x + other.w && other.x < box.x + box.w &&
          box.y < other.y + other.h && other.y < box.y + box.h
        assert.equal(overlap, false, `${box.id} overlaps ${other.id}`)
      }
    }
  }
}

export function draftSummary(doc, receipt) {
  return {
    sessionId: receipt.sessionId,
    revisionId: receipt.revisionId,
    title: doc.name,
    theme: doc.theme.mode,
    pages: doc.pages.map(page => ({ id: page.id, layout: page.layout, cards: page.blocks.map(block => ({
      id: block.componentId, title: block.title, orientation: block.props.orientation,
      mode: block.props.mode, box: [block.x, block.y, block.w, block.h],
    })) })),
    sourceRows: doc.dataSources.map(source => source.rows.length),
  }
}
