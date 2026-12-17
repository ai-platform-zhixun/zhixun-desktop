import type {GroupPage} from './group-plan.ts'

const norm=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1')
const unit='个百分点|万元|亿元|万人|万册|小时|分钟|人次|千克|公斤|台|名|家|件|项|册|万|元|人|次|单|笔|天|日|月|年|场|份|本|个|张|条|%|倍|吨'
const quantity=new RegExp('([+−-]?\\d+(?:\\.\\d+)?)('+unit+')?','gu')
const stripPlan=(s:string)=>norm(s).replace(/\d+(?:页|张幻灯片|slides?\b)/gi,'')
const values=(s:string)=>Array.from(s.matchAll(quantity),m=>{
  const before=s.slice(0,m.index)
  const sign=/^[+−-]/.test(m[1])&&/\d[^\d+\-−×÷/=]{0,4}$/.test(before)&&/^=/.test(s.slice(m.index!+m[0].length))
  return {n:Number(sign?m[1].slice(1):m[1].replace('−','-')),unit:m[2]??'',before,token:m[0]}
})
type Value=ReturnType<typeof values>[number]
function matches(v:Value,pool:Value[]){
  return pool.some(x=>x.n===v.n&&(!v.unit||x.unit===v.unit))
}

function calculated(v:Value,pool:Value[]){
  // Derived figures need an explicit equation, with both operands grounded in the same source.
  const eq=v.before.match(/(\d+(?:\.\d+)?)([^\d+\-−×÷/=]{0,4})([+\-−×÷/])(\d+(?:\.\d+)?)([^\d=]{0,4})=$/u)
  if(!eq)return false
  const a=Number(eq[1]),b=Number(eq[4])
  const left=pool.filter(x=>x.n===a&&(!eq[2]||x.unit===eq[2]))
  const right=pool.filter(x=>x.n===b&&(!eq[5]||x.unit===eq[5]))
  if(!left.length||!right.length)return false
  const op=eq[3],ratio=op==='÷'||op==='/'
  if(op==='×'||!left.some(l=>right.some(r=>r.unit===l.unit&&(ratio?!v.unit||v.unit==='%':!v.unit||v.unit===l.unit))))return false
  const result=ratio?(a/b)*(v.unit==='%'?100:1):op==='+'?a+b:a-b
  return Number.isFinite(result)&&Math.abs(result-v.n)<1e-7
}

const probableCause=/导致|归因于|主要原因|得益于|显著改善|拉新有效|不是问题|成效显著|多因|已经证实|已证实|同比增长|环比增长/
const qualified=/建议|可能|假设|尚无|暂无|待核|待查|待验证|未证实|需核|无法判断|未提供|不确定|未知|尚未/
const commitment=/将于|已决定|确定于|已批准|承诺|必须在|已完成|已落实/
const unsupportedTrend=/相对稳定|保持稳定|基本稳定|趋于稳定|持续增长|持续下滑|带动明显|成效明显|明显改善|明显增长/
// Missing evidence cannot establish an operational failure, including negative assertions.
const assertedGap=/(?:尚未|没有|未能|未|无法)(?:真正|有效|完全|全部|完成)?(?:贯通|打通|衔接|对接|关联|匹配|留档|建档|登记|落实|建立|覆盖)|(?:缺少|缺失|缺乏|缺)(?:原始)?(?:单据关联|业务记录|登记记录|交易记录|签到记录)/
function incompatibleComparison(sentence:string,pool:Value[]){
  const funnel=sentence.match(/([\p{L}]{2,8})(?:到|至|→)([\p{L}]{2,8}?)(?:的|出现|发生|逐步|逐级|明显)*(?:减少|下降|递减|流失)/u)
  if(funnel){
    const units=funnel.slice(1).map(k=>new Set(pool.filter(x=>x.before.endsWith(k)).map(x=>x.unit).filter(Boolean)))
    if(units.every(s=>s.size===1)&&![...units[0]].some(u=>units[1].has(u)))return true
  }
  const parts=sentence.split(/高于|低于|多于|少于|超过|大于|小于/)
  if(parts.length!==2)return false
  const units=parts.map((side,i)=>{
    const phrase=i?side.split(/[,。;、]/)[0]:side.split(/[,。;、]/).at(-1)!
    const key=phrase.replace(/人次|人数|数量|册数|笔数|总数|订单数|量$/g,'')
    if(key.length<2)return ''
    const choices=new Set(pool.filter(x=>x.before.endsWith(key)).map(x=>x.unit))
    return choices.size===1?[...choices][0]:''
  })
  return !!units[0]&&!!units[1]&&units[0]!==units[1]
}
const label=(s:string)=>s.replace(/人数|数量|人次|总数|订单数|数$/g,'').replace(/顾客|客户|完成|本次|当日|购买转化率/g,x=>x==='购买转化率'?'转化率':'')

