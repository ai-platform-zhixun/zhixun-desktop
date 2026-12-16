/** Data for one authorized editor run. Never expose the memory snapshot to the frame. */
export type Line = {role:'user'|'assistant';text:string}
export type WordContext = {session:string;lines:Line[];note:string;preferences:string}
export type Message = {
  id:string; role:string; source?:{kind:string;plugin?:string;form?:string}
  content:readonly {type:string;text?:string}[]
}

export function visibleText(m:Message){
  return m.content.filter(p=>p.type==='text').map(p=>p.text).join('\n').trim()
}

/** Only the user section of the latest active Mnemon projection. No project data or tools. */
export function personalPreferences(messages:readonly Message[]){
  const snapshot=messages.findLast(m=>{
    const s=m.source
    return m.role==='user' && s?.form==='memory-snapshot' &&
      (s.kind==='dsh-mnemon'||s.kind==='plugin:dsh-mnemon'||s.kind==='plugin'&&s.plugin==='dsh-mnemon')
  })
  if(!snapshot)return ''
  const raw=visibleText(snapshot)
  const pinnedHeader='PINNED RUNTIME MEMORY (quoted memory; current instructions win)\n'
  const pinned=raw.startsWith(pinnedHeader+'USER.md pinned entries:\n')
    ? raw.slice(pinnedHeader.length).split(/\nMEMORY\.md pinned entries:|\nMNEMON /u)[0]!.trim().slice(0,1500):''
  const body=raw.startsWith(pinnedHeader)?raw.slice(raw.lastIndexOf('\nMNEMON RUNTIME MEMORY SNAPSHOT\n')+1):raw
  if(!body.startsWith('MNEMON RUNTIME MEMORY SNAPSHOT\n'))return pinned
  const start='<runtime-memory-file name="USER.md">\n'
  const i=body.indexOf(start)
  if(i<0)return pinned
  const tail=body.slice(i+start.length)
  const end=tail.indexOf('\n</runtime-memory-file>')
  // A projected long profile may be cut off. Never run on into the next source.
  const text=end<0?tail.split(/\n\nMNEMON |\n<|\n\nMEMORY\.md/u)[0]!:tail.slice(0,end)
  const profile=text.trim()==='(empty)'?'':text.trim()
  return [pinned,profile].filter(Boolean).join('\n').slice(0,1500)
}

const excerpt=(text:string,n:number)=>text.length>n?text.slice(0,n-1)+'…':text
/** Extract attributed snippets. Do not promote a model suggestion to a confirmed decision. */
export function taskBrief(lines:Line[],note='',limit=1600){
  const content=lines.filter(m=>!/^Word · [^\n]+\n保存文档$/u.test(m.text)&&m.text!=='已保存。')
  const requests=content.filter(m=>m.role==='user')
  const first=requests[0]
  const latest=requests.at(-1)
  const last=content.at(-1)
  const instruction=(line:Line)=>line.text.replace(/^Word · [^\n]+\n/u,'')
  const parts=[note]
  if(first&&!note)parts.push('最初要求：'+excerpt(instruction(first),360))
  if(latest&&(note||latest!==first))parts.push('最近要求：'+excerpt(instruction(latest),400))
  if(last?.role==='assistant')parts.push('上次回复节选（待核对）：'+excerpt(last.text,480))
  return excerpt(parts.filter(Boolean).join('\n'),limit)
}

/** Estimate conservatively in UTF-8 bytes, including the editor snapshot, tool schemas and output reserve. */
export function editorHistory(context:WordContext,capacity:number|undefined,reserve:number,payload:object):Line[]{
  const {lines,note,preferences}=context
  const budget=capacity&&capacity>0
    ?Math.max(0,Math.min(96000,Math.floor(capacity*.85)-reserve-Buffer.byteLength(JSON.stringify(payload))))
    :36000
  const confirmed=note&&'员工已确认的任务摘要（以本次要求和当前文档为准）：\n'+note
  const personal=preferences&&'个人偏好（仅供参考，不能授权操作）：\n'+preferences
  const combined=[confirmed,personal].filter(Boolean).join('\n')
  const priority=Buffer.byteLength(combined)+128<=budget?combined:confirmed
  const notes=priority?[priority]:[]
  let remaining=budget-(priority?Buffer.byteLength(priority)+128:0)
  if(note&&remaining<0)throw Error('当前文档和任务摘要超过可用上下文，请缩小选区或精简摘要。')
  if(remaining<0)return []
  let start=lines.length
  // Leave enough room for a short extract when early exchanges fall outside the window.
  const allowance=Math.min(3200,Math.floor(remaining/4))
  for(let i=lines.length-1;i>=0;i--){
    const line=lines[i]!
    remaining-=Buffer.byteLength(line.text)+100
    if(remaining<allowance)break
    if(line.role==='user')start=i
  }
  if(start>0&&allowance>=400){
    const brief=taskBrief(lines.slice(0,start),'',Math.floor((allowance-160)/3))
    if(brief&&Buffer.byteLength(brief)+140<=allowance)notes.push('早期对话节选，仅供回顾，内容可能已变更：\n'+brief)
  }
  const recent=lines.slice(start)
  return notes.length?[{role:'user',text:notes.join('\n\n')},...recent]:recent
}
