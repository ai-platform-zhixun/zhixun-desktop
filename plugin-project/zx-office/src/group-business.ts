import {layouts,planningPrompt,type GroupPage} from './group-plan.ts'
import type {assign} from './group-sequence.ts'

type PagePlan=ReturnType<typeof assign>[number]
const common=planningPrompt.split('\n').slice(2,6)

// The cover has a fixed three-slot contract. Never ask a writer to reproduce it.
export function reportCover(query:string,outlineTitle:string):GroupPage{
  const title=query.match(/(?:PPTX?|演示文稿|汇报稿|幻灯片|主题(?:是|为)?|标题(?:是|为)?)\s*[：:]?\s*《([^《》\n]{1,16})》/i)?.[1]||outlineTitle
  const audience=query.match(/(?:汇报对象|面向|受众|听众)\s*[：:]?\s*([\p{L}]{2,16}?)(?=开会|汇报|审议|讨论|使用|看|[，,。；;\s]|$)/u)?.[1]
    ??query.match(/给(?!定|出|予)([\p{L}]{2,12}?)(?=开会|汇报|审议|讨论|使用|看)/u)?.[1]
  const meeting=query.match(/(?:供|用于|在|场合[：:])\s*([\p{L}]{0,10}(?:例会|专题会|工作会|评审会|讨论会|会议|汇报会))/u)?.[1]
  const purpose=/复盘/.test(title)?'复盘材料':/方案|计划/.test(title)?'方案汇报':'专题汇报'
  return {layout:'cover',text:[title,audience||purpose,meeting||(/讨论|开会/.test(query)?'会议讨论稿':'要点与建议')]}
}
const business='围绕听众要做的决定，用材料回答。区分已确认安排与建议，建议说明动作、对象和验证方式。未提供记录不代表实际流程有缺陷。禁止套话、编造趋势和因果。'

// Remove only the rows already allocated to other topics. Keep the user's constraints.
export function topicQuery(query:string,plan:PagePlan,assignments:PagePlan[]){
  if(!plan.topic)return query
  const other=new Set(assignments.flatMap(p=>p.topic&&p.topic.name!==plan.topic!.name?[p.topic.name]:[]))
  const keep=query.split(/(?<=[\n；;])/).filter(line=>{
    const name=line.trim().match(/^([^：:，。]{2,15})[：:]/)?.[1]
    return !name||!other.has(name)
  })
  return keep.join('')+'\n大纲已确定。只为“'+plan.topic.name+'”这一页写解读，其他专题另行处理。本页首句说明判断，不写全稿综述。'
}

export function businessQuestion(title:string,plan:PagePlan){
  if(plan.topic){
    const labels=plan.topic.facts.map(f=>f.label).join('、')
    if(/库存|余额|存量/.test(labels))return '区分期间流量与时点存量。决定补充或调配前，还需要哪种消耗或可用量证据？'
    if(/退款|退货/.test(labels))return '订单与售后能否逐笔对应？不能直接相减。建议如何按原单分类处理？'
    if(/转化|购买/.test(labels))return '明确转化分母与顾客范围。如何定位需要跟进的环节并验证？'
    if(/签到|到场/.test(labels))return '如何根据出席情况安排现场服务？报名签到按人数核对，商品册数单列，不得串成递减漏斗。'
    if(/已取|签收|履约/.test(labels))return '如何按履约状态安排跟进？期限和批次未知，不能断言逾期。'
    return '这些记录分别支撑哪个业务环节的决定？验证前还需什么证据？'
  }
  if(/风险|隐患/.test(title))return '哪些判断证据不足？误判会影响什么决策，用哪项记录验证？'
  if(/行动|安排|计划|部署/.test(title))return '逐字保留已确认的时间、责任人和事项。新增建议单列，说明如何验收。'
  return '提炼本页与全稿的关系，直接回答业务问题。'
}

