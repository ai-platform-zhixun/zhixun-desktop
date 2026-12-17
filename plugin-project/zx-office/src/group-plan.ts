/** The model selects a semantic layout and supplies only text. No theme bytes or company data go into the prompt. */
const repeat=(s:string,n:number)=>Array(n).fill(s).join(',')
export const layouts = {
  cover: [1,'封面','主题16,汇报对象16,场合或日期16'],
  agenda: [2,'章节目录','当前章序号1,第一章10,其余章名各10'],
  pair: [3,'双项说明','标题22,结论28,标签4,说明54,标签4,说明54'],
  metrics: [4,'四项概览','标题22,结论28,数值或要点6,名称7,解释14,数值或要点6,名称7,解释14,数值或要点6,名称7,解释14,数值或要点6,名称7,解释14'],
  stages: [5,'三阶段','标题22,目标20,实施条件32,阶段一6,时间或说明一6,阶段二6,时间或说明二6,阶段三6,时间或说明三6'],
  annual: [6,'年度部署','标题22,结论28,总体规划36,现状36,问题28,目标30,任务一11,任务二11,后续工作30'],
  change: [7,'指标变化','标题22,结论28,统计范围5,指标10,口径14,前值百分数4,后值百分数4,来源10,后续目标10,协作事项10,任务一6,内容一18,分工一18,任务二6,内容二18,时间二18'],
  table: [8,'横向对照表','标题22,结论28,对比明细标题5,启示36'],
  roles: [9,'双栏分工','标题22,结论28,左标题6,左正文78,右标题6,右正文78,衔接要求26'],
  action: [10,'行动安排','标题22,结论28,事项标签6,事项内容45,安排标签6,行动一29,行动二29'],
  request: [11,'两项请示','标题22,结论28,事项一54,事项二54'],
  end: [12,'结束页','结束语7'],
  overview:[13,'经营全景','标题22,结论32,总目标28,'+repeat('类别7,事项一11,事项二11,事项三11',3)+',解读42'],
  matrix:[14,'对象矩阵','标题22,结论32,说明42'],
  rank:[15,'横向排名','标题22,结论32,重点对象10,数值8,指标10,补充说明22,解读42'],
  share:[16,'占比剖面','标题22,结论32,分子名8,分子数12,其余名8,其余数12,总计名8,总计数12,解读42'],
  bars:[17,'规模分布','标题22,结论32,解读42'],
  mirror:[18,'左右镜像','标题22,结论32,'+repeat('指标8,数值9,说明20,提示22',2)+',对照要点30,建议42'],
  layers:[19,'三级架构','标题22,结论32,上层6,目标24,中层6,依据一12,依据二12,底层6,基础一9,基础二9,基础三9,解读42'],
  grouped:[20,'双系列对照','标题22,结论32,解读42'],
  evidence:[21,'证据侧栏','标题22,结论32,'+repeat('小标题9,解读30',3)+',建议42'],
  focus:[22,'主数拆解','标题22,结论32,主指标12,主值9,说明16,'+repeat('小标题8,解读30',3)+',建议42'],
  lanes:[23,'三线并行','标题22,结论32,'+repeat('标签6,要点8,说明18,关注18',3)+',建议42'],
  grid:[24,'四象限研判','标题22,结论32,'+repeat('标签8,要点8,说明34',4)+',建议42'],
  branch:[25,'分流路径','标题22,结论32,主线8,'+repeat('分支6,说明32',3)+',范围12,建议42'],
  path:[26,'节点递进','标题22,结论32,'+repeat('阶段8,主题10,操作18',4)+',建议42'],
  steps:[27,'决策台阶','标题22,结论32,'+repeat('阶段9,任务10,条件24',3)+',建议42']
} as const
export type Kind = keyof typeof layouts
export type GroupPage = {layout:Kind;text:string[]; rows?:string[][]; composition?:string}
export type FilledSlide = {index:number; slots:Record<string,string>; rows?:string[][]; chart?:string[][]; chapters?:number; active?:number;title:string;label:string}

export function isReportRequest(input:string) {
  const hasDeck = /pptx?|幻灯片|演示文稿|演示稿|汇报稿|汇报材料|presentation|slide deck/i.test(input)
  if (!hasDeck || /追加|插入|修改|改写|润色|美化|翻译|如何|怎么做|教我|先问|先.{0,6}(大纲|提纲)|只.{0,4}(大纲|提纲)|不要生成|不用生成|自由设计|不用集团|不使用集团|自定义风格|墨绿|红色主题|暗色|append|insert|edit\b/i.test(input)) return false
  return /生成|创建|做|制作|输出|写|出一份|起草|编制|设计|新建|整理|汇报|create|build|make|prepare|generate/i.test(input)
}