export function sourceFacts(query:string){
  const source=stripPlan(query)
  const originalOnly=/(?:不|勿|禁止|无需)(?:要|得|再|自行|额外|另行|主动|允许|擅自){0,3}(?:计算|推算|换算|衍生)|只(?:用|使用|保留)原始数/.test(source)
  const rows=new Map<string,string>()
  for(const line of query.split(/[\n；;]+/)){
    const match=norm(line).match(/^([^:。！？,]{2,16}):(.+)$/u)
    if(match&&values(match[2]).length>=2)rows.set(match[1],(rows.get(match[1])??'')+match[2])
  }
  const all=values(source)
  return (page:GroupPage)=>{
    let marked=0
    const notes:string[]=[]
    const t=page.text
    const named=[...rows.keys()].filter(k=>norm(t[0]).includes(k))
    const scope=named.length===1?rows.get(named[0])!:source
    const pool=scope===source?all:values(scope)
    const fields=t.concat(page.rows?.flat()??[])
    for(const [i,field] of fields.entries()){
      if(page.layout==='agenda'&&i===0)continue
      const s=norm(field)
      if(!source.includes(s)){
        for(const sentence of s.split(/[,。;！？]/)){
          const gap=sentence.match(assertedGap)
          if(gap&&!source.includes(sentence)&&!/建议|是否|可能|若|如果|待确认|需确认|需核实|材料未说明|无法判断|尚不清楚/.test(sentence))
            throw Error('未提供实际流程缺陷的证据，改成是否能关联等待核实问题，不能断言“'+gap[0]+'”')
          if(incompatibleComparison(sentence,pool))
            throw Error('不同单位不可直接比较，请分别描述各项记录')
          if(/没有提供.{0,12}(?:目标|基线)|无(?:历史)?基线|未提供.{0,12}(?:目标|基线)/.test(source)&&
            /(?:偏低|偏高|未达标|不达标)/.test(sentence)&&!/(?:能否|是否|无法判断|不能判断|无法判定)/.test(sentence))
            throw Error('缺少目标或历史基线，不得判定偏高偏低或是否达标')
          if(!qualified.test(sentence)&&unsupportedTrend.test(sentence)&&!/是否|待确认|待核/.test(sentence))
            throw Error('未给出趋势或带动效果依据，请改用当期事实，不推断稳定性或因果')
        }
      }
      for(const value of values(s)){
        if(originalOnly&&!source.includes(s)&&(!matches(value,pool)||/[+−×÷/\-]\d+[^\d=]{0,4}=$/.test(value.before)))
          throw Error('用户要求仅引用原值，请删除算式和派生数值')
        if(!matches(value,pool)&&!calculated(value,pool))
          throw Error(value.token+'缺少同口径依据，请使用材料原值和单位')
        // Compare the nearest metric when the source explicitly names it.
        const prefix=page.layout==='metrics'&&i>=2&&i<14&&(i-2)%3===0?norm(t[i+1]):value.before
        const key=label(prefix.split(/[,。:;、，\d%]/).at(-1)!.replace(/(?:共计|共|达到|为|有|是|约)$/,''))
        if(key.length>=2){
          const candidates=pool.filter(x=>label(x.before).endsWith(key))
          if(candidates.length&&!matches(value,candidates))throw Error(key+'的数值与材料不符')
        }
      }
      if(!source.includes(s)&&!qualified.test(s)){
        if(probableCause.test(s)||commitment.test(s))throw Error('请删除无原文依据的因果、成效或承诺')
        if(/原因|成效|提高|提升|下降|增长|下滑|负责|确立|显著/.test(s))notes.push('判断或安排')
      }
    }
    if(page.layout==='action'&&t.slice(5).some(s=>!source.includes(norm(s))&&!qualified.test(s))&&!/建议|拟议|提议/.test(t[4])){
      t[4]='行动建议'
      marked++
    }
    return {marked,review:notes.length>0}
  }
}
