import {layouts,type Kind,type GroupPage} from './group-plan.ts'

type Fact={label:string,value:string,amount:string,unit:string}
type Topic={name:string,facts:Fact[]}
type Assignment={layout:Kind,topic?:Topic}

export function topics(query:string):Topic[]{
  if(!/各占一页|每[个项行条][^\n。]{0,10}一页|一[项条行]一页/.test(query))return []
  const result:Topic[]=[]
  for(const line of query.split(/[\n；;]/)){
    const m=line.trim().match(/^([^：:，。]{2,15})[：:](.+)$/)
    if(!m)continue
    const facts:Fact[]=[]
    for(const source of m[2].replace(/。$/,'').split(/[，、,]/)){
      const field=source.trim().match(/^([^\d+\-]{1,6}?)\s*(\d+(?:\.\d+)?)\s*([\u4e00-\u9fa5%％]{1,3})$/)
      if(!field||field[2].length+field[3].length>8){facts.length=0;break}
      facts.push({label:field[1],amount:field[2],unit:field[3],value:field[2]+field[3]})
    }
    if(facts.length>=2&&facts.length<=4)result.push({name:m[1],facts})
  }
  return result
}

export const outlineTypes=Object.entries(layouts).map(([id,[,label]])=>id+' '+label).join('、')

// Distribute only between layouts that can carry every supplied metric. Preserve generic slide choices.
export function assign(titles:string[],subjects:Topic[],choices:unknown,query:string){
  const pages:Assignment[]=[]
  const uses=new Map<Kind,number>()
  const subjectIndices=subjects.map(t=>titles.findIndex(s=>s.includes(t.name)))
  const matched=subjects.length&&subjectIndices.every((i,j)=>i>0&&subjectIndices.indexOf(i)===j&&
    (!/按给定顺序|依次|按原顺序/.test(query)||!j||i>subjectIndices[j-1]))
  if(subjects.length&&!matched)throw Error('各专题必须在标题中逐一保留原名，每项一页，按原顺序，不合并')
  titles.forEach((title,i)=>{
    const pref=Array.isArray(choices)?choices[i]:undefined
    const preferred:Kind=typeof pref==='string'&&Object.hasOwn(layouts,pref)?pref as Kind:'pair'
    const topic=subjects[subjectIndices.indexOf(i)]
    let layout:Kind=i===0?'cover':preferred==='cover'?'pair':preferred
    if(topic){
      const f=topic.facts
      const candidates:Kind[]=f.length===4?['grid']:f.length===3?['lanes','branch']:['mirror','focus']
      if(f.length===4&&f.every(x=>x.value.length<=6))candidates.push('metrics')
      // Stocks and flows are not comparable, even when both are measured in the same unit.
      const stock=f.map(x=>/库存|余额|存量|结余|期末|期初/.test(x.label))
      if(f.length===2&&stock[0]===stock[1]&&f[0].unit===f[1].unit&&
        f.some(x=>Number(x.amount)>0)&&!/仅.*(?:文字|文本)|不要图表|不用图表|禁止图表/.test(query))candidates.unshift('bars')
      if(f.length===3)candidates.push('evidence')
      candidates.push('matrix')
      const score=(k:Kind)=>(uses.get(k)??0)*2+(k===pages.at(-1)?.layout?7:0)+(k===preferred?-1.5:0)
      layout=candidates.sort((a,b)=>score(a)-score(b))[0]
    }
    uses.set(layout,(uses.get(layout)??0)+1)
    pages.push({layout,topic})
  })
  return pages
}

export function briefFor(assignment:Assignment,title:string){
  const {topic,layout}=assignment
  if(!topic)return title+'，首选 '+layout
  return title+'，专页固定用 note，按顺序解读 '+topic.facts.map(f=>f.label+f.value).join('、')+'。text 共 '+(topic.facts.length+4)+' 项'+
    (layout==='lanes'||layout==='mirror'?'。每个关注短语用“分析角度｜检查动作”合成一个字符串，两段各不超过八字':'')
}

