// Keep instructions and duplicated model prose out of editable slides. Never shorten facts to fit.
const meta=/^(?:原话[（(]逐字保留[）)]|逐字保留原话|本页(?:不计算|只保留|不写|不做|不展示|不要)|已确认事项不改写|材料未说明的事项不写|只使用材料|不要输出|按用户要求|以下为写稿|不自行计算|严格按原文)/
const prefix=/^(?:本页(?:回答|判断|关注的问题)|证据能支持什么|核心判断|本页结论|原话[（(]逐字保留[）)])[：:]\s*/
const normalized=(v:string)=>v.normalize('NFKC').replace(/[\s，。；、,;.!！]/g,'')
export function editCopy(text:string[],source:string){
  const seen=new Set<string>()
  const output:string[]=[]
  let changed=false
  for(const [i,t] of text.entries()){
    const key=normalized(t)
    if(i&&key.length>=8&&seen.has(key)){changed=true;continue}
    seen.add(key)
    if(!i||source.includes(t)){output.push(t);continue}
    const clean=t.trim().replace(prefix,'')
    if(!clean||meta.test(clean)&&!/\d/.test(clean)){changed=true;continue}
    changed ||= clean!==t
    output.push(clean)
  }
  return {text:output,changed,removed:output.length!==text.length}
}

export const evidenceRules='没有记录的证据不等于业务未记录。只描述材料能支持的事实。不推断缺陷、因果和趋势。已确认的时间、责任人与事项照录，新增动作标为建议。'
export function localRules(labels:string){
  return evidenceRules+(/预约|已取|履约|签收/.test(labels)?'先核实批次和期限，不推断未取、延迟或差额。':'')+
    (/退款|下单/.test(labels)?'下单与退款须核对同一批次和原单。':'')+
    (/会员/.test(labels)?'不能假定新会员均为购买人群。':'')+
    (/库存/.test(labels)?'分清期末存量与期间销量。':'')
}
