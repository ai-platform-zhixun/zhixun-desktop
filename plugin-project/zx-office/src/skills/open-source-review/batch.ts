// Separate model requests share only the current task and its authorised sources.
// Collect all results before issuing one guarded editor command.
type Tool={name:string;description:string;inputSchema:Record<string,unknown>}
type Event={type:string;text?:string;toolCall?:{name:string;input:Record<string,unknown>};error?:string;zxActivity?:string}
export function batches(tool:Tool){
  const entries=Object.entries(tool.inputSchema.properties??{})
  if(entries.length<=24||entries.length>160)return [tool]
  const chunks:typeof entries[]=[]
  for(const [key,definition] of entries){
    const group=String((definition as {description:string}).description).split(' ')[0]
    const index=['基本信息','必要性'].includes(group)?0:group==='选型'?(key.startsWith('T4R')?1:2):
      ['安全','合规','管理'].includes(group)?3:group==='附录'?5:4
    const chunk=chunks[index]??=[]
    chunk.push([key,definition])
  }
  return chunks.filter(Boolean).map(chunk=>({...tool,inputSchema:{...tool.inputSchema,
    properties:Object.fromEntries(chunk),required:chunk.map(([k])=>k)}}))
}

export async function* generateAssessment(tool:Tool,signal:AbortSignal,
  generate:(part:Tool,abort:AbortSignal)=>AsyncIterable<Event>){
  const controller=new AbortController()
  const abort=AbortSignal.any([signal,controller.signal])
  const parts=batches(tool)
  const fields:Record<string,unknown>=Object.create(null)
  const active=new Map<number,Promise<{i:number;next:IteratorResult<Event>}>>()
  const streams=parts.map(part=>generate(part,abort)[Symbol.asyncIterator]())
  const advance=(i:number)=>active.set(i,streams[i].next().then(next=>({i,next})))
  try{
    let scheduled=0
    while(scheduled<Math.min(3,streams.length))advance(scheduled++)
    while(active.size){
      const {i,next}=await Promise.race(active.values())
      abort.throwIfAborted()
      if(next.done){
        active.delete(i)
        if(scheduled<streams.length)advance(scheduled++)
        continue
      }
      const e=next.value as Event
      if(e.type==='error'){yield {type:'error' as const,error:e.error||'生成中断，原文未改。'};return}
      if(e.toolCall?.name===tool.name){
        for(const key of Object.keys(parts[i].inputSchema.properties??{})){
          if(Object.hasOwn(e.toolCall.input,key))fields[key]=e.toolCall.input[key]
        }
      }
      if(e.text?.trim()||e.zxActivity||e.toolCall)yield {type:'ping' as const,zxActivity:'arguments' as const}
      advance(i)
    }
    if(!Object.keys(fields).length)throw Error('未收到报告内容')
    yield {type:'tool-call' as const,toolCall:{name:tool.name,id:crypto.randomUUID(),input:fields}}
    yield {type:'done' as const,stopReason:'tool_calls'}
  }finally{
    controller.abort()
    await Promise.allSettled([...active.values()])
    await Promise.allSettled(streams.map(stream=>stream.return?.()))
  }
}
