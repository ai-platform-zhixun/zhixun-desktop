import React,{useEffect,useState} from 'react'
import type {Editor} from '@tiptap/core'
import {askOffice,type Catalog} from './skill-request.ts'
import {inspect,prefix,sections,skillName,validate,type Line,type Key,type Finding} from './skills/committee-minutes/scripts/check.ts'
import './committee.css'

function readLines(editor:Editor){
  const lines:Line[]=[]
  editor.state.doc.forEach((node,start)=>{
    const style=node.attrs.styleId
    if(typeof style!=='string'||!style.startsWith(prefix))return
    const key=style.slice(prefix.length) as Key
    if(!Object.hasOwn(sections,key))return
    const heading=key==='Board'||key==='Title'
    const body=key==='Brief'||key==='Resolution'
    const size=heading?84:key==='Imprint'?24:32
    let format=''
    node.forEach((run,offset)=>{
      if(!run.isText||!run.text?.trim())return
      const attrs=run.marks.find(mark=>mark.type.name==='docTextStyle')?.attrs
      const label=(key==='Chair'||key==='Attendees')&&offset<node.textContent.indexOf('：')+1
      if(attrs?.sizeHalfPoints!==size)format='请核对字号'
      else if(heading&&String(attrs.color).replace('#','').toUpperCase()!=='DA0000')format='请核对红头颜色'
      else if(attrs.eastAsiaFont!==(heading?'宋体':label?'黑体':'仿宋'))format='请核对字体'
    })
    if(body&&(node.attrs.lineRawTwips!==579||node.attrs.lineRule!=='exact'))format='请核对正文行距'
    if(['Imprint','Print','Record','Copies'].includes(key)&&!node.attrs.borderLines&&!node.attrs.borders)format='请核对分隔线'
    if(key==='Chair'&&!node.attrs.pageBreakBefore)format='请核对名单分页'
    lines.push({key,text:node.textBetween(0,node.content.size,'','\t'),pos:start+1,length:node.content.size,format})
  })
  return lines
}
export function fillMinutes(editor:Editor,slots:ReturnType<typeof inspect>['slots'],values:Iterable<[string,unknown]>){
  const live=inspect(readLines(editor))
  const changes: {from:number;to:number;value:string}[]=[]
  for(const [field,raw] of values){
    const value=String(raw).trim()
    if(!value)continue
    const warning=validate(field,value)
    if(warning)throw Error(field+' · '+warning)
    if(!live.slots[field]||JSON.stringify(live.slots[field])!==JSON.stringify(slots[field]))throw Error('正文已变化，请重新核对')
    for(const {from,to} of live.slots[field]){
      if(editor.state.doc.textBetween(from,to)!=='【'+field+'】')throw Error('填写位置发生变化，请重新定位')
      changes.push({from,to,value})
    }
  }
  if(!changes.length)throw Error('请至少填写一项')
  const tr=editor.state.tr
  for(const {from,to,value} of changes.sort((a,b)=>b.from-a.from)){
    const marks=tr.doc.resolve(from).nodeAfter?.marks
    tr.replaceWith(from,to,editor.schema.text(value,marks))
  }
  editor.view.dispatch(tr)
  if(!editor.state.doc.eq(tr.doc))throw Error('请检查文档保护和修订状态')
  return changes.length
}

export function useCommittee(editor:Editor){
  const [revision,refresh]=useState(0)
  const [enabled,setEnabled]=useState<boolean>()
  const [checked,setChecked]=useState(true)
  const active=React.useMemo(()=>{
    const found=new Set<string>()
    editor.state.doc.nodesBetween(0,Math.min(2048,editor.state.doc.content.size),node=>{
      if(node.attrs.styleId?.startsWith(prefix))found.add(node.attrs.styleId.slice(prefix.length))
      return false
    })
    return ['Board','Title','Brief','Resolution'].every(key=>found.has(key))
  },[editor,revision])
  useEffect(()=>{
    if(!active)return
    let alive=true
    const update=()=>refresh(n=>n+1)
    const load=()=>void askOffice<Catalog>({}).then(c=>{
      if(alive)setEnabled(c.entries.some(e=>e.name===skillName)&&!c.hidden.includes(skillName))
    },()=>{if(alive)setEnabled(false)})
    load()
    editor.on('update',update)
    window.addEventListener('zx-office-skills-changed',load)
    return ()=>{alive=false;editor.off('update',update);window.removeEventListener('zx-office-skills-changed',load)}
  },[editor,active])
  const review=React.useMemo(()=>inspect(active?readLines(editor):[]),[editor,active,revision])
  function skills(instruction:string,manual:string[]){
    if(!active||!checked||!enabled||/(?:不要|不用|禁用|无需|别|不使用|不启用|关闭)(?:自动|使用|调用|任何|所有|全部|的|匹配|选择|启用|\s)*(?:技能|skills?|技术架构委员会会议纪要)/i.test(instruction))return manual
    return Array.from(new Set([skillName,...manual]))
  }
  return {active,review,skills,checked,enabled,setChecked}
}

export function CommitteePanel({editor,minutes,busy,tracking}:{
  editor:Editor;minutes:ReturnType<typeof useCommittee>;busy:boolean;tracking:boolean
}){
  const [open,toggle]=useState(false)
  const [notice,tell]=useState('')
  const {findings,slots}=minutes.review
  function go(issue:Finding){
    if(!issue.from)return
    editor.chain().focus().setTextSelection({from:issue.from,to:issue.to}).scrollIntoView().run()
  }
  function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=e.currentTarget
    const values=new FormData(form)
    if(busy||tracking||!editor.isEditable||editor.view.composing)return tell('请先结束写作、修订或只读状态')
    try{
      const count=fillMinutes(editor,slots,values)
      form.reset()
      tell('已填写 '+count+' 处，可在正文中撤销')
    }catch(err){tell(err instanceof Error?err.message:'填写失败')}
  }
  return <section className="zx-minutes" aria-label="委员会纪要">
    <button type="button" className="zx-minutes-open" aria-expanded={open} onClick={()=>toggle(!open)}>
      <strong>纪要校核</strong><span>{findings.length?findings.length+' 项待核':'请复核会议原始记录'} {open?'收起':'展开'}</span>
    </button>
    <div hidden={!open} className="zx-minutes-list">
      {minutes.enabled?<label><input type="checkbox" checked={minutes.checked} onChange={e=>minutes.setChecked(e.target.checked)}/> 自动使用纪要技能</label>:
        <p>{minutes.enabled===undefined?'正在核对技能权限':'纪要技能未启用，可在本机填写与校核'}</p>}
      <p>仅填空缺，保留已写内容。结论须以会议记录为准。</p>
      <form onSubmit={submit} onInput={()=>tell('')}>
        {findings.map((issue,i)=><div className="zx-minutes-row" key={issue.field??issue.message+i}>
          <button type="button" disabled={!issue.from} title="定位到正文" onClick={()=>go(issue)}>{issue.field||issue.message}</button>
          {issue.field&&<input aria-label={issue.field} name={issue.field} autoComplete="off" maxLength={4000}
            placeholder={issue.field.endsWith('日期')?'如 2027年3月15日':slots[issue.field].length>1?'同时填写两处':'待确认'}/>}
        </div>)}
        {!!Object.keys(slots).length&&<button type="submit" disabled={busy||tracking}>填写到正文</button>}
        {tracking&&<p>修订模式下请直接在正文修改</p>}
        <p role="status">{notice}</p>
      </form>
    </div>
  </section>
}
