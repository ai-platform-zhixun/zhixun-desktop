import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { writerFragment, hasProtocol, retryWriter } from '../src/writing.ts'
import { protectWriting, wordStream } from '../scripts/writing.mjs'

test('stream only complete blocks, including nested lists, formulas and tables', () => {
  const prefix = '<h2>标题</h2><ul><li>清单</li></ul>'
  const tail = '<table><tr><td>第一行</td></tr></table><p>合同<strong>45</strong>天</p>'
  assert.deepEqual(writerFragment(prefix + tail), {text: prefix + tail})
  assert.deepEqual(writerFragment('<formula>x+y</formula>'), {text:'<formula>x+y</formula>'})
  assert.deepEqual(writerFragment(prefix + '<p>中断'), {text:prefix, complete:false})
  assert.deepEqual(writerFragment('<p>   </p>'), {text:'', complete:false})
  assert.deepEqual(writerFragment('说明文字'), {text:'', complete:false})
  assert.deepEqual(writerFragment('```html\n' + prefix + '\n```'), {text:prefix})
})

test('no split of an invalid response can expose tool text in a draft or its final result', () => {
  const prefix = '<p>安全段落</p>'
  for (const attack of ['<tool call><p>坏</p></tool call>', '<p>&lt;tool_call&gt;坏</p>',
    '<p>{"name":"write_document","arguments":{}}</p>', '<invoke name="x">坏</invoke>',
    '<p><｜tool▁calls▁begin｜>坏</p>', '<p><think>坏</think></p>']) {
    const stream = prefix + attack + '<p>后文</p>'
    for (let i = prefix.length; i <= stream.length; i++)
      assert.equal(writerFragment(stream.slice(0,i)).text,prefix)
    assert.equal(writerFragment(attack).text,'')
  }
  assert.equal(hasProtocol('<p>这是一份工具调用说明</p>'),false)
  assert.equal(hasProtocol('<tool call name="insert_content">'),true)
})

test('retry transient empty streams only', () => {
  for (const msg of ['网络连接中断','empty reply','timeout']) assert.ok(retryWriter(msg))
  for (const msg of ['401','网络限流','额度不足','stopped']) assert.ok(!retryWriter(msg))
})

test('native IPC separates first output, stalled generation and deadline, and cancels once', async t => {
  const file = '/packages/agent-core/src/electron-transport.ts'
  const source = await readFile(new URL('../../../../KnowWork-research/GenOffice-KW' + file, import.meta.url),'utf8')
  const ts = protectWriting(file, source.replaceAll('\r\n','\n'), (text,from,to) => {
    assert.equal(text.split(from).length,2)
    return text.replace(from,()=>to)
  })
  const { createIpcTransport } = await import('data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(ts)).toString('base64'))
  t.mock.timers.enable({apis:['setTimeout']})
  const events = []
  let emit
  const transport = createIpcTransport({
    getSettings:()=>({}), unknownErrorText:()=>'unknown', timeoutErrorText:()=>'timeout',
    onStream(listener) {
      emit = listener
      return () => events.push('detach')
    },
    start({requestId}) {
      const listener = emit
      emit = (type,text,toolCall) => listener({requestId,type,text,toolCall})
    },
    cancel:()=>events.push('cancel')
  })
  const start = (input={}) => transport.stream({system:'',messages:[],tools:[],...input},{
    onToolCall:call=>events.push(call.name),
    onError:error=>events.push(error), onDelta:text=>events.push(text), onDone:()=>events.push('done')
  })
  const first = start()
  t.mock.timers.tick(40_000)
  emit('ping')
  emit('reasoning','thinking')
  t.mock.timers.tick(5_000)
  emit('delta','late')
  first.cancel()
  assert.deepEqual(events.splice(0),['detach','timeout','cancel'])
  const second = start()
  t.mock.timers.tick(40_000)
  emit('delta','ok')
  t.mock.timers.tick(10_000)
  second.cancel()
  emit('done')
  t.mock.timers.tick(180_000)
  assert.deepEqual(events.splice(0),['ok','detach','cancel','done'])
  start()
  for (let i=0;i<4;i++) {
    t.mock.timers.tick(40_000)
    emit('delta','more')
  }
  t.mock.timers.tick(20_000)
  assert.deepEqual(events.slice(-3),['detach','timeout','cancel'])
  events.length=0

  const plan={tools:[{name:'write_document'}]}
  const writer={system:'You are the document writer of GenOffice Docs, a Word-style editor.'}
  start(plan)
  t.mock.timers.tick(150_000)
  assert.deepEqual(events,[])
  emit('tool-call',undefined,{name:'write_document',input:{appendToEnd:true}})
  t.mock.timers.tick(35_000)
  emit('done')
  assert.deepEqual(events.splice(0),['write_document','detach','done'])

  start(writer)
  t.mock.timers.tick(179_999)
  emit('ping')
  emit('usage')
  emit('reasoning','thinking')
  emit('delta',' ')
  emit('tool-call')
  emit('unrecognized')
  assert.deepEqual(events.splice(0),[' '])
  t.mock.timers.tick(1)
  emit('delta','late')
  assert.deepEqual(events.splice(0),['detach','timeout','cancel'])

  start(writer)
  t.mock.timers.tick(110_000)
  emit('delta','first')
  t.mock.timers.tick(89_999)
  emit('delta','next')
  t.mock.timers.tick(89_999)
  emit('ping')
  assert.deepEqual(events.splice(0),['first','next'])
  t.mock.timers.tick(1)
  assert.deepEqual(events.splice(0),['detach','timeout','cancel'])

  start(writer)
  for(let i=0;i<7;i++){
    t.mock.timers.tick(80_000)
    emit('delta','slow')
  }
  assert.deepEqual(events.splice(0),Array(7).fill('slow'))
  t.mock.timers.tick(40_000)
  assert.deepEqual(events.splice(0),['detach','timeout','cancel'])

  const stopped=start(plan)
  t.mock.timers.tick(90_000)
  stopped.cancel()
  emit('delta','late')
  t.mock.timers.tick(600_000)
  assert.deepEqual(events.splice(0),['detach','cancel','done'])
})


test('Word connection survives delayed headers while other requests keep the provider default', async t => {
  const root=new URL('../../../../KnowWork-research/GenOffice-KW/packages/ai-provider/src/',import.meta.url)
  const source=await readFile(new URL('watchdog.ts',root),'utf8')
  const {createStreamWatchdog}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'))
  t.mock.timers.enable({apis:['setTimeout']})
  const normal=createStreamWatchdog()
  const slow=createStreamWatchdog(undefined,wordStream.first)
  t.mock.timers.tick(60_000)
  assert.equal(normal.signal.aborted,true)
  assert.equal(slow.signal.aborted,false)
  t.mock.timers.tick(119_999)
  assert.equal(slow.signal.aborted,false)
  t.mock.timers.tick(1)
  assert.equal(slow.signal.aborted,true)
})

test('append excludes a complete source echo, never a partial match or a whole rewrite', () => {
  const original=['原文一','原文二']
  const echo='<p>原文一</p><p>原文二</p>'
  const next='<h2>续写</h2>'
  for(let n=0;n<=echo.length;n++)assert.equal(writerFragment(echo.slice(0,n),original).text,'')
  assert.equal(writerFragment(echo+next,original).text,next)
  assert.equal(writerFragment(echo+next).text,echo+next)
  const different='<p>原文一</p><p>另写一段</p>'
  assert.equal(writerFragment(different,original).text,different)
})
