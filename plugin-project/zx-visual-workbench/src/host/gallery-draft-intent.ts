import { readStoryboard, storyInput } from '../shared/draftStoryboard'
import { guidedTravel } from '../shared/draftRegions'
import { contextualExamplePlans, DRAFT_PLAN_IDS, employeeBasicScope, inferDraftPlanId, readQuickDraftPlan, requiresCustomTravelExample, type DraftPlanId } from '../shared/draftPlans'
import { inferDraftPurpose } from '../shared/draftComponentGuidance'
import { namedDraftRelationComponent } from '../shared/draftRelations'
import { isDevelopmentDiagramRequest } from '../shared/workbenchScope'
import type { Block } from '../shared/types'

const MAX_QUESTIONS = 2
const NAMED_CHART = /(?:柱状图|条形图|环形图|饼图|折线图|散点图|热力图|桑基图|雷达图|箱线图|漏斗图|瀑布图|直方图|地图|甘特图|堆叠图|面积图|帕累托图|气泡图|玫瑰图|金字塔图|柱线图|组合图|流程图|指标卡|明细表|\b(?:bar|line|pie|donut|scatter|funnel|waterfall|area|bubble|radar|heatmap|pareto|combo|combination) (?:chart|plot)\b|\b(?:chart|ui|process|widget)\.[\w-]+)/iu
/** Names used in natural requests that differ from the component catalog labels. */
export const DRAFT_COMPONENT_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'chart.bar': ['柱图', '柱形图'],
  'ui.table': ['明细表格', '明细表', '数据表格', '详情表', 'detail table'],
  'ui.pivot-table': ['交叉表', '透视表'],
  'process.org-tree': ['组织架构图', '组织关系图'],
  'process.dependency-graph': ['任务依赖图', '项目依赖图'],
  'process.flow-chart': ['流程图', '审批流程图'],
}
const REQUEST = /(?:数图|图表|看板|大屏|仪表盘|可视化|构图|草稿|(?:做|制作|生成|创建|绘制|画).{0,32}[图表]|\b(?:dashboard|visualization|visual draft|chart|canvas|layout|draft)\b)/iu
const SUBJECT = /(?:招聘|部门|组织|人员|员工|绩效|项目|会议|销售|库存|区域|进度|异常|趋势|对比|排名|漏斗|指标|分布|业务|运营|收入|出差|差旅|hiring|employee|organization|meeting|project|sales|regional|progress|trend|ranking|funnel|inventory|business travel)/iu
const TEXT_ONLY = /(?:只(?:想|要|需|用)?\s*(?:写|要|给|提供|输出|谈|讨论|分析|说|解释|建议).{0,18}(?:提示词|设计|方案|建议)|(?:不要|无需|先别|暂不|不必|不需要|禁止).{0,10}(?:生成|制作|创建|出稿|画图)|(?:write|give|provide|output|discuss)\b.{0,24}\b(?:prompt|design|layout).{0,10}\bonly\b|\bonly\s+(?:write|discuss|suggest)|\b(?:do not|don't|no need to)\s+(?:create|generate|make|draft))/iu
const CONSULT = /(?:怎么选|如何(?:选|设计)|哪些.{0,10}(?:图表|方案).{0,8}(?:适合|合适)|有什么.{0,12}(?:建议|思路)|\bwhich\b.{0,25}\b(?:chart|layout)\b|\bhow to (?:choose|design)\b|\breusable (?:draft )?prompt\b)/iu
const UNRELATED = /(?:天气|股价|股市|新闻|笑话|故事|翻译|代码|编程|诗歌|闲聊|weather|joke|\btranslate\b|\bnews\b|\bwrite (?:code|a story|a poem)\b)/iu
const DIRECT = /(?:按(?:你的)?推荐.{0,10}(?:生成|出稿)|直接.{0,8}(?:生成|出稿)|不用.{0,8}(?:问|追问)|(?:create|generate)\b.{0,27}\b(?:draft|chart)\b.{0,8}\bnow\b|\brecommended layout\b|\bwithout (?:questions|asking)\b)/iu
const RECOMMEND = /^(?:请根据当前会话里已经确认的需求，按你的推荐方案直接生成数图草稿[。！!]|Create a draft now using the details we have and your recommended layout\.)|^按(?:你(?:的)?)?推荐生成[。！!]?$/iu
const USER_CHOICE_FIRST = /(?:先[^。！？!?\n]{0,100}(?:点选|让我选|我来选|让我选择|给(?:我)?[^。！？!?\n]{0,8}选项)|(?:让|由)我(?:自己)?选(?:一个|一项|了)?(?:之后|以后|再)|\blet me (?:pick|choose) (?:first|between)\b|\bask me to choose before\b)/iu
const REVISE = /(?:改|调整|替换|增加|添加|加上|删除|删掉|移除|换成|背景|样式|布局|配色|浅色|深色|通栏|浅底|深底|light|dark|\b(?:edit|change|replace|add|remove|style|colors?)\b)/iu
const ANSWER = /(?:第一[个种]|第二[个种]|第[一二]项|方案[一二]|默认|都可以|随意|你定|可以|好(?:的)?$|就这样|either|default|you decide|option [12]|^(?:yes|都要|全都要|全选|(?:both|all)(?: of them)?)[。！.!]?$)/iu
const NEW_ARTIFACT = /(?:另(?:(?:外|行)?(?:做|建|生成|制作))|新建|再(?:做|来|建)一|单独做|\b(?:another|separate|new) (?:chart|dashboard|draft|canvas)\b)/iu
const ASKING = /[？?]|(?:请问|想确认|可否|能否|请(?:先)?告诉|你(?:想|希望|倾向)|could you |would you |please (?:tell|confirm|choose))/iu
const GENERIC_NAME = /^(?:做(?:个|一张)?(?:图|图表|数图|看板)|图|表|数图|图表|看板|生成草稿|draft|chart|dashboard)$/iu
const PRESENT = /^(?:(?:请|帮我|我想)\s*)?(?:做一(?:张|页)|看看|看一下|看下|显示|展示|呈现|汇报|可视化|(?:show|display|visuali[sz]e|present)\b)/iu
const AUDIENCE_OUTCOME = /^(?:请\s*)?(?:让|帮助|方便|使)\s*([^。！？；;，,\n]{1,28}?)(?:能|可以|快速)?\s*(?:定位|找出|识别|查看|比较|看到|看清)|^(?:please\s+)?(?:help|let|enable)\s+([^.!?\n]{1,45}?)\s+(?:to\s+)?(?:identify|locate|compare|see|find)\b/iu
const NAMED_ACTION = /(?:要|使用|用|做|生成|画|选|设计|\b(?:create|make|draw|use|want|only|single)\b)/iu
const FOCUS = /(?:重点(?:是|看|关注|展示)?|首要(?:看|关注|展示)?|主要(?:看|关注|展示)|优先(?:看|展示|关注)?|想(?:看|比较|了解)|关注|突出|focus on|prioriti[sz]e|highlight)/iu
const SUPPORT = /(?:其次|辅助(?:展示|看)?|同时(?:展示|看)?|另外(?:展示|看)?|之后(?:再看)?|然后(?:提供|展示|看)?|\b(?:secondary|alongside|also show)\b)/iu
export const ADD_DRAFT_BLOCK = /(?:增加|添加|加上|补一|再加|加个|加一|\b(?:add|append|include)\b)/iu
export const REMOVE_DRAFT_BLOCK = /(?:删除|删掉|移除|去掉|去除|\b(?:remove|delete)\b)/iu
const REPLACE_DRAFT_COMPOSITION = /(?:重新(?:构图|编排|布局)|(?:整页|全部|整体).{0,8}(?:替换|重做|重排)|重做(?:整页|全部|整体)|\b(?:replace|rebuild|recompose) (?:the )?(?:whole |entire )?(?:page|composition|layout)\b)/iu
const organizationPeople = /(?:组织|部门|全员).{0,8}(?:人员|员工|人力|统计|汇总)|(?:departmental|organization-wide|workforce) (?:statistics|summary|profile)/iu
const staffBasic = /(?:人员|员工)(?:的)?基本信息|staff (?:basic information|details)|employee basic information/iu
const keepPage = /(?:其余|其他|原有|所有)(?:卡片|组件|页面|内容|图表)?(?:都)?(?:保持不变|不变|不动|不改|保留)|保留(?:其他|原有|所有)|\bkeep (?:everything|all other|the other)\b/iu

function profileScopeCorrection(text: string): 'employee-basic' | 'organization' | undefined {
  if (keepPage.test(text)) return undefined
  const parts = text.split(/(?:，|,)\s*(?:我)?(?:要的?是|想看的是|改为|改成|而是)|\b(?:but|instead)\b/iu)
  const prior = parts[0]
  const next = parts.at(-1) ?? ''
  if (parts.length < 2 || !/^(?:现在|当前|这个|这页|不是|不对|\b(?:the current|not)\b)/iu.test(prior.trim())) return undefined
  if (organizationPeople.test(prior) && employeeBasicScope(next)) return 'employee-basic'
  if (employeeBasicScope(prior) && organizationPeople.test(next)) return 'organization'
  return undefined
}

/** An explicit change of the entity described by the whole draft authorizes recomposition. */
export function replacesDraftComposition(text: string): boolean {
  return REPLACE_DRAFT_COMPOSITION.test(text) || profileScopeCorrection(text) !== undefined
}
export const REPLACE_DRAFT_BLOCK = /(?:替换|换成|改成|\b(?:replace|swap)\b)/iu
export const CARD_DRAFT_TITLE = /(?:(?:卡片|主卡|主图|主表|组件).{0,10}(?:标题|名称)|(?:card|main chart|panel).{0,12}\b(?:title|name)\b)/iu
const DRAFT_TITLE = /(?:标题(?:改为|改成|设为|为|叫|用|是|[:：])|命名为|title(?:d)?\s*[:：])\s*(?:[「“"']([^」”"'\n]{1,100})[」”"']|([^。！？；;，,\n]{1,100}))/iu
const DRAFT_TITLE_CLAUSE = new RegExp(DRAFT_TITLE.source, 'giu')

/** Keep title wording out of component and appearance detection. */
export const draftActionText = (text: string): string => text.replace(DRAFT_TITLE_CLAUSE, ' ')

const componentAliases = Object.values(DRAFT_COMPONENT_ALIASES).flat()
function hasNamedComponent(text: string): boolean {
  const normalized = draftActionText(text).normalize('NFKC').toLowerCase()
  return NAMED_CHART.test(normalized) || componentAliases.some(alias => normalized.includes(alias))
}
const namedDraftRequest = (text: string) => hasNamedComponent(text) && NAMED_ACTION.test(text)
const CREATE_BRIEF = /^(?:(?:请|帮我|给我|我想(?:要)?|我要|我希望|麻烦)\s*)*(?:(?:做|制作|来|生成|创建|设计|搭|绘制|画)(?:一?[个张份页])?|(?:please\s+|i (?:want|would like) to\s+)?(?:create|make|design|build|generate|draw)\b)\s*/iu
const STATISTICAL_OUTPUT = /(?:统计|汇总|分析|报表|概览|盘点|分布|对比|构成|趋势|\b(?:statistics|summary|analytics|report|overview|breakdown|comparison|trend)\b)/iu
const USE_SELECTION = /(?:用|拿|按|基于)\s*(?:(?:刚才|刚刚|上面|前面)?(?:我)?(?:已|勾|所)?选(?:中|择)?(?:的)?|(?:这|那)(?:些|几[个张]|[个张]))(?:组件|插件|图表|图|(?=$|[\s，,.。]|做|搭|生成|制作))|\b(?:using|with) (?:the selected|these|those) (?:components|charts)\b/iu
const SELECTION_HELP = /(?:怎么|如何)(?:使用|用)|\bhow (?:to|(?:do|can|should) (?:i|we)) use\b/iu
const DEFER_CREATION = /(?:先|暂时)?不用(?:急着)?(?:生成|出稿|制作)/u
const EXPLANATION = /^(?:请\s*)?(?:(?:把|请把).{1,64}翻译|翻译|我在学.{0,20}(?:讲讲|解释)|(?:can you |could you |please )?(?:explain|translate)\b)/iu
const HYPOTHETICAL = /(?:如果|假如|假设).{1,64}(?:会丢|会怎样|有什么|你会|[？?]$)|\bwhat (?:would|will) (?:happen|change) if\b/iu
const reviewOnly = /^(?:(?:请|帮我|麻烦|先|只|给我)\s*)*(?:检查|评审|点评|评价|看看|审核)(?:一下)?(?:这份|这张|当前|我的)?(?:草稿|数图|看板|页面|布局)?(?:[，,]\s*(?:只)?(?:给我)?(?:改进|优化|设计)?建议)?[。！？?]?$|先别画|只(?:讨论|优化(?:提示词|这段话|这句话|以下文字|文案|表述)|评审|提建议|回答问题|检查)|暂时不生成|不要创建作品|暂不(?:作图|画|修改)|\breview only\b/iu
const wordingOnly = /(?:只|仅)(?:需|要|用)?(?:请|帮我|替我|帮忙)?(?:润色|改写|优化|精简|调整|修改|整理)(?:一下)?(?:以下|下面|这|我的|原始)?(?:这|一)?(?:段话|段文字|句话|文字|需求描述|文案|说法|表述|提示词|prompt)/iu
const textRequest = (text: string) => /(?:仅讨论(?:布局|方案)|(?:^|[，。；、\s])不生成(?:数图)?草稿)/u.test(text) || wordingOnly.test(text) || TEXT_ONLY.test(text) || DEFER_CREATION.test(text) || reviewOnly.test(text.trim())
  || EXPLANATION.test(text) || HYPOTHETICAL.test(text)
  || !DIRECT.test(text) && (CONSULT.test(text) || SELECTION_HELP.test(text))
const creationBrief = (text: string, hasSelection: boolean) => CREATE_BRIEF.test(text) && STATISTICAL_OUTPUT.test(text)
  || hasSelection && USE_SELECTION.test(text) && /(?:做|制|搭|画|生成|创建|\b(?:build|make|create|generate|draw)\b)/iu.test(text)
const CARD_TARGET = /(?:卡片|组件|(?:主|副)图|表格|(?:block|draft)-[\w-]+|\b(?:card|component|panel)\b)/iu
const ONLY_COMPONENT_ZH = /^(?:请\s*)?(?:我\s*)?(?:只(?:想)?(?:要|留下?|保留)|仅(?:要|留下?|保留))\s*(?:(?:一|1)\s*[张个幅]\s*)?([^，,。！!？?；;\n]+?)\s*(?:[，,]\s*(?:其[他余]|剩下的)(?:卡片|组件|图表)?\s*(?:都|全)?\s*(?:不要|删掉|删除|去掉|移除))?[。！!]?$/u
const ONLY_COMPONENT_EN = /^(?:please\s+)?(?:(?:i\s+)?(?:only\s+want|just\s+want)|(?:keep|leave)\s+only)\s+(?:(?:a|an|one|1|a single)\s+)?([^,.!?;\n]+?)(?:,\s*(?:remove|delete)\s+(?:the rest|everything else))?[.!]?$/iu
const RETRY_DRAFT = /^(?:(?:请\s*)?(?:重新生成|再生成一次|重试)|(?:please\s+)?(?:regenerate|try again))[。！.!]?$/iu
const appearanceLabel = /^(?:(?:浅色|深色|浅底|深底|白底|黑底)(?:主题|模式|背景)?|(?:通栏|单栏|网格|栅格)(?:布局)?|(?:light|dark)(?: (?:theme|mode|background))?|single column|grid)$/iu
const compoundAppearance = /^(浅色|深色|浅底|深底|白底|黑底)(?:主题|模式|背景)?\s*(?:[、,，和与]\s*)?(通栏|单栏|网格|栅格)(?:布局)?$/u
const unquote = (value: string) => value.trim().replace(/^[「“"']|[」”"']$/gu, '').trim()
const combinedComponents = (value: string) => value.split(/(?:和|与|或|以及|及|\+|\band\b|\bor\b)/iu).filter(hasNamedComponent).length > 1
const keepsOtherCards = (value: string) => /^[\s，,。！.!]*(?:(?:其余|其他)(?:卡片|图表|组件|页面|设置)?(?:和页面)?(?:均|都)?(?:保留|(?:保持)?不变)|保留(?:其余|其他)(?:卡片|图表|组件|页面|设置)?(?:和页面)?)[。！.!]?$/u.test(value)
const unchangedRemainder = /[，,]\s*(?:其余|其他|剩下的)(?:卡片|图表|组件|页面|设置)?(?:都|全)?(?:别动|别改|不动|不改|保留|(?:保持)?不变)$/u
const vagueCard = /^(?:它|这张|那张|(?:这|那|当前|选中)的?(?:张)?(?:图表|卡片|组件|图)|(?:this|that)(?: card| chart)?|it)$/iu
const cardReference = (value: string | undefined) => value && !vagueCard.test(value) ? value : undefined
const correctionLead = /^(?:(?:不对|说错了|我改主意了)[，,。\s]+|(?:还是|改回)\s*)/u
const changeOfMind = (text: string) => correctionLead.test(text) || /^不是.{1,40}[，,]\s*(?:而?是|要|改成|换成)/u.test(text)
const attritionComparison = (text: string) => /离职|员工流失|人员流失|\b(?:attrition|employee turnover)\b/iu.test(text)
  && /(?:部门|团队|\b(?:department|team)s?\b)/iu.test(text)
  && /对比|比较|差异|各部门|哪个|哪些|最多|最严重|\b(?:compar\w*|by department|by team|which)\b/iu.test(text)
const attritionCounts = /离职(?:人数|人次|数量)|(?:员工|人员)流失人数|\b(?:attrition counts?|departure counts?|departure headcount)\b/iu
const attritionRates = /离职率|(?:员工|人员)流失率|\b(?:attrition|turnover) rates?\b/iu
type AttritionMetric = 'count' | 'rate' | 'both'

/** Reject a standalone instruction to leave the current edit unapplied. */
export const prohibitsDraftEdit = (text: string): boolean =>
  /^(?:请\s*)?(?:(?:先不要再?|不要再?|请勿|先别|别|不用|无需|不需要)\s*(?:(?:把|将)[^，,。；;\n]{1,100}?)?(?:删除|删掉|移除|去掉|去除|添加|增加|替换|换成|改成|改为|横过来|竖过来)|(?:do not|don't)\s+(?:remove|delete|add|replace|change|switch)\b)/iu.test(text.trim())

/** Recognize a standalone request for exactly one named component on the current page. */
export function draftOnlyComponentLabel(text: string): string | undefined {
  const normalized = text.normalize('NFKC').trim()
  const label = (normalized.match(ONLY_COMPONENT_ZH)?.[1] ?? normalized.match(ONLY_COMPONENT_EN)?.[1])?.trim()
  return label && hasNamedComponent(label) ? label : undefined
}

/** Read an explicit component replacement and its optional current-page target. */
export function draftReplacementRequest(text: string): { target?: string; component: string } | undefined {
  const normalized = text.normalize('NFKC').trim()
  if (CARD_DRAFT_TITLE.test(normalized)) return undefined
  const match = normalized.match(/^(?:请\s*)?(?:(?:把|将)\s*(「[^」]+」|“[^”]+”|[^，,。！!？?；;\n]+?))?\s*(换成|替换成|替换为|改成)\s*([^，,。！!？?；;\n]+?)[。！!]?$/u)
  const english = normalized.match(/^(?:please\s+)?(?:replace\s+([^,.!?;\n]+?)\s+with|switch\s+to)\s+([^,.!?;\n]+?)[.!]?$/iu)
  const target = match?.[1] ?? english?.[1]
  const label = match?.[3] ?? english?.[2]
  if (!label || match?.[2] === '改成' && target && !/^[「“]/u.test(target)
    && /(?:标题|名称|主题|背景|颜色|配色|布局|尺寸|大小|宽度|高度|字段|样式|数据源)$/u.test(target.trim())) return undefined
  const component = unquote(label)
  return component && !appearanceLabel.test(component) ? { target: target && unquote(target), component } : undefined
}

export type DraftCardAction = { kind: 'replace'; target?: string; component: string }
  | { kind: 'remove'; target?: string } | { kind: 'rename'; target?: string; title: string }
  | { kind: 'orientation'; target?: string; orientation: 'horizontal' | 'vertical' }
export type DraftEdit = DraftCardAction | { kind: 'add' | 'keep'; component: string }
  | { kind: 'add-text'; title: string; text: string }
  | { kind: 'appearance'; title?: string; themeMode?: 'light' | 'dark'; layout?: 'rows' | 'grid' }

const TEXT_BOX = '(?:文字框|文本框|文字信息块|文字说明块)'
const NOTE_CONTENT = /^(?:[，,：:\s]+)?(?:(?:标题(?:为|叫|用|是)\s*(?:[「“"]([^」”"]+)[」”"]|([^，,。\n]+))[，,]\s*)?)(?:写(?:上|着)?|(?:内容|正文)(?:是|为)?)[：:\s]*[「“"]([^」”"]{1,10000})[」”"]\s*[。！.]?$/u
const APPEND_TEXT_BOX = new RegExp(String.raw`^(?:请\s*)?(?:保留[^，,。；;\n]+[，,]\s*)?(?:再\s*)?(?:加|添加|增加|补充)\s*(?:(?:一|1)(?:个|块))?\s*${TEXT_BOX}`, 'u')
const CREATE_TEXT_BOX = new RegExp(String.raw`^(?:请\s*)?(?:(?:生成|创建|做)\s*(?:一个|一份|一页)?(?:说明页)?草稿[，,]\s*(?:只|仅)(?:放|用|加)\s*(?:一个|一块)?\s*${TEXT_BOX}|用\s*(?:一个|一块)?\s*${TEXT_BOX}\s*(?:生成|创建|做)\s*(?:一份|一页)?(?:说明页)?草稿)`, 'u')

function readTextBox(prompt: string, start: RegExp) {
  const prefix = start.exec(prompt.trim())
  if (!prefix) return undefined
  const content = NOTE_CONTENT.exec(prompt.trim().slice(prefix[0].length))
  if (!content?.[3].trim()) return undefined
  const title = (content[1] ?? content[2])?.trim() || '文字说明'
  return { title, text: content[3] }
}

/** Parse discrete edits without accepting compound or negated requests as direct writes. */
export function readDraftEdit(text: string): DraftEdit | undefined {
  const note = readTextBox(text, APPEND_TEXT_BOX)
  if (note) return { kind: 'add-text', ...note }
  const prompt = text.normalize('NFKC').trim().replace(/[。！.!]$/u, '').trim()
    .replace(unchangedRemainder, '').replace(correctionLead, '').replace(/吧$/u, '')
  // A relative title edit needs the saved page's geometry. Never infer it from card order.
  const sideTitle = prompt.match(/^(?:(左|右)(?:图|侧|边)不动,\s*)?(?:请)?(?:仅|只)?(?:把|将)?(左|右)(?:边|侧)?(?:的)?(?:图表|图|卡片)?(?:的)?(?:标题(?:改为|改成|换成|写成|设为)|改名为)\s*[「“"]([^」”"\n]{1,100})[」”"]$/u)
  if (sideTitle?.[3]?.trim() && sideTitle[2] && sideTitle[1] !== sideTitle[2]) return { kind: 'rename', target: sideTitle[2] + '图', title: sideTitle[3].trim() }
  const keep = draftOnlyComponentLabel(prompt)
  if (keep && !combinedComponents(keep)) return { kind: 'keep', component: keep }
  const action = prompt.replace(/^(?:麻烦|请)?\s*帮我\s*/u, '')
  const combinedAppearance = action.replace(/^(?:请\s*)?(?:(?:把|将)\s*(?:(?:当前|这份|这张)(?:的)?)?(?:草稿|作品|页面)(?:的(?:主题|样式))?\s*)?(?:切换(?:为|到)|改成|换成|改为|使用|用)\s*/u, '')
    .match(compoundAppearance)
  if (combinedAppearance) return { kind: 'appearance', themeMode: /深色|深底|黑底/u.test(combinedAppearance[1]) ? 'dark' : 'light',
    layout: /通栏|单栏/u.test(combinedAppearance[2]) ? 'rows' : 'grid' }
  const rename = action.match(/^(?:请\s*)?(?:把|将)\s*(「[^」]+」|“[^”]+”|[^，,。！!？?；;\n]+?)\s*(?:改名为|改名叫|更名为|重命名为|命名为)\s*(「[^」]+」|“[^”]+”|[^，,。！!？?；;\n]+)$/u)
  if (rename) {
    const title = unquote(rename[2])
    if (/^(?:这份|整份|当前)?(?:的)?(?:草稿|作品|数图|看板)$/u.test(rename[1].trim())) return { kind: 'appearance', title }
    return { kind: 'rename', target: cardReference(unquote(rename[1])), title }
  }
  const orientation = action.match(/^(?:请\s*)?(?:(?:把|将)\s*(「[^」]+」|“[^”]+”|[^，,。！？；;\n]+?)\s*)?(?:(?:改成|换成|转成|切换为|改为)\s*)?((?:横|竖)(?:向|过来|着(?:的)?|着放))$/u)
  if (orientation) return { kind: 'orientation', target: cardReference(orientation[1] && unquote(orientation[1])),
    orientation: orientation[2].startsWith('横') ? 'horizontal' : 'vertical' }
  const match = draftReplacementRequest(action)
  if (match && !combinedComponents(match.component)) return { kind: 'replace', ...match, target: cardReference(match.target) }
  const add = prompt.match(/^(?:请\s*)?(?:再\s*)?(?:增加|添加|加上|加|补充)\s*(?:(?:一|1)\s*[个张项]\s*)?([^，,。！!？?；;\n]+)$/u)
    ?? prompt.match(/^(?:please\s+)?(?:add|append)\s+(?:(?:one|a|an)\s+)?([^,!?;\n]+)$/iu)
  if (add && hasNamedComponent(add[1]) && !combinedComponents(add[1])) return { kind: 'add', component: unquote(add[1]) }
  const remove = prompt.match(/^(?:请\s*)?(?:删除|删掉|移除|去掉|去除)\s*([^，,。！!？?；;\n]+)$/u)
    ?? prompt.match(/^(?:please\s+)?(?:remove|delete)\s+([^,!?;\n]+)$/iu)
  if (remove && !/^(?:所有|全部|其余|其他|all\b)/iu.test(remove[1])
    && (/^[「“"']/u.test(remove[1]) || !/(?:以及|并且|和|\band\b)/iu.test(remove[1]))) {
    const target = unquote(remove[1]).replace(/^(?:这|那|一)(?:张|个)(?:卡片|图表|组件)?$/u, '')
    return { kind: 'remove', target: target || undefined }
  }
  const title = prompt.match(DRAFT_TITLE)
  if (title) {
    const remaining = prompt.slice((title.index ?? 0) + title[0].length).trim()
    if (remaining && !keepsOtherCards(remaining)) return undefined
    if (title[2] && /(?:并且?|然后|再|同时|\band\b|\bthen\b)\s*(?:删除|移除|去掉|添加|增加|换成|改成|修改|切换|remove|delete|add|change|replace)/iu.test(title[2])) return undefined
  }
  if (title && CARD_DRAFT_TITLE.test(prompt)) {
    const targetText = prompt.slice(0, title.index).replace(/^(?:请\s*)?(?:把|将)\s*/u, '').replace(/的$/u, '').trim()
    const named = targetText.match(/「([^」]+)」|“([^”]+)”|\b((?:draft-)*block-[\w-]+)\b/u)
    const ordinal = targetText.match(/首张|第[一二三四五六七八九十0-9]{1,3}(?:张|个|项)/u)?.[0]
    const cardTitle = targetText.replace(/(?:卡片|组件)$/u, '').trim()
    return { kind: 'rename', target: named?.[1] ?? named?.[2] ?? named?.[3] ?? ordinal ?? (cardTitle || undefined), title: (title[1] ?? title[2]).trim() }
  }
  if (title && /^(?:请\s*)?(?:(?:把|将)\s*(?:当前)?(?:草稿|页面|作品)的?)?\s*标题(?:改为|改成|设为|[:：])/u.test(prompt)) {
    return { kind: 'appearance', title: (title[1] ?? title[2]).trim() }
  }
  const appearance = prompt.replace(/^(?:请\s*)?(?:(?:把|将)\s*(?:当前)?(?:草稿|页面|作品)(?:的主题)?)?\s*(?:切换(?:到|为)?|换成|改成|改为|用|使用|switch to|use)\s*/iu, '')
  if (!appearanceLabel.test(appearance)) return undefined
  if (/通栏|单栏|single column/iu.test(appearance)) return { kind: 'appearance', layout: 'rows' }
  if (/网格|栅格|grid/iu.test(appearance)) return { kind: 'appearance', layout: 'grid' }
  return { kind: 'appearance', themeMode: /深色|深底|黑底|dark/iu.test(appearance) ? 'dark' : 'light' }
}

/** Whether a complete, simple edit can use the registered tool directly. */
export function isDirectDraftEdit(text: string): boolean {
  return readDraftEdit(text) !== undefined
}

export function requestsDraftCardOperation(text: string, action: RegExp): boolean {
  const after = text.split(action).slice(1).join(' ').split(/[。！？；;!?\n]/u, 1)[0] ?? ''
  return hasNamedComponent(after) || CARD_TARGET.test(after)
}

export function draftCardRename(text: string, blocks: readonly Pick<Block, 'id' | 'title'>[]) {
  if (!CARD_DRAFT_TITLE.test(text) || requestsDraftCardOperation(text, ADD_DRAFT_BLOCK)) return undefined
  const titleMatch = text.match(DRAFT_TITLE)
  const title = (titleMatch?.[1] ?? titleMatch?.[2])?.trim()
  if (!title) return undefined
  const targetText = text.slice(0, titleMatch?.index).normalize('NFKC').toLowerCase()
  const blockIds = new Set(targetText.match(/[a-z0-9-]+/gu))
  const ids = blocks.filter(block => blockIds.has(block.id.toLowerCase()))
  const names = blocks.filter(block => block.title && targetText.includes(block.title.normalize('NFKC').toLowerCase()))
  const first = /首张|第一张|第一个|\bfirst (?:card|panel|chart)\b/iu.test(targetText)
  const ordinal = targetText.match(/第([二三四五六七八九]|[2-9]|1[0-2])(?:张|个|项)/u)?.[1]
  const index = ordinal === undefined ? undefined : /^[0-9]+$/u.test(ordinal) ? Number(ordinal) - 1 : '一二三四五六七八九'.indexOf(ordinal)
  const block = ids.length ? (ids.length === 1 ? ids[0] : undefined)
    : first ? blocks[0] : index !== undefined ? blocks[index] : names.length === 1 ? names[0] : blocks.length === 1 ? blocks[0] : undefined
  return { title, blockId: block?.id }
}

export interface DraftTranscriptLine { role: 'user' | 'assistant' | 'draft'; text: string; asked?: true }

export interface DraftDesignGoal {
  subject?: string
  audience?: string
  focus?: string
  supporting?: string
  appearance?: string
  components?: string
}

export interface DraftTurnIntent {
  outlineOnly?: true
  fullDraft?: true
  draft: boolean
  force: boolean
  local: boolean
  semantic?: true
  allowQuestion: boolean
  regionAnswer?: true
  needsUserChoice?: true
  /** The user is exploring options and has not authorized creating or changing a page. */
  choiceOnly?: true
  confirmedFocus?: string
  selectionPlan?: DraftPlanId
  requestedPlanId?: DraftPlanId
  quickPlanId?: DraftPlanId
  profilePlan?: 'employee-basic' | 'organization'
  developmentDiagram?: true
  namedRelation?: string
  remainingQuestions: number
  requirements: string
  constraints: string
  latestRequirement: string
  newArtifact: boolean
  mode: 'draft' | 'design' | 'prompt' | 'chat'
  goal: DraftDesignGoal
  question?: string
  questionOptions?: readonly string[]
  questionKind?: 'population' | 'attrition-metric' | 'travel-focus' | 'staff-scope' | 'user-options'
  attritionMetric?: AttritionMetric
}

function contentOf(text: string): string {
  return text.replace(/^请根据当前会话里已经确认的需求，按你的推荐方案直接生成数图草稿[。！!]\s*/u, '')
    .replace(/^Create a draft now using the details we have and your recommended layout\.\s*/iu, '')
    .replace(/^请直接生成数图样式草稿[。！!]\s*/u, '')
    .replace(/^Create a visual draft now\.\s*/iu, '')
    .replace(/^(?:根据这份需求生成数图草稿。|Create a visual draft from this brief\.)\s*/iu, '').trim()
}

export function draftConstraintText(text: string): string {
  return text.split(/\n+\s*(?:可调整的构图建议|Optional design suggestions)\s*(?:\n|$)/iu, 1)[0]
    .replace(/^(?:我的原始需求|My original requirements)\s*\n/iu, '').trim()
}

export function draftSuggestionText(text: string): string {
  return text.split(/\n+\s*(?:可调整的构图建议|Optional design suggestions)\s*(?:\n|$)/iu)[1]?.trim() ?? ''
}

const QUESTION_CHOICES = [
  { topic: /招聘|招募|招人|recruit|hiring/iu, zh: ['阶段转化和流失', '岗位积压排名'], en: ['stage conversion and drop-off', 'backlog ranked by role'] },
  { topic: /项目|交付|project|delivery/iu, zh: ['里程碑排期', '风险和待办明细'], en: ['milestones and scheduling', 'risk and action details'] },
  { topic: /会议|meeting/iu, zh: ['会议时长趋势', '行动项完成明细'], en: ['meeting duration trends', 'action item details'] },
  { topic: /.*/u, zh: ['随时间变化的趋势', '不同对象的对比排名'], en: ['trends over time', 'comparisons and rankings'] },
] as const

const TRAVEL_FOCUS = {
  zh: ['各省份出差次数', '按月差旅费用趋势', '差旅概览'],
  en: ['Trip counts by province', 'Monthly travel spending trends', 'Travel overview'],
} as const
const STAFF_SCOPE = {
  zh: ['单个员工的基本信息', '部门汇总与组织人员结构'],
  en: ['One employee’s basic information', 'Workforce statistics by department'],
} as const
const generalTravelBrief = /^(?:(?:请|帮我|给我|我要|我想(?:要)?|我们(?:要|想)|想要?)\s*|(?:先\s*)?(?:做|来|制作|生成|创建|搭|设计)(?:一?[个张份页])?\s*)*(?:一个|一份)?\s*(?:出差|差旅)(?:情况|统计|数据)?(?:的)?(?:看板|仪表盘|大屏|数图|草稿|统计|可视化)?[。！.!]?$/u
const unspecifiedTravelFocus = /^(?:business travel|travel) (?:dashboard|statistics|report|visualization)[.!]?$/iu

function selectedAnswer(question: string | undefined, answer: string): string | undefined {
  if (!question) return undefined
  const index = /^(?:第?[一1][个项种]?|方案一|前者|option 1|first)[。.!！]?$/iu.test(answer) ? 0
    : /^(?:第?[二2][个项种]?|方案二|后者|option 2|second)[。.!！]?$/iu.test(answer) ? 1 : undefined
  if (index === undefined) return undefined
  for (const choice of QUESTION_CHOICES) {
    for (const options of [choice.zh, choice.en]) {
      if (options.every(option => question.includes(option))) return options[index]
    }
  }
  return undefined
}

function designGoal(requirements: readonly string[]): DraftDesignGoal {
  const latestFirst = [...requirements].reverse()
  const main = latestFirst.map(line => line.split(SUPPORT, 1)[0]).find(line => FOCUS.test(line))
  const inferred = requirements.find(line => {
    const purpose = inferDraftPurpose(line)
    return purpose !== undefined && !['annotation', 'filter'].includes(purpose)
      || /(?:项目进度|员工画像|组织画像|异常监测|会议分析|project progress|employee profile|organization profile|exception monitoring|meeting analysis)/iu.test(line)
  })
  const first = requirements[0]?.split(/[。！？.!?；;，,\n]/u)[0]?.replace(USE_SELECTION, '').trim().replace(PRESENT, '').trim()
    .replace(CREATE_BRIEF, '')
    .replace(/^(?:(?:请|帮我|给我|我想)\s*)*(?:先\s*)?(?:(?:来|制作|做|生成|创建|设计|绘制|画)\s*(?:一个|一张|一份|一页|个|张)?|(?:create|make|design|build|generate|draw)\s+(?:an?\s+)?)/iu, '')
    .replace(/^(?:一张|一页|一个|一份)\s*/u, '')
    .replace(/(?:大屏|仪表盘|看板|数图|图表|草稿|的[图表]|dashboard|visual draft)\s*$/iu, '').trim()
  const supporting = latestFirst.find(line => SUPPORT.test(line))?.split(SUPPORT).at(-1)?.trim()
  const focus = main?.split(FOCUS).at(-1)?.split(/[。！？.!?；;，,\n]/u)[0]?.trim() ?? inferred
  const appearance = latestFirst.find(line => /(?:浅色|浅底|白底|深色|深底|黑底|通栏|网格|配色|样式|\b(?:light|dark|grid|style|single column)\b)/iu.test(line))
  const audience = latestFirst.map(line => {
    const outcome = line.match(AUDIENCE_OUTCOME)
    return (outcome?.[1] ?? outcome?.[2]
      ?? line.match(/(?:面向|供|给|for )([^。！？；;，,\n]{1,36}?)(?:看|用|使用|审阅|汇报|：|:|$)/iu)?.[1])?.trim()
  })
    .find(value => value && !/^我(?:做|制作)/u.test(value))
  return { subject: first && !GENERIC_NAME.test(first) ? first.slice(0, 64) : undefined, audience, focus, supporting,
    appearance, components: latestFirst.find(hasNamedComponent) }
}

function draftQuestion(requirements: string, goal: DraftDesignGoal, followUp: boolean): { question: string; questionOptions: readonly string[] } {
  const choice = QUESTION_CHOICES.find(entry => entry.topic.test(requirements)) ?? QUESTION_CHOICES.at(-1)!
  if (!/[\p{Script=Han}]/u.test(requirements)) {
    return { questionOptions: choice.en, question: followUp && goal.audience
      ? `For ${goal.audience}, should the main view show ${choice.en[0]} or ${choice.en[1]}?`
      : `What should the main view emphasize: ${choice.en[0]} or ${choice.en[1]}?` }
  }
  return { questionOptions: choice.zh, question: followUp
    ? `${goal.audience ? `给${goal.audience}看的主图` : '主图'}应该先回答${choice.zh[0]}，还是${choice.zh[1]}？`
    : `${goal.subject ? `这张${goal.subject}数图` : '这张数图'}的主图要突出${choice.zh[0]}，还是${choice.zh[1]}？` }
}

function correctedReplacement(requirement: string, previous?: string): string {
  const text = requirement.normalize('NFKC')
  const contrast = text.match(/^不是.{1,40}[，,]\s*(?:而?是|要|改成|换成)\s*([^，,。！!？?；;\n]+)[。！!]?$/u)
  const correction = contrast ? `换成${contrast[1]}` : /^改回/u.test(text) ? text.replace(/^改回/u, '换成') : requirement
  const edit = readDraftEdit(correction)
  if (!edit || (edit.kind !== 'replace' && edit.kind !== 'orientation') || edit.target) return correction
  const prior = previous && readDraftEdit(previous)
  const referent = changeOfMind(text) || /^(?:(?:请|帮我)\s*)?(?:把|将)\s*(?:它|这张图|那张图)/u.test(text)
  if (!referent || !prior || !('target' in prior) || prior.kind === 'remove' || !prior.target) return correction
  const target = `「${prior.target}」`
  if (edit.kind === 'orientation') return `把${target}${edit.orientation === 'horizontal' ? '横过来' : '竖过来'}`
  return `把${target}换成${edit.component}`
}

function requestedAttritionMetric(lines: readonly string[]): AttritionMetric | undefined {
  for (const line of [...lines].reverse()) {
    const requested = line.split(/[，,。；;\n]/u).filter(part => !/^\s*(?:不(?:是|看|要|用)|别看|排除)/u.test(part))
    const count = requested.some(part => attritionCounts.test(part))
    const rate = requested.some(part => attritionRates.test(part))
    if (count || rate) return count && rate ? 'both' : count ? 'count' : 'rate'
  }
  return undefined
}

export function evaluateDraftTurn(history: readonly DraftTranscriptLine[], current: string, hasDraft: boolean, hasSelection = false,
  previousEdit?: string): DraftTurnIntent {
  const open = history.slice(history.findLastIndex(line => line.role === 'draft') + 1)
  const currentRequirement = contentOf(current)
  const original = draftConstraintText(currentRequirement)
  const refinedSubmission = /^(?:根据这份需求生成数图草稿。|Create a visual draft from this brief\.)/iu.test(current)
  const request = refinedSubmission || /^(?:我的原始需求|My original requirements)\s*\n/iu.test(currentRequirement) ? original : current
  const prohibited = textRequest(request) || hasDraft && prohibitsDraftEdit(request) || UNRELATED.test(request) && !REQUEST.test(request)
  const namedRequest = namedDraftRequest(request)
  const priorRequest = open.findLastIndex(line => line.role === 'user' && textRequest(line.text)) + 1
  const thread = open.slice(priorRequest)
  const previousAssistant = thread.findLast(line => line.role === 'assistant')?.text
  const previousRequest = RETRY_DRAFT.test(currentRequirement)
    ? thread.findLast(line => line.role === 'user' && !RETRY_DRAFT.test(line.text.trim()))
    : undefined
  const retryOf = previousRequest && contentOf(previousRequest.text)
  const quickPlanId = !hasDraft && !hasSelection && readQuickDraftPlan(retryOf ?? current)
  if (quickPlanId) {
    const brief = retryOf ?? current
    return { draft: true, force: true, local: true, allowQuestion: false, mode: 'draft', quickPlanId,
      goal: {}, remainingQuestions: 0, newArtifact: false, requirements: brief, constraints: brief, latestRequirement: brief }
  }
  const retryConstraint = retryOf && draftConstraintText(retryOf)
  const rawRequirement = retryOf && retryConstraint && !textRequest(retryConstraint) && (hasDraft
    ? isDirectDraftEdit(retryConstraint)
    : !UNRELATED.test(retryConstraint) && (creationBrief(retryConstraint, hasSelection) || REQUEST.test(retryConstraint) || namedDraftRequest(retryConstraint)))
    ? retryOf
    : selectedAnswer(previousAssistant, currentRequirement) ?? currentRequirement
  const corrected = hasDraft && !textRequest(request) && !prohibitsDraftEdit(request)
    ? correctedReplacement(draftConstraintText(rawRequirement), previousEdit) : draftConstraintText(rawRequirement)
  const latestRequirement = corrected === draftConstraintText(rawRequirement) ? rawRequirement : corrected
  const latestConstraint = draftConstraintText(latestRequirement)
  const directEdit = hasDraft && isDirectDraftEdit(latestConstraint)
  const newDraft = (!hasDraft || NEW_ARTIFACT.test(request)) && !hasSelection
  const namedRelation = newDraft ? namedDraftRelationComponent(latestConstraint) : undefined
  const directCreation = newDraft && Boolean(readTextBox(latestConstraint, CREATE_TEXT_BOX) || namedRelation)
  const initialRequest = thread.findIndex(line => line.role === 'user' && !isDevelopmentDiagramRequest(draftConstraintText(line.text)) &&
    (REQUEST.test(line.text) || namedDraftRequest(line.text) || PRESENT.test(line.text) || attritionComparison(line.text) || creationBrief(line.text, hasSelection)))
  const requirements = (initialRequest === -1 ? [] : thread.slice(initialRequest)).filter(line => line.role === 'user')
    .map(line => contentOf(line.text)).filter(text => text && !isDevelopmentDiagramRequest(draftConstraintText(text)))
  const questions = initialRequest === -1 ? 0 : thread.slice(initialRequest)
    .filter(line => line.role === 'assistant' && (line.asked || ASKING.test(line.text))).length
  const remainingQuestions = Math.max(0, MAX_QUESTIONS - questions)
  const confirming = questions > 0 && (REVISE.test(request) || SUBJECT.test(request) || ANSWER.test(request)
    || request.length <= 36 && !ASKING.test(request) && !UNRELATED.test(request))
  const informativePresentation = (PRESENT.test(request) || AUDIENCE_OUTCOME.test(request)) &&
    (SUBJECT.test(request) || inferDraftPurpose(request) !== undefined)
  const newArtifact = NEW_ARTIFACT.test(request)
  if (newArtifact) requirements.length = 0
  if (latestRequirement && requirements.at(-1) !== latestRequirement) requirements.push(latestRequirement)
  const constraintLines = requirements.map(draftConstraintText).filter(Boolean)
  const goal = designGoal(constraintLines)
  const constraints = constraintLines.join('\n').slice(-2400)
  const comparesAttrition = (!hasDraft || newArtifact) && !hasSelection && !goal.components && !goal.supporting && attritionComparison(constraints)
  const attritionMetric = comparesAttrition ? requestedAttritionMetric(constraintLines) : undefined
  const contextualCreation = (!hasDraft || newArtifact) && creationBrief(latestConstraint, hasSelection)
  const correctedProfile = hasDraft ? profileScopeCorrection(latestConstraint) : undefined
  const recomposes = hasDraft && replacesDraftComposition(latestConstraint)
  const staffSubject = staffBasic.test(latestConstraint)
  const singleEmployee = employeeBasicScope(latestConstraint)
  const explicitProfileChart = hasNamedComponent(draftActionText(latestConstraint).replace(/(?<!柱线)组合图|(?<!bar-line )\bcombination chart\b/giu, ''))
  const customProfile = /(?:包括|包含|必须|仅展示|只展示|只要姓名|字段|工号|联系方式|合同|薪资|绩效|\b(?:fields|include|salary|performance)\b)/iu
    .test(latestConstraint)
  const profilePlan = !hasSelection && !explicitProfileChart && !customProfile && !goal.supporting && (newDraft || recomposes)
    ? correctedProfile ?? (singleEmployee && !organizationPeople.test(latestConstraint) ? 'employee-basic'
      : (staffSubject || /人员结构|workforce statistics/iu.test(latestConstraint)) && organizationPeople.test(latestConstraint) ? 'organization' : undefined)
    : undefined
  const retriesCreation = !hasDraft && retryOf === rawRequirement && Boolean(retryOf)
  const developmentDiagram = isDevelopmentDiagramRequest(latestConstraint)
  const needsUserChoice = !DIRECT.test(request) && !RECOMMEND.test(current) && !developmentDiagram
    && !UNRELATED.test(request) && !EXPLANATION.test(request) && !HYPOTHETICAL.test(request)
    && (USER_CHOICE_FIRST.test(current) || /先问我(?:关注|想看|需要|侧重)|先确认[^。！？!?\n]{1,48}再(?:画|做|生成)/u.test(current) || /(?:^|[，,。])\s*(?:请)?先问我[^。！？!?\n]{1,64}再(?:做|画|生成|出稿)/u.test(current) || /先给我?(?:几|两|三|四|\d)个(?:方向|方案|选项)(?:让)?我?选/u.test(current))
  const untilChoice = /(?:确认|选择|点选|选完|选好)(?:以|之)?前|(?:确认|选完|选好|选了)(?:后|以后|之后)?再/u.test(current)
  const choiceOnly = needsUserChoice && !untilChoice && (prohibited || /别画|不要画|仅选|只选|先不画/u.test(current))
  const draft = Boolean(original || !refinedSubmission) && Boolean(current.trim()) && !developmentDiagram && (!prohibited || needsUserChoice)
    && (needsUserChoice || refinedSubmission || REQUEST.test(request) || DIRECT.test(request) || namedRequest || informativePresentation
    || contextualCreation || retriesCreation || comparesAttrition || singleEmployee && newDraft || recomposes
    || directEdit || hasDraft && REVISE.test(request) || confirming || hasSelection && (SUBJECT.test(request) || ANSWER.test(request)))
  if (!hasDraft && !hasSelection && !prohibited && !needsUserChoice && !developmentDiagram && (guidedTravel(current) || readStoryboard(currentRequirement))) {
    return { draft: true, force: true, local: true, mode: 'draft', goal, allowQuestion: false, remainingQuestions,
      requirements: currentRequirement, constraints: currentRequirement, latestRequirement, newArtifact }
  }
  const previewFirst = newDraft && !needsUserChoice && /(?:先|仅|只)(?:想)?(?:看|出|做|给|画|预览)(?:看|一版|一下|个|一张|一页|我)?(?:草稿|页面|看板)?(?:样式|排版|布局|效果)|\b(?:layout only|style preview|wireframe only)\b/iu.test(current)
  const askPopulation = draft && !previewFirst && !needsUserChoice && /人均/u.test(constraints) && /部门/u.test(constraints)
    && /出差|差旅/u.test(constraints) && !/全员|实际出差|出过差|全体|在册|按出差人数/u.test(constraints)
  const allowQuestion = needsUserChoice || askPopulation || !previewFirst && remainingQuestions > 0 && !DIRECT.test(request) && !RECOMMEND.test(current)
  const list = needsUserChoice && current.match(/在\s*([「“『"][^。！？!?\n]{2,180}?)\s*(?:之间|里面|之中)/u)
  const alternatives = needsUserChoice && current.match(/(?:^|[。！？?!，,\n])\s*([^。！？?!，,\n]{0,22}?)(?:是|用|选|按)([^。！？?!，,\n]{1,48}?)\s*还是\s*([^。！？?!，,\n]{1,48})[？?]/u)
  const offeredOptions = list ? [...new Set(Array.from(list[1].matchAll(/[「“『"]([^」”』"]{1,64})[」”』"]/gu), match => match[1].trim()).filter(Boolean))]
    : alternatives ? [...new Set(alternatives[2].split('还是').concat(alternatives[3].split('还是')).map(label => label.trim()).filter(Boolean))] : []
  const userQuestion = draft && offeredOptions.length >= 2 && offeredOptions.length <= 4
    ? { question: alternatives && !list ? alternatives[0].replace(/^[。！？?!，,\s]+/u, '') : '这次草稿按哪个选项继续？', questionOptions: offeredOptions } : undefined
  const metricQuestion = draft && comparesAttrition && !attritionMetric && allowQuestion
    ? /[\p{Script=Han}]/u.test(constraints)
      ? { question: '比较各部门的离职情况时，你想看哪个统计口径？', questionOptions: ['离职人数', '离职率', '两者都看'] }
      : { question: 'Which measure should the department comparison show?', questionOptions: ['Departure counts', 'Attrition rates', 'Both measures'] }
    : undefined
  const travelTopic = (latestConstraint.split(/[。；;，,\n]/u)[0] ?? '').trim().replace(CREATE_BRIEF, '').replace(/^(?:an?|one)\s+/iu, '')
  const travelQuestion = draft && newDraft && allowQuestion && !goal.focus && !goal.components && !goal.supporting
    && (generalTravelBrief.test(travelTopic.replace(/公司(?=出差|差旅)/u, '')) || unspecifiedTravelFocus.test(travelTopic))
    && !/(?:概览|总览|总览页|汇总|overview|目的地|省份|次数|费用|金额|报销|部门|月份|monthly|spending|expense|trip counts?)/iu.test(constraints)
    ? /[\p{Script=Han}]/u.test(travelTopic)
      ? { question: '这份出差统计希望先看什么？', questionOptions: TRAVEL_FOCUS.zh }
      : { question: 'What should the travel dashboard show first?', questionOptions: TRAVEL_FOCUS.en }
    : undefined
  const staffQuestion = draft && newDraft && allowQuestion && staffSubject && !singleEmployee && !organizationPeople.test(latestConstraint)
    && !explicitProfileChart && !goal.supporting && !/(?:按|各|每个)部门|占比|趋势|排行|\b(?:by department|trend|ranking)\b/iu.test(latestConstraint)
    ? /[\p{Script=Han}]/u.test(latestConstraint)
      ? { question: '这页要展示一位员工的档案，还是按部门查看组织人员结构？', questionOptions: STAFF_SCOPE.zh }
      : { question: 'Is this a profile for one employee, or a breakdown of the workforce by department?', questionOptions: STAFF_SCOPE.en }
    : undefined
  const populationQuestion = askPopulation ? { question: '人均出差次数按哪些人算？', questionOptions: ['部门全员', '实际出差员工'] } : undefined
  const decision = userQuestion ?? populationQuestion ?? metricQuestion ?? staffQuestion ?? travelQuestion
  const optionalGoal = designGoal(requirements)
  goal.focus ??= optionalGoal.focus
  goal.supporting ??= optionalGoal.supporting
  goal.appearance ??= optionalGoal.appearance
  const evidence = requirements.join('\n').slice(-2400)
  const force = draft && !decision && !needsUserChoice && (directCreation || recomposes || !allowQuestion || Boolean(profilePlan || attritionMetric || goal.subject || goal.focus || goal.components)
    || directEdit || namedRequest || hasSelection || questions > 0 && ANSWER.test(request) || hasDraft && REVISE.test(request) && !newArtifact)
  const planId = planFor(constraints, goal.focus)
  const travelPlan = planId === 'travel' || planId === 'travel-count'
  const preparedExample = contextualExamplePlans.has(planId) &&
    !(travelPlan && (requiresCustomTravelExample(latestConstraint)
      || hasSelection && /按\s*(?:目的地|城市|地区|部门|事由|用途|费用类别|月份|月度)/u.test(latestConstraint)))
  const usesRegisteredPlan = force && preparedExample && (!hasDraft || newArtifact) && !hasSelection && !goal.components && !goal.supporting &&
    !draftSuggestionText(latestRequirement)
  const requestedPlanId = requestedPlan(latestConstraint)
  const usesShortcut = usesRegisteredPlan && (Boolean(requestedPlanId) || RECOMMEND.test(current))
  const usesSelection = force && preparedExample && contextualCreation && hasSelection && USE_SELECTION.test(latestConstraint) && !goal.focus && !goal.supporting &&
    !goal.components && !draftSuggestionText(latestRequirement)
  const mode = draft ? 'draft' : /提示词|\bprompt\b/iu.test(request) ? 'prompt' : prohibited && !UNRELATED.test(request) ? 'design' : 'chat'
  const local = draft && !decision && !needsUserChoice && (usesShortcut || usesSelection || directEdit || directCreation || Boolean(profilePlan || attritionMetric)
    || remainingQuestions === 0 || RECOMMEND.test(current) && (hasDraft || hasSelection || !goal.subject))
  const selectionPlan = usesRegisteredPlan && !local ? planId : undefined
  const semantic = Boolean(request.trim()) && !developmentDiagram && !local && ((!draft || force) && !textRequest(request) || needsUserChoice && !userQuestion)
    && !(hasDraft && prohibitsDraftEdit(request))
  const fullDraft = draft && !hasDraft && !hasSelection && !previewFirst && !allowQuestion && DIRECT.test(request)
  return { draft, force, mode, goal, allowQuestion, ...(fullDraft ? { fullDraft: true as const } : {}), ...(needsUserChoice ? { needsUserChoice: true as const } : {}),
    ...(choiceOnly ? { choiceOnly: true as const } : {}),
    ...(attritionMetric ? { attritionMetric } : {}), ...(profilePlan ? { profilePlan } : {}),
    ...(userQuestion ? { questionKind: 'user-options' as const } : populationQuestion ? { questionKind: 'population' as const } : metricQuestion ? { questionKind: 'attrition-metric' as const } : staffQuestion ? { questionKind: 'staff-scope' as const }
      : travelQuestion ? { questionKind: 'travel-focus' as const } : {}),
    ...(draft && !force ? decision ?? (needsUserChoice ? {} : draftQuestion(evidence, goal, questions > 0)) : {}),
    local, ...(semantic ? { semantic: true } : {}), ...(selectionPlan ? { selectionPlan } : {}),
    ...(requestedPlanId ? { requestedPlanId } : {}),
    ...(developmentDiagram ? { developmentDiagram: true } : {}),
    ...(namedRelation ? { namedRelation } : {}),
    remainingQuestions, requirements: evidence, constraints, latestRequirement, newArtifact }
}

function planFor(constraints: string, focus?: string) {
  return inferDraftPlanId(focus ? `${constraints}\n重点看${focus}` : constraints)
}

function requestedPlan(text: string): DraftPlanId | undefined {
  return DRAFT_PLAN_IDS.find(id => text.includes(`（${id}）`) || text.includes(`(${id})`))
}

function latestMatch<T>(texts: readonly string[], options: readonly { pattern: RegExp; value: T }[]): T | undefined {
  for (const text of texts) {
    const index = options.map(({ pattern }) => text.search(pattern)).reduce((latest, position, index, positions) =>
      position >= 0 && position > (positions[latest] ?? -1) ? index : latest, -1)
    if (index >= 0) return options[index]?.value
  }
  return undefined
}

export function draftFallbackInput(intent: DraftTurnIntent, preserveComposition: boolean): Record<string, unknown> {
  const plan = !preserveComposition && intent.local && readStoryboard(intent.constraints)
  if (plan) return storyInput(plan)
  if (!preserveComposition && guidedTravel(intent.constraints)) return {
    kind: 'draft', title: '本季度出差分析', purpose: intent.constraints,
    charts: [{ componentId: 'chart.map', title: '各省出差人次', role: 'main' }],
    nextRegion: { title: '部门人均出差次数', question: '人均出差次数按哪些人算？', options: ['部门全员', '实际出差员工'] },
  }
  if (intent.quickPlanId && !preserveComposition) return { kind: 'draft', planId: intent.quickPlanId }
  const textBox = !preserveComposition && readTextBox(draftConstraintText(intent.latestRequirement), CREATE_TEXT_BOX)
  if (textBox) return { kind: 'draft', title: textBox.title,
    charts: [{ componentId: 'ui.text-block', title: textBox.title, props: { text: textBox.text } }] }
  const relation = !preserveComposition && intent.namedRelation
  if (relation) return { kind: 'draft', charts: [{ componentId: relation, role: 'main' }] }
  const text = intent.requirements
  const recent = [draftConstraintText(intent.latestRequirement),
    ...preserveComposition ? [] : intent.constraints.split('\n').reverse(),
    draftSuggestionText(intent.latestRequirement),
    ...preserveComposition ? [] : draftSuggestionText(text).split('\n').reverse()]
  const appearance = recent.map(draftActionText)
  const themeMode = latestMatch(appearance, [{ pattern: /(?:浅色|浅底|白底|\blight(?: theme| mode| background)?\b)/iu, value: 'light' },
    { pattern: /(?:深色|深底|黑底|\bdark(?: theme| mode| background)?\b)/iu, value: 'dark' }])
  const layout = latestMatch(appearance, [{ pattern: /(?:通栏|单栏|full[- ]width|single column)/iu, value: 'rows' },
    { pattern: /(?:网格|栅格|grid)/iu, value: 'grid' }])
  const title = recent.map(line => {
    const match = line.match(DRAFT_TITLE)
    return (match?.[1] ?? match?.[2])?.trim()
  }).find(Boolean) ?? (intent.profilePlan === 'employee-basic' ? '个人基本信息' : intent.profilePlan === 'organization' ? '组织人员结构' : undefined)
  const explicitPlan = requestedPlan(text)
  const metric = intent.attritionMetric
  const zh = /[\p{Script=Han}]/u.test(intent.constraints)
  const attritionCharts = metric && [
    ...(metric !== 'rate' ? [zh ? '各部门离职人数对比' : 'Departure counts by department'] : []),
    ...(metric !== 'count' ? [zh ? '各部门离职率对比' : 'Attrition rates by department'] : []),
  ].map(title => ({ componentId: 'chart.bar', title, props: { orientation: 'horizontal' }, columns: metric === 'both' ? 6 : 12 }))
  return { kind: 'draft', ...(title ? { title } : {}),
    ...(themeMode ? { themeMode } : {}), ...(layout ? { layout } : {}),
    ...(!preserveComposition || intent.profilePlan ? { ...(attritionCharts ? { charts: attritionCharts } : {
      planId: explicitPlan ?? intent.profilePlan ?? planFor(intent.constraints || text, intent.goal.focus),
    }),
      ...(text ? { purpose: (intent.goal.focus || intent.constraints || text).slice(0, 200) } : {}) } : {}) }
}
