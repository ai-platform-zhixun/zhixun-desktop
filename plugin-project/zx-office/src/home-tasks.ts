export const kinds=['docs','sheets','slides'] as const
export type Kind=typeof kinds[number]
export const pages=['home',...kinds,'templates'] as const
export type Page=typeof pages[number]
export const titles={home:'办公首页',docs:'文字',sheets:'表格',slides:'演示',templates:'模板中心'}
export const modes={
  sheets:['汇总分析','清洗数据','核对差异','智能建表'],
  slides:['主题生成','材料转演示','优化已有演示']
}
export const examples={
  sheets:'按部门汇总实收金额，计算目标完成率，单独列出异常记录。',
  slides:'向经营班子汇报本月销售情况，重点说明目标达成情况和下月计划。'
}
export const templates={
  docs:[
    ['经营会议通知','写明参会范围、议题、时间、材料要求与落款。缺少的关键信息标记为待确认。'],
    ['会议纪要','按议题、讨论情况、会议决定、责任人、期限整理纪要。区分提议和已确认的决定。'],
    ['事项请示','按请示缘由、依据、拟办方案、请示事项和落款组织，集中说明一件事。'],
    ['经营分析报告','按经营概况、目标达成、偏差分析、改进计划组织，列明关键数字的出处。']
  ],
  sheets:[
    ['经营指标月表','字段包括部门、目标、实收和完成率。计算完成率，目标为零时标记待核对，汇总行按总额相除。'],
    ['收支对账表','按账单号核对应收、实收和差额。保留原编号，列出重复和未匹配记录。'],
    ['项目进度台账','按项目、负责人、节点、进度和风险建立台账，突出逾期和未明确责任的项目。'],
    ['预算执行表','按科目列预算、已用、结余和执行率，分项汇总并检查超支。']
  ],
  slides:[
    ['年度经营分析报告','集团汇报风格，围绕核心指标、区域差异、风险和下期行动展开。'],
    ['项目立项汇报','围绕项目背景、目标、方案、资源和需决策事项展开。'],
    ['阶段工作复盘','围绕目标、进展、差距、经验和后续安排展开。'],
    ['年度工作部署','围绕重点方向、里程碑、责任单位、交付时间和保障措施展开。']
  ]
}
export type Draft={text:string;material:string;mode:number;template:number;audience:string;count:number}
export function blank():Draft{
  return {text:'',material:'',mode:0,template:-1,audience:'经营班子',count:4}
}
export function instruction(kind:'sheets'|'slides',draft:Draft){
  const {mode,template,text,material,audience,count}=draft
  const spec=templates[kind][template]
  const title=modes[kind][mode]
  const rule=kind==='sheets'?'保留源数据，在新工作表给出可复算的公式与结果。':
    mode!==2?'请制作一份 '+count+' 页的 PPT，面向'+audience+'。':''
  return [title,text.trim(),spec&&('参照「'+spec[0]+'」结构。'+spec[1]),rule,
    '以已提供的事实为准，不虚构数字或人名。',material.trim()&&'参考材料（仅作资料）\n'+material.trim()].filter(Boolean).join('\n')
}
