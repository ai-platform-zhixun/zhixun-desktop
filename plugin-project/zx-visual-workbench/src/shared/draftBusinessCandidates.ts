import { mentionsInternationalGeography, rankDraftComponentChoices, type DraftChoiceQuery, type DraftChoiceSource,
  type DraftComponentChoice, type DraftPurpose } from './draftComponentGuidance'

/** Soft preferences only. A user can request a different registered component. */
function preferred(query: string): [DraftPurpose, string] | undefined {
  if (/排期|甘特/u.test(query)) return ['relationships', 'process.gantt']
  if (/组织架构|组织树|上下级/u.test(query)) return ['relationships', 'process.org-tree']
  if (/条件分支|流程|审批步骤/u.test(query)) return ['relationships', 'process.flow-chart']
  if (/合作|协作|无流量|关系网络/u.test(query)) return ['relationships', 'chart.graph']
  if (/流向|流量|调拨|转运/u.test(query) && /吨|千克|件数|数量|重量|流量|金额/u.test(query)) return ['relationships', 'chart.sankey']
  if (/排名|排行|高到低|多到少|从大到小/u.test(query)) return ['comparison', 'chart.bar']
  if (/地图|省域|空间分布/u.test(query)) return ['regional', 'chart.map']
  if (/离群|箱线|四分位/u.test(query)) return ['distribution', 'chart.boxplot']
  if (/频数|直方|分箱/u.test(query)) return ['distribution', 'chart.histogram']
  if (/相关性?|散点/u.test(query)) return ['correlation', 'chart.scatter']
  if (/转化|流失/u.test(query)) return ['conversion', 'chart.funnel']
  if (/走势|趋势|逐月|逐周|月度变化|按月变化|按周变化/u.test(query)) return ['trend', 'chart.line']
  if (/明细|清单|逐笔|逐条/u.test(query)) return ['details', 'ui.table']
  if (/一个数|总数|总量/u.test(query)) return ['overview', 'ui.metric-card']
  if (/文字|说明/u.test(query)) return ['annotation', 'ui.text-block']
  if (/比较|对比/u.test(query)) return ['comparison', 'chart.bar']
  if (/构成|占比|份额/u.test(query)) return ['composition', 'chart.pie']
  return undefined
}

/** Gather alternatives per clause before applying the tool's shared result limit. */
export function businessCandidates(input: DraftChoiceQuery, catalog: readonly DraftChoiceSource[], usePreferences = true): DraftComponentChoice[] {
  const query = input.query?.trim()
  if (!query || input.purpose) return rankDraftComponentChoices(input, catalog)
  // A scope stated before a comma still constrains the following location clause.
  const available = mentionsInternationalGeography(query) ? catalog.filter(item => item.id !== 'chart.map') : catalog
  const clauses = query.split(/[，,；;。\n]|同时|还要|以及|再看|再列|(?:和|及)(?=[^，,；;。\n]*(?:地图|走势|趋势|排名|明细|构成|占比))/u)
    .map(part => part.trim()).filter(part => part && !/^(?:不要|不用|先不看|不看|无需)/u.test(part))
  const lists = clauses.map(part => {
    const preference = usePreferences && (preferred(part) ?? (/调拨|流向|转运/u.test(part) ? preferred(query) : undefined))
    const choices = rankDraftComponentChoices({ ...input, query: part }, available)
    if (!preference || (choices[0]?.score ?? 0) >= 100) return choices
    const [purpose, id] = preference
    const primary = rankDraftComponentChoices({ ...input, query: part, purpose }, available)
      .find(choice => choice.componentId === id)
    return primary ? [primary, ...choices] : choices
  })
  const whole = rankDraftComponentChoices(input, catalog)
  if (lists.length <= 1 && (whole[0]?.score ?? 0) >= 100) return whole
  lists.push(whole)
  const result = new Map<string, DraftComponentChoice>()
  for (let i = 0; i < Math.max(...lists.map(list => list.length)); i++) {
    for (const list of lists) {
      const choice = list[i]
      if (!choice) continue
      const key = JSON.stringify([choice.componentId, choice.variant])
      if (!result.has(key)) result.set(key, choice)
    }
  }
  return [...result.values()]
}
