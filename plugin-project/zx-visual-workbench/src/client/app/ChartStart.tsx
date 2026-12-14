import { useMemo, useState } from 'react'
import type { Lang } from '../i18n'
import type { Block, DataSource, WorkbenchDoc } from '../../shared/types'
import { describeChart } from '../../shared/singleChart'
import fixture from '../../../skills/visual-echarts-data/assets/hr-fixture.json'

const counts = new Map<string,Set<string>>()
for (const row of fixture.roster) if (row.任职状态==='在职') {
  const employees=counts.get(row.部门) ?? new Set<string>()
  counts.set(row.部门,employees.add(row.工号))
}

export function ChartStart({source,lang,onPick,onManual,onSubmit}: {
  onSubmit:((prompt:string)=>void)|undefined
  source:DataSource|undefined; lang:Lang; onPick:(source:DataSource)=>void; onManual:()=>void
}) {
  const zh=lang==='zh'
  const [copied,setCopied]=useState(false)
  const fields=source?.fields ?? Object.keys(source?.rows[0] ?? {})
  const question=fields.includes('部门') && (fields.includes('在职人数') || fields.includes('任职状态'))
    ? '按部门统计在职人数，画一张横向条形图，分析哪个部门人数最多。'
    : '请根据这张表选择适合比较的分类和指标，画图并解读。'
  return <section className="zx-chart-start" aria-label={zh?'图表预览':'Chart preview'}>
    {!source ? <>
      <div className="zx-sample-plot">
        <div><strong>{zh?'各部门在职人数':'Headcount by department'}</strong><span>{zh?'人力样例':'Example'}</span></div>
        {[...counts].map(([name,set])=><div key={name}><span>{name}</span>
          <span><i style={{width:100*set.size/Math.max(...[...counts.values()].map(s=>s.size))+'%'}}/></span>
          <b>{set.size}</b></div>)}
      </div>
      <h2>{zh?'想用图看清什么？':'What would you like to see?'}</h2>
      <p>{zh?'上传表格，在左侧说说想比较的指标。':'Add a table and describe your question in chat.'}</p>
      <button type="button" className="vw-gallery-button" onClick={()=>onPick({
        id:'data-'+crypto.randomUUID(),kind:'inline',classification:'sample',name:zh?'员工名册':'Employee roster',
        rows:fixture.roster,fields:Object.keys(fixture.roster[0]!),
      })}>{zh?'试用人力样例':'Try the HR example'}</button>
    </> : <>
      <h2>{zh?'数据已就绪':'Your table is ready'}</h2>
      <p>{source.name} · {source.rows.length} {zh?'行':'rows'} · {fields.length} {zh?'列':'columns'}</p>
      <div className="zx-chart-brief"><span>{zh?'在左侧对话中试试':'Try this in chat'}</span>
        <p>{question}</p>
        {onSubmit ? <button type="button" className="vw-gallery-button zx-studio-primary" onClick={()=>onSubmit(question)}>
          {zh?'发送并生成图表':'Send and create chart'}</button> : <button type="button" className="zx-studio-text-action" onClick={async()=>{
          try {await navigator.clipboard.writeText(question);setCopied(true)} catch {setCopied(false)}
        }}>{copied ? (zh?'已复制':'Copied') : (zh?'复制问题':'Copy question')}</button>}
      </div>
      <button type="button" className="vw-gallery-button" onClick={onManual}>{zh?'自己设置字段':'Choose fields'}</button>
    </>}
  </section>
}

export function ResultNotes({lang,source,chart}: {
  lang:Lang; source:DataSource; chart?:{doc:WorkbenchDoc;block:Block}
}) {
  const result=useMemo(()=>chart && describeChart(chart.doc,chart.block),[chart?.doc,chart?.block])
  const zh=lang==='zh'
  const [offset,setOffset]=useState(0)
  const rows=result?.q.rows ?? source.rows
  const index=offset>=rows.length?0:offset
  const fields=result ? Object.keys(rows[0] ?? {}) : source.fields ?? Object.keys(rows[0] ?? {})
  const table=<div className="zx-chart-records">
    <div><span>{rows.length ? index+1 : 0}–{Math.min(rows.length,index+20)} / {rows.length}</span>
      <button type="button" className="vw-gallery-button" disabled={!index} onClick={()=>setOffset(index-20)}>{zh?'上一页':'Previous'}</button>
      <button type="button" className="vw-gallery-button" disabled={index+20>=rows.length} onClick={()=>setOffset(index+20)}>{zh?'下一页':'Next'}</button>
    </div>
    <section><table><thead><tr>{fields.map(f=><th key={f}>{f==='__studio_metric'?zh?'统计值':'Value':f}</th>)}</tr></thead>
      <tbody>{rows.slice(index,index+20).map((row,i)=><tr key={i}>{fields.map(f=><td key={f}>{String(row[f]??'')}</td>)}</tr>)}</tbody>
    </table></section>
  </div>
  if (!result) return table
  return <div className="zx-chart-readout">
    {result.summary && <p>{result.summary}</p>}
    <details><summary>{zh?'核对结果':'Verify results'} · {result.method}</summary>{table}</details>
  </div>
}
