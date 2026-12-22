import type {Scalar} from './sheet-sources.ts'

export type Data={sheet:string;id:string;values:Scalar[][]}
type Scope={sheet:string;id:string;metric:string;region?:string;month?:number;header:string}
const months=['一','二','三','四','五','六','七','八','九','十','十一','十二']
const filter=/^(?:仅|只看|只要|仅看)(华东|华南|华北|华中|西北|西南|东北|[一二三四五六七八九十\d]{1,3}月)$/
const start=/^(?:按)?全表(?:合计|求和|汇总)([^。？！,，；;?]{0,22})$/
function clean(text:string){return text.replace(/^(?:请帮我|请|帮我)/,'').replace(/[。！!]$/,'')}
export function queryAction(text:string){
  const ask=clean(text)
  if(start.test(ask)&&!/不要|拒绝|禁止|导出|制图|别画|继续|然后/.test(ask)||filter.test(ask)||ask==='回看上次范围')return 'query'
  if(/^导出(?:本次|当前)(?:差异|筛选结果|差异明细)$/.test(ask))return 'export'
  if(/^(?:画|绘制|生成)(?:一张)?(?:本次|当前)?按日趋势图?$/.test(ask))return 'daily'
}
function day(raw:Scalar){
  const value=String(raw)
  if(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||!new Date(value).toISOString().startsWith(value))
    throw Error('日期须为有效的 YYYY-MM-DD 文本。')
  return value
}
export function scopeLabel(scope:Scope){
  return scope.sheet+' · '+scope.metric+' · '+(scope.region??'全部区域')+' · '+(scope.month?scope.month+'月':'全部月份')
}
export function queryTable(source:Data,text:string,prior?:Scope){
  const {sheet,id,values}=source
  const ask=clean(text)
  const action=queryAction(ask)
  if(!action||ask==='回看上次范围')throw Error('请明确统计任务。')
  const cols=values[0]?.map(v=>String(v??'').trim())??[]
  if(!cols.length||cols.some(c=>!c)||new Set(cols).size!==cols.length)throw Error('需要唯一、完整的单行表头。')
  const header=JSON.stringify(cols)
  const initial=start.exec(ask)
  if(!initial&&!prior)throw Error('请先指定全表合计的字段。')
  if(!initial&&(prior!.id!==id||prior!.sheet!==sheet||prior!.header!==header))throw Error('工作表或表头已变化，请重新指定全表合计字段。')
  const scope:Scope=initial?{sheet,id,header,metric:initial[1]||cols.find(h=>/^差异(分钟|金额|数)?$/.test(h))||''}:{...prior!}
  const field=cols.indexOf(scope.metric)
  if(field<0)throw Error('请在“全表合计”后指定一个表头，如全表合计差异分钟。')
  const next=filter.exec(ask)?.[1]
  if(next?.endsWith('月')){
    const label=next.slice(0,-1)
    const month=Number(label)||months.indexOf(label)+1
    if(month<1||month>12)throw Error('请指定有效月份。')
    scope.month=month
  }else if(next)scope.region=next
  const region=cols.indexOf('区域'),date=cols.indexOf('日期')
  if(scope.region&&region<0)throw Error('找不到区域列。')
  if((scope.month||action==='daily')&&date<0)throw Error('找不到日期列。')
  const difference=action==='export'&&ask.includes('差异')
  if(difference&&!scope.metric.includes('差异'))throw Error('请先合计明确的差异列，导出只取差异非零行。')
  const selected:number[]=[],groups=new Map<string,number>()
  let total=0,absolute=0
  for(let i=1;i<values.length;i++){
    const row=values[i]
    if(!row||row.every(v=>v==null||v===''))continue
    if(scope.region&&String(row[region]).trim()!==scope.region)continue
    const when=scope.month||action==='daily'?day(row[date]):''
    if(scope.month&&Number(when.slice(5,7))!==scope.month)continue
    if(row.some(v=>typeof v==='string'&&/^(?:合计|总计|小计)$/.test(v.trim())))
      throw Error('第 '+(i+1)+' 行可能是汇总行，请单独选择明细来源，避免重复计算。')
    const amount=row[field]
    if(typeof amount!=='number'||!Number.isFinite(amount))throw Error('第 '+(i+1)+' 行数值缺失或不是数字，请先核实。')
    const cents=Math.round(amount*100)
    absolute+=Math.abs(cents)
    if(!Number.isSafeInteger(absolute)||Math.abs(cents/100-amount)>1e-9)throw Error('仅支持安全范围内最多两位小数。')
    if(difference&&!cents)continue
    selected.push(i)
    total+=cents
    if(action==='daily')groups.set(when,(groups.get(when)??0)+cents)
  }
  const daily=[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([date,n])=>[date,n/100])
  const count=selected.length
  const message=scopeLabel(scope)+'。全表 '+(values.length-1)+' 行（含隐藏行），匹配 '+count+' 行'+
    (count?'，合计 '+total/100+'，源行 '+(selected[0]+1)+' 至 '+(selected[count-1]+1)+'。':'，无可汇总记录。')
  return {scope,total:total/100,count,selected,message,daily}
}
export function queryCsv(source:Data,result:ReturnType<typeof queryTable>){
  const quote=(v:Scalar)=>{
    const value=String(v??'')
    const safe=typeof v==='string'&&/^[\x00-\x20]*[=+\-@]/.test(value)?"'"+value:value
    return '"'+safe.replaceAll('"','""')+'"'
  }
  if(!result.count)throw Error('没有符合条件的明细，未导出。')
  return [[...source.values[0],'来源工作表','原始行号'],...result.selected.map(i=>[...source.values[i],source.sheet,i+1])]
    .map(row=>row.map(quote).join(',')).join('\r\n')
}
