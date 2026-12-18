export type WordTemplate={
  id:string
  title:string
  category:string
  tone:'notice'|'report'|'research'|'plain'
  text:string
}

export const categories=['全部','集团标准','行政公文','会议管理','工作汇报','经营分析','项目管理','制度规范']
function outline(id:string,title:string,category:string,tone:WordTemplate['tone'],heading:string,sections:string[]):WordTemplate{
  const body=sections.map((section,index)=>{
    const [label,fields]=section.split('|')
    return '## '+'一二三四五六'[index]+'、'+label+'\n'+fields
  })
  return {id,title,category,tone,text:['# '+heading,...body].join('\n')}
}

export const wordTemplates:WordTemplate[]=[
  {id:'committee-minutes',title:'技术架构委员会会议纪要',category:'会议管理',tone:'notice',
    text:['【注意保管】','# 技术架构委员会','# 会议纪要','【年度】 年第 【期号】 期（总第 【总期号】 期）',
      '技术架构委员会　　【编发日期】','【会议日期】，技术架构委员会【主持人】主持召开会议，就【议题】进行讨论。【汇报情况】',
      '【会议结论及意见】','主　持：【主持人】','参　加：【参会人员】','记录：【记录人】','分送：【分送范围】',
      '打字：【打字人】　校对：【校对人】　共印：【份数】 份'].join('\n')},
  outline('notice','集团通知（示例）','集团标准','notice','关于【事项】的通知',[
    '总体安排|【主送单位】\n根据【工作依据】，现将【工作事项】的有关安排通知如下。',
    '重点工作|（一）【工作内容及具体目标】\n（二）【责任单位和完成时间】',
    '报送要求|请各单位于【截止时间】前，将【材料清单】报送至【接收部门】。\n联系人：【姓名及联系方式】\n【发文单位】\n【年】年【月】月【日】']),
  outline('special','专题报告','工作汇报','report','关于【专题】的报告',[
    '工作背景|【说明有关部署、报告范围及时间节点】',
    '主要进展|（一）【重点任务与实施情况】\n（二）【阶段成果与数据依据】',
    '问题与原因|【列出主要问题、原因及影响范围】',
    '下一步安排|【明确改进措施、牵头单位和完成时限】']),
  outline('annual','年度工作总结','工作汇报','report','【年度】年度工作总结',[
    '年度目标完成情况|【对照年度计划，逐项填入实际完成值与达成率】',
    '重点工作与成效|（一）【关键举措和成果】\n（二）【典型案例与经验】',
    '存在的不足|【未达目标、原因及改进措施】',
    '下一年度工作计划|【年度目标、具体安排及资源需求】']),
  outline('research','调研报告','经营分析','research','关于【调研主题】的调研报告',[
    '调研概况|调研时间：【起止时间】\n调研对象：【范围与样本】\n调研方式：【访谈、问卷或实地走访】',
    '主要发现|【分组列出调研事实和典型案例】',
    '数据分析|【注明数据来源、统计口径、对照基准及变化趋势】',
    '意见建议|【针对调研发现提出可执行的建议】']),
  outline('project','项目实施方案','项目管理','report','【项目名称】实施方案',[
    '项目背景|【立项依据、业务需求及实施范围】',
    '建设目标|【交付成果与验收指标】',
    '实施计划|（一）准备阶段：【任务、负责人及期限】\n（二）实施阶段：【里程碑及资源】\n（三）验收阶段：【验收方式及责任人】',
    '保障措施|【组织分工、预算安排和风险应对】']),
  outline('minutes','会议纪要','会议管理','plain','【会议名称】会议纪要',[
    '会议概况|时间：【会议时间】　地点：【会议地点】\n主持人：【姓名】　记录人：【姓名】\n参会人员：【参会名单】',
    '会议议题|【按议题记录讨论过程、主要意见及分歧】',
    '会议决定|【逐项列出已经确认的决定，待议事项单列】',
    '落实安排|【任务内容、责任人、协同部门和完成期限】']),
  outline('summary','工作总结','工作汇报','report','【部门及周期】工作总结',[
    '工作概况|【工作目标、任务范围及完成情况】',
    '主要成果|【列出关键举措、实际成效和支撑数据】',
    '问题与改进|【说明差距、原因及解决方案】',
    '后续安排|【下一阶段的重点工作与时间节点】']),
  outline('analysis','经营分析报告','经营分析','research','【报告期】经营分析报告',[
    '经营概况|【报告期、分析范围及指标口径】',
    '目标达成|【指标名称、计划值、实际值、达成率和数据来源】',
    '偏差分析|【同比与环比变化、主要因素及影响程度】',
    '改进计划|【措施、责任部门、预期效果和完成期限】']),
  outline('rules','制度管理办法','制度规范','plain','【制度名称】管理办法',[
    '总则|第一条　【制定目的和依据】\n第二条　【适用范围】',
    '职责分工|第三条　【主管部门及职责】\n第四条　【执行部门及职责】',
    '管理要求|第五条　【办理条件、程序和时限】\n第六条　【监督与反馈】',
    '附则|第七条　【解释部门及施行日期】']),
  outline('request','事项请示','行政公文','plain','关于【申请事项】的请示',[
    '请示缘由|【主送单位】\n【说明背景、依据和必要性】',
    '拟办方案|【说明实施方案、相关费用和经费来源】',
    '请示事项|【明确需要批准的单一事项】\n妥否，请批示。\n【请示单位】\n【日期】']),
  outline('meeting','经营会议通知','会议管理','notice','关于召开【会议名称】的通知',[
    '会议安排|会议时间：【日期与时段】\n会议地点：【地点或参会方式】',
    '参会范围|【参会单位、人员及列席范围】',
    '会议议程|【议题、汇报人及时间安排】',
    '有关要求|请于【时间】前提交【材料】。\n【联系人和联系方式】\n【通知单位及日期】']),
  outline('explanation','情况说明','行政公文','plain','关于【事项】的情况说明',[
    '基本情况|【说明事项背景、时间及涉及范围】',
    '核实经过|【按时间列出核查过程、依据和结果】',
    '处理意见|【明确处理进度、后续安排及责任分工】\n特此说明。\n【单位及日期】'])
]

export function visitLabel(time:number|undefined,now:number){
  if(!time||time>now)return ''
  const minutes=Math.floor((now-time)/60000)
  if(minutes<1)return '刚刚'
  if(minutes<60)return minutes+' 分钟前'
  if(minutes<1440)return Math.floor(minutes/60)+' 小时前'
  return new Date(time).toLocaleDateString('zh-CN')
}

export function personalTemplate(title:string,body:string):WordTemplate{
  if(!title.trim()||!body.trim()||title.length>48||body.length>12000||/[\0\r\n]/.test(title)||body.includes('\0'))throw Error('请填写模板名称和正文，名称限 48 字，正文限 12000 字。')
  return {id:'personal-'+crypto.randomUUID(),title:title.trim(),text:body.trim(),category:'我的模板',tone:'plain'}
}
