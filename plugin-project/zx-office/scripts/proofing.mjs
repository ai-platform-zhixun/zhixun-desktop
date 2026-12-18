import {resolve} from 'node:path'
const entry=JSON.stringify(resolve(import.meta.dirname,'../src/word-proof.tsx').replaceAll('\\','/'))

export function withProofing(file,code,replace){
  if(!file.includes('/apps/docs/src/renderer/'))return code
  const change=(a,b)=>{code=replace(code,a,b)}
  if(file.endsWith('/components/AiAskPopover.tsx')){
    change('      {trigger && !open && showAskTrigger && (',`      {trigger && !open && showAskTrigger && new URL(location.href).searchParams.get('zxEvidence')==='1' ? (
        <div className="ai-ask-trigger zx-ask-group" style={{left:Math.min(trigger.left,window.innerWidth-206),top:Math.min(trigger.top,window.innerHeight-48)}}
          onMouseDown={e=>e.preventDefault()}>
          <button onClick={openFromSelection}>{t('aiAskBtn')}</button>
          <button onClick={()=>window.dispatchEvent(new Event('zx-check-evidence'))}>核对依据</button>
        </div>
      ) : trigger && !open && showAskTrigger && (`)
    return code
  }
  if(file.endsWith('/editor/extensions.ts')){
    change('  StreamingTailGuardExtension,','  StreamingTailGuardExtension, AiScopeGuardExtension, GrammarMarksExtension,')
    return "import {AiScopeGuardExtension} from 'zx:guard'\nimport {GrammarMarksExtension} from 'zx:marks'\n"+code
  }
  if(file.endsWith('/components/ContextMenu.tsx')){
    change('disabled: !synonymText,','disabled: !synonymText || isRedactedSelection || !editor.isEditable,')
    change("onAiPreset(t('appSynonymsPrompt', { text: synonymText }))","showSynonyms(editor,synonymText,from,to,menu.x,menu.y)")
    return 'import {showSynonyms} from '+entry+'\n'+code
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
        return JSON.stringify({startIndex,endIndex,selected:redactTextBetween(editor.getJSON(),from,to)})
      }
      return buildDocContext(`)
    change('()=>executeTool(', '()=>zxExecute(getEditor(),call,getPageSetup,()=>executeTool(')
    change('        getNotes?.(),\n      )),','        getNotes?.(),\n      ))),')
    return code+`
import {redactTextBetween} from './redact-view'
import {setAiScope} from 'zx:guard'
import {runScopedTool} from 'zx:scope'
import {auditWrite} from `+entry+`
async function zxExecute(editor,call,setup,execute){
  const store=editor.storage.aiScopeGuard
  const only=store.only
  if(only){
    const {startBlockIndex:start,endBlockIndex:end}=call.input
    const permitted=call.name==='replace_selection'&&only.start===only.end||
      call.name==='replace_blocks'&&only.whole&&Number.isInteger(start)&&Number.isInteger(end)&&
      start>=only.start&&end<=only.end&&start<=end
    if(!permitted||only.doc!==editor.state.doc||!store.range)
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
    change(busy,busy+`
  const [zxOnly,setZxOnly]=useState(false)
  const [zxScopeNotice,zxScopeMessage]=useState('')
  useEffect(()=>{
    if(!busy)clearSelectionRun(editor)
    return ()=>{if(busy)clearSelectionRun(editor)}
  },[busy,editor])`)
    const start='    if (!instruction || !loop || loop.busy || pendingSendRef.current) return'
    change(start,start+`
    if(zxOnly&&(editor.state.selection.empty||(attachmentsOverride??attachmentsRef.current).length||
        (attachSkills&&attachedSkillsRef.current.length))){
      zxScopeMessage('请先选中文字并移除附件和技能。')
      return
    }
    zxScopeMessage('')`)
    change('const prompt=await withSkillBodies(instruction,sentSkills)', 'const prompt=zxOnly?instruction:await withSkillBodies(instruction,sentSkills)')
    change('        return loop.run(prompt, images)',`        if(zxOnly){
          if(zxOriginal.doc!==editor.state.doc||!zxOriginal.selection.eq(editor.state.selection)){
            const text='文档或选区已变化，请重新选择。'
            patchLastAssistant({text,streaming:false})
            if(zxUnified)zxEnd(text,true)
            setBusy(false)
            return
          }
          loop.reset()
          const {from,to}=zxOriginal.selection
          editor.storage.aiScopeGuard.only={doc:zxOriginal.doc,from,to}
          window.zxSelectionOnly=true
        }
        return loop.run(prompt, images)`)
    change('      {zxUnified&&zxControls()}',`      {zxUnified&&zxControls()}
      {zxAssist}
      <WordProof editor={editor} busy={busy} only={zxOnly} toggle={value=>{setZxOnly(value);zxScopeMessage('');loopRef.current?.reset()}} notice={zxScopeNotice}/>`)
    change('  if (!open) {',`  const zxAssist=useWordAssist({editor,filePath,only:zxOnly,busy,manual:attachedSkills,minutes,closeHistory,
    expanded:open,expandPanel:onExpand,enabled:zxUnified&&new URL(location.href).searchParams.get('zxEvidence')==='1'})
  if (!open) {`)
    change('    if (hideRail) return null','    if (hideRail) return zxAssist')
    change('      <button\n        className="ai-rail"','      <>{zxAssist}<button\n        className="ai-rail"')
    change('        <GensparkMark size={22} />\n      </button>', '        <GensparkMark size={22} />\n      </button></>')
    return "import {closeHistory} from '@tiptap/pm/history'\nimport {useWordAssist} from "+entry.replace('word-proof.tsx','word-assist.tsx')+"\n"+
      'import {WordProof,proofSkill,clearSelectionRun} from '+entry+'\n'+code
  }
  return code
}