export function requestedCount(input:string) {
  const match=input.match(/(\d{1,3}|[一二两三四五六七八九十]{1,3})\s*(?:页|张幻灯片|slides?\b)/i)
  if(!match)return undefined
  const digits='零一二三四五六七八九'
  const n=match[1].replace('两','二')
  if(/^\d+$/.test(n))return Number(n)
  if(!n.includes('十'))return digits.indexOf(n)
  const [hi,lo]=n.split('十')
  return (hi?digits.indexOf(hi):1)*10+(lo?digits.indexOf(lo):0)
}

export const planningPrompt = [
  '你为中文正式汇报安排内容。直接返回紧凑 JSON {"pages":[{"layout":"cover","text":["主题","汇报对象","场合"]}]}。每页独立选最合适的英文 layout，text 按下列字段顺序逐一填入字符串，字段末尾数字为最大字数，不复制字段名、编号或字数。不要解释、输出坐标、推理过程或 Markdown。',
  '遵守用户总页数（含封面），未指定时按材料取舍。多页首张 cover，单页按任务选。用户未指定章节时不用目录。分章时每章之前放相同 agenda，第一项是当前章序号，后面是1至5个章名。最后一页优先落实具体行动，除非要求结束页。',
  '只用输入明确提供的事实与可复核算术结果，保留单位和关键数字。不要编造日期、原因、比较、成效或承诺。未提供的原因写明尚无依据，额外行动明确标为建议。封面缺少日期时用主题类别。标题简短，结论完整。不同观点选不同结构。四项并列可用 metrics，两项发现可用 pair，决策和跟踪用 action。不要序号前缀。',
  '数字和单位直接引用输入，不互换对象、口径或单位，不编造任何数值或页码。仅在有明确算式时可显示新数字，例如 A−B=C。禁止无依据的归因、评价和承诺。建议用“建议”标注。action 的第5个字段注明“行动建议”。每页突出不同信息，结论不重复标题。避免因果推测、套话。不要附加材料中没有的日期。',
  'change 仅用于可比的两期整数百分数。table 仅用于7个对象×3项指标，另加 rows 四行八列字符串，第一行列名，首列行名，左上角空字符串，各单元格最多5字。',
  'matrix、evidence 需另给 rows（含表头，2至7行，matrix 2至5列、evidence 2至3列，单元格最多8字）。rank、bars、grouped 需另给 rows 为同单位数据表，首行是对象及指标含单位，后续2至6行首列对象其余纯数字，grouped 三列其余两列。share 仅用于有明确分子、其余、合计的相同单位数据。无合适数据时用其他版式。优先用不同结构，系列比较可以重复。',
  ...Object.entries(layouts).map(([key,[,name,fields]])=>key+' '+name+' '+fields)
].join('\n')

