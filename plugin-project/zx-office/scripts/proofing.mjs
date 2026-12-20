import {resolve} from 'node:path'
const entry=JSON.stringify(resolve(import.meta.dirname,'../src/word-proof.tsx').replaceAll('\\','/'))

export function withProofing(file,code,replace){
  if(!file.includes('/apps/docs/src/renderer/'))return code
  const change=(a,b)=>{code=replace(code,a,b)}
  if(file.endsWith('/components/AiAskPopover.tsx')){
    // A local selection belongs to one send. Never enqueue it for a later cursor position.
    change('  const hostAi = hostOwnsAi()', '  const hostAi = hostOwnsAi() || !editor.state.selection.empty')
    change('      {trigger && !open && showAskTrigger && (',`      {trigger && !open && showAskTrigger && new URL(location.href).searchParams.get('zxEvidence')==='1' ? (
        <div className="ai-ask-trigger zx-ask-group" role="group" aria-label="选中文字操作"
          style={{left:Math.max(8,Math.min(trigger.left,window.innerWidth-310)),top:Math.min(trigger.top,window.innerHeight-48)}}
          onMouseDown={e=>e.preventDefault()}>
          <button onClick={openFromSelection}>{t('aiAskBtn')}</button>
          {actions.map((action,i)=><button key={action} type="button" title={action+' · Ctrl+Alt+'+shortcuts[i]}
            aria-keyshortcuts={'Control+Alt+'+shortcuts[i]}
            onClick={()=>window.dispatchEvent(new CustomEvent('zx-word-suggest',{detail:action}))}>{action}</button>)}
        </div>
      ) : trigger && !open && showAskTrigger && (`)
    return 'import {actions,shortcuts} from '+entry.replace('word-proof.tsx','word-language.ts')+'\n'+code
  }
  if(file.endsWith('/editor/extensions.ts')){
    change('  StreamingTailGuardExtension,','  StreamingTailGuardExtension, AiScopeGuardExtension, GrammarMarksExtension,')
    return "import {AiScopeGuardExtension} from 'zx:guard'\nimport {GrammarMarksExtension} from 'zx:marks'\n"+code
  }
  if(file.endsWith('/components/ContextMenu.tsx')){
    change("          {item(t('appSynonyms'), {",`          {hasSelection && new URL(location.href).searchParams.get('zxEvidence')==='1' &&
            item('核对依据', {
              disabled: isRedactedSelection || !editor.isEditable,
              ai: true,
              key: 'Ctrl+Alt+L',
              onClick: run(() => window.dispatchEvent(new CustomEvent('zx-word-suggest',{detail:'核对依据'}))),
            })}
          {item(t('appSynonyms'), {`)
    change('disabled: !synonymText,','disabled: !synonymText || isRedactedSelection || !editor.isEditable,')
    change("onAiPreset(t('appSynonymsPrompt', { text: synonymText }))","showSynonyms(editor,synonymText,from,to,menu.x,menu.y)")
    return 'import {showSynonyms} from '+entry+'\n'+code
  }
  if(file.endsWith('/ai/tools.ts')){
    // Check native parsed text, not raw tool HTML. Keep all existing marks on
    // plain-language edits and refuse changes before the first transaction.
    change('      replaceInlineRange(editor, range.from, range.to, nodes, track)',`      const only=editor.storage.aiScopeGuard.only
      if(only?.edit){
        const text=nodes.map(n=>n.textContent).join('')
        const original=doc.textBetween(range.from,range.to)
        const reason=original===text?'原句没有变化。':only.polish&&nodes.some(n=>!n.isText)
          ?'请选择普通文字。':only.polish?rewriteWarning(original,text,only.expand):''
        if(reason){
          only.reason=reason
          return fail(t('aiSumReplaceSelection'),reason)
        }
        if(only.polish&&anchor?.isText){
          const marks=anchor.marks.filter(m=>!REVISION_MARK_TYPES.has(m.type.name))
          nodes.splice(0,nodes.length,schema.text(text,marks))
        }
      }
      replaceInlineRange(editor, range.from, range.to, nodes, track)`)
    return 'import {rewriteWarning} from '+entry.replace('word-proof.tsx','word-language.ts')+'\n'+code
  }
  if(file.endsWith('/ai/docs-skill.ts')){
    change('      return buildDocContext(',`      const only=editor.storage.aiScopeGuard.only
      if(only){
        const {from,to,startIndex,endIndex}=frozen.scope
        if(only.doc!==frozen.doc || from!==only.from || to!==only.to)throw Error('选区已变化，请重新选择。')
        setAiScope(editor,startIndex,endIndex)
        const range=editor.storage.aiScopeGuard.range
        if(!range)throw Error('选区不可用')
        only.whole=from<=range.from+Number(frozen.doc.child(startIndex).isTextblock)&&
          to>=range.to-Number(frozen.doc.child(endIndex).isTextblock)
        // replace_selection writes exactly the frozen span and also sets the
        // aiChanged flag on its paragraph. Keep the native block guard for that flag.
        only.start=startIndex
        only.end=endIndex
        only.inline=only.selection.$from.sameParent(only.selection.$to)&&only.selection.$from.parent.inlineContent
        return JSON.stringify(selectionContext(frozen.doc,frozen.scope,only.read,redactTextBetween))
      }
      return buildDocContext(`)
    change('()=>executeTool(', '()=>zxExecute(getEditor(),call,getPageSetup,()=>executeTool(')
    change('        getNotes?.(),\n      )),','        getNotes?.(),\n      ))),')
    return code+`
import {redactTextBetween} from './redact-view'
import {setAiScope} from 'zx:guard'
import {runScopedTool} from 'zx:scope'
import {auditWrite} from `+entry+`
import {selectionContext} from `+entry.replace('word-proof.tsx','word-selection.ts')+`
async function zxExecute(editor,call,setup,execute){
  const store=editor.storage.aiScopeGuard
  const only=store.only
  if(only){
    const {startBlockIndex:start,endBlockIndex:end}=call.input
    const permitted=call.name==='replace_selection'&&only.inline||
      call.name==='replace_blocks'&&!only.inline&&only.whole&&Number.isInteger(start)&&Number.isInteger(end)&&
      start>=only.start&&end<=only.end&&start<=end
    if(only.answer||!permitted||only.doc!==editor.state.doc||!only.selection.eq(editor.state.selection)||!store.range)
      return {isError:true,mutated:false,summary:'未修改选区外的内容',output:'选区已变化或操作超出范围，请重新选择。'}
  }
  store.auditHtml=''
  try{
    const result=await (only?runScopedTool(editor,call,execute):execute())
    if(!result.mutated)return result
    const html=store.auditHtml||call.input.html
    if(typeof html==='string')return auditWrite(result,html,setup,call.input.startBlockIndex??only?.start??0)
    return result
  }finally{store.auditHtml=''}
}
`
  }
  if(file.endsWith('/ai/AiPanel.tsx')){
    change("skill: composeSkills('docs+files+skills', '', [","skill: proofSkill(()=>editorRef.current,composeSkills,'docs+files+skills', '', [")
    const busy='const [busy, setBusy] = useState(false)'
    change('          const finalText = notice.current || (truncated',`          const target=editorRef.current.storage.aiScopeGuard.only
          if(!target?.edit&&(target||editorRef.current.storage.aiScopeGuard.writing)&&!cancelled&&safeReply(baseText)!==baseText)
            notice.current=lastMutation.current?'已修改，请核对正文。':safeReply(baseText)
          if(target?.edit&&!cancelled){
            const current=editorRef.current.state
            const changed=!!lastMutation.current&&lastMutation.current!==target.doc
            if(!changed&&(target.doc!==current.doc||!target.selection.eq(current.selection))){
              notice.current='原文或选区已变化，未修改正文。请重新选择后发送。'
              unsafeReplay.current=true
            }else if(!notice.current){
              notice.current=editReceipt(changed,target.reason)
            }
          }
          const finalText = notice.current || (truncated`)
    change(busy,busy+`
  const [zxReadScope,zxSetRead]=useState('nearby')
  const zxOnly=zxReadScope==='selected'
  const zxLastScope=useRef(null)
  const zxPreviousStrict=useRef(false)
  const [zxScopeNotice,zxScopeMessage]=useState('')
  const zxProof=useWordProof(editor,busy||zxOnly,zxScopeNotice,()=>zxScopeMessage(''))
  useEffect(()=>{
    const reset=()=>{zxSetRead('nearby');zxScopeMessage('')}
    reset()
    zxLastScope.current=null
    editor.on('selectionUpdate',reset)
    return ()=>{editor.off('selectionUpdate',reset)}
  },[editor,filePath])
  useEffect(()=>{
    if(!busy)clearSelectionRun(editor)
    return ()=>{if(busy)clearSelectionRun(editor)}
  },[busy,editor])`)
    const start='    if (!instruction || !loop || loop.busy || pendingSendRef.current) return'
    change(start,start+`
    if(busy||zxProof.active.current){zxScopeMessage('正在处理上一项任务，完成后请再次发送。');return}
    const {doc,selection}=editor.state
    const previous=retryScope===undefined?null:zxLastScope.current
    if(retryScope!==undefined&&(!previous||previous.doc!==doc||!previous.selection.eq(selection))){
      zxScopeMessage('原文或选区已变化，请重新选择后发送。')
      return
    }
    const read=selectionReadScope(instruction,zxOnly?'selected':previous?.read??zxReadScope)
    const strict=read==='selected'
    const sourcesOnly=attachmentsOnly(displayInstruction)
    if(sourcesOnly&&(strict||!zxAssist.enabled)){
      zxScopeMessage('仅凭附件的请求需要启用写作附件并退出严格选区。')
      return
    }
    const intent=selection.empty?'':selectionIntent(instruction)
    if(!selection.empty&&!hasScopeSelection){
      zxScopeMessage('请选中可处理的文字，或取消选区。')
      return
    }
    if(intent==='document'){
      zxScopeMessage('当前仅能修改选中文字。要修改全文，请先取消选区再发送。')
      return
    }
    if(!selection.empty&&read==='document'&&doc.textContent.length>64000){
      zxScopeMessage('正文过长，请改用「参考上下文」并移除全文引用要求。')
      return
    }
    if(selection.empty&&(strict||requiresSelection(instruction))){
      zxScopeMessage('请先选中要修改的文字。')
      return
    }
    if(zxAssist.enabled&&zxAssist.reading.current){zxScopeMessage('正在处理附件，请稍后发送。');return}
    zxScopeMessage('')`)
    change('    const zxOriginal=editorRef.current.state',`    const zxOriginal=editorRef.current.state
    zxLastScope.current={doc,selection,read}
    zxSetRead('nearby')`)
    change('const sentAtts = attachmentsOverride ?? attachmentsRef.current',`const sentAtts = strict||sourcesOnly?[]:attachmentsOverride ?? attachmentsRef.current
    const zxMessageFiles=strict||attachmentsOverride?[]:zxAssist.cards
    const zxEcho=[...sentAtts,...zxMessageFiles]`)
    change('...(sentAtts.length > 0 ? { attachments: sentAtts } : {})','...(zxEcho.length ? {attachments:zxEcho} : {})')
    change('onAddFile={() => void pickAttachments()}','onAddFile={() => void pickAttachments()} fileActions={zxAssist.fileActions}')
    change('const sentSkills = minutes.skills(', 'const sentSkills = strict||sourcesOnly?[]:minutes.skills(')
    change('waitForFullContent(), refreshKbFiles()', 'waitForFullContent(), strict||sourcesOnly?undefined:refreshKbFiles()')
    change('const prompt=await withSkillBodies(instruction,sentSkills)', 'const prompt=sourcesOnly?displayInstruction:strict?instruction:await withSkillBodies(instruction,sentSkills)')
    change('        return loop.run(prompt, images)',`        const job=zxJob.current
        try{
          const run=!strict&&zxAssist.enabled
            ?await zxAssist.prepare(displayInstruction,zxOriginal,trackChangesRef.current,zxSkillAccess.bound)
            :undefined
          if(zxJob.current!==job||generation!==currentDocGeneration())return
          if(doc!==editor.state.doc||!selection.eq(editor.state.selection))throw Error('正文或选区已变化，请重新发送。')
          if(!zxUnified&&zxPreviousStrict.current)loop.reset()
          zxPreviousStrict.current=strict
          if(strict){
            loop.reset()
            window.zxSelectionOnly=true
          }
          if(zxAssist.used.current||run?.mode==='assessment'||run?.sourcesOnly){
            if(!zxUnified&&!strict)loop.reset()
            window.zxNoHistory=true
          }
          if(job&&run?.mode==='assessment')window.zxAssessment={run:job.run,data:run.assessment}
          if(!selection.empty){
            const {from,to}=selection
            const mixed=intent==='edit'&&selection.$from.sameParent(selection.$to)&&mixedFonts(doc.slice(from,to).content.content)
            if(mixed)zxScopeMessage('选区格式不一致，请分段选取后再修改。')
            const expand=expandsSelection(displayInstruction)
            const polish=expand||/润色|压缩|精简|缩短|保持原意|保留原意/.test(displayInstruction)
            const unsafeBlock=expand&&!selection.$from.sameParent(selection.$to)
            editor.storage.aiScopeGuard.only={doc,selection,from,to,read,edit:intent==='edit',expand,polish,
              answer:intent==='answer'||mixed||unsafeBlock,mixed,reason:mixed?'选区格式不一致，请分段修改。':
                unsafeBlock?'请逐段选择需要展开的原文。':undefined}
          }
          if(run)editor.storage.aiScopeGuard.writing=run
          return loop.run(prompt+(run?.context??''),images)
        }catch(err){
          if(zxJob.current!==job)return
          const text='未发送。'+(err instanceof Error&&/^(?:正文|请指定|附件正文合计|附件内容过长|材料过长|请关闭修订|请核对模板|请先|附件已变化)/.test(err.message)?err.message:'请检查附件、选区和模板设置。')
          patchLastAssistant({text,streaming:false})
          if(zxUnified)zxEnd(text,true)
          setBusy(false)
          return
        }`)
    change('      {zxUnified&&zxControls()}',`      {zxUnified&&zxControls()}
      {zxAssist.view}
      {zxProof.view}`)
    change('          <AiPanelSideButton',`          {zxProof.button}
          <AiPanelSideButton`)
    change("              {t(docEmpty ? 'aiEmptyDraftTitle' : 'aiEmptyTitle')}",
      "              {hasScopeSelection?'处理选中文字':zxMinutesStart?'根据材料起草纪要':docEmpty?(zxCards.length?'根据材料起草':'起草新文稿'):t('aiEmptyTitle')}")
    change("              {t(docEmpty ? 'aiEmptyDraftBody1' : 'aiEmptyBody1')}",
      "              {hasScopeSelection?'提问不改正文，改写只限选区。':zxMinutesStart?'点＋添加上会报告和会议记录，再说要填写或核对的内容。':docEmpty?"+
      "(zxCards.length?'选择用途，再补充写给谁、重点写什么。':'选一项补充要求，或点＋添加材料。'):<>"+
      "{t('aiEmptyBody1')}")
    change("{t(docEmpty ? 'aiEmptyDraftBody2' : 'aiEmptyBody2')}", "{t('aiEmptyBody2')}</>}")
    change('{(docEmpty ? DRAFT_STARTER_PROMPTS : EDIT_STARTER_PROMPTS).map((p) => (',
      '{starters(hasScopeSelection,zxMinutesStart,docEmpty,zxCards.length>0,EDIT_STARTER_PROMPTS.map(p=>t(p))).map(({label,prompt}) => (')
    change('                  key={p}\n                  className="ai-starter"', '                  key={label} title={prompt}\n                  className="ai-starter"')
    change('                    setInput(t(p))',`                    setInput(applyStarter(input,prompt,zxStarter.current))
                    zxStarter.current=prompt`)
    change('                  {t(p)}','                  {label}')
    change("data-tip={t('aiScopeSelectionTip')}",'data-tip="只修改选中文字，点击预览原文"')
    change("{t('aiScopeSelection', { words: countWords(selectionText) })}",'只改选区 · {Array.from(selectionText).length} 字')
    change('onClick={clearScopeSelection}', 'disabled={busy} onClick={clearScopeSelection}')
    change('                    {scopePreviewOpen && (',`                    <select className="zx-read-scope" aria-label="本次参考范围" value={zxReadScope}
                      disabled={busy||zxProof.checking} onChange={e=>{zxSetRead(e.target.value);zxScopeMessage('')}}>
                      <option value="nearby">参考上下文</option>
                      <option value="document">参考全文</option>
                      <option value="selected">仅读选区</option>
                    </select>
                    {zxOnly&&<div className="zx-read-note">本次发送不使用附件、技能或历史对话</div>}
                    {scopePreviewOpen && (`)
    change('          onQueue={enqueueDraft}',"          onQueue={()=>zxScopeMessage('请等当前任务完成后再发送，输入内容已保留。')}")
    change('queuePlaceholder={AI_QUEUE_LABELS[lang].queuePlaceholder}', 'queuePlaceholder="正在处理，可以先写下一条要求"')
    change('  if (!open) {',`  const zxAssist=useWordAssist({editor,filePath,only:zxOnly,busy:busy||zxProof.checking,manual:attachedSkills,minutes,
    workspace:zxSpace?.workspace??'',session:zxId,tracking:trackChanges,
    commit:(from,to,value,zxTurn)=>zxAdoptText(editor,from,to,value,
      trackChangesRef.current?{author:aiRevisionAuthor(),zxTurn}:undefined,closeHistory),
    draft:zxDraft,expandPanel:onExpand,enabled:zxUnified&&new URL(location.href).searchParams.get('zxEvidence')==='1'})
  const zxMinutesStart=zxAssist.enabled&&minutes.active&&minutes.enabled&&!zxOnly
  const zxCards=[...attachments,...zxAssist.cards]
  if (!open) {`)
    change('  const pickAttachments = async () => mergeAttachments(await window.desktop.pickAttachments())',`  const pickAttachments = async () => {
    if(zxOnly||busy||zxProof.active.current){zxScopeMessage(zxOnly?'仅读选区时不使用附件。':'请等当前任务完成后再添加。');return}
    const result=await window.desktop.pickAttachments()
    if(!result)return
    const accepted=result.accepted.filter(a=>!a.zxTicket)
    mergeAttachments({...result,accepted})
    if(zxAssist.enabled)await zxAssist.add(result.accepted.filter(a=>a.zxTicket))
  }`)
    change('  const onPasteFiles = async (files: File[]) => {',`  const onPasteFiles = async (files: File[]) => {
    if(zxAssist.enabled){
      const word=files.filter(f=>/\\.(docx|txt)$/i.test(f.name))
      await zxAssist.add(word)
      files=files.filter(f=>!word.includes(f))
    }`)
    change('  const removeAttachment = (path: string) =>','  const removeAttachment = (path: string) => zxAssist.remove(path)||')
    change('hasScopeSelection || attachments.length','hasScopeSelection || zxCards.length')
    change('                {attachments.length > 0 && (','                {zxCards.length > 0 && (')
    change('                    {attachments.map((a) =>','                    {zxCards.map((a) =>')
    change('className="ai-attachment-card" data-tip={a.path}', 'className="ai-attachment-card" data-tip={a.path.startsWith("word:")?a.name:a.path}')
    change('{formatAttachmentSize(a.sizeBytes)}','{a.sizeBytes?formatAttachmentSize(a.sizeBytes):"写作附件"}')
    change('    if (hideRail) return null','    if (hideRail) return zxAssist.view')
    change('      <button\n        className="ai-rail"','      <>{zxAssist.view}<button\n        className="ai-rail"')
    change('        <GensparkMark size={22} />\n      </button>', '        <GensparkMark size={22} />\n      </button></>')
    return "import {closeHistory} from '@tiptap/pm/history'\nimport {zxAdoptText} from './protocol'\n"+
      "import {attachmentsOnly,requiresSelection,safeReply} from "+entry.replace('word-proof.tsx','word-draft.ts')+"\nimport {useWordAssist} from "+entry.replace('word-proof.tsx','word-assist.tsx')+"\n"+
      'import {selectionIntent,selectionReadScope,mixedFonts,editReceipt,expandsSelection} from '+entry.replace('word-proof.tsx','word-selection.ts')+'\n'+
      'import {useWordProof,proofSkill,clearSelectionRun} from '+entry+'\n'+code
  }
  return code
}
