import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createService} from '../dist/index.js'
import {system as inferencePrompt} from '../src/domain.ts'
// The sample provider sometimes mirrors one link on both objects. Teach direction without repairing its output.
const example='请按以下完整的合法示例输出业务对象数组，示例只用于说明格式。假设来源为 member 和 receipt，收据的两列分别记录付款人与领取人，输出为 [{"name":"会员","tables":["member"],"definition":"会员主体","roles":[]},{"name":"收据","tables":["receipt"],"definition":"收款事件","roles":[{"label":"付款人","target":"member","field":"receipt.payer_id"},{"label":"领取人","target":"member","field":"receipt.recipient_id"}]}]。每一条关系在来源对象的 roles 里写且只写一次。被引用的目标对象不写反向关系。绝对不能让 target 指向当前对象自己的 tables。对有疑虑的关系，宁愿将 roles 设为空数组，保留对象。不要输出示例中的表。'
const token=randomBytes(24).toString('hex')
const live=process.env.ZX_ONTO_SAMPLE_AI==='1'&&process.env.MIMO_API_KEY
const service=createService(resolve('.work',process.env.ZX_ONTO_PORT?'preview-'+Number(process.env.ZX_ONTO_PORT):'preview'),()=>live?{id:'MiMo · 仅内置合成样本',async generate(system,input,signal){
  const instructions=system.startsWith(inferencePrompt)?system+example:system
  const r=await fetch('https://token-plan-cn.xiaomimimo.com/v1/chat/completions',{method:'POST',signal,headers:{Authorization:'Bearer '+process.env.MIMO_API_KEY,'content-type':'application/json'},body:JSON.stringify({model:'mimo-v2.6-flash',temperature:0,messages:[{role:'system',content:instructions},{role:'user',content:input}],thinking:{type:'disabled'}})})
  if(!r.ok)throw Error('model')
  return (await r.json()).choices[0].message.content
}}:undefined)
const server=createServer(async(req,res)=>{
  const host='127.0.0.1:'+server.address().port
  const end=(code,data='')=>{res.statusCode=code;res.end(data)}
  if(req.headers.host!==host)return end(403)
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'")
  if(req.url==='/favicon.ico')return end(204)
  if(req.url==='/'){
    res.setHeader('Content-Type','text/html; charset=utf-8')
    res.setHeader('Set-Cookie','zx_onto='+token+'; HttpOnly; SameSite=Strict')
    return end(200,'<!doctype html><meta charset=utf-8><title>智询 · 业务本体工作台</title><style>body{margin:0}#root{height:100vh}</style><div id="root"></div><script src="/app.js"></script>')
  }
  if(req.url==='/app.js'){res.setHeader('Content-Type','text/javascript');return end(200,readFileSync('.work/preview.js'))}
  if(req.url!=='/api/zx-data-workbench/v1'||req.method!=='POST'||req.headers.origin!=='http://'+host||!req.headers.cookie?.includes('zx_onto='+token))return end(403)
  try{
    const chunks=[];let size=0
    for await(const b of req){if((size+=b.length)>480000)return end(413);chunks.push(b)}
    const body=Buffer.concat(chunks)
    const controller=new AbortController()
    res.on('close',()=>controller.abort())
    const r=await service(new Request('http://'+host+req.url,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body}))
    res.setHeader('Content-Type','application/json')
    end(r.status,await r.text())
  }catch{end(500)}
})
server.listen(Number(process.env.ZX_ONTO_PORT??4179),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