function check(value:unknown,max:number):string {
  if(typeof value!=='string' || !value.trim() || /[\u0000-\u001f]|\{\{|^待填|^占位/.test(value))throw Error('字段内容无效')
  const text=value.trim()
  if(Array.from(text).length>max)throw Error('字段超过'+max+'字')
  return text
}

export function fillSlots(page:GroupPage):FilledSlide {
  if(!page||!Object.hasOwn(layouts,page.layout)||!Array.isArray(page.text))throw Error('版式或文字数组无效')
  const [index,label,spec]=layouts[page.layout]
  const limits=spec.split(',').map(s=>Number(s.match(/\d+$/)![0]))
  if(page.layout==='agenda'?page.text.length<2||page.text.length>6:page.text.length!==limits.length)
    throw Error(page.layout+'字段数量错误')
  const t=page.text.map((x,i)=>check(x,limits[i]??10))
  let values:(string|null)[]=[]
  let lead:string|undefined
  const nav=['规划','任务','数据','保障','评估','总结']
  const item:FilledSlide={index,label,slots:{},title:t[0]}
  if(index>12){
    values=[t[0],t[1],label,...t.slice(2)]
    if(index===26)for(let j=0;j<4;j++)values.splice(3+j*4,0,'0'+(j+1))
    if(index===16){
      const nums=[t[3],t[5],t[7]].map(x=>x.match(/^(\d+(?:\.\d+)?)([^\d]*)$/))
      if(nums.some(v=>!v||v[2]!==nums[0]?.[2]))throw Error('占比需同单位数值')
      const [a,b,total]=nums.map(v=>Number(v![1]))
      if(!total||Math.abs(a+b-total)>1e-8)throw Error('占比合计不符')
      values.splice(3,0,(100*a/total).toFixed(1)+'%')
      item.chart=[['项目',t[6]],[t[2],String(a)],[t[4],String(b)]]
    }
    if([14,15,17,20,21].includes(index)){
      const rows=page.rows
      const chart=[15,17,20].includes(index)
      const width=rows?.[0]?.length??0
      if(!Array.isArray(rows)||rows.length<(chart?3:2)||rows.length>7||width<2||
         (chart?width!==(index===20?3:2):width>(index===14?5:3)))throw Error('请检查 rows 行列数')
      const data=rows.map((row,i)=>{
        if(!Array.isArray(row)||row.length!==width)throw Error('各行列数须相同')
        return row.map((x,j)=>{
          const cell=check(x,chart&&i===0?10:index===14&&width<=3?14:8)
          if(chart&&i&&j&&!/^\d+(?:\.\d+)?$/.test(cell))throw Error('图表数据应为非负数')
          return cell
        })
      })
      if(chart){
        if(index===15){
          data.splice(1,data.length-1,...data.slice(1).sort((a,b)=>Number(a[1])-Number(b[1])))
        }
        item.chart=data
      }else item.rows=data
    }
  }else switch(page.layout){
    case 'cover':case 'end':values=t;break
    case 'agenda':{
      item.chapters=t.length-1
      item.active=Number(t[0])
      if(!Number.isInteger(item.active)||item.active<1||item.active>item.chapters)throw Error('章节序号无效')
      item.title=t[item.active]
      values=['目录','/ Contents',...t.slice(1).flatMap((v,j)=>[String(j+1).padStart(2,'0'),v])]
      break
    }
    case 'pair':values=[t[0],'01',t[2],t[3],'02',t[4],t[5],t[1]];break
    case 'metrics':
      values=t.slice(0,2)
      for(let i=2;i<t.length;i+=3)values.push(t[i+2],t[i]+'\n'+t[i+1])
      break
    case 'stages':values=[...t.slice(0,3),t[5]+'\n'+t[6],t[7]+'\n'+t[8],t[3]+'\n'+t[4]];break
    case 'annual':values=[t[0],null,...nav,t[1],'总体规划',t[2],'现状分析',t[3],t[4],'本期目标',t[5],t[6],t[7],'后续计划',t[8]];break
    case 'change':{
      const percent=t.slice(5,7).map(v=>v.replace('％','%'))
      if(!percent.every(v=>/^\d+%$/.test(v)&&parseInt(v)<=100))throw Error('对比值须为整数百分数')
      const delta=parseInt(percent[1])-parseInt(percent[0])
      if(Math.abs(delta)>99)throw Error('请换用双项说明版式')
      values=[t[0],null,...nav,t[1],'指标变化',...t.slice(2,5),...percent,delta>=0?'提升':'下降','个百分点',String(Math.abs(delta)),t[7],'后续工作',...t.slice(8)]
      break
    }
    case 'table':
      if(!Array.isArray(page.rows)||page.rows.length!==4)throw Error('对照表行数错误')
      item.rows=page.rows.map((row,i)=>{
        if(!Array.isArray(row)||row.length!==8)throw Error('对照表列数错误')
        return row.map((x,j)=>i||j?check(x,5):'')
      })
      values=[t[0],'任务','保障','数据','评估','总结','规划',t[2],'结论',t[3],t[1]]
      break
    case 'roles':values=[t[0],'分工安排',t[2],t[5],t[1],t[6],t[3],t[4]];break
    case 'action':lead=t[1];values=[t[0],t[3],t[2],t[4],'1、'+t[5]+'\n2、'+t[6]];break
    case 'request':lead=t[1];values=[t[0],null,'请示事项','1、'+t[2],'2、'+t[3]];break
  }
  values.forEach((v,i)=>{if(v!==null)item.slots['Slot'+String(i+1).padStart(2,'0')]=v})
  if(lead)item.slots.Lead=lead
  return item
}

export function readPages(text:string,expected?:number):GroupPage[]{
  let pages:GroupPage[]
  try{pages=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')).pages}
  catch{throw Error('需要完整 JSON 和 pages 数组')}
  if(!Array.isArray(pages)||!pages.length||pages.length>60)throw Error('页数应在 1 至 60 之间')
  if(expected&&pages.length!==expected)throw Error('总页数必须为'+expected)
  return pages
}

export function parseReport(text:string,expected?:number):GroupPage[]{
  const pages=readPages(text,expected)
  if(pages.length>1&&pages[0]?.layout!=='cover')throw Error('第一页需用 cover')
  let chapters:string[]|undefined,active=0
  pages.forEach((page,i)=>{
    try{
      const item=fillSlots(page)
      if(i&&item.index===1)throw Error('封面重复')
      if(item.chapters){
        chapters??=page.text.slice(1)
        if(item.active!==++active||JSON.stringify(chapters)!==JSON.stringify(page.text.slice(1))||
            !pages[i+1]||pages[i+1].layout==='agenda')throw Error('章节目录顺序或内容不一致')
      }
    }catch(e){throw Error('第'+(i+1)+'页'+(e as Error).message)}
  })
  if(chapters&&chapters.length!==active)throw Error('缺少章节目录')
  return pages
}
