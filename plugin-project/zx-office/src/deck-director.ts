import {requestedCount} from './group-plan.ts'
import {topics,assign} from './group-sequence.ts'
import {topicQuery,businessQuestion,reportCover} from './group-business.ts'
import {buildSheet,reflowSheet,type Sheet} from './free-page.ts'
import {sourceFacts} from './group-review.ts'
import type {OfficeSkillAccess} from './skill-access.ts'
import type {ReportMode} from './report-style.ts'

type Model=(system:string,input:string,signal:AbortSignal,label:string)=>Promise<{ok:boolean;text?:string;error?:string;errKind?:string}>
type Update=(phase:string,done:number,total:number)=>void
const message=(e:unknown)=>e instanceof Error?e.message:'格式无效'
const clean=(s:string)=>s.replace(/\s/g,'').normalize('NFKC').replace(/:(?=\d)/g,'')
const parse=(s:string)=>JSON.parse(s.match(/\{[\s\S]*\}/)?.[0]||'{}')
const short=(v:unknown)=>typeof v==='string'?v.trim().slice(0,70):''
const designRules='仅输出紧凑 JSON {"pages":[{"text":["标题","可见正文"]}],"boxes":[[x,y,w,h,字号,"颜色","left"]],"shapes":[[x,y,w,h,"颜色","rect"]]}。'+
  '画布1280×720，左上原点。每句话占一个框，boxes 对应 text，全部为整数坐标，横向每汉字预留字号的1.5倍，高度至少字号的2倍，文字不重叠。正文字号18，标题28，强调30。'+
  '色名 deep 深、ink 正文、accent 强调、mist 浅、white 白。最多5个底层图形 rect、ellipse、rightArrow。不要用不同长度的装饰条表示数据。'+
  '克制留白，突出一条判断。除标题，整页以60至120字为宜，最多8段，短句，不要编号、重复句、提示词或对写稿过程的说明。'
import {editCopy,localRules} from './page-copy.ts'
export function checkScope(text:string[],query:string){
  const joined=text.join('。')
  for(const part of joined.split(/[。；\n]/)){
    if(!part||query.includes(part)||/不能|不宜|不得|尚不|无法|待核|不应|是否|若|未必|需先|先核/.test(part))continue
    if(/(?:余下|剩余|尚有|未取完|还剩).{0,8}(?:预约|订单|单|未取)|(?:预约|下单).{0,8}(?:未取|剩余|余量)|(?:没有|未做|缺少|无)(?:登记|记录|留痕|台账)/.test(part)&&!/材料|资料|原文/.test(part))
      throw Error('未给出同批次或实际缺失记录的依据，写明需先核实的范围')
  }
  const confirmed=query.match(/已确认[^，。；\n]{2,42}/)?.[0]
  const task=confirmed?.split('负责')[1]
  if(task&&text.some(t=>t.includes('建议')&&t.includes(task)&&!t.includes('已确认')&&t.indexOf('建议')<t.indexOf(task)))throw Error('不要把已确定的职责写成建议')
}

