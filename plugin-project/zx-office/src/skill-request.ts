export type Catalog={entries:{name:string;description:string}[];hidden:string[];unavailable:boolean}
export function askOffice<T>(fields:{name?:string;toggle?:string;query?:string;select?:string[]}):Promise<T>{
  const origin=new URL(location.href).searchParams.get('zxHost')
  if(!origin||parent===window)return Promise.reject(Error('请从文档工作台打开。'))
  return new Promise((resolve,reject)=>{
    const id=crypto.randomUUID()
    const done=()=>{clearTimeout(timer);window.removeEventListener('message',receive)}
    const receive=(e:MessageEvent)=>{
      if(e.origin!==origin||e.source!==parent||e.data?.type!=='zx-skills-result'||e.data.id!==id)return
      done()
      if(e.data.error)reject(Error(e.data.error))
      else resolve(e.data.value)
    }
    const timer=setTimeout(()=>{done();reject(Error('技能请求超时。'))},fields.query?14000:10000)
    window.addEventListener('message',receive)
    parent.postMessage({type:'zx-skills',id,...fields},origin)
  })
}
