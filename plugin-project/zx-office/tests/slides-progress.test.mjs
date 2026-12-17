import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { elapsed, SlideProgress } from '../src/slides-progress.ts'
import { modelEvents, startModelBridge } from '../src/model.ts'
import { protectWriting } from '../scripts/writing.mjs'

test('live PPT actions identify outline, concurrent batches and only the pages being retried',()=>{
  const progress=new SlideProgress()
  progress.begin('outline','大纲')
  assert.equal(progress.details(Date.now())[0].action,'安排每页主题和顺序')
  progress.end('outline')
  progress.begin('first','第 1、2、3、4、5、6 页')
  progress.begin('second','第 7、9、10 页 · 第 2 次尝试')
  const [first,second]=progress.details(Date.now())
  assert.equal(first.action,'撰写第 1–6 页')
  assert.equal(second.action,'修订第 7、9、10 页 · 第 2 次尝试')
  progress.reset()
  assert.deepEqual(progress.details(Date.now()),[])
})

test('PPT tracks only its own active pages, hides reasoning and ignores late arrivals',t=>{
  t.mock.timers.enable({apis:['Date'],now:5000})
  const progress=new SlideProgress()
  progress.begin('a','第 1 页')
  progress.begin('b','第 2 页')
  t.mock.timers.tick(60000)
  assert.ok(!progress.observe({requestId:'b',type:'ping'}))
  assert.ok(progress.observe({requestId:'a',type:'reasoning',text:'sensitive'}))
  assert.deepEqual(progress.details(Date.now()),[
    {action:'撰写第 1 页',status:'模型正在思考 · 刚刚更新'},
    {action:'撰写第 2 页',status:'等待模型响应 60 秒'}
  ])
  progress.end('b')
  assert.ok(!progress.observe({requestId:'b',type:'delta',text:'late'}))
  t.mock.timers.tick(35000)
  assert.deepEqual(progress.details(Date.now()),[{action:'撰写第 1 页',status:'已 35 秒未收到新数据'}])
  progress.stage({stage:'pages',done:1,total:4,summary:'pages'})
  assert.equal(progress.written,'已写入 1 / 4 页')
  progress.reset()
  assert.deepEqual(progress.details(Date.now()),[])
  assert.equal(progress.written,'')
})

test('PPT excludes clarification time and separates the number written from the page in progress',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const progress=new SlideProgress()
  t.mock.timers.tick(2000)
  progress.pause(true)
  t.mock.timers.tick(240000)
  progress.pause(false)
  t.mock.timers.tick(61000)
  assert.equal(elapsed(Date.now()-progress.started),'1:03')
  progress.stage({stage:'pages',summary:'正在生成第 4/4 页',done:2,total:4})
  assert.equal(progress.written,'已写入 2 / 4 页')
  progress.stage({stage:'done',summary:'完成'})
  assert.equal(progress.written,'')
})

test('PPT continues past three minutes on model activity, expires on silence and cancels once',async t=>{
  const file='/packages/agent-core/src/electron-transport.ts'
  const source=await readFile(new URL('../../../../KnowWork-research/GenOffice-KW'+file,import.meta.url),'utf8')
  const code=protectWriting(file,source.replaceAll('\r\n','\n'),(text,from,to)=>{
    assert.equal(text.split(from).length,2)
    return text.replace(from,()=>to)
  })
  const {createIpcTransport}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(code)).toString('base64'))
  t.mock.timers.enable({apis:['setTimeout']})
  let listener,id
  const events=[]
  const transport=createIpcTransport({
    zxSlides:true,getSettings:()=>({}),unknownErrorText:()=>'unknown',timeoutErrorText:()=>'idle',
    start:request=>{id=request.requestId},cancel:()=>events.push('cancel'),
    onStream:callback=>{listener=callback;return ()=>events.push('detach')}
  })
  const start=()=>transport.stream({system:'',tools:[],messages:[]},{
    onUsage:()=>events.push('usage'),onDone:()=>events.push('done'),onError:e=>events.push(e),onDelta:()=>events.push('text')
  })
  const first=start()
  for(const type of ['reasoning','delta','ping']){
    t.mock.timers.tick(150000)
    listener({requestId:id,type,text:'increment',zxActivity:type==='ping'?'arguments':undefined})
  }
  listener({requestId:id,type:'done'})
  first.cancel()
  assert.deepEqual(events.splice(0),['text','detach','done'])
  const second=start()
  t.mock.timers.tick(200000)
  listener({requestId:id,type:'ping'})
  listener({requestId:id,type:'usage',usage:{inputTokens:272,outputTokens:388}})
  listener({requestId:id,type:'reasoning',text:''})
  t.mock.timers.tick(40000)
  second.cancel()
  listener({requestId:id,type:'delta',text:'late'})
  assert.deepEqual(events,['detach','idle','cancel'])
})

test('PPT exposes tool activity and safe provider status without echoing arguments or failure details',async()=>{
  const host={get:name=>name==='llm'?{async *stream(){
    yield {type:'tool-call-delta',index:0,argumentsDelta:'sensitive'}
    yield {type:'finish',reason:{kind:'error',failure:{code:'http',message:'sensitive',status:403}}}
  }}:{currentSelection:()=>({provider:'host',model:'mock'})}}
  const results=await Array.fromAsync(modelEvents(host,{zxSlides:true,system:'',messages:[]},new AbortController().signal))
  assert.deepEqual(results[0],{type:'ping',zxActivity:'arguments'})
  assert.match(results[1].error,/权限.*403/)
  assert.equal(results[1].retryable,false)
  assert.doesNotMatch(JSON.stringify(results),/sensitive/)
})

test('PPT bridge refreshes the three-minute idle timer only on content, then aborts a stalled stream',{timeout:8000},async t=>{
  const ready=Promise.withResolvers()
  const stopped=Promise.withResolvers()
  const host={get:name=>name==='llm'?{async *stream({signal}){
    yield {type:'reasoning-delta',index:0,text:'thinking'}
    yield {type:'text-delta',index:1,text:'output'}
    yield {type:'tool-call-delta',index:2,argumentsDelta:'{'}
    yield {type:'text-delta',index:1,text:' '}
    yield {type:'usage',usage:{}}
    signal.addEventListener('abort',()=>stopped.resolve(),{once:true})
    ready.resolve()
    await stopped.promise
  }}:{currentSelection:()=>({provider:'host',model:'mock'})}}
  const bridge=await startModelBridge(host)
  t.after(()=>bridge.close())
  const schedule=globalThis.setTimeout
  const refresh=t.mock.fn()
  let expire
  t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>{
    const timer=schedule(fn,ms,...args)
    if(ms===180000){
      expire=fn
      t.mock.method(timer,'refresh',refresh)
    }
    return timer
  })
  const response=await fetch('http://127.0.0.1:'+bridge.port+'/model',{
    method:'POST',headers:{Authorization:'Bearer '+bridge.secret},
    body:JSON.stringify({zxSlides:true,system:'',messages:[]}),signal:AbortSignal.timeout(5000)
  })
  await ready.promise
  assert.equal(refresh.mock.callCount(),3)
  expire()
  const events=(await response.text()).trim().split('\n').map(line=>JSON.parse(line))
  assert.ok(!events.some(event=>event.type==='usage'||'usage' in event))
  assert.equal(events.at(-1).type,'error')
  assert.match(events.at(-1).error,/连续 3 分钟/)
  await stopped.promise
})
