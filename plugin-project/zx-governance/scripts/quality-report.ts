import {readFileSync,statSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {issue,reviewOrder} from '../src/review.ts'
import type {Row} from '../src/shared.ts'

// Reports are read-only summaries. Never trust imported summary fields or infer release status.
function check(value:unknown):asserts value {
  if(!value)throw Error('不是有效的工作台评测记录，请重新导出。')
}
function clean(text:string){
  return text.replace(/\s+/gu,' ').replace(/[&<>\[\]()*_|~\\\x60!]/gu,c=>'&#'+c.charCodeAt(0)+';')
}
function rate(count:number,n:number) {
  return n ? count+' / '+n+'（'+(count*100/n).toFixed(1)+'%）' : '本次无样本'
}
function parseRows(value:unknown):Row[]{
  check(Array.isArray(value)&&value.length>0&&value.length<=250)
  const seen=new Set<string>()
  for(const r of value){
    check(r&&[r.query,r.ref,r.answeredRef,r.expected].every(t=>typeof t==='string'&&t.length<=1000))
    const id=r.query.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'')
    check(id&&r.expected.trim()&&!seen.has(id))
    seen.add(id)
    check(Array.isArray(r.hits)&&r.hits.length<=5&&r.hits.every((h:Row['hits'][number])=>
      h&&typeof h.ref==='string'&&h.ref.trim()&&typeof h.text==='string'&&h.text.trim()))
    check(!r.answeredRef||r.hits.some((h:Row['hits'][number])=>h.ref===r.answeredRef))
    check(r.correct===null||r.correct===false||(r.correct===true&&r.ref===r.answeredRef))
  }
  return value
}

export function qualityReport(input:unknown) {
  check(input&&typeof input==='object')
  const data=input as Record<string,unknown>
  check(data.scope==='pilot'||data.scope==='remote')
  check(typeof data.fingerprint==='string'&&/^[a-f0-9]{64}$/u.test(data.fingerprint))
  check(typeof data.source==='string'&&typeof data.version==='string')
  const rows=parseRows(data.rows)
  const yes=rows.filter(q=>q.ref)
  const no=rows.filter(q=>!q.ref)
  const hit=yes.filter(q=>q.hits.some(h=>h.ref===q.ref)).length
  const right=yes.filter(q=>q.ref===q.answeredRef).length
  const refused=no.filter(q=>!q.answeredRef).length
  const pending=rows.filter(q=>q.correct===null).length
  const problems=reviewOrder(rows).filter(i=>issue(rows[i]!))
  const groups=new Map<string,number>()
  for(const i of problems){
    const label=issue(rows[i]!)
    groups.set(label,(groups.get(label)??0)+1)
  }
  const lines=[
    '# '+clean(data.source)+' · 复核清单','',
    '**'+(data.scope==='pilot'?'本机演练':'候选库流程')+'**　'+clean(data.version)+'　摘要 '+data.fingerprint.slice(0,12),'',
    '本次导出 '+rows.length+' 题，发现 '+problems.length+' 道异常，待复核 '+pending+' 题。仅统计已导出记录，无法据此认定全量验收通过。','',
    '| 检查项 | 本次结果 |','| --- | --- |',
    '| 前五条召回 | '+rate(hit,yes.length)+' |',
    '| 正例选条相符 | '+rate(right,yes.length)+' |',
    '| 正例复核判对 | '+(yes.some(q=>q.correct===null)?'待判分':rate(yes.filter(q=>q.correct).length,yes.length))+' |',
    '| 无依据拒答 | '+rate(refused,no.length)+' |','',
    '选条相符只表示条号与标准一致。复核时仍需检查主体、条件、例外和时间起点。',''
  ]
  if(problems.length){
    lines.push('## 优先处理','',Array.from(groups,([name,n])=>name+' '+n+' 题').join('，')+'。','',
      '| 题号 | 异常 | 问题 | 系统选条 | 标准依据 | 判分点 |','| --- | --- | --- | --- | --- | --- |')
    for(const i of problems){
      const q=rows[i]!
      lines.push('| '+[String(i+1),issue(q),q.query,q.answeredRef||'拒答',q.ref||'应拒答',q.expected].map(clean).join(' | ')+' |')
    }
    lines.push('','先处理原文没有支持却给出答案的题。漏召回时检查条款完整性与检索词。选错时对照命中证据，检查是否混淆了不同事项。','')
  }
  return lines.join('\n')
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [input,output]=process.argv.slice(2)
  if(!input||!output||!output.endsWith('.md'))throw Error('请指定输入 JSON 文件和新建的 .md 文件。')
  const info=statSync(input)
  check(info.isFile()&&info.size<=32*1024*1024)
  writeFileSync(output,qualityReport(JSON.parse(readFileSync(input,'utf8'))),{flag:'wx'})
}