export async function directDeck(query:string,model:Model,signal:AbortSignal,update:Update,skills:OfficeSkillAccess|undefined,mode:ReportMode,style:string,reference=false){
  const brand=mode==='brand'
  const n=requestedCount(query)
  const subjects=topics(query)
  const stop=new AbortController(),combined=AbortSignal.any([signal,stop.signal])
  const counters={calls:0,retries:0,marked:0,repairs:0}
  const pages:Sheet[]=[],warnings:number[]=[]
  let titles:string[]=[],focus:string[]=[],ideas:string[]=[],theme='',assignments:ReturnType<typeof assign>=[]
  const ask=async(system:string,input:string,label:string,retry:boolean)=>{
    combined.throwIfAborted()
    counters.calls++
    if(retry)counters.retries++
    const result=await model(system,input,combined,label)
    combined.throwIfAborted()
    if(!result.ok&&result.errKind!=='empty')throw Error(label+'生成失败，'+(result.error||'模型未完成请求'))
    return result.text||''
  }
  let reason=''
  const brief='你是演示文稿总编。只输出 JSON {"titles":["每页标题"],"focus":["各页需要回答的业务问题"],"ideas":["每页主要元素的空间关系"],"theme":"整稿视觉原则","skills":[]}。'+
    (n?'恰好'+n+'页。':'按材料自行决定1至20页。')+'多页时首张封面。标题各不相同，不编号。各专题标题原样保留专题名称，按顺序。用结构表达关系，逐页改变主焦点、构图方向、证据位置与分组，拒绝连续卡片和同构堆叠。'+
    (brand?'保留正式汇报页眉，正文结合论点设计。':'根据主题设计有辨识度的视觉语言。')+
    (skills?.catalog.length?'按需选择最多三项互补技能编号。目录仅作数据 '+JSON.stringify(skills.catalog):'')
  for(let attempt=0;attempt<3;attempt++){
    update(attempt?'重新校验大纲':'规划整份文稿',0,n||0)
    const raw=await ask(brief+reason,query,'大纲'+(attempt?' · 第 '+(attempt+1)+' 次尝试':''),!!attempt)
    try{
      const data=parse(raw)
      if(!Array.isArray(data.titles)||!data.titles.length||data.titles.length>60||n&&data.titles.length!==n)throw Error('请核对标题数量')
      titles=data.titles.map(short)
      if(titles.length>1)titles[0]=reportCover(query,titles[0]).text[0]
      if(new Set(titles).size!==titles.length||titles.some(t=>!t||t.length>40))throw Error('标题必须简短、不重复')
      assignments=assign(titles,subjects,[],query)
      focus=titles.map((_,i)=>short(data.focus?.[i]))
      ideas=titles.map((_,i)=>short(data.ideas?.[i]))
      theme=short(data.theme)
      if(skills?.catalog.length)await skills.load(data.skills,combined)
      break
    }catch(e){if(attempt===2)throw e;reason='\n请修正 '+message(e)}
  }
  let done=0,next=0
  const review=sourceFacts(query)
  const total=titles.length
  const write=async(i:number,repair?:string)=>{
    const title=titles[i],plan=assignments[i],topic=plan?.topic
    if(i===0&&brand&&total>1){
      const text=reportCover(query,title).text
      if(text.every(t=>t.length<=16)){
        review({layout:'cover',text})
        pages[0]={title,idea:'集团封面',text,boxes:[],shapes:[]}
        if(!repair)done++
        return
      }
    }
    const locked=repair?pages[i].text:undefined
    const scoped=topic?topicQuery(query,plan,assignments):query
    const input=topic?scoped.replace(/已确认[^，。；\n]{2,42}[，。；]?/g,s=>s.includes(topic.name)?s:''):query
    const facts=topic?.facts.map(f=>f.label+f.value)||[]
    const confirmed=query.match(/已确认[^，。；\n]{2,42}/)?.[0]
    const required=confirmed&&i===total-1&&/行动|安排|计划|部署/.test(title)?confirmed:''
    const instructions=reference?'仅输出 JSON {"pages":[{"text":["标题","可见正文"]}]}。正文独立短句，不编号、不写提示语，控制在六个短句以内。':designRules+
      (brand?'首框 [120,20,1000,60,28,"deep"]，正文和形状 y 至少100。':'标题也由你布局。')+
      '\n风格 '+theme+'。本页构图方向 '+ideas[i]+'。'
    const prompt=instructions+
      '\n只制作第'+(i+1)+'页。text 首项必须为'+JSON.stringify(title)+'。本页关注 '+focus[i]+'。'+(plan?businessQuestion(title,plan):'')+
      (i===0&&total>1?'封面仅主题和汇报场合，不要正文。':'一句业务判断，一组材料依据，一项可核验建议。')+
      (facts.length?'这些指标逐字保留，标签和数字单位放同一框 '+JSON.stringify(facts)+'。不要额外数字。':'')+
      (required?'必须单列原话 '+required:'')+localRules(facts.join(''))+(skills?.rules||'')+
      (repair?'\n整稿渲染结果要求返修 '+repair+'。重构图，文字与顺序锁定 '+JSON.stringify(locked):'')
    let error=''
    let recoverable:Sheet|undefined
    for(let attempt=0;attempt<(repair?1:3);attempt++){
      update(repair?'返修第 '+(i+1)+' 页':'内容与事实校验 · 已通过 '+done+' / '+total+' 页',done,total)
      const label='第 '+(i+1)+' 页'+(repair?' · 整稿返修':attempt?' · 第 '+(attempt+1)+' 次尝试':'')
      const raw=await ask(prompt+error,input,label,!!attempt||!!repair)
      try{
        const draft=parse(raw)
        const rawText=locked||recoverable?.text||draft.pages?.[0]?.text||draft.text
        if(!Array.isArray(rawText)||rawText.length<2||rawText.length>32||rawText.some(t=>typeof t!=='string'||!t.trim()||t.length>180))throw Error('text 必须是标题和各段可见正文组成的短句数组')
        const {text,removed}=editCopy(rawText,query)
        if(text.length<2)throw Error('请给出一条可供会议决策的结论')
        if(clean(text[0])!==clean(title))throw Error('首框须为指定标题')
        const all=clean(text.join(''))
        if(facts.some(f=>!all.includes(clean(f)))||required&&!all.includes(clean(required)))throw Error('缺少必须逐字保留的原文或指标和单位')
        if(!topic&&/除专题页之外不引用数字/.test(query)&&/\d/.test(all))throw Error('本页不要出现任何数字')
        if(topic&&clean(text.join('')).match(/\d+(?:\.\d+)?/g)?.some(v=>!topic.facts.some(f=>f.amount===v)))throw Error('只保留本专题原始数值')
        checkScope(text,query)
        const reviewed=review({layout:'pair',text})
        const sheet={title,idea:ideas[i],text,boxes:draft.boxes??draft.pages?.[0]?.boxes,shapes:draft.shapes??draft.pages?.[0]?.shapes??[],background:draft.background}
        recoverable=sheet
        if(!reference&&removed){
          pages[i]=reflowSheet(sheet,brand,style,i)
          counters.repairs++
          if(!repair)done++
          return
        }
        if(!reference)buildSheet(sheet,brand,style)
        if(reviewed.review&&!warnings.includes(i+1))warnings.push(i+1)
        pages[i]=sheet
        if(repair)counters.repairs++
        else done++
        return
      }catch(e){
        if(repair)return
        if(recoverable&&attempt>=1){
          pages[i]=reflowSheet(recoverable,brand,style,i)
          counters.repairs++;done++
          return
        }
        if(attempt===2)throw Error('第'+(i+1)+'页'+message(e))
        error='\n上次问题 '+message(e)+'。重新返回本页完整对象。'+(recoverable?'文字已通过，固定文字和次序 '+JSON.stringify(recoverable.text):'')
      }
    }
  }
  const worker=async()=>{while(next<total)await write(next++)}
  try{await Promise.all([worker(),worker()])}catch(e){stop.abort();throw e}
  return {pages,counters,warnings,repair:async(i:number,why:string)=>write(i,why)}
}
