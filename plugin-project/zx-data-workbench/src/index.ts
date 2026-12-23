import {execFile} from 'node:child_process'
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join,isAbsolute} from 'node:path'
import {name,route,system,initial,materials,validate,EvidenceError,type Project} from './domain.ts'
import {randomUUID} from 'node:crypto'
import {askPrompt,planPrompt,continuePrompt,parsePlan,parseQuestion,contextFor,hasContext,sampleModel,sampleGoals,type Plan,type Question,type Scope} from './assistant.ts'
export {name}
export const inject=['connection']
type Model={id:string,generate:(system:string,input:string,signal:AbortSignal)=>Promise<string>}
type Ctx={get:(id:string)=>any,effect:(setup:()=>()=>Promise<void>,label:string)=>void}
class Notice extends Error {}
function host(ctx:Ctx):Model|undefined{
  const target=ctx.get('agentDefaultModel')?.currentSelection()
  const llm=ctx.get('llm')
  if(!llm||!target?.model||!target.provider)return
  return {id:target.provider+'/'+target.model,async generate(system,input,signal){
    let out='',done=false
    const deltas=new Set<number>()
    for await(const part of llm.stream({...target,signal,system,maxTokens:4096,messages:[{role:'user',content:[{type:'text',text:input}]}]})){
      if(part.type==='text-delta'){deltas.add(part.index);out+=part.text??''}
      if(part.type==='block-end'&&part.block?.type==='text'&&!deltas.has(part.index))out+=part.block.text??''
      if(part.type==='finish')done=part.reason?.kind==='stop'
    }
    if(!done)throw new Notice('模型输出中断，已保留原稿。')
    return out
  }}
}
function worker(body:unknown,signal:AbortSignal):Promise<any>{
  return new Promise((resolve,reject)=>{
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(TEMP|TMP|SYSTEMROOT|WINDIR|LOCALAPPDATA)$/i.test(k)))
    const child=execFile(join(import.meta.dirname,'ontology-worker.exe'),[],{
      env,windowsHide:true,signal,timeout:45000,maxBuffer:2_000_000,encoding:'utf8'
    },(err,stdout)=>{
      if(err)return reject(new Notice('本地读取引擎不可用或已超时，请检查安装包。'))
      try{
        const result=JSON.parse(stdout)
        if(result.error)return reject(new Notice(result.error))
        resolve(result)
      }catch{reject(new Notice('本机引擎没有返回完整结果。'))}
    })
    child.stdin?.on('error',()=>reject(new Notice('读取任务已关闭。')))
    child.stdin?.end(JSON.stringify(body))
  })
}
export function createService(dir:string,getModel:()=>Model|undefined,isActive:()=>boolean=()=>true){
  mkdirSync(dir,{recursive:true})
  const file=join(dir,'draft.json')
  let project:Project|undefined=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):undefined
  // Keep only names and suggestions for the current view. Credentials never enter this cache.
  let directory:{id:string,names:string[],sample:boolean,plan?:Plan,goal?:string,planId?:string}|undefined
  let pending:{id:string,question:Question}|undefined
  const version=()=>project?.revision??0
  const checkProfile=()=>{if(!isActive())throw new Notice('身份已更换，请重新打开工作台。')}
  const guard=(v:number)=>{checkProfile();if(v!==version())throw new Notice('草稿已在其他窗口更新，请重开工作台。')}
  return async(request:Request)=>{
    try{
      if(!/^application\/json(;|$)/i.test(request.headers.get('content-type')??''))return Response.json({}, {status:415})
      const text=await request.text()
      request.signal.throwIfAborted()
      checkProfile()
      if(Buffer.byteLength(text)>480000)return Response.json({error:'文件过大，请按业务域拆分。'},{status:413})
      const body=JSON.parse(text)
      const {action,revision}=body
      const model=getModel()
      const ok=(data:unknown)=>Response.json(data,{headers:{'Cache-Control':'no-store'}})
      if(action==='load')return ok({project,assistant:true,model:model?.id})
      guard(revision)
      const signal=AbortSignal.any([request.signal,AbortSignal.timeout(95000)])
      const save=(next:Project)=>{
        signal.throwIfAborted()
        guard(revision)
        const data={...next,revision:revision+1}
        writeFileSync(file+'.new',JSON.stringify(data),{mode:0o600})
        renameSync(file+'.new',file)
        project=data;directory=undefined;pending=undefined
        return ok({project})
      }
      if(action==='discover'||action==='sampleNames'){
        const {names}=await worker(body,signal)
        guard(revision)
        directory={id:randomUUID(),names,sample:action==='sampleNames'}
        return ok({names,id:directory.id})
      }
      const requireModel=(sample:boolean)=>{
        if(!model||model.id!==body.model)throw new Notice('模型不可用或已变化，请重新打开。')
        if(model.id===sampleModel&&!sample)throw new Notice('开发预览只允许发送内置样本。')
        return model
      }
      if(action==='advise'){
        const dir=directory
        if(!dir||dir.id!==body.id)throw new Notice('目录已变化，请重新查看可用表。')
        const ai=requireModel(dir.sample)
        const goal=typeof body.goal==='string'?body.goal.trim():''
        const names=body.names
        if(!goal||goal.length>160||ai.id===sampleModel&&!sampleGoals.includes(goal))
          throw new Notice('请确认业务目标。独立预览仅允许内置示例。')
        if(!Array.isArray(names)||!names.length||names.length>200||new Set(names).size!==names.length||
          !names.every(n=>dir.names.includes(n)))throw new Notice('请重新选择允许发送的表名。')
        const raw=await ai.generate(planPrompt,JSON.stringify({goal,names}),signal)
        guard(revision)
        if(dir!==directory)throw new Notice('目录已变化，请重新查看可用表。')
        try{dir.plan=parsePlan(raw,names)}catch{throw new Notice('选表建议格式有误或超出允许范围。请重试或手工勾选。')}
        dir.goal=goal
        dir.planId=randomUUID()
        return ok({plan:dir.plan,planId:dir.planId})
      }
      if(['sample','scan','catalog'].includes(action)){
        let scope:Scope|undefined
        if(body.directoryId){
          const dir=directory
          if(!dir||dir.id!==body.directoryId||dir.sample!==(action==='sample')||action==='catalog'||
            !Array.isArray(body.tables)||!body.tables.every((t:string)=>dir.names.includes(t)))
            throw new Notice('目录或范围已变化，请重新查看可用表。')
          const goal=typeof body.goal==='string'?body.goal.trim():''
          if(goal.length>160||dir.sample&&!sampleGoals.includes(goal))throw new Notice('请核对目标。')
          if(goal)scope={goal}
          if(body.planId){
            if(!scope||dir.planId!==body.planId||!dir.plan||goal!==dir.goal)
              throw new Notice('选表建议已过期，请重新选择。')
            if(dir.plan.question&&typeof body.include==='boolean'){
              scope.question=dir.plan.question
              scope.answer=body.include?'是':'否'
            }
          }
        }
        const {tables}=await worker(body,signal)
        guard(revision)
        return save({source:action==='sample'&&tables.length!==6?'subset':action,scope,revision,tables,concepts:initial(tables),model:'',key:'code'})
      }
      if(!project)throw new Notice('请先选择数据来源。')
      if(action==='resolve'){
        const q=pending
        const option=q?.question.options[body.index]
        if(!q||q.id!==body.id||!Number.isInteger(body.index)||!option)
          throw new Notice('问题已更新，请重新提问。')
        const rules=project.rules??[]
        if(rules.length>=12)throw new Notice('已记录 12 条，请先复核已有回答。')
        return save({...project,rules:[...rules,{question:q.question.question,...option}]})
      }
      if(action==='forget'){
        if(!Number.isInteger(body.index)||!project.rules?.[body.index])throw new Notice('请刷新后重试。')
        return save({...project,rules:project.rules.filter((_,i)=>i!==body.index)})
      }
      if(action==='infer'||action==='ask'){
        const ai=requireModel(project.source==='sample'||project.source==='subset')
        const tables=materials(project.tables)
        const enriched=hasContext(project)
        const input=JSON.stringify(enriched?{tables,context:contextFor(project)}:tables)
        if(input.length>24000)throw new Notice('结构过大，请缩小选表范围。')
        const raw=await ai.generate(action==='ask'?askPrompt:system+(enriched?continuePrompt:''),input,signal)
        guard(revision)
        if(action==='ask'){
          let question:Question
          try{question=parseQuestion(raw,project.tables)}catch{throw new Notice('问题缺少有效的字段依据，请重试或手工补充。')}
          if(!question.options.length||project.rules?.some(r=>r.question===question.question))
            throw new Notice('暂未发现有依据的新问题。可继续归纳或手工补充。')
          pending={id:randomUUID(),question}
          return ok(pending)
        }
        try{
          const concepts=validate(JSON.parse(raw.trim().replace(/^```(?:json)?/i,'').replace(/```$/,'')),project.tables)
          return ok({concepts,model:ai.id})
        }catch(error){
          const reason=error instanceof EvidenceError?error.message:'模型返回的格式无法解析。'
          throw new Notice(reason+'已保留原稿。可点「开始归纳」重试，或关闭后手工整理。')
        }
      }
      if(action==='save'){
        let concepts
        try{concepts=validate(body.concepts,project.tables)}catch{throw new Notice('请检查对象名、来源字段及关联对象。')}
        return save({...project,concepts,key:body.key==='id'?'id':'code',model:body.model===model?.id?model?.id??'':project.model})
      }
      if(action==='verify'&&project.source==='sample'){
        const report=await worker({action,key:project.key},signal)
        guard(revision)
        return ok(report)
      }
      throw new Notice('此操作仅适用于内置六表样本。')
    }catch(e){
      return Response.json({error:e instanceof Notice?e.message:'请求未完成，请检查权限、模型和本机存储后重试。'},{status:409})
    }
  }
}
export function apply(ctx:Ctx){
  ctx.effect(()=>{
    // Drafts, discovered tables and pending plans are private to one profile.
    let current:{root:string,service:ReturnType<typeof createService>,controller:AbortController}|undefined
    const profile=()=>ctx.get('profileContext')?.dir
    const lifetime=new AbortController()
    const stop=ctx.get('connection').fetch.register({
      path:'/'+route,methods:['POST'],requestBody:'buffered',
      async fetch(request:Request){
        const root=profile()
        const denied=()=>Response.json({error:'请先登录智询。'},{status:403,headers:{'Cache-Control':'no-store'}})
        if(current&&current.root!==root){
          current.controller.abort()
          current=undefined
        }
        if(lifetime.signal.aborted||typeof root!=='string'||!isAbsolute(root))return denied()
        if(!current){
          const controller=new AbortController()
          const active=()=>!lifetime.signal.aborted&&!controller.signal.aborted&&profile()===root
          current={root,controller,service:createService(join(root,name),()=>host(ctx),active)}
        }
        const {service,controller}=current
        const signal=AbortSignal.any([lifetime.signal,controller.signal,request.signal])
        const result=await service(new Request(request,{signal}))
        return signal.aborted||profile()!==root?denied():result
      }
    })
    return async()=>{lifetime.abort();current=undefined;await stop()}
  },'业务本体工作台')
}
