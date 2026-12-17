import {fillSlots,parseReport,planningPrompt,readPages,requestedCount,type GroupPage} from './group-plan.ts'
import {assign,briefFor,compose,outlineTypes,topics} from './group-sequence.ts'
import {sourceFacts} from './group-review.ts'

type Model=(system:string,input:string,signal:AbortSignal,label:string)=>Promise<{ok:boolean;text?:string;error?:string}>
type Update=(phase:string,done:number,total:number)=>void

function outlinePrompt(n:number){
  return '你是汇报编辑。仅输出一个 JSON 对象 {"titles":["封面主题","第二页标题"],"layouts":["cover","overview"]}。共'+n+
    '个不重复的标题，严格符合页数。每项不超过16个汉字。首项是封面主题，其余标题写明具体分析对象。不要页码、编号、解释或占位符。按用户要求覆盖全部材料，合理安排首尾。未要求目录时不用目录。layouts 与 titles 一一对应。各专题应按用户顺序逐项保留原名。结合数据关系统筹版式，避免连续重复和双项或四项过度集中，相同系列可以例外。可选 '+outlineTypes
}
function readOutline(text:string,n:number):{titles:string[],layouts:unknown}{
  const match=text.match(/\{[\s\S]*\}/)
  let titles:unknown
  try{titles=JSON.parse(match?.[0]||'').titles}catch{throw Error('请返回完整的 titles JSON 数组')}
  if(!Array.isArray(titles)||titles.length!==n)throw Error('标题数必须为'+n+'个，本次收到'+(Array.isArray(titles)?titles.length:0)+'个')
  if(titles.some(t=>typeof t!=='string'||!t.trim()||t.length>22||/[\r\n]/.test(t)))throw Error('标题为空或过长')
  const clean=titles.map(t=>t.trim())
  if(new Set(clean).size!==n)throw Error('标题重复，请为各页提供不同主题')
  return {titles:clean,layouts:JSON.parse(match![0]).layouts}
}
const errorText=(e:unknown)=>e instanceof Error?e.message:'校验失败'
const batchRules=planningPrompt.split('\n').filter(line=>!line.startsWith('遵守用户总页数')).join('\n')+
  '\n先判断听众需要做的决定。概览直接讲本次要解决的业务问题，不讲制稿规则。风险页指出证据缺口和验证办法，行动页写具体对象与可观察的结果。区分已确认和拟议事项。'+
  '未给出关联明细，只能提问能否关联，不能断言记录缺失或尚未贯通。不要每页都讲台账和核对口径。按主题提出不同业务决策，如备货、到场服务、顾客跟进、履约安排，建议必须可验证。不要编造实际执行情况。'

