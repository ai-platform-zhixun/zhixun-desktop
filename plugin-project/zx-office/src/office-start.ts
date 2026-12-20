// During desktop startup the client can mount before the buffered plugin route is registered.
// Only the idempotent engine lookup is retried, never a file action or model request.
export async function officeAddress(origin:string,send:typeof fetch=fetch,
  pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms))){
  const signal=AbortSignal.timeout(35000)
  for(const delay of [0,250,500,1000,2000,3000,4000]){
    if(delay)await pause(delay)
    signal.throwIfAborted()
    const response=await send('api/zx-office',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({origin}),signal})
    const text=(await response.text()).trim()
    if(!text&&(response.ok||[404,502,503,504].includes(response.status)))continue
    if(response.status===401||response.status===403)throw Error('当前会话没有本地编辑器访问权限，请返回智询后重新打开工作台。')
    let result
    try{result=JSON.parse(text)}catch{throw Error('文档服务暂不可用，请刷新后重试。')}
    if(!response.ok||typeof result?.url!=='string')throw Error(result?.error||'文档编辑器未能启动，请刷新重试。')
    return result.url as string
  }
  throw Error('文档服务仍在启动，请稍后刷新。')
}
