import type {Recent} from './home'

// The panel can mount before the host route. Retry only these two idempotent
// lookups, never a picker, a file operation or a model request.
async function lookup(origin:string,op:'catalog'|undefined,send:typeof fetch,
  pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms))){
  const signal=AbortSignal.timeout(35000)
  for(const delay of [0,250,500,1000,2000,3000,4000]){
    if(delay)await pause(delay)
    signal.throwIfAborted()
    const response=await send('api/zx-office',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({origin,op}),signal})
    const text=(await response.text()).trim()
    if(!text&&(response.ok||[404,502,503,504].includes(response.status)))continue
    if(response.status===401||response.status===403)throw Error('当前会话没有本地编辑器访问权限，请返回智询后重新打开工作台。')
    let result
    try{result=JSON.parse(text)}catch{throw Error('文档服务暂不可用，请刷新后重试。')}
    if(!response.ok)throw Error(result?.error||'文档服务暂不可用，请刷新后重试。')
    return result
  }
  throw Error('文档服务仍在启动，请稍后刷新。')
}

export async function officeAddress(origin:string,send:typeof fetch=fetch,pause?:(ms:number)=>Promise<void>){
  const result=await lookup(origin,undefined,send,pause)
  if(typeof result?.url!=='string')throw Error('文档编辑器未能启动，请刷新重试。')
  return result.url as string
}

export async function recentFiles(origin:string,send:typeof fetch=fetch,pause?:(ms:number)=>Promise<void>):Promise<Recent[]>{
  const result=await lookup(origin,'catalog',send,pause)
  if(!Array.isArray(result?.value))throw Error('读取最近文件失败，请刷新重试。')
  return result.value
}
