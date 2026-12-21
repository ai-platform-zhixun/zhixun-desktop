import {execFile} from 'node:child_process'
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join,isAbsolute} from 'node:path'
import {name,route,system,initial,materials,validate,EvidenceError,type Project} from './domain.ts'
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
export function createService(dir:string,getModel:()=>Model|undefined){
  mkdirSync(dir,{recursive:true})
  const file=join(dir,'draft.json')
  let project:Project|undefined=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):undefined
  const version=()=>project?.revision??0
  const guard=(v:number)=>{if(v!==version())throw new Notice('草稿已在其他窗口更新，请重开工作台。')}
  return async(request:Request)=>{
    try{
      if(!/^application\/json(;|$)/i.test(request.headers.get('content-type')??''))return Response.json({}, {status:415})
      const text=await request.text()
      if(Buffer.byteLength(text)>480000)return Response.json({error:'文件过大，请按业务域拆分。'},{status:413})
      const body=JSON.parse(text)
      const {action,revision}=body
      const model=getModel()
      const ok=(data:unknown)=>Response.json(data,{headers:{'Cache-Control':'no-store'}})
      if(action==='load')return ok({project,model:model?.id})
      guard(revision)
      const signal=AbortSignal.any([request.signal,AbortSignal.timeout(95000)])
      const save=(next:Project)=>{
        signal.throwIfAborted()
        guard(revision)
        const data={...next,revision:revision+1}
        writeFileSync(file+'.new',JSON.stringify(data),{mode:0o600})
        renameSync(file+'.new',file)
        project=data
        return ok({project})
      }
      if(['sample','scan','catalog'].includes(action)){
        const {tables}=await worker(body,signal)
        return save({source:action,revision,tables,concepts:initial(tables),model:'',key:'code'})
      }
      if(!project)throw new Notice('请先选择数据来源。')
      if(action==='infer'){
        if(!model||body.model!==model.id)throw new Notice('宿主模型不可用或已变化，请重开并确认。')
        if(model.id==='MiMo · 仅内置合成样本'&&project.source!=='sample')throw new Notice('开发预览只允许发送内置样本。')
        const input=JSON.stringify(materials(project.tables))
        if(input.length>24000)throw new Notice('结构过大，请缩小选表范围。')
        const raw=await model.generate(system,input,signal)
        guard(revision)
        try{
          const concepts=validate(JSON.parse(raw.trim().replace(/^```(?:json)?/i,'').replace(/```$/,'')),project.tables)
          return ok({concepts,model:model.id})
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
    let service:ReturnType<typeof createService>|undefined
    const lifetime=new AbortController()
    const stop=ctx.get('connection').fetch.register({
      path:'/'+route,methods:['POST'],requestBody:'buffered',
      async fetch(request:Request){
        const root=ctx.get('profileContext')?.dir
        if(!root||!isAbsolute(root))return Response.json({error:'请先登录智询。'},{status:403})
        service??=createService(join(root,name),()=>host(ctx))
        return service(new Request(request,{signal:AbortSignal.any([lifetime.signal,request.signal])}))
      }
    })
    return async()=>{lifetime.abort();await stop()}
  },'业务本体工作台')
}
