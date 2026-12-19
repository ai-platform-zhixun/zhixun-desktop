import {useMemo, useState} from 'react'
import type {Detail, Impact} from '../shared/workbench.ts'
import type {CallGraph} from '../shared/contracts.ts'
import {Graph} from './Graph.tsx'

function trace(data:Impact, detail:Detail, current:string) {
  const map=new Map(data.callers.map(r=>[r.symbol.uid,r]))
  const nodes=[]
  const edges:CallGraph['edges']=[]
  for(let entry=map.get(current);entry;entry=map.get(entry.next)){
    nodes.push(entry.symbol)
    edges.push({sourceUid:entry.symbol.uid,targetUid:entry.next,type:'CALLS' as const,evidenceUid:entry.symbol.uid})
  }
  nodes.push(detail.source.symbol)
  const graph={focusUid:detail.source.symbol.uid,nodes,edges,partial:false,truncated:false}
  const all=new Map(detail.background.nodes.map(n=>[n.uid,n]))
  for(const n of nodes)all.set(n.uid,n)
  const background={...detail.background,nodes:[...all.values()]}
  return {graph,background,path:nodes.map(n=>n.uid)}
}

export function ImpactPanel({data,detail,open,project,generation}:{data:Impact;detail:Detail;
  open(uid:string,line?:number):void;project:string;generation:string}){
  const [current,choose]=useState(data.callers.find(c=>c.depth===2)?.symbol.uid??data.callers[0]?.symbol.uid??'')
  const [filter,change]=useState('')
  const [count,limit]=useState(20)
  const focus=detail.source.symbol
  const selection=useMemo(()=>trace(data,detail,current),[data,detail,current])
  const rows=data.callers.filter(c=>(c.symbol.name+' '+c.symbol.relativePath).toLowerCase().includes(filter.trim().toLowerCase()))
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({project,generation,focus,...data},null,2)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url
    link.download='impact-'+generation.slice(0,10)+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return <section className="ck-impact">
    <div className="ck-totals">
      <strong>{data.direct} 直接 · {data.callers.length-data.direct} 间接 · {data.files} 个上游文件</strong>
      <button onClick={download}>导出影响清单</button>
    </div>
    <p className="ck-muted">全部可达静态上游，已去重。运行时注册、外部调用和测试代码需另行检查。</p>
    {data.callers.length>0&&<>
      <div className="ck-trace">{selection.graph.nodes.map((s,i)=><span key={s.uid}>
        {i>0?' → ':''}<button onClick={()=>open(s.uid)} title={s.relativePath+':'+s.startLine}>{s.name}</button>
      </span>)}</div>
      <Graph {...selection} onFocus={open}/>
    </>}
    {data.review.length>0&&<section className="ck-review">
      <h3>待复核 · {data.review.length}</h3>
      <p>以下同名调用尚未确认目标，未计入上游。点击查看调用位置。</p>
      {data.review.slice(0,count).map((site,i)=><button key={i} onClick={()=>open(site.owner,site.line)}>
        {site.relativePath}:{site.line}</button>)}
      {data.review.length>count&&<button onClick={()=>limit(count+40)}>查看更多位置</button>}
    </section>}
    <h3>建议回归测试</h3>
    <ul>{data.checks.map(check=><li key={check}>{check}</li>)}</ul>
    {data.callers.length>0&&<>
      <h3>受影响的模块</h3>
      <p>{data.modules.join('、')}</p>
      <h3>上游调用方 · {rows.length}</h3>
      <input value={filter} placeholder="筛选符号或文件" aria-label="筛选上游调用方" onChange={e=>{change(e.target.value);limit(20)}}/>
      {rows.slice(0,count).map(({symbol,depth,origin})=><button key={symbol.uid} className="ck-impact-row"
        aria-pressed={symbol.uid===current} onClick={e=>{choose(symbol.uid);e.currentTarget.closest('.ck-impact')?.scrollIntoView({block:'start'})}}>
        <span>{depth} 层　{symbol.name}</span><small>{symbol.relativePath}:{symbol.startLine} · {origin}</small>
      </button>)}
      {rows.length>count&&<button onClick={()=>limit(count+40)}>查看更多调用方</button>}
    </>}
  </section>
}
