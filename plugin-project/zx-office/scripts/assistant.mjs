import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const read=path=>readFileSync(resolve(import.meta.dirname,path),'utf8').replaceAll('\r\n','\n')
const desktop='../../../packages/client/'
const bar=desktop+'ui-conversation/src/client/skeleton/InputBar'
const host=read(bar+'.tsx')
const css=read(bar+'.module.css')
const tokens=read(desktop+'ui-theme/src/styles/design-platform.css')
const progress=JSON.stringify(resolve(import.meta.dirname,'../src/progress.tsx').replaceAll('\\','/'))
function match(source,re){
  const result=source.match(re)
  assert.ok(result,'Desktop composer hook changed: '+re)
  return result[1]
}
const stop=match(host,/primaryStops \? \(\s*(<svg[^]*?<\/svg>)/)
const arrow=match(host,/primaryRetries \? \([^]*?: \(\s*(<svg[^]*?<\/svg>)/)
const rules=[/(\.primary \{[^}]+\})/,/(@media \(hover: hover\) \{\s*\.primary:hover:not\(:disabled\) \{[^}]+\}\s*\})/,/(\.primary:disabled \{[^}]+\})/]
const primary=rules.map(re=>match(css,re)).join('\n').replaceAll('.primary','button.ai-send-btn.zx-send')
const palette=[...tokens.matchAll(/--dsw-alias-button-info-fill:\s*var\(([^)]+)\)/g)].map(([,key])=>match(tokens,new RegExp(key+':\\s*([^;]+);')))
assert.equal(palette.length,2)
const colors=(fill,hover)=>'--dsw-alias-button-info-fill:'+fill+';--dsw-alias-button-info-hover:'+hover+';--dsw-alias-label-on-color:white'
const dark=colors(palette[1],palette[0])
const style=[
  '.zx-send{'+colors(...palette)+'}',
  '[data-theme=dark] .zx-send{'+dark+'}',
  '@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .zx-send{'+dark+'}}',
  primary,read('../src/progress.css'),
].join('\n')

export function withAssistant(file,code,replace){
  const kind=file.match(/\/apps\/(docs|sheets|slides)\/src\/renderer\//)?.[1]
  if(kind&&file.endsWith('/styles.css'))return code+'\n'+style
  if(kind&&/\/i18n\/[^/]+\/zh\.ts$/.test(file)){
    code=code.replaceAll('AI 助手','智询').replaceAll('AI助手','智询')
  }
  if(kind&&file.endsWith('/i18n/ai/zh.ts')){
    return code.replace(/aiCreditsExhausted: '[^']*'/,"aiCreditsExhausted: '模型额度不足，请检查智询的模型配置'")
      .replaceAll('Genspark','智询')
  }
  if(file.endsWith('/apps/docs/src/renderer/ai/protocol.ts')){
    return replace(code,'You are the document assistant built into the local document editor GenOffice Docs.',
      'You are 智询, the document assistant in the local document workbench.')
  }
  if(file.endsWith('/packages/agent-core/src/electron-transport.ts')){
    const hook='if (chunk.requestId !== requestId || settled) return'
    return replace(code,hook,hook+`
        if (typeof window !== 'undefined' && (chunk.type === 'ping' ||
            (chunk.type === 'tool-call' && chunk.toolCall))) {
          window.dispatchEvent(new CustomEvent('zx-progress',{detail:chunk.type}))
        }`)
  }
  const panel=kind&&/\/ai\/Ai(Chat)?Panel\.tsx$/.test(file)
  if(panel){
    const label={docs:'Word 文档',sheets:'Excel 工作簿',slides:'PPT 演示文稿'}[kind]
    const row=match(code,/(<span className="ai-typing-row">\s*<AiTypingIndicator[^]*?\/>\s*<\/span>)/)
    code=replace(code,row,'<OfficeProgress tools={entry.tools} target="'+label+'"/>')
    code='import { OfficeProgress } from '+progress+'\n'+code
  }
  if(file.endsWith('/packages/ui/src/AiComposer.tsx')||panel&&kind==='slides'){
    const button=/(<button\s+className="ai-send-btn( ai-stop-btn)?"[^>]*>)[^]*?<\/button>/g
    assert.equal([...code.matchAll(button)].length,2)
    code=code.replace(button,(_all,head,stopping)=>head.replace('ai-send-btn','ai-send-btn zx-send')+(stopping?stop:arrow)+'</button>')
  }
  return code
}
