import {inspectText} from './cleaning.ts'
import {checks,Notice,type State,type Turn} from './shared.ts'

/** Only unique verbatim quotes can add links. The model never supplies line numbers. */
export function citations(text:string,reply:string,focus?:number){
 const lines=text.split(/\r\n|\r|\n/u)
 const refs=new Set<number>(focus?[focus]:[])
 for(const match of Array.from(reply.matchAll(/「([^「」\r\n]{5,120})」/gu)).slice(0,16)){
   const fragment=match[1]!
   const index=lines.findIndex(raw=>raw.includes(fragment))
   if(index>=0&&!lines.some((raw,i)=>i!==index&&raw.includes(fragment)))refs.add(index+1)
   if(refs.size>=5)break
 }
 return Array.from(refs)
}

export function appendTurn(s:State,turn:Turn){
 s.thread=[...(s.thread??[]).slice(-19),turn]
}

export function checkSource(s:State,tool:unknown,request:string):Turn|undefined{
 const search=/^查找\s+([^\r\n]+)$/u.exec(request)?.[1]?.trim()
 const name=tool??(search?'search':Object.keys(checks).find(k=>checks[k as keyof typeof checks]===request))
 if(name===undefined)return
 if(typeof name!=='string'||!Object.hasOwn(checks,name)||name==='search'&&!search)throw new Notice('请选择本机检查，或输入“查找 关键词”。')
 if(!s.source.text.trim())throw new Notice('请先添加一份材料。')
 const {lines}=inspectText(s.source.text,s.clean?.decisions,s.mode==='pilot'||s.source.excerpt)
 const hits=lines.filter(l=>{
   if(name==='search')return l.raw.includes(search!)
   if(name==='pending')return l.pending
   if(name==='limits')return /除外|另有|除非|不得|无故|严禁|不予|禁止|但[是，]|例外|无需|仅限|不退|免于/u.test(l.raw)
   return /[0-9０-９一二三四五六七八九十百千万亿两]+\s*(?:个)?(?:交易|工作|自然)?[天年月日周时分元秒%％]|期限|逾期|到期|费用|使用费|金额/u.test(l.raw)
 })
 const selected=hits.slice(0,8)
 const summary=name==='pending'?[...new Set(hits.map(l=>l.issue||'待核实'))].slice(0,5).join('、'):''
 const reply=(hits.length?'原文中找到 '+hits.length+' 段'+(summary?'，涉及'+summary:'')+'。'+(hits.length>8?'先列出前 8 段。':'')+'点击下方摘录可定位原文。':'未发现匹配的段落。')+
  (name==='search'?'':name==='pending'?' 此结果按当前处理记录计算。':' 仅按关键词筛查，请结合上下文核实。')
 return {request:search?request:checks[name as keyof typeof checks],reply,speaker:'本机检查',step:Math.min(s.step,5),lines:selected.map(l=>l.line)}
}
