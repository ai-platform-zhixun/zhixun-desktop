import type { Context } from '@deepseek-ai/cordis'
import { mkdirSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { hostModel } from './model.ts'
import { Notice, route } from './shared.ts'
import { createWeKnora, WeKnoraError } from './weknora.ts'
import { openWorkbench } from './workflow.ts'

export const name='zx-governance'
export const inject=['connection']
type Connection={fetch:{register(route:{
  path:string;methods:['POST'];requestBody:'buffered';fetch(request:Request):Promise<Response>
}):()=>Promise<void>}}

function json(value:unknown,status=200){
  return Response.json(value,{status,headers:{'cache-control':'no-store'}})
}

/** Authenticated owner-only route, registered and retired with the main panel. */
export function apply(ctx:Context){
  const connection=ctx.get('connection') as Connection
  ctx.effect(()=>{
    let service:ReturnType<typeof openWorkbench>|undefined
    const lifetime=new AbortController()
    const stop=connection.fetch.register({
      path:'/'+route,methods:['POST'],requestBody:'buffered',
      async fetch(request){
        if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'请使用 JSON 请求。'},415)
        const raw=await request.text()
        if(raw.length>500000)return json({error:'请求过大，请按制度拆分。'},413)
        let body
        try{body=JSON.parse(raw)}catch{return json({error:'无法读取请求。'},400)}
        if(!body||typeof body.action!=='string'||(!['load','pilot','new'].includes(body.action)&&!['pilot','remote'].includes(body.mode)))return json({error:'请求无效。'},400)
        const signal=AbortSignal.any([request.signal,lifetime.signal])
        try{
          if(!service){
            const profile=ctx.get('profileContext') as {dir?:string}|undefined
            if(!profile?.dir||!isAbsolute(profile.dir))throw new Notice('当前员工配置不可用，请重新登录。')
            const dir=join(profile.dir,name)
            mkdirSync(dir,{recursive:true})
            service=openWorkbench(join(dir,'work.sqlite'),{
              gateway:createWeKnora(),endpoint:[process.env.WEKNORA_BASE_URL,process.env.ZX_GOVERNANCE_KB].join('|'),
              model:()=>{
                const model=hostModel(ctx)
                return model?.id.startsWith('dce-litellm/')?model:undefined
              },
            })
          }
          return json(await service.run(body,signal))
        }catch(error){
          if(signal.aborted)return json({error:'已停止，请刷新核对最后一笔操作。'},409)
          if(error instanceof Notice||error instanceof WeKnoraError)return json({error:error.message},409)
          return json({error:'工作记录或本机服务暂不可用，请检查权限并刷新。'},503)
        }
      },
    })
    return async()=>{lifetime.abort();await stop();service?.close()}
  },'数据治理工作台')
}
