import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

const file=name=>new URL('../src/'+name,import.meta.url)
const entry=name=>JSON.stringify(fileURLToPath(file(name)).replaceAll('\\','/'))
const kw=createRequire(new URL('../../../../KnowWork-research/GenOffice-KW/package.json',import.meta.url))
const dep=name=>JSON.stringify(kw.resolve(name).replaceAll('\\','/'))

// The approved artwork stays outside Git. Bundle it locally, never fetch or read a user's deck at runtime.
export function groupAsset(){
  const path=process.env.ZX_OFFICE_GROUP_TEMPLATE||new URL('../../../../智询设计/集团PPT模板/扩展版/集团汇报版式库_27式.potx',import.meta.url)
  const asset=readFileSync(path)
  if(createHash('sha256').update(asset).digest('hex')!=='963fcde24d5ace35498dc627b10a2446d68872d96ce8db7a6d55191b2868e4f8')
    throw Error('集团汇报模板与已验收的版式字段不匹配')
  return asset
}

export function groupMain(code,replace){
  const change=(a,b)=>{code=replace(code,a,b)}
  change("      const parsed = parsePageSpec(String(op?.specJson ?? ''))",`      if(op?.zxReport){
        try{
          const stats={adjusted:0}
          const codec={DOMParser:GroupParser,XMLSerializer:GroupSerializer,unzipSync:groupUnzip,zipSync:groupZip}
          const selected=[]
          const raw=await renderReport(Buffer.from('${groupAsset().toString('base64')}','base64'),op.zxReport,codec,stats,async pages=>{
            const specs=pages.map((page,i)=>{
              const result=parsePageSpec(JSON.stringify(page))
              if(!result.ok||result.spec.elements.length!==page.elements.length)throw Error('第'+(i+1)+'页规格校验失败')
              return result.spec
            })
            return (await buildDynamicDeck({pages:specs},{fontMetrics:getFontMetrics(),fetchImage:async()=>null})).bytes
          },op.zxTemplate,selected)
          const {bytes,before,checks}=await auditAndFit(raw,codec,async data=>{
            const metrics=getFontMetrics()
            const {deck}=await openPptx(data)
            const audit=await nativeDeckAudit(data,{metrics})
            return deck.slides.map((slide,i)=>({
              nodes:buildRenderSlide(slide,deck.size,{fitWidthPx:1280,metrics,slideNo:i+1}).nodes,
              findings:audit[i].findings
            }))
          },stats)
          const path='report-'+randomUUID()
          let size=bytes.byteLength
          for(const data of issuedGeneratedPages.values())size+=data.byteLength
          if(size>128*1024*1024)return {ok:false,error:'生成缓存已满，请稍后重试。'}
          issuedGeneratedPages.set(path,bytes)
          setTimeout(()=>issuedGeneratedPages.delete(path),600000).unref()
          return {ok:true,marker:GENERATED_PAGE_PREFIX+path,adjusted:stats.adjusted,before,checks,selected}
        }catch(e){return {ok:false,error:e instanceof Error&&/^(第[0-9]+页|参考模板)/.test(e.message)?e.message:'本地模板构建失败，请检查版式及内容。'}}
      }
      const parsed = parsePageSpec(String(op?.specJson ?? ''))`)
  change('        const base = await openPptx(perPage[0]!.bytes)',`        if(pageMarkers.length===1&&pageMarkers[0].startsWith(GENERATED_PAGE_PREFIX+'report-')){
          const path=pageMarkers[0].slice(GENERATED_PAGE_PREFIX.length)
          issuedGeneratedPages.delete(path)
          return perPage[0]!
        }
        const base = await openPptx(perPage[0]!.bytes)`)
  return `import {auditAndFit} from ${entry('deck-audit.ts')}
import {auditDeck as nativeDeckAudit,buildDeckPptx as buildDynamicDeck} from '@genoffice/pipelines/slides'
import {renderReport} from ${entry('report-engine.ts')}
import {DOMParser as GroupParser,XMLSerializer as GroupSerializer} from ${dep('@xmldom/xmldom')}
import {zipSync as groupZip,unzipSync as groupUnzip} from ${dep('fflate')}
`+code
}

