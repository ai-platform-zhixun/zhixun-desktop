import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const panel=JSON.stringify(fileURLToPath(new URL('../src/committee-panel.tsx',import.meta.url)).replaceAll('\\','/'))
const local=process.env.ZX_MINUTES_LOCAL_SHA256
export const bytes=readFileSync(new URL(local?'../.evidence/committee-minutes.docx':'../src/skills/committee-minutes/assets/template.docx',import.meta.url))
if(local&&createHash('sha256').update(bytes).digest('hex')!==local.toLowerCase())throw Error('本地纪要母版摘要不匹配')

export function withCommittee(file,source,replace){
  const change=(from,to)=>{source=replace(source,from,to)}
  if(file.endsWith('/apps/docs/src/renderer/file-actions.ts')){
    change('function newFile(ctx: FileActionContext)', 'function newFile(ctx: FileActionContext, committee=false)')
    change('ctx.setFooter(null)', `ctx.setFooter(committee && parsed.footerHasPageNumber ? {
      text: parsed.footerText ?? '', pageNumber: parsed.footerHasPageNumber, paras: parsed.footerParas ?? undefined
    } : null)`)
    change('const bytes = await blankDocxBytes()',`const bytes = committee
      ? Uint8Array.from(atob('${bytes.toString('base64')}'),c=>c.charCodeAt(0))
      : await blankDocxBytes()`)
    change("fileName: t('appUntitledDocx'), hash: '', isBlank: true", "fileName: committee?'技术架构委员会会议纪要.docx':t('appUntitledDocx'), hash: '', isBlank: !committee")
    change('ctx.dirtyRef.current = false\n    // same rule', 'ctx.dirtyRef.current = committee\n    // same rule')
    change("ctx.setShowAi(aiPanelInitiallyOpen('aidocs.showAi'))\n    ctx.setStatus(t('appNewDocCreated'))",
      "ctx.setShowAi(committee || aiPanelInitiallyOpen('aidocs.showAi'))\n    ctx.setStatus(committee?'已新建委员会纪要':t('appNewDocCreated'))")
  }
  if(file.endsWith('/apps/docs/src/renderer/ai/AiPanel.tsx')){
    const hook='  const [attachedSkills, setAttachedSkills] = useState<string[]>([])'
    change(hook,hook+'\n  const minutes=useCommittee(editor)')
    change('const sentSkills = attachSkills ? attachedSkillsRef.current : []',
      'const sentSkills = minutes.skills(instruction,attachSkills ? attachedSkillsRef.current : [])')
    change('      <div ref={logRef} className="ai-chat"', '      {minutes.active&&<CommitteePanel editor={editor} minutes={minutes} busy={busy} tracking={trackChanges}/>}\n      <div ref={logRef} className="ai-chat"')
    source='import {CommitteePanel,useCommittee} from '+panel+'\n'+source
  }
  return source
}
