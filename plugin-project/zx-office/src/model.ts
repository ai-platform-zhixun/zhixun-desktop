import { randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import type { GenerateOptions, StreamChunk } from '../../../packages/llm/llm/src/types.ts'
import { editorHistory } from './word-context.ts'
import type { WordSessions } from './word-sessions.ts'

type Target = Pick<GenerateOptions,'provider'|'model'|'reasoningEffort'>
export type ModelHost = {
  get(service:'agentDefaultModel'): { currentSelection(): Target } | undefined
  get(service:'llm'): {
    stream(options:GenerateOptions): AsyncIterable<StreamChunk>
    resolveModelInfo?(provider:string,model:string,signal:AbortSignal):Promise<{context?:{contextWindow:number};defaultMaxTokens?:number}>
  } | undefined
}
type Tool = { name:string; description:string; inputSchema:Record<string,unknown> }
type Call = { id:string; name:string; input:Record<string,unknown> }
type Turn = {role:'user';text:string;images?:unknown[]} |
  {role:'assistant';text:string;reasoning?:string;toolCalls?:Call[]} |
  {role:'tool';results:{id:string;output:string;isError?:boolean}[]}
type Request = {system:string;messages:Turn[];tools?:Tool[];maxTokens?:number;zxRun?:string}
type WordLookup=Pick<WordSessions,'modelContext'>
const blocked = new Set(['web_search','image_search','analyze_media','insert_image','generate_image','create_document'])
const textBlock = (text:string) => ({type:'text' as const,text})
function history(messages:Turn[],target:Target) {
  const result:Record<string,unknown>[]=[]
  for(const msg of messages) {
    if(msg.role==='tool') {
      for(const r of msg.results) result.push({id:randomUUID(),role:'tool',source:{kind:'tool',callId:r.id},
        toolCallId:r.id,isError:!!r.isError,content:[textBlock(r.output)]})
    } else if(msg.role==='assistant') {
      const content:unknown[]=[]
      if(msg.reasoning) content.push({type:'reasoning',text:msg.reasoning})
      if(msg.text) content.push(textBlock(msg.text))
      for(const c of msg.toolCalls??[]) content.push({type:'tool-call',id:c.id,name:c.name,arguments:JSON.stringify(c.input)})
      result.push({id:randomUUID(),role:'assistant',source:{kind:'model',provider:target.provider,model:target.model},content})
    } else if(msg.role==='user' && typeof msg.text==='string') {
      if(msg.images?.length) throw Error('media')
      result.push({id:randomUUID(),role:'user',source:{kind:'user'},content:[textBlock(msg.text)]})
    } else throw Error('message')
  }
  return result as unknown as GenerateOptions['messages']
}

// Session routing, memory and model selection are resolved on the host, never from editor settings.
export async function* modelEvents(host:ModelHost|undefined,input:Request, signal:AbortSignal,words?:WordLookup) {
  const target=host?.get('agentDefaultModel')?.currentSelection()
  const llm=host?.get('llm')
  if(!target?.model || !target.provider || !llm) {
    yield {type:'error',error:'请先在智询中配置默认模型。'}
    return
  }
  if(input.messages.some(m=>m.role==='user' && m.images?.length)) {
    yield {type:'error',error:'工作台已关闭云端图片分析，请改用文字描述。'}
    return
  }
  const tools=(input.tools??[]).filter(t=>!blocked.has(t.name)).map(t=>({
    name:t.name,description:t.description,parameters:t.inputSchema
  }))
  const calls=new Map<number,{id:string;name:string;arguments:string}>()
  const completed=new Set<number>()
  const deltas=new Set<number>()
  let stopReason='stop'
  let finished=false
  let messages=input.messages
  let sessionId:GenerateOptions['sessionId']
  if(input.zxRun!==undefined){
    if(!words||typeof input.zxRun!=='string')throw Error('本轮未绑定。')
    const info=await llm.resolveModelInfo?.(target.provider,target.model,signal)
    const context=words.modelContext(input.zxRun)
    sessionId=context.session as GenerateOptions['sessionId']
    const reserve=Math.max(1024,input.maxTokens||info?.defaultMaxTokens||4096)
    try{
      messages=[...editorHistory(context,info?.context?.contextWindow,reserve,{system:input.system,messages,tools}),...messages]
    }catch(error){
      yield {type:'error',error:error instanceof Error?error.message:'请缩小选区后重试。'}
      return
    }
  }
  for await (const chunk of llm.stream({...target, signal,...(sessionId?{sessionId}:{}),
    system:input.system+'\n只使用提供的本地编辑工具。禁止网页检索、远程图片、外链和云端媒体操作。',
    messages:history(messages,target),tools,
    ...(Number.isSafeInteger(input.maxTokens) && Number(input.maxTokens)>0 ? {maxTokens:Math.min(65536,Number(input.maxTokens))}:{})
  })) {
    signal.throwIfAborted()
    if(chunk.type==='text-delta'||chunk.type==='reasoning-delta') {
      deltas.add(chunk.index)
      yield {type:chunk.type==='text-delta'?'delta':'reasoning',text:chunk.text}
    } else if(chunk.type==='tool-call-delta') {
      const old=calls.get(chunk.index)
      calls.set(chunk.index,{name:chunk.name||old?.name||'',id:chunk.id||old?.id||'',arguments:(old?.arguments??'')+chunk.argumentsDelta})
    } else if(chunk.type==='block-end') {
      const b=chunk.block
      if(b.type==='tool-call') calls.set(chunk.index,b)
      if(!deltas.has(chunk.index) && (b.type==='text'||b.type==='reasoning')) yield {type:b.type==='text'?'delta':'reasoning',text:b.text}
      completed.add(chunk.index)
    } else if(chunk.type==='usage') yield {type:'usage',usage:chunk.usage}
    else if(chunk.type==='finish') {
      if(chunk.reason.kind==='error'||chunk.reason.kind==='aborted') throw Error('model failed')
      stopReason=chunk.reason.kind.replaceAll('-','_')
      finished=true
    }
  }
  if(!finished) throw Error('incomplete')
  for(const [index,call] of calls) {
    if(!tools.some(t=>t.name===call.name)||!call.id) throw Error('unexpected tool')
    if(!completed.has(index) && stopReason==='max_tokens') continue
    const args=JSON.parse(call.arguments||'{}')
    if(!args||Array.isArray(args)||typeof args!=='object') throw Error('tool arguments')
    yield {type:'tool-call',toolCall:{id:call.id,name:call.name,input:args}}
  }
  yield {type:'done',stopReason}
}

export async function startModelBridge(host?:ModelHost,words?:WordLookup) {
  const secret=randomBytes(32).toString('hex')
  const server=createServer(async(req,res)=>{
    if(req.method!=='POST'||req.url!=='/model'||req.headers.authorization!=='Bearer '+secret||req.headers.origin) {
      res.writeHead(403).end()
      return
    }
    const controller=new AbortController()
    res.on('close',()=>controller.abort())
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(180000)])
    try {
      const parts:Buffer[]=[]
      let size=0
      for await (const part of req) {
        if((size+=part.length)>16*1024*1024){res.writeHead(413).end();return}
        parts.push(part)
      }
      const input=JSON.parse(Buffer.concat(parts).toString())
      res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'})
      for await (const event of modelEvents(host,input,signal,words)) {
        if(!res.write(JSON.stringify(event)+'\n')) await once(res,'drain',{signal})
      }
    } catch {
      if(!res.destroyed)res.write(JSON.stringify({type:'error',error:'智询模型调用失败，请检查默认模型及连接。'})+'\n')
    } finally { res.end() }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  if(!address||typeof address==='string'){server.close();throw Error('本地模型服务启动失败')}
  return {port:address.port,secret,close(){server.close();server.closeAllConnections()}}
}
