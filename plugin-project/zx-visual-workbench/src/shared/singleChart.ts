import { queryBlock } from './datasetQuery'
import { isRecord } from './schema'
import { setStudioBlocks } from './studioComposition'
import type { Block, DataSource, TransformOp, WorkbenchDoc } from './types'

export const chartKinds = ['bar','horizontal','donut','line'] as const
export type ChartKind = typeof chartKinds[number]
const aggregates = ['sum','countDistinct','avg','max','min','count'] as const
const terms = {sum:'合计',countDistinct:'去重计数',avg:'平均值',max:'最大值',min:'最小值',count:'计数'}
const number = (n: number) => n.toLocaleString('zh-CN',{maximumFractionDigits:2})

export function describeChart(doc:WorkbenchDoc, block:Block, focus:unknown='compare') {
  const q = queryBlock(doc,block)
  const { category, time, value } = q.mapping
  const dimension = category ?? time
  const agg = q.snapshot.transforms.find(step=>step.op==='aggregate')
  const filters = q.snapshot.transforms.flatMap(step=>step.op==='filter' ? [step.field + ' = ' + step.equals] : [])
  const metric = agg ? agg.valueField + ' ' + terms[agg.fn] : value
  const method = [...filters,dimension && '按' + dimension + '分组',metric].filter(Boolean).join(' · ')
  const rows = dimension && value && !value.includes(',') ? q.rows.map(row=>({
    label:String(row[dimension] ?? ''), value:row[value] == null || String(row[value]).trim()==='' ? NaN : Number(row[value]),
  })) : []
  if (q.status!=='ok' || !rows.length || rows.some(r=>!Number.isFinite(r.value))) return {method,summary:'',q}
  const sorted = [...rows].sort((a,b)=>b.value-a.value)
  const high = sorted[0]!
  const low = sorted.at(-1)!
  const top = sorted.filter(item=>item.value===high.value)
  const total = rows.reduce((s,r)=>s+r.value,0)
  const people = agg?.fn==='countDistinct' && /工号|员工编号|员工ID|人员编号|员工号|employee.?id/iu.test(agg.valueField)
  const unit = people ? ' 人' : ''
  const canAdd = agg?.fn==='sum' || agg?.fn==='count' || (people && new Set(q.details.map(row=>String(row[agg.valueField]))).size===total)
  const overall = canAdd ? '，合计 ' + number(total) + unit : ''
  const lead = top.slice(0,3).map(item=>item.label).join('、') + (top.length>3 ? '等 '+top.length+' 项' : '')
  const percentage = canAdd && top.length===1 && total>0 && low.value>=0 && rows.length>1
    ? '，占 ' + (high.value/total*100).toFixed(1) + '%' : ''
  const spread = low.value!==high.value && rows.length>1 ? '最高与最低相差 ' + number(high.value-low.value) + unit + '。' : ''
  const bottom = sorted.filter(item=>item.value===low.value)
  const minimum = bottom.slice(0,3).map(item=>item.label).join('、')+
    (bottom.length>3 ? '等 '+bottom.length+' 项' : '')+(bottom.length>1 ? '并列' : '')+'最低，为 '+number(low.value)+unit+'。'
  const maximum = lead + (top.length>1 ? '并列' : '') + '最高，为 ' + number(high.value) + unit + percentage + '。'
  const first=rows[0]!, last=rows.at(-1)!
  const delta=last.value-first.value
  const change = first.label+'为 '+number(first.value)+unit+'，'+last.label+'为 '+number(last.value)+unit+'，'+
    (delta===0?'两端持平':(delta>0?'增加 ':'减少 ')+number(Math.abs(delta))+unit)+'。'
  const grouped = '共 ' + rows.length + ' 组' + overall + '。'
  const summary = rows.length===1 ? first.label+(canAdd?'合计 ':'为 ')+number(first.value)+unit+'。'
    : focus==='trend' && block.componentId==='chart.line' ? change + maximum
    : grouped + (focus==='minimum' ? minimum+maximum : maximum+(spread ? minimum : '')) + spread
  return {method,summary,q}
}

export function chartEncoding(kind:ChartKind) {
  return kind==='donut' ? {componentId:'chart.pie',props:{mode:'donut',showPercent:true}}
    : kind==='line' ? {componentId:'chart.line',props:{showValues:true}}
    : {componentId:'chart.bar',props:{orientation:kind==='horizontal'?'horizontal':'vertical',barRadius:3,
        maxBarWidth:kind==='horizontal'?16:34,colorMode:'accent',showLegend:false,showValues:true}}
}