/** Freeze the outline before concurrent writing. Never replace accepted pages on a retry. */
export async function planReport(query:string,model:Model,signal:AbortSignal,update:Update){
  const n=requestedCount(query)
  const review=sourceFacts(query)
  const ctrl=new AbortController()
  const combined=AbortSignal.any([signal,ctrl.signal])
  let calls=0,retries=0,marked=0,done=0
  const warnings:number[]=[]
  const ask=async (prompt:string,label:string,again:boolean)=>{
    combined.throwIfAborted()
    calls++
    if(again)retries++
    const result=await model(prompt,query,combined,label)
    combined.throwIfAborted()
    if(!result.ok)throw Error(result.error||'模型未能完成内容规划。')
    return result.text||''
  }
  let titles:string[]=[]
  const subjects=topics(query)
  let assignments:ReturnType<typeof assign>=[]
  if(n&&n>=9){
    let reason=''
    for(let attempt=0;attempt<2;attempt++){
      update(attempt?'重新校验大纲':'规划整份文稿',0,n)
      const data=await ask(outlinePrompt(n)+reason,'大纲'+(attempt?' · 重试':''),!!attempt)
      try{
        const outline=readOutline(data,n)
        titles=outline.titles
        assignments=assign(titles,subjects,outline.layouts,query)
        break
      }
      catch(e){if(attempt)throw e;reason='\n上次校验问题：'+errorText(e)}
    }
  }
  const total=titles.length
  const pages:GroupPage[]=[]
  const write=async (indices:number[])=>{
    let pending=indices,reason=''
    for(let attempt=0;attempt<3;attempt++){
      const phase=total?'内容与事实校验 · 已通过 '+done+' / '+total+' 页':attempt?'重新校验内容与版式':'规划内容并选择版式'
      update(phase,done,total||n||0)
      const tag=total?'第 '+pending.map(i=>i+1).join('、')+' 页':''
      const label=tag+(attempt?(tag?' · ':'')+'第 '+(attempt+1)+' 次尝试':'')
      const instructions=total?batchRules+'\n全稿标题按页序为 '+JSON.stringify(titles)+
        '\n本次仅生成'+tag+'，严格返回 '+pending.length+' 个 pages 对象，按指定次序，不生成其他页。'+
        '仅全稿第1页用cover，其他页禁止封面，未要求目录时不用agenda。按标题选择合适版式。除agenda和end，text第一项使用对应标题。标题为 '+
        JSON.stringify(pending.map(i=>titles[i]))+
        '\n本批版式规划：'+pending.map(i=>briefFor(assignments[i],titles[i])).join('；')+
        (pending.some(i=>assignments[i].topic)?'\n专页只返回 {"layout":"note","text":["对应标题","核心发现","每个指标一个关注短语","核查依据","具体建议"]}。每个指标单独一项，顺序同原文。数字单位由本地自动排版，专页除标题外不写任何数字。核心发现不超过24字，关注短语每段不超过8字，只有本批明确要求两段的专题使用竖线分隔，核查依据不超过10字，建议不超过16字。核心发现指出该业务最需要回答的问题，结合指标关系描述，不评价高低。关注点须说明具体检查对象，核查依据写原始单据或记录类型，建议给出可执行的业务动作。避免泛写加强管理、持续关注、核对数据。勿复述字段名或推断原因。其他页按通用规则。':''):planningPrompt
      const input=await ask(instructions+reason,label,!!attempt)
      try{
        const batch=total?readPages(input,pending.length):parseReport(input,n)
        const failed:number[]=[],errors:string[]=[]
        batch.forEach((page,j)=>{
          const i=total?pending[j]:j
          try{
            if(total){
              if(!Array.isArray(page?.text)||!page.text.length)throw Error('缺少文字')
              if((i===0)!==(page.layout==='cover'))throw Error('仅全稿第一页用cover')
              if(page.layout!=='agenda'&&page.layout!=='end'&&page.text[0]!==titles[i])
                throw Error('标题必须为'+titles[i])
            }
            if(assignments[i]?.topic){
              const notes=page.text.slice(1)
              if(notes.some(s=>typeof s!=='string'||/[0-9０-９]/.test(s)))throw Error('专页解读只写业务含义，不重复或推算数字')
              if(new Set(notes.map(s=>s.trim())).size!==notes.length)throw Error('各指标须写不同的关注点')
              review(page)
            }
            page=compose(assignments[i],page)
            fillSlots(page)
            const report=review(page)
            if(report.review)warnings.push(i+1)
            marked+=report.marked
            pages[i]=page
            done++
          }catch(e){failed.push(i);errors.push('第'+(i+1)+'页'+errorText(e))}
        })
        if(!failed.length){
          if(total)update('内容与事实校验 · 已通过 '+done+' / '+total+' 页',done,total)
          return
        }
        if(total)pending=failed
        else{done=0;marked=0;warnings.length=0;pages.length=0}
        throw Error(errors.join('；'))
      }catch(e){
        if(attempt===(total?2:1))throw Error((total?tag+' ':'')+'校验失败，'+errorText(e))
        reason='\n上次校验问题：'+errorText(e)+'。本次仅返回指定范围的完整 JSON，严格核对原文。'
      }
    }
  }
  if(!total)await write([])
  else{
    let next=0
    const worker=async ()=>{
      while(next<total){
        const start=next
        next+=6
        await write(Array.from({length:Math.min(6,total-start)},(_,j)=>start+j))
      }
    }
    try{await Promise.all([worker(),worker()])}catch(e){ctrl.abort();throw e}
  }
  parseReport(JSON.stringify({pages}),n)
  return {pages,calls,retries,marked,warnings:warnings.sort((a,b)=>a-b)}
}