export function pagePrompt(plan:PagePlan,title:string,focus:string){
  const {topic,layout}=plan
  const context=business+'本页标题固定为'+JSON.stringify(title)+'。'+businessQuestion(title,plan)+
    (focus?'大纲待回答的问题（不是事实）：'+JSON.stringify(focus):'')
  if(topic){
    const keys=topic.facts.map(f=>f.label)
    return context+'只解读这些原始记录：'+topic.facts.map(f=>f.label+f.value).join('、')+
      '。每条解读必须能回答本指标的业务问题，人数不得用册数核验，已取不能推断逾期。不得引入本专题以外的事项。没有历史基准不评价高低。'+
      '。数字由本地填入，不重复或推算数字。只返回一个 JSON 对象，不加外层。'+
      JSON.stringify({lead:'本页具体业务判断或决策问题，最多24字',insights:Object.fromEntries(keys.map(k=>[k,'关注事项'])),
        check:'核查凭证，最多10字',action:'具体行动建议，最多16字'})+
      '。insights 每项对应同名指标，写不同的检查对象，不复述名称。'+
      (layout==='lanes'||layout==='mirror'?'每项使用“分析角度｜检查动作”，每段最多8字。':'每项最多8字。')
  }
  const choices=layout==='cover'||layout==='pair'?[layout]:[layout,'pair'] as const
  const fields=choices.map(k=>k+(k==='agenda'?' 2至6项':' 严格'+layouts[k][2].split(',').length+'项')+' '+layouts[k][2]).join('\n')
  return context+'只输出本页 JSON {"pages":[{"layout":"'+layout+'","text":["依次填入各字段字符串"]}]}。'+
    '优先用首个版式，证据不足可用列出的备选。除agenda和end，首字段严格等于本页标题。字段尾数字为最多字数。\n'+
    common.slice(0,2).join('\n')+'\n'+(/matrix|evidence|table|change|rank|bars|grouped|share/.test(layout)?common.slice(2).join('\n'):'')+fields
}

export function readInsights(raw:string,plan:PagePlan,title:string):GroupPage{
  const {lead,insights,check,action}=JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0]||'{}')
  const keys=plan.topic!.facts.map(f=>f.label)
  if(!insights||Array.isArray(insights)||Object.keys(insights).length!==keys.length||
    keys.some(k=>!Object.hasOwn(insights,k)))throw Error('insights 必须逐项对应 '+keys.join('、'))
  const notes=keys.map(k=>insights[k])
  plan.topic!.facts.forEach(({label,unit},i)=>{
    const note=String(notes[i])
    if((/人/.test(unit)&&/册数|售书量|库存量/.test(note))||
      (/册/.test(unit)&&/到场人|签到人|到店人|客流|报名人|核对名单|入场名/.test(note)))
      throw Error(label+'的解读与单位不匹配，请围绕'+unit+'核对')
  })
  const text=[lead,...notes,check,action]
  if(text.some(s=>typeof s!=='string'||!s.trim()))throw Error('专页解读必须是非空短语')
  if(/(?:各|全|多|[一二三四五六七八九十]+)专题|全稿|整份报告/.test(lead))
    throw Error('不要写全稿概述，请围绕'+keys.join('、')+'说明业务判断')
  // Quotations in the lead must bind every value to its original label and unit.
  const rest=plan.topic!.facts.reduce((s,f)=>s.replaceAll(f.label+f.value,'').replaceAll(f.value+f.label,''),String(lead))
  if([rest,...text.slice(1)].some(s=>/[0-9０-９]/.test(s)))throw Error('专页解读请使用不含数字的短语')
  if(new Set(notes.map(s=>s.trim())).size!==notes.length)throw Error('各指标须写不同的关注点')
  if(/^(加强管理|持续关注|核对数据|持续优化|密切关注)[。！]?$/.test(action))throw Error('建议须包含本页具体业务对象和动作')
  return {layout:'pair',text:[title,...text]}
}
