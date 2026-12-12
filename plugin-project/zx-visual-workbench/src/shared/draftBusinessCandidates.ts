import { mentionsInternationalGeography, rankDraftComponentChoices, type DraftChoiceQuery, type DraftChoiceSource,
  type DraftComponentChoice, type DraftPurpose } from './draftComponentGuidance'

/** Soft preferences only. A user can request a different registered component. */
function preferred(query: string): [DraftPurpose, string, string?] | undefined {
  if (/正负差额|正负偏差|盈亏对比|gains and losses/iu.test(query)) return ['comparison', 'chart.bar', 'signed']
  if (/并排比较|并排对比|分组对比|side by side/iu.test(query)) return ['comparison', 'chart.bar', 'grouped']
  if (/总量|总额|总金额|总费用|总数/u.test(query) && /构成|分项|各项金额|组成/u.test(query)) return ['comparison', 'chart.bar', 'stacked']
  if (/(?:各|每个|不同).{1,12}(?:内部|各占|各自|分别|本部门).{0,16}(?:占比|百分比|比例|构成)/u.test(query)) return ['composition', 'chart.bar', 'percent-stacked']
  if (/退回.{0,12}(?:重审|修改|重交|重新)|审批分支/u.test(query)) return ['relationships', 'process.flow-chart']
  if (/向谁汇报|直接上级|隶属|report(?:s|ing)? to/iu.test(query)) return ['relationships', 'process.org-tree']
  if (/前置任务|任务依赖|关键路径|完成.{0,4}才能开始/u.test(query)) return ['relationships', 'process.dependency-graph']
  if (/阶段.{0,12}(?:交接|分工)|(?:部门|团队).{0,12}(?:分阶段|分别负责)/u.test(query)) return ['relationships', 'process.swimlane']
  if (/(?:人员|员工|成员).{0,12}(?:参加|参与|跨组负责).{0,12}项目/u.test(query)) return ['relationships', 'process.collaboration-graph']
  if (/(?:星期|周几).{0,10}(?:小时|几点|时段)/u.test(query) && /深浅|格子|集中|繁忙/u.test(query)) return ['distribution', 'chart.heatmap']
  if (/(?:哪些人|部门|团队).{0,10}(?:合作|协作|联系).{0,6}(?:频繁|强度)/u.test(query)) return ['relationships', 'process.relation-network']
  if (/排期|甘特/u.test(query)) return ['relationships', 'process.gantt']
  if (/组织架构|组织树|上下级/u.test(query)) return ['relationships', 'process.org-tree']
  if (/条件分支|流程|审批步骤/u.test(query)) return ['relationships', 'process.flow-chart']
  if (/合作|协作|无流量|关系网络/u.test(query)) return ['relationships', 'chart.graph']
  if (/流向|流量|调拨|转运/u.test(query) && /吨|千克|件数|数量|重量|流量|金额/u.test(query)) return ['relationships', 'chart.sankey']
  if (/排名|排行|高到低|多到少|从大到小/u.test(query)) {
    const longLabels = /(?:名称|标签|名字).{0,6}(?:很|较|太|过)长|长(?:名称|标签)|long (?:names|labels)/iu.test(query)
    return ['comparison', 'chart.bar', longLabels ? 'horizontal' : undefined]
  }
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
  if (!query) return rankDraftComponentChoices(input, catalog)
  const promote = (choices: DraftComponentChoice[], choice: DraftComponentChoice | undefined) =>
    choice && (choices[0]?.score ?? 0) < 100 ? [choice, ...choices.filter(item => item !== choice)] : choices
  if (input.purpose) {
    const choices = rankDraftComponentChoices(input, catalog)
    const match = usePreferences && preferred(query)
    if (!match) return choices
    return promote(choices, choices.find(c => c.componentId === match[1] && c.variant === match[2]))
  }
  // A scope stated before a comma still constrains the following location clause.
  const available = mentionsInternationalGeography(query) ? catalog.filter(item => item.id !== 'chart.map') : catalog
  const clauses = query.split(/[，,；;。\n]|同时|还要|以及|再看|再列|(?:和|及)(?=[^，,；;。\n]*(?:地图|走势|趋势|排名|明细|构成|占比))/u)
    .map(part => part.trim()).filter(part => part && !/^(?:不要|不用|先不看|不看|无需)/u.test(part))
  const lists = clauses.map(part => {
    const preference = usePreferences && (preferred(part) ?? (/调拨|流向|转运/u.test(part) ? preferred(query) : undefined))
    const choices = rankDraftComponentChoices({ ...input, query: part }, available)
    if (!preference || (choices[0]?.score ?? 0) >= 100) return choices
    const [purpose, id, variant] = preference
    const primary = rankDraftComponentChoices({ ...input, query: part, purpose }, available)
      .find(choice => choice.componentId === id && choice.variant === variant)
    return primary ? [primary, ...choices] : choices
  })
  const whole = rankDraftComponentChoices(input, catalog)
  if (lists.length <= 1 && (whole[0]?.score ?? 0) >= 100) return whole
  const preference = usePreferences && preferred(query)
  // An explicit breakdown may span two clauses. Keep the other goals in play.
  if (lists.length > 1 && preference && preference[2]) {
    const [purpose, id, variant] = preference
    const choice = rankDraftComponentChoices({ ...input, purpose }, available).find(c => c.componentId === id && c.variant === variant)
    if (choice) lists.push([choice])
  }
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
