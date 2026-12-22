/** Local comparison only. Candidate policies are deliberately excluded from the shipping plugin. */
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { retrieve, splitClauses, validateQuestions, type Clause, type Question } from '../src/corpus.ts'
import { pilot, questions as fixed } from '../src/pilot.ts'

// Vocabulary maps phrases to terms, never to document IDs, answers or clause numbers.
const glossary: [RegExp,string][] = [
  [/持仓(?:上限|额度)/gu,'持仓限额'], [/风控/gu,'风险控制'], [/(?:新开|增开|再开|加开|多开|增办)/gu,'增设'],
  [/交易口令/gu,'交易密码'], [/泄密|外泄|泄漏/gu,'泄露'], [/担责|负责赔偿/gu,'承担后果'],
  [/(?:晚上交易|晚间交易|夜间交易|夜间时段)/gu,'夜盘'], [/审批结果|审批意见|获准|批准通知/gu,'批复'],
  [/交钱|交费|缴费|付款/gu,'缴纳使用费'], [/退钱|退款|退费|返钱/gu,'退还使用费'],
  [/不用了|不再使用|停用/gu,'停止使用'], [/远程席位/gu,'远程交易席位'],
  [/办理时限|多少天|几天|多长时间|多久/gu,'交易日'],
]
function normalize(query:string){
  return glossary.reduce((q,[pattern,replacement])=>q.replace(pattern,replacement),query.normalize('NFKC'))
}

const number='[0-9零一二三四五六七八九十百千万两]+'
const checks:[string,RegExp,RegExp][]=[
  ['金额或标准',/多少钱|几元|多少元|金额|费率|收费标准|如何收费|费用多少|费是多少|收多少/u,
    new RegExp(number+'(?:[.,，点]'+number+')?(?:万?元|块钱|%|％)|免费|免收|不收费','u')],
  ['起止时刻',/几点|开盘时间|收盘时间|哪个时刻/u,new RegExp(number+'(?:点|时|[:：]\\d)','u')],
  ['时限',/多久|多少天|几天|期限|时限|几个交易日|多长时间/u,new RegExp(number+'个?(?:交易日|工作日|自然日|日|天|小时|月|年)|立即|当日|当天','u')],
  ['设备数量',/(几|多少|最多).{0,4}台|设备数量/u,new RegExp(number+'台','u')],
  ['人数',/几人|几名|几位|多少人|人数/u,new RegExp(number+'(?:人|名|位)','u')],
  ['材料清单',/哪些材料|什么材料|材料清单|哪些文件|哪些证明|提交什么/u,/包括|下列|如下|申请表|复印件|证明文件|材料清单/u],
  ['找回或重置方式',/重置|找回|忘记|忘了/u,/找回|重置|重新设置|补办/u],
  ['资格条件',/学历|资格要求|资质要求/u,/学历|本科|专科|硕士|资格要求|资质要求/u],
  ['退还条件',/退还|退回|退款|退钱|退费|返钱|钱还给/u,/退还|退回|退款|退费|返还/u],
]
/** Report missing forms of evidence. Passing a check does not establish factual correctness. */
export function insufficient(query:string,text:string):string|undefined{
  return checks.find(([,asks,requires])=>asks.test(query)&&!requires.test(text.normalize('NFKC')))?.[0]
}

type Output={refs:string[];selected:string;missing:string[]}
function shortlist(query:string,clauses:Clause[]){
  const rewritten=normalize(query)
  const original=retrieve(query,clauses)
  if(/第.{1,6}条/u.test(query))return original
  // Fuse independent ranks, preserving original clause text.
  const scores=new Map<Clause,number>()
  for(const list of [original,retrieve(rewritten,clauses)]){
    list.forEach((item,i)=>scores.set(item,(scores.get(item)??0)+1/(10+i)))
  }
  return [...scores.keys()].sort((a,b)=>scores.get(b)!-scores.get(a)!).slice(0,5)
}

function decide(query:string,hits:Clause[],check:boolean):Output{
  const missing=new Set<string>()
  const selected=hits.find(c=>{
    const gap=check?insufficient(query,c.text):undefined
    if(gap)missing.add(gap)
    return !gap
  })
  return {refs:hits.map(c=>c.ref),selected:selected?.ref??'',missing:[...missing]}
}

export function candidate(query:string,clauses:Clause[]){
  return decide(query,shortlist(query,clauses),true)
}

export function compare(clauses:Clause[],questions:Question[]){
  const rows=questions.map(({query,ref})=>{
    const original=retrieve(query,clauses)
    const hits=shortlist(query,clauses)
    return {query,ref,baseline:decide(query,original,false),rewrite:decide(query,hits,false),candidate:decide(query,hits,true)}
  })
  const score=(mode:'baseline'|'rewrite'|'candidate')=>{
    const positive=rows.filter(r=>r.ref)
    const negative=rows.filter(r=>!r.ref)
    return {positive:positive.length,top5:positive.filter(r=>r[mode].refs.includes(r.ref)).length,
      selected:positive.filter(r=>r[mode].selected===r.ref).length,negative:negative.length,
      refused:negative.filter(r=>!r[mode].selected).length,
      wrong:positive.filter(r=>r[mode].selected&&r[mode].selected!==r.ref).length}
  }
  return {summary:{baseline:score('baseline'),rewrite:score('rewrite'),candidate:score('candidate')},rows}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [input,output]=process.argv.slice(2)
  const clauses=splitClauses(pilot.text)
  const data:unknown=input?JSON.parse(readFileSync(input,'utf8')):fixed
  if(!Array.isArray(data)||!data.length||data.length>1000||data.some(q=>
    !q||['query','ref','expected'].some(key=>typeof q[key]!=='string'||q[key].length>2000)))throw Error('请提供带 query、ref、expected 的题组数组。')
  validateQuestions(data,clauses)
  const result=compare(clauses,data)
  console.table(result.summary)
  const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
  if(output)writeFileSync(output,JSON.stringify({source:pilot.title,scope:'离线条号评估',engine:hash(readFileSync(import.meta.filename,'utf8')),
    corpus:hash(pilot.text),test:hash(JSON.stringify(data)),...result},null,2),{flag:'wx'})
}
