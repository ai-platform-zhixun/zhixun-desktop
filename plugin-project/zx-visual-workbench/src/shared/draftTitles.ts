import { getDraftComponentGuidance, type DraftPurpose, type DraftRole } from './draftComponentGuidance'
import { DRAFT_PLANS, inferDraftPlanId, type DraftPlanId, type DraftSlot } from './draftPlans'
import type { LocalText } from './schema'

const purposeTitles: Record<DraftPurpose, readonly [string, string]> = {
  overview: ['当前总体情况', 'Current overview'], comparison: ['各类别对比', 'Comparison by category'],
  trend: ['随时间变化的趋势', 'Change over time'], composition: ['各类别占比', 'Share by category'],
  distribution: ['数值范围与分布', 'Value ranges and distribution'], correlation: ['指标之间的关系', 'Relationship between measures'],
  conversion: ['各阶段转化与流失', 'Conversion and drop-off by stage'], relationships: ['关键节点与关系', 'Key steps and relationships'],
  regional: ['各地区分布', 'Distribution by region'], details: ['分类记录明细', 'Records by category'],
  annotation: ['重点解读与说明', 'Highlights and interpretation'], filter: ['浏览与筛选条件', 'Filters and scope'],
}

const norm = (text: string) => text.normalize('NFKC').trim().toLowerCase()
const genericWork = /^(?:未命名(?:数图|草稿|作品)?|新建数图|数图(?:草稿)?|草稿(?:预览)?|图表|看板|数据看板|仪表盘|工作台|dashboard|draft|untitled(?: draft| dashboard)?|chart)(?:\s*[#-]?\s*\d+)?$/iu
const genericCard = /^(?:组件|卡片|图表|数图|显示组件|图|表|指标卡|未命名组件|(?:横向|纵向|分组|堆叠)?(?:柱状图|条形图)|折线图|环形图|饼图|表格|明细表|card|component|chart|panel)(?:\s*[#-]?\s*\d+)?$/iu

export function draftWorkTitle(title: string | undefined, context: string, lang: keyof LocalText): string {
  const candidate = title?.trim()
  if (candidate && !genericWork.test(candidate)) return candidate
  return DRAFT_PLANS.find(plan => plan.id === inferDraftPlanId(context))?.name[lang] ?? DRAFT_PLANS[0].name[lang]
}

interface TitleBlock {
  componentId: string
  title?: string
  props?: Readonly<Record<string, unknown>>
  role?: DraftRole
  componentNames: readonly string[]
}

/** Preserve authored wording and draw fallback labels from the actual chart and composition. */
export function draftCardTitles(blocks: readonly TitleBlock[], planId: DraftPlanId, lang: keyof LocalText): string[] {
  const plan: readonly DraftSlot[] = DRAFT_PLANS.find(entry => entry.id === planId)?.slots ?? []
  const isCustomTitle = (block: TitleBlock) => {
    const title = block.title?.trim()
    return title && !genericCard.test(title) && ![block.componentId, ...block.componentNames].some(name => norm(name) === norm(title)) ? title : undefined
  }
  const used = new Set(blocks.flatMap(block => {
    const title = isCustomTitle(block)
    return title ? [norm(title)] : []
  }))
  return blocks.map(block => {
    const title = isCustomTitle(block)
    if (title) return title
    const guidance = getDraftComponentGuidance(block.componentId, block.props)
    const available = (slot: DraftSlot) => !used.has(norm(slot.title[lang]))
    const slot = plan.find(slot => available(slot) && slot.componentId === block.componentId && slot.role === block.role)
      ?? plan.find(slot => available(slot) && slot.componentId === block.componentId)
      ?? plan.find(slot => available(slot) && guidance.roles.includes(slot.role)
        && guidance.purposes[0] === getDraftComponentGuidance(slot.componentId, slot.props).purposes[0])
    const purpose = guidance.purposes[0] ?? 'overview'
    const label = slot?.title[lang] ?? purposeTitles[purpose][lang === 'zh' ? 0 : 1]
    let result = label
    for (let index = 2; used.has(norm(result)); index++) result = `${label} ${index}`
    used.add(norm(result))
    return result
  })
}