export function makeSingleChart(doc:WorkbenchDoc, source:DataSource, request:string, raw:unknown, versionOf:(id:string)=>string|undefined) {
  if (!isRecord(raw)) throw new Error('没有获得可用的制图方案，请补充分类和指标。')
  if (typeof raw.question==='string' && raw.question.trim()) throw new Error(raw.question.slice(0,200))
  const slot = doc.studio?.slots[0]
  if (!slot || doc.studio?.kind!=='chart') throw new Error('当前页面无法创建单图。')
  const kind = chartKinds.find(id=>id===raw.kind)
  const fields = source.fields ?? Object.keys(source.rows[0] ?? {})
  const category = fields.find(key=>key===raw.category)
  let value = fields.find(key=>key===raw.value)
  let fn = aggregates.find(item=>item===raw.aggregate)
  if (!kind || !category || !value || (!fn && raw.aggregate!=='none')) throw new Error('请指定表中存在的分类字段、指标和汇总方式。')
  const transforms:TransformOp[]=[]
  const id = fields.find(key=>/^(员工编号|工号|员工号|人员编号|员工ID|employee.?id)$/iu.test(key))
  const status = fields.find(key=>/^(任职状态|在职状态|员工状态|雇佣状态|人员状态)$/u.test(key))
  const headcount = /人数|人头|员工数|多少人|多少名|多少位|headcount/iu.test(request) && !/人次|比例|人均|平均|占比率|编制缺口/u.test(request)
  if (headcount && id) { value=id; fn='countDistinct' }
  if (headcount && !id && fn==='countDistinct' && value===category) throw new Error('需要员工唯一编号，才能准确去重。')
  if (category===value && fn!=='count') throw new Error('分类和指标相同，请重新选择字段。')
  const condition = (field:string, equals:string)=>{
    if (!fields.includes(field) || !source.rows.some(row=>String(row[field])===equals)) throw new Error('找不到筛选条件「'+field+' = '+equals+'」，请核对表格。')
    transforms.push({op:'filter',field,equals})
  }
  const activeOnly = headcount && /在职/u.test(request) && !/离职|各状态/u.test(request)
  if (activeOnly && status) condition(status,'在职')
  if (raw.filterField && !(activeOnly && raw.filterField===status)) {
    if (typeof raw.filterField!=='string' || typeof raw.filterValue!=='string' || !raw.filterValue) throw new Error('请确认筛选条件。')
    condition(raw.filterField,raw.filterValue)
  }
  if (activeOnly && !status && !/在职/.test(value) && !/在职/.test(source.name) && !source.dataset?.metrics?.some(m=>m.label.includes('在职'))) {
    throw new Error('没有找到任职状态。请提供在职标记，或确认这张表全为在职人员后按员工人数制图。')
  }
  const matched = source.rows.filter(row=>transforms.every(step=>step.op!=='filter' || String(row[step.field])===step.equals))
  if (!matched.length) throw new Error('筛选后没有记录，请核对范围。')
  if (matched.some(row=>row[category]==null || String(row[category]).trim()==='' ||
    (fn!=='count' && (row[value!]==null || !String(row[value!]).trim())))) throw new Error('分类或指标存在空值，请先核对数据。')
  if (fn!=='count' && fn!=='countDistinct' && matched.some(row=>!Number.isFinite(Number(row[value!])))) throw new Error('指标包含非数值，无法按当前方式汇总。')
  if (!fn && new Set(matched.map(row=>String(row[category]))).size!==matched.length) throw new Error('同一分类有多条记录，请指定汇总方式。')
  const metric = fn ? '__studio_metric' : value
  if (fn) transforms.push({op:'aggregate',groupField:category,valueField:value,as:metric,fn})
  if (raw.order==='desc'||raw.order==='asc') transforms.push({op:'sort',field:kind==='line'?category:metric,order:raw.order})
  const {componentId,props}=chartEncoding(kind)
  const componentVersion=versionOf(componentId)
  if (!componentVersion) throw new Error('当前组件未安装。')
  const before=doc.pages[0]?.blocks[0]
  const title=typeof raw.title==='string' && raw.title.trim() ? raw.title.trim().slice(0,80) : category+' · '+value
  const block:Block={id:before?.id ?? 'block-'+crypto.randomUUID(),title,componentId,studioSlot:slot.id,
    x:slot.x,y:slot.y,width:slot.width,height:slot.height,w:8,h:8,props,
    style:before?.style ?? {accent:'#28856a',palette:['#28856a','#71b89d','#185943','#a6cda5','#518f7e','#b0d6c8']},
    binding:{sourceId:source.id,mapping:{category,value:metric},transforms,
      ...(source.dataset ? {datasetId:source.dataset.datasetId,version:source.dataset.version} : {})}}
  const next = setStudioBlocks({...doc,name:title,dataSources:[source],dependencies:{...doc.dependencies,[componentId]:componentVersion},
    studio:{...doc.studio,views:[]}},[block])
  const {q,summary,method}=describeChart(next,block,raw.focus)
  if (!summary || q.status!=='ok') throw new Error(q.diagnostics.join('，') || '当前口径没有有效结果。')
  if (kind==='donut' && (q.rows.some(row=>Number(row[metric])<0) || !q.rows.some(row=>Number(row[metric])>0))) throw new Error('环形图需要非负数且合计大于零。')
  const note = '展示'+title+'。'+method+'。用于比较各组差异。'
  next.studio!.assistantNote = typeof raw.description==='string' && raw.description.trim() ? raw.description.trim().slice(0,400) : note
  return {doc:next,block,message:'**'+title+'**\n\n'+summary+'\n\n统计口径：'+method+'。'+(source.classification==='sample'?'使用的是示例数据。':'')+'图表已在右侧生成，尚未保存。'}
}
