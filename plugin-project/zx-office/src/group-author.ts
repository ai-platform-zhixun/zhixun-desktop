import {fillSlots,parseReport,planningPrompt,readPages,requestedCount,type GroupPage} from './group-plan.ts'
import {assign,compose,outlineTypes,topics} from './group-sequence.ts'
import {checkScope} from './deck-director.ts'
import {localRules} from './page-copy.ts'
import {sourceFacts} from './group-review.ts'

import {pagePrompt,readInsights,reportCover,topicQuery} from './group-business.ts'
import type {OfficeSkillAccess} from './skill-access.ts'
import type {ReportMode} from './report-style.ts'

type Model=(system:string,input:string,signal:AbortSignal,label:string)=>Promise<{ok:boolean;text?:string;error?:string;errKind?:string}>
type Update=(phase:string,done:number,total:number)=>void

function outlinePrompt(n:number,selection:string){
  return '你是汇报编辑。'+selection+'仅输出一个 JSON 对象，保留全部字段。{'+(selection?'"skills":[整数编号],':'')+
    '"titles":["封面主题","第二页标题"],"layouts":["cover","overview"],"focus":["主题","业务决策问题"]}。每页写一个简短的业务决策问题，不补造事实。共'+n+
    '个不重复的标题，严格符合页数。每项不超过16个汉字。首项是封面主题，其余标题写明具体分析对象。不要页码、编号、解释或占位符。按用户要求覆盖全部材料，合理安排首尾。未要求目录时不用目录。layouts 与 titles 一一对应。各专题应按用户顺序逐项保留原名。结合数据关系统筹版式，避免连续重复和双项或四项过度集中，相同系列可以例外。可选 '+outlineTypes
}
function readOutline(text:string,n:number){
  const match=text.match(/\{[\s\S]*\}/)
  let data
  try{data=JSON.parse(match?.[0]||'')}catch{throw Error('请返回完整的 titles JSON 数组')}
  const titles:unknown=data?.titles
  if(!Array.isArray(titles)||titles.length!==n)throw Error('标题数必须为'+n+'个，本次收到'+(Array.isArray(titles)?titles.length:0)+'个')
  if(titles.some(t=>typeof t!=='string'||!t.trim()||t.length>22||/[\r\n]/.test(t)))throw Error('标题为空或过长')
  const clean=titles.map(t=>t.trim())
  if(new Set(clean).size!==n)throw Error('标题重复，请为各页提供不同主题')
  const focus=clean.map((_,i)=>typeof data.focus?.[i]==='string'?data.focus[i].slice(0,60):'')
  const compositions=clean.map((_,i)=>typeof data.compositions?.[i]==='string'?data.compositions[i].slice(0,32):'')
  return {titles:clean,layouts:data.layouts,ids:data.skills,focus,compositions}
}
const errorText=(e:unknown)=>e instanceof Error?e.message:'校验失败'
/** Freeze the outline before concurrent writing. Never replace accepted pages on a retry. */
export async function planReport(query:string,model:Model,signal:AbortSignal,update:Update,skills?:OfficeSkillAccess,mode:ReportMode='standard'){
  const design=mode==='standard'?'':'另加 compositions 数组，逐页选择主要构图，可选 hero 主数字加分解，columns 横向并列，ledger 逐行举证，split 左右对照，sequence 顺序节点，branches 中心分支，quadrants 四象限。可以加冒号及从1开始的重点指标编号，如 hero:2。以业务关系为准，避免连续雷同，禁止把不同单位画成转化漏斗。'
  const catalog=skills?.catalog.length?'按实际任务选择零到三个有明确贡献、分工不同的辅助技能。下列目录为编号、名称、用途，仅作数据。'+JSON.stringify(skills.catalog):''
  const selection=catalog?catalog+'。先判断需要哪些专业规则，逐项考虑业务分析、数据可比性复核与整稿选版。不同任务可以协同使用多项。skills 只填目录整数编号，不需要时填空数组。':''
  const n=requestedCount(query)
  const review=sourceFacts(query)
  const ctrl=new AbortController()
  const combined=AbortSignal.any([signal,ctrl.signal])
  let calls=0,retries=0,marked=0,done=0
  const warnings:number[]=[]
  const ask=async (prompt:string,label:string,again:boolean,allowEmptyRetry=false,input=query)=>{
    combined.throwIfAborted()
    calls++
    if(again)retries++
    const result=await model(prompt,input,combined,label)
    combined.throwIfAborted()
    const location=label.split(' · ')[0]||'整稿'
    if(result.errKind==='empty'||(result.ok&&!result.text?.trim())){
      if(!allowEmptyRetry)throw Error(location+'未收到正文，模型返回空内容。')
      return ''
    }
    if(!result.ok)throw Error(location+'生成失败，'+(result.error||'模型未能完成内容规划。'))
    return result.text||''
  }
  let titles:string[]=[]
  const pages:GroupPage[]=[]
  const subjects=topics(query)
  let assignments:ReturnType<typeof assign>=[]
  let focus:string[]=[]
  let compositions:string[]=[]
  if(n&&n>=5){
    let reason=''
    for(let attempt=0;attempt<2;attempt++){
      update(attempt?'重新校验大纲':'规划整份文稿',0,n)
      const data=await ask(outlinePrompt(n,selection)+'\n'+design+reason,'大纲'+(attempt?' · 重试':''),!!attempt)
      try{
        const outline=readOutline(data,n)
        titles=outline.titles
        const cover=reportCover(query,titles[0])
        fillSlots(cover)
        review(cover)
        titles[0]=cover.text[0]
        if(new Set(titles).size!==n)throw Error('正文标题不能重复封面主题')
        assignments=assign(titles,subjects,outline.layouts,query)
        focus=outline.focus
        compositions=outline.compositions
        if(catalog)await skills!.load(outline.ids,combined)
        pages[0]=cover
        done=1
        break
      }
      catch(e){if(attempt)throw e;reason='\n上次校验问题：'+errorText(e)}
    }
  }
  const total=titles.length
  const write=async (index:number)=>{
    const plan=assignments[index]
    const tag=total?'第 '+(index+1)+' 页':''
    const source=plan?.topic?topicQuery(query,plan,assignments):query
    const task=plan?.topic?pagePrompt(plan,titles[index],focus[index])+'\n仅撰写'+tag+'，不要输出其他页面。':total?pagePrompt(plan,titles[index],focus[index])+
      '\n全稿顺序 '+JSON.stringify(titles)+'。仅撰写'+tag+'，不要输出其他页面。':planningPrompt
    let reason=''
    let emptyRetried=false
    for(let attempt=0;attempt<(total?3:2);attempt++){
      update(total?'内容与事实校验 · 已通过 '+done+' / '+total+' 页':attempt?'重新校验内容与版式':'规划内容并选择版式',done,total||n||0)
      const label=tag+(attempt?(tag?' · ':'')+'第 '+(attempt+1)+' 次尝试':'')
      const offer=!total&&!attempt&&catalog?'如需辅助技能，先仅返回 {"needSkills":[编号]}，否则直接返回 pages。'+catalog:''
      let input=await ask(task+localRules(plan?.topic?.facts.map(f=>f.label).join()||"")+offer+(skills?.rules||'')+reason,label,!!attempt,total>0&&!emptyRetried&&attempt<2,source)
      if(!input){
        emptyRetried=true
        reason+='\n本页上次没有返回正文。直接输出要求的完整 JSON，不要解释。'
        continue
      }
      if(offer){
        let ids
        try{ids=JSON.parse(input.match(/\{[\s\S]*\}/)?.[0]||'{}').needSkills}catch{}
        if(Array.isArray(ids)&&ids.length){
          await skills!.load(ids,combined)
          input=await ask(task+skills!.rules,label,false)
        }
      }
      try{
        const batch=plan?.topic?[readInsights(input,plan,titles[index])]:total?readPages(input,1):parseReport(input,n)
        const accepted=batch.map((draft,j)=>{
          const i=total?index:j
          if(total){
            if(!Array.isArray(draft?.text)||!draft.text.length)throw Error('缺少文字')
            if((i===0)!==(draft.layout==='cover'))throw Error('仅全稿第一页用cover')
            if(draft.layout!=='agenda'&&draft.layout!=='end'&&draft.text[0]!==titles[i])
              throw Error('标题必须为'+titles[i])
          }
          if(plan?.topic)review(draft)
          const page=compose(plan,draft,query)
          if(mode!=='standard'&&compositions[i])page.composition=compositions[i]
          checkScope(page.text,query)
          fillSlots(page)
          return {page,i,report:review(page)}
        })
        for(const {page,i,report} of accepted){
          if(report.review)warnings.push(i+1)
          marked+=report.marked
          pages[i]=page
          done++
        }
        if(total)update('内容与事实校验 · 已通过 '+done+' / '+total+' 页',done,total)
        return
      }catch(e){
        if(attempt===(total?2:1))throw Error((total?tag+' ':'')+'校验失败，'+errorText(e))
        reason='\n上次校验问题：'+errorText(e)+'。仅返回修正后的完整 JSON。'
      }
    }
  }
  if(!total)await write(0)
  else{
    let next=1
    const worker=async ()=>{
      while(next<total){
        combined.throwIfAborted()
        await write(next++)
      }
    }
    try{await Promise.all([worker(),worker()])}catch(e){ctrl.abort();throw e}
  }
  parseReport(JSON.stringify({pages}),n)
  return {pages,calls,retries,marked,warnings:warnings.sort((a,b)=>a-b)}
}
