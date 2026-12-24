import {finalize,extractFields,inspectText,pageSequence,suggest,type Choice,type Line,type Suggestion} from './cleaning.ts'
import type {Source} from './corpus.ts'
import type {Model} from './model.ts'
import {Notice,type TaskInfo} from './shared.ts'

export type Preparation={model:string;fields:Record<string,string>;suggestions:Suggestion[];warning:string}
export type Scan={blocked?:string;pending:number;open:number;line?:number;issue?:string;pages:number[];groups:string[];risk:number}
export function impact(issue:string){
 switch(issue){
  case '疑似缺件':return '正文引用了其他材料。核对附件是否齐全，缺件时登记待补。'
  case '疑似错字':return '可能有数字或文字识别错误。对照原件核实金额、期限与单位。'
  case '条号跳号':return '检查是否缺页或仅收到节选，避免把缺失条款当作制度空白。'
  case '条号重复':return '同一条号可能指向不同内容。对照发布版本，逐条核实。'
  case '正文缺失':return '条号缺少对应内容。请核对原件，避免检索到空条款。'
  case '表格或列表':return '检查表头、单位与每一行的对应关系。无法还原时先补齐材料。'
  case '同行多条':return '多个条号在同一段，检索时容易混入其他条款。确认是独立条款后再拆分。'
  case '章节限定':return '章名可能限定适用范围。保留为章节标题后，会随所属条款参与检索。'
  case '施行信息':return '核实生效时间和适用版本。作为版本信息留档后，该段不单独参与检索。'
  case '附件内容':return '仅留档的附件不参与检索。如包含业务条件，请先核实能否单独治理。'
  case '重复段落':return '检查相同内容是否适用于不同范围。仅在确认为重复噪声时排除。'
  case '前言信息':return '核实文号和适用范围。版本与前言只留在原件，重要限制需保留在条款中。'
  case '疑似页脚':return '核对页码和总页数，排除后不写入清洗稿，原件仍保留。'
  default:return '请对照原件核实适用主体、期限和例外条件。'
 }
}

export function rank(l:Line){
 if(l.choice?.action==='hold')return 6
 if(['疑似缺件','疑似错字','条号重复','正文缺失','表格或列表','条号跳号'].includes(l.issue))return 0
 if(['同行多条','附件内容','章节限定','重复段落'].includes(l.issue))return 1
 return l.issue==='疑似页脚'?3:2
}
export function prioritize(lines:Line[]){
 return lines.filter(l=>l.pending).sort((a,b)=>rank(a)-rank(b)||a.line-b.line)
}
export function scan(source:Source,decisions?:Record<number,Choice>):Scan{
 const report=inspectText(source.text,decisions,source.excerpt)
 const {lines,pending}=report
 if(decisions&&!pending){
   try{finalize(report)}
   catch(error){
     const blocked=error instanceof Error?error.message:'请检查清洗稿。'
     return {pending,open:1,blocked,risk:0,pages:[],groups:['清洗稿异常']}
   }
 }
 const todo=prioritize(lines)
 const first=todo[0]
 return {pending,open:todo.filter(l=>l.choice?.action!=='hold').length,line:first?.line,issue:first?.issue,
  risk:first?rank(first):4,pages:pageSequence(lines),groups:[...new Set(todo.map(l=>l.issue||'待补材料'))]}
}
export function priority(item:TaskInfo){
 if(item.hold&&!item.scan?.open)return 9
 if(item.scan?.blocked)return 0
 if(item.step===1&&item.pending===0)return 2
 if(item.step<=1)return item.scan?.risk??4
 return item.step===6?10:5
}

export async function prepare(source:Source,model:Model,signal:AbortSignal):Promise<Preparation>{
 const {lines}=inspectText(source.text,{},source.excerpt)
 const ordered=prioritize(lines)
 const failures:string[]=[]
 let fields:Record<string,string>={}
 let suggestions:Suggestion[]=[]
 try{fields=await extractFields(source.text,model.generate,signal)}
 catch{signal.throwIfAborted();failures.push('登记项')}
 if(ordered.length){
   try{suggestions=await suggest(lines,model.generate,signal,ordered.slice(0,10))}
   catch{signal.throwIfAborted();failures.push('段落建议')}
 }
 if(!Object.keys(fields).length&&!suggestions.length)throw new Notice('AI 预审未取得可核实的结果，已保留原件和本机检查。')
 return {fields,suggestions,model:model.id,warning:failures.length?failures.join('、')+'未取得结果，请人工核对。':''}
}
