export type Clause={ref:string;id:number;from:number;to:number;chapter:string;start:number;end:number;text:string}
export type Question={q:string;need:string[];group:string}
type Input={docs:Clause[];source:string;old:string;raw:string[];pages:string[];table:string[];revision:string;chapters:string[];rows:Question[]}
declare global{
 interface Window{inputData:Input;lookup:(q:string,list:Clause[])=>{refs:string[];selected:string;missing:string[]}}
}
export const data=window.inputData
export const {docs}=data
export const stages=['收件定版','清洗复核','题集确认','候选建库','质量评测','服务交接']
export const names=['确认制度正文与版本','核对跨页和表格','审查测试题与依据','复核本机候选内容','排查错题并复测','试问并交接问题单']
export const jobs=['比对正文与修改对照表','还原 74 条并检查版面','整理固定题、口语题和跨条题','核对条号和原文映射','逐题检索与比对依据','准备交接']
export const tips=['已区分两份附件。修改对照表含已删除的内容，建议只让正文参与检索。请确认本次使用的版本。','已整理 74 条，有 10 条跨页。请核对三类容易改变原意的内容，先看第九条。','整理了 103 道题。跨条比较需同时找到两条依据。请核对判据，也可以补充你的问题。','已按完整条文建立本机候选。请核对两条长文的回读风险。未向 WeKnora 写入数据。','最值得先看的是批复期限。第八条已经召回，却选中了讲缴费的第九条。可以先试改选证规则。']
export const groups=[9,30,34]
export const rules=[
 ['区分批复与缴费','对询问交易所回复时限的问题，优先选择同时包含收到申请、作出批复的条款。'],
 ['识别同义问法','把口令、泄密、夜间撤销、白天第二段、拟平手数等表述改写为制度术语后重新检索。'],
 ['检查收费依据','询问费用金额时，未找到具体金额或免费条款就留空。'],
 ['补全比较依据','识别期转现数量比较，分别检索标准仓单与其他现货。两种依据齐全才能选用。']
]
export const byRef=(s:string)=>docs.find(d=>d.ref===s)!
export const body=(d:Clause)=>d.text.replace(/^【[^】]+】/,'')
export const loc=(d:Clause)=>'第 '+d.from+(d.from===d.to?'':'–'+d.to)+' 页'
export const title='大连商品交易所交易管理办法'
export const key='zx.dce.v10.'+data.source
const baseCache=new Map<string,ReturnType<typeof window.lookup>>()
function base(q:string){
 if(!baseCache.has(q)){
  if(baseCache.size>480)baseCache.clear()
  baseCache.set(q,window.lookup(q,docs))
 }
 return baseCache.get(q)!
}
export function search(q:string,enabled:number[]){
 let term=q.trim()
 if(enabled.includes(1)){
  term=term.replaceAll('口令','密码').replace('泄密','泄露').replace('谁担责','后果由谁承担')
    .replace('晚上交易的时候','夜盘交易小节').replace('撤销席位','办理席位撤销业务')
    .replace('白天第二段交易','日盘交易第二节').replace('个人客户','客户应当是单位客户还是个人客户')
    .replace('申请当天收市时','申请日闭市时').replace('拟平掉的合约手数','申请合约的平仓数量').replace('已有持仓','相应的持仓量')
 }
 let result=base(term)
 let refs=result.refs.slice()
 let use=result.selected?[result.selected]:[]
 if(enabled.includes(0)&&/席位/.test(term)&&/批复|答复|回复|审批/.test(term)&&!/交费|缴|付|逾期|获批后/.test(term)&&(enabled.includes(4)||!/费|收到.*批复|批复后|交钱/.test(term))){
  const pick=refs.find(r=>/收到.*申请材料.*作出批复/.test(body(byRef(r))))
  if(pick)use=[pick]
 }
 if(enabled.includes(2)&&/几块|多少钱|多少元|年费|收费标准|费用是多少/.test(term)){
  use=use.filter(r=>/\d+\s*元|免费|免收/.test(body(byRef(r))))
 }
 if(enabled.includes(3)&&/期转现/.test(term)&&/仓单/.test(term)&&/其他|其它|以外/.test(term)&&/数量|限制/.test(term)){
  const one=base('以标准仓单申请期转现数量相等').refs.find(r=>/标准仓单数量相等/.test(body(byRef(r))))
  const two=base('标准仓单以外的现货申请期转现不得超过现货买卖数量').refs.find(r=>/不得超过现货买卖数量/.test(body(byRef(r))))
  use=one&&two?[one,two]:[]
  refs=[...new Set([...use,...refs])].slice(0,5)
 }
 return {refs,use,term}
}
export function evaluate(rows:Question[],enabled:number[]){
 return rows.map(row=>{
  const result=search(row.q,enabled)
  const ok=result.use.length===row.need.length&&row.need.every(r=>result.use.includes(r))
  const covered=row.need.every(r=>result.refs.includes(r))
  return {...row,...result,ok,covered,why:ok?'符合':!row.need.length?'应拒答':!covered?'未召回':!result.use.length?'误拒答':row.need.length>1?'缺依据':'选错条'}
 })
}
export type Result=ReturnType<typeof evaluate>[number]
export const summarize=(rows:Result[])=>{
 const positive=rows.filter(r=>r.need.length===1),negative=rows.filter(r=>!r.need.length),pair=rows.filter(r=>r.need.length>1)
 return [positive.filter(r=>r.covered).length+' / '+positive.length,positive.filter(r=>r.ok).length+' / '+positive.length,negative.filter(r=>r.ok).length+' / '+negative.length,pair.filter(r=>r.ok).length+' / '+pair.length]
}
export type Task={id:number;name:string;owner:string;due:string;done:boolean;stage:number;block?:boolean;job?:number;until?:number;hold?:boolean}
export const checks=['检查跨页条款','区分批复与缴费','核对交易时段']
export function jobResult(job:number){
 const found=docs.filter(d=>job===0?d.from!==d.to:job===1?/作出批复|缴纳席位使用费/.test(body(d)):/日盘交易分|均为北京时间/.test(body(d)))
 const note=[found.length+' 条跨页，其中 '+found.filter(d=>d.to-d.from>1).length+' 条跨越两页以上。建议先核对含表格的第三十四条。','第八条从交易所收到申请材料起算，第九条从申请方收到同意批复后起算。请分开核验。','日盘分三个小节，时间以北京时间为准。夜盘具体时间由交易所另行通知。'][job]
 return {note,found}
}
export type Message={me:boolean;text:string;at:number;link?:number}
export type State={step:number;status:'idle'|'run'|'pause'|'review';when:number;checked:number[];tasks:Task[];messages:Message[];rules:number[];extra:Question[];signed:number[];tested:boolean;page:number;tab:number;draft:string;issue:number;trial:string;dark:boolean;history:string[]}
export function fresh():State{return {step:0,status:'idle',when:0,checked:[],tasks:[],messages:[],rules:[],extra:[],signed:[],tested:false,page:1,tab:0,draft:'',issue:84,trial:data.rows[84].q,dark:false,history:[]}}
export function restore():State{
 try{
  const s=JSON.parse(localStorage.getItem(key)||'null')
  if(s&&Object.keys(fresh()).every(k=>k in s)&&s.step===s.signed.length&&s.step>=0&&s.step<=4&&Array.isArray(s.messages)&&s.tab>=0&&s.tab<=6)return s
 }catch{}
 return fresh()
}
export const fmt=(at:number)=>new Date(at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
export const pending=(s:State)=>s.tasks.find(t=>t.block&&!t.done&&t.stage===s.step)
export function status(s:State,i:number){
 if(i===s.step&&pending(s))return '待复核'
 return i<s.step?'已签收':i>s.step?i===5&&s.tested?'仅预览':'待开始':s.status==='idle'?'待开始':s.status==='run'?'执行中':s.status==='pause'?'已暂停':i===4?'待修复':'待确认'
}
export const describe=(a:string[])=>a.join('、')||'留空'
export const inspection=docs.map(d=>{
 const raw=data.raw.slice(d.start-1,d.end).join('').replace(/\s/g,'')
 return {id:d.id,valid:raw===d.ref+body(d).replace(/\s/g,'')}
})