export function groupPanel(code,replace){
  const change=(a,b)=>{code=replace(code,a,b)}
  const hook='  const loopRef = useRef<AgentLoop | null>(null)'
  change(hook,readFileSync(file('group-run.ts'),'utf8')+'\n'+hook)
  change('    const access: DeckAccess = {',`    zxReportModel.current=(prompt,query,signal,label)=>
      runLlmOnce(prompt,query,undefined,false,signal,16384,label)
    const access: DeckAccess = {`)
  change('    void collectImageAttachments(sentAtts)',`    const zxUseReport=!currentFilePath && !scope && !sentAtts.length &&
      !opts?.slideShot && !historicChat.length && (chat.length===0||opts?.retry||chat.at(-1)?.error) &&
      slidesRef.current.length===1 && !slidesRef.current[0].nodes.length &&
      createsReport(instruction) && (requestedCount(instruction)??1)<=60
    const zxController=zxUseReport?new AbortController():null
    zxReportAbort.current=zxController
    void collectImageAttachments(sentAtts)`)
  change(`        runStartingRef.current = false
        await onBeforeRunRef.current?.()
        if (await window.slidesApi.beginHistoryBatch()) historyBatchActiveRef.current = true
        loop.run(modelInstruction, images)`,`        await onBeforeRunRef.current?.()
        const clean=zxController && !await window.slidesApi.isDirty()
        if (await window.slidesApi.beginHistoryBatch()) historyBatchActiveRef.current = true
        if(zxController && (clean||zxController.signal.aborted)){
          await zxRunReport(instruction,loop,zxController,modelInstruction,zxSkillAccess)
          return
        }
        zxReportAbort.current=null
        runStartingRef.current = false
        loop.run(modelInstruction, images)`)
  change('  const cancel = () => {',`  const cancel = () => {
    if(zxReportCommitting.current)return
    zxReportAbort.current?.abort()`)
  change('  const newChat = () => {',`  const newChat = () => {
    if(zxReportAbort.current)return
    zxSetReference(null)
    zxSetChoice('auto')`)
  change('              <AiSkillsMenu',`              {!currentFilePath && !historicChat.length && (!chat.length || chat.at(-1)?.error) && slidesRef.current.length===1 && !slidesRef.current[0].nodes.length &&
                <select aria-label="PPT 生成风格" title="新建演示文稿时使用。智能选择会根据要求决定是否使用集团模板。" value={zxReference?'reference':zxChoice}
                  onChange={e=>{
                    if(e.target.value==='reference'){zxTemplatePicker.current?.click();return}
                    zxSetReference(null);zxSetChoice(e.target.value as Choice)
                  }} disabled={busy}
                  style={{background:'transparent',color:'inherit',border:0,fontSize:12,maxWidth:108,cursor:'pointer'}}>
                  {Object.entries(modes).map(([id,label])=><option key={id} value={id} style={{color:'CanvasText',background:'Canvas'}}>{label}</option>)}
                  <option value="reference" style={{color:'CanvasText',background:'Canvas'}}>{zxReference?zxReference.name:'使用本地 PPT 模板…'}</option>
                </select>}
              <input type="file" hidden ref={zxTemplatePicker} accept=".pptx,.potx" aria-label="选择本地参考模板" onChange={e=>{
                const file=e.currentTarget.files?.[0]
                if(file)zxSetReference(file)
                e.currentTarget.value=''
              }}/>
              <AiSkillsMenu`)
  return `import {directDeck} from ${entry('deck-director.ts')}
import {modes,createsReport,reportMode,type Choice} from ${entry('report-style.ts')}
import {composeReport} from ${entry('report-compose.ts')}
import {requestedCount,fillSlots} from ${entry('group-plan.ts')}
import {planReport} from ${entry('group-author.ts')}\n`+code
}
