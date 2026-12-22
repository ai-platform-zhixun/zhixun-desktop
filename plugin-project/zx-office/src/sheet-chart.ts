import {resultTable,type Scalar} from './sheet-sources.ts'

type Selection={sheet:string;range:string;values:Scalar[][];top:number;left:number}
function column(n:number):string{
  return (n>=26?column(Math.floor(n/26)-1):'')+String.fromCharCode(65+n%26)
}
function numeric(value:Scalar){
  if(typeof value!=='number'||!Number.isFinite(value))throw Error('数值缺失或格式异常，请核对选区。')
  return value
}
function chartType(text:string){
  if(/组合|柱形和折线/.test(text))return 'combo'
  if(/雷达/.test(text))return 'radar'
  if(/散点/.test(text))return 'scatter'
  if(/环形/.test(text))return 'doughnut'
  if(/饼|占比/.test(text))return 'pie'
  if(/面积/.test(text))return 'area'
  if(/折线|趋势/.test(text))return 'line'
  if(/横向|条形|排名/.test(text))return 'bar'
  return 'column'
}
function output(name:string,headers:string[],expected:Scalar[][],chart:ReturnType<typeof chartType>,title:string,message:string){
  if(!expected.length||expected.length>999||(expected.length+1)*headers.length>2000)
    throw Error('请选择有效明细，图表数据区最多 2000 格。')
  const table=resultTable(name,headers,expected)
  const columns=headers.map((_,i)=>column(i))
  const zxStyle=chart==='pie'||chart==='doughnut'?{dataLabels:'percent'}:
    chart==='combo'?{secondaryYAxis:{majorGridlines:false,hidden:false,reversed:false,position:'r',min:0,numFmt:'0%'}}:
    chart==='scatter'?{axisTitles:{category:headers[0],value:headers[1]}}:
    chart==='radar'?{valueAxis:{min:0,max:100}}:
    chart==='bar'?{yAxis:{majorGridlines:false,hidden:false,reversed:true,position:'l'}}:{}
  const visual={title,chartType:chart,dataRange:'A1:'+columns.at(-1)+(expected.length+1),
    anchorCell:column(headers.length+1)+'2',columns,zxStyle}
  return {table,visual,expected,message}
}
export function dailyPlan(metric:string,daily:Scalar[][],message:string){
  return output('按日趋势',['日期',metric],daily,'line',metric+'按日趋势',message+'按日汇总为本次快照，仅含有记录的日期。')
}
export function chartPlan(text:string,source:Selection){
  const {sheet,range,top,left,values}=source
  const headers=values[0]?.map(v=>String(v??'').trim())??[]
  if(/瀑布|漏斗|箱[线型]|甘特|树状|旭日|气泡|地图|直方|堆积|3D/i.test(text))
    throw Error('当前智能制图不支持指定的图形，请改用基础图表。')
  const chart=chartType(text),combo=chart==='combo',scatter=chart==='scatter',radar=chart==='radar'
  const parts=chart==='pie'||chart==='doughnut'
  const finished=/(?:已)?完成的?订单|已完成/.test(text)
  if(headers.length!==(combo||radar||finished?3:2)||!headers.every(Boolean)||new Set(headers).size!==headers.length)
    throw Error('请选中单行表头和所需数据列，列名须完整且唯一。')
  const status=headers.findIndex(h=>h.includes('状态'))
  const key=finished?headers.findIndex(h=>text.includes('按'+h)):0
  if(finished&&(status<0||key<0||key===status||chart!=='column'))throw Error('请明确选择分组、状态、金额三列并指定分组。')
  const metric=finished?3-key-status:1
  const ref=(c:number)=>"'"+sheet.replaceAll("'","''")+"'!"+column(c+left)
  const span=(c:number)=>ref(c)+(top+2)+':'+column(c+left)+(top+values.length)
  const detail=values.slice(1).map((r,i)=>({r,line:top+i+2,label:String(r[key]??'')}))
    .filter(({label})=>!/^(?:合计|总计|小计|总额|总预算|总和|total)$/i.test(label.trim()))
  const origin=sheet+' '+range+'。'+(detail.length<values.length-1?'已排除合计行。':'')
  if(finished){
    if(!/金额|销.*额|成交额/.test(headers[metric]))throw Error('请明确订单金额列。')
    const sums=new Map<string,number>(),states=new Set<string>()
    for(const {label,r} of detail){
      const state=String(r[status])
      if(!/^(已)?完成$/.test(state))continue
      if(!label.trim()||/[?*~<>＝=]/.test(label))throw Error('请核对分组名称。')
      states.add(state)
      sums.set(label,(sums.get(label)??0)+numeric(r[metric]))
    }
    const group=headers[key]
    const plan=output(group+'汇总',[group,'成交额'],[...sums],chart,group+'成交额',origin+'仅统计已完成订单，按'+group+'汇总。新增分组或行请重新制图。')
    plan.expected.forEach((_,i)=>{
      const formulas=[...states].map(state=>'SUMIFS('+span(metric)+','+span(key)+',A'+(i+2)+','+span(status)+',"'+state+'")')
      plan.table.matrix[i+1][1]={f:'='+formulas.join('+')}
    })
    return plan
  }
  let rows=detail
  let note=''
  if(scatter){
    rows=rows.filter(({r})=>[r[0],r[1]].every(v=>v!=null&&v!==''))
    note='排除 '+(detail.length-rows.length)+' 对缺失值。相关性不能说明因果。'
  }else if(rows.some(({label})=>!label.trim())||new Set(rows.map(d=>d.label.trim())).size!==rows.length)
    throw Error('分类为空或重复，请先按分类汇总。')
  if(parts||radar){
    const units=new Set(rows.flatMap(({label})=>[...(label.match(/[（(]([^）)]+)[）)]$/)?.slice(1)??[])]))
    if(units.size>1)throw Error('分类单位不一致，请先统一尺度。')
  }
  if(radar){
    if(rows.length<3||rows.some(({r,label})=>/天|小时|元|分钟|公斤|万元|次数/.test(label)||
      [r[1],r[2]].some(v=>numeric(v)<0||numeric(v)>100)))throw Error('雷达图需要至少三个同单位百分制维度，请先统一尺度。')
    note='按百分制比较。'
  }
  if(parts){
    if(rows.some(({r})=>numeric(r[1])<0))throw Error('含负数，不能直接计算占比。')
    if(!rows.some(({r})=>numeric(r[1])>0))throw Error('分母为零，请核对正数。')
    if(rows.length>10)throw Error('分类过多，请先汇总或选条形图。')
  }
  if(/排名|从高到低|降序/.test(text))rows.sort((a,b)=>numeric(b.r[1])-numeric(a.r[1]))
  if(!/排名|从高到低|降序/.test(text)&&/月份|月度|季度|月新增/.test(headers[0]+text)){
    const month=(label:string)=>Number(/^(\d{1,2})月$/.exec(label)?.[1])
    const known=rows.map(r=>month(r.label))
    if(!known.every(m=>m>=1&&m<=12)||new Set(known).size!==known.length)throw Error('需要同一年度、不重复的月份，如 1月。')
    rows.sort((a,b)=>month(a.label)-month(b.label))
    if(chart==='line'&&rows.length){
      rows=rows.filter(({r})=>r[1]!=null&&r[1]!=='')
      const quarter=/([一二三四])季度/.exec(text)
      const first=quarter?'一二三四'.indexOf(quarter[1])*3+1:Math.min(...known)
      const last=quarter?first+2:Math.max(...known)
      if(known.some(m=>m<first||m>last))throw Error('选区包含其他季度，请缩小范围。')
      const missing=[]
      for(let i=first;i<=last;i++)if(!rows.some(r=>month(r.label)===i))missing.push(i+'月')
      if(missing.length)note='缺'+missing.join('、')+'，仅展示已知月份。'
    }
  }
  const cumulative=/累计/.test(text)&&!headers[1].includes('累计')
  if(cumulative&&chart!=='area')throw Error('累计请用面积图并选中各期新增数。')
  if(combo&&(!/目标/.test(headers[2])||rows.some(({r})=>numeric(r[2])<=0)))throw Error('末列应为正数目标，无法计算完成率。')
  const names=[...headers]
  if(combo)names[2]='完成率'
  if(cumulative)names[1]='累计'+(headers[1].replace('新增','')||text.match(/累计([^，。]{1,8})/)?.[1]||'数')
  let sum=0,goal=0
  const expected=rows.map(({r,label})=>{
    const n=numeric(r[1])
    sum+=n
    if(combo)goal+=numeric(r[2])
    const values:Scalar[]=[scatter?numeric(r[0]):label,cumulative?sum:n]
    if(combo||radar)values.push(combo?n/numeric(r[2]):numeric(r[2]))
    return values
  })
  if(combo&&goal)note='总完成率 '+Number((sum/goal*100).toFixed(2))+'%。'
  const title=names.slice(1).join('与')+(parts?'占比':chart==='line'?'趋势 '+note:scatter?'与'+names[0]:'')
  const plan=output('制图数据',names,expected,chart,title,origin+note+'分类、排序及取数范围以本次为准。')
  rows.forEach(({line},i)=>{
    const cells=plan.table.matrix[i+1]
    if(scatter)cells[0]={f:'='+ref(0)+line}
    cells[1]={f:'='+(cumulative&&i?'B'+(i+1)+'+':'')+ref(1)+line}
    if(radar)cells[2]={f:'='+ref(2)+line}
    if(combo)cells[2]={f:'='+ref(1)+line+'/'+ref(2)+line,s:{n:{pattern:'0.0%'}}}
  })
  return plan
}