// Keep a new follow-up distinct from a task already assigned in the source.
export function topicAdvice(action:string,query:string,topic=''){
  const task=action.trim().replace(/^建议[：:]?/,'').trim()
  const suggest=(s:string)=>/^建议/.test(s)?s:'建议'+s
  for(const match of query.matchAll(/(?:^|[。；，\n])\s*(已确认([^，。；\n]{0,12}?)由([^，。；\n]{1,10}?)负责([^，。；\n]{3,24}))(?=[，。；\n]|$)/g)){
    const [,confirmed,time,owner,item]=match
    const variants=[item]
    // Accept an omitted object only on its own topic, with the same assignee and verb.
    if(topic.length>=2&&item.endsWith(topic)&&/^(?:试行|试点|开展|启动|实施|推进)$/.test(item.slice(0,-topic.length)))
      variants.push(item.slice(0,-topic.length))
    for(const verb of variants){
      const phrases=[owner+time+verb,owner+time+'负责'+verb]
      for(const prefix of [time,'']){
        phrases.push(prefix+'由'+owner+'负责'+verb,prefix+owner+'负责'+verb,prefix+owner+verb)
        if(verb===item)phrases.push(prefix+verb)
      }
      for(const known of phrases){
        if(!task.startsWith(known))continue
        const tail=task.slice(known.length).trim()
        if(!tail||tail==='。')return confirmed
        if(/^并非/.test(tail))continue
        const extra=tail.match(/^(?:并且|并|，另建议|，建议|，另|，|、)(.+)$/)?.[1]?.trim()
        if(extra)return suggest(extra)
      }
    }
  }
  return suggest(task)
}

// The writer supplies analysis. Copy source labels and quantities without making the model retype them.
export function compose(assignment:Assignment|undefined,input:GroupPage,query=''):GroupPage{
  if(!assignment?.topic)return input
  const {topic}=assignment
  let {layout}=assignment
  const f=topic.facts
  const [title,lead,...body]=input.text
  if(!title.includes(topic.name)||input.text.length!==f.length+4||input.text.some(x=>typeof x!=='string'||!x.trim()))
    throw Error('专题需用note，标题、结论、各指标关注点、核查依据、建议，共'+(f.length+4)+'项')
  const check=body[f.length],action=body[f.length+1]
  if(layout!=='lanes'&&layout!=='mirror'){
    for(let j=0;j<f.length;j++)body[j]=body[j].replace(/[｜|]/g,' · ')
  }
  const advice=topicAdvice(action,query,topic.name)
  // A compact metric card has less room than a quadrant. Preserve the copy in a larger slot.
  if(layout==='metrics'&&(lead.length>28||body.slice(0,f.length).some(x=>x.length>14)))layout='grid'
  if(layout==='matrix'&&body.slice(0,f.length).some(x=>x.length>14))layout=f.length===4?'grid':f.length===3?'evidence':'mirror'
  const head=[title,lead]
  const full=f.map(x=>x.label+x.value)
  const detail=(j:number)=>{
    const parts=body[j].split(/[｜|]/)
    return parts.length===2&&parts.every(x=>x.trim())?parts:[f[j].label+'核查',body[j]]
  }
  const items=f.flatMap((x,j)=>[x.label,x.value,body[j]])
  switch(layout){
    case 'grid':return {layout,text:[...head,...items,check+'。'+advice]}
    case 'metrics':return {layout,text:[title,lead,...f.flatMap((x,j)=>[x.value,x.label,body[j]])]}
    case 'lanes':return {layout,text:[...head,...f.flatMap((x,j)=>[x.label,x.value,...detail(j)]),check+'。'+advice]}
    case 'branch':return {layout,text:[...head,topic.name.slice(0,8),...f.flatMap((x,j)=>[x.label,x.value+' · '+body[j]]),'本期记录',advice]}
    case 'evidence':return {layout,text:[...head,...f.flatMap((x,j)=>[x.label,body[j]]),check+'。'+advice],
      rows:[['项目','记录'],...f.map(x=>[x.label,x.value])]}
    case 'matrix':return {layout,text:[...head,advice],rows:[['指标','原始记录','关注事项'],...f.map((x,i)=>[x.label,x.value,body[i]])]}
    case 'mirror':return {layout,text:[...head,...f.flatMap((x,j)=>[x.label,x.value,...detail(j)]),check,advice]}
    case 'bars':return {layout,text:[...head,full.join('，')+'。'+advice],rows:[['项目','记录（'+f[0].unit+'）'],...f.map(x=>[x.label,x.amount])]}
    case 'focus':return {layout,text:[...head,f[0].label,f[0].value,full[1],f[0].label,body[0],f[1].label,body[1],'核对依据',check,advice]}
    default:throw Error('专题版式不支持')
  }
}
