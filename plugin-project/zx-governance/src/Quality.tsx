import { useEffect, useRef, useState } from 'react'
import { metrics } from './corpus.ts'
import { compareRuns, issue, reviewOrder } from './review.ts'
import type { Answer, State } from './shared.ts'

type Props = {
  state: State
  running: boolean
  pausing: boolean
  pause(): void
  busy: boolean
  index: number
  select(index: number): void
  run(action: string, fields?: Record<string,unknown>): void
  onExport(): void
}

export function Evidence({answer}:{answer:Answer}) {
  const selected = answer.hits.find(c => c.ref === answer.answeredRef)
  return <div className="gv-evidence">
    {selected ? <><strong>{selected.ref}</strong><p>{selected.text}</p></> :
      <p>本版资料没有足够依据，请转人工核实。</p>}
    <details><summary>召回证据 · {answer.hits.length} 条</summary>
      {answer.hits.map(c => <p key={c.ref}>{c.ref}　{c.text}</p>)}
    </details>
  </div>
}

function percent(value: number) {
  return (value * 100).toFixed(1).replace(/\.0$/, '') + '%'
}

const remedies = {
  '应拒未拒':'对照判分点，确认原文是否真的给出了所问条件。',
  '选错条款':'比较相近条款的适用对象、触发条件和时间起点。',
  '漏召回':'先检查条文是否完整，再核对问题里的口语表达和制度用词。',
  '误拒答':'已召回目标条款。核对证据是否足够，以及问题是否需要组合多条回答。',
  '人工判错':'复查标准依据是否遗漏条件，并记录需要修订的判分点。',
}

export function Quality({state:s, running, pausing, pause, busy, index, select, run, onExport}:Props) {
  const [onlyIssues,setOnlyIssues] = useState(false)
  const delta = compareRuns(s)
  const sorted = reviewOrder(s.rows, delta?.regressed)
  const errors = sorted.filter(i => issue(s.rows[i]!))
  const filtering = onlyIssues && errors.length > 0
  const list = filtering ? errors : sorted
  const current = list.includes(index) ? index : list.find(i => s.rows[i]?.correct === null) ?? list[0] ?? 0
  const numbers = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const box = numbers.current
    const selected = box?.querySelector('[aria-pressed=true]')
    if(!box || !selected)return
    const visible = box.getBoundingClientRect()
    const active = selected.getBoundingClientRect()
    if(active.bottom>visible.bottom)box.scrollTop+=active.bottom-visible.bottom+4
    else if(active.top<visible.top)box.scrollTop+=active.top-visible.top-4
  },[current,filtering])
  function grade(correct:boolean) {
    if(filtering && !errors.some(i=>i!==current && s.rows[i]?.correct===null))setOnlyIssues(false)
    run('grade',{index:current,correct})
  }
  const row = s.rows[current]
  const problem = row && issue(row)
  const total = s.questions.length
  const count = s.rows.length
  const done = total === count
  const checked = s.rows.filter(r => r.correct !== null).length
  const score = metrics(s.rows)
  const positive = s.rows.filter(r => r.ref)
  const negative = count - positive.length
  const indicators = [
    ['前五条召回', positive.length ? percent(score.recall) : '未测', '≥ 95%'],
    ['人工确认正确', positive.length && positive.every(r => r.correct !== null) ? percent(score.accuracy) : positive.length ? '待判分' : '未测', '≥ 95%'],
    ['无依据拒答', negative ? percent(score.refusal) : '未测', '100%'],
  ]
  function start() {
    if (done && !window.confirm('保留本轮选条结果用于对比。重测后需要重新人工判分，继续？')) return
    setOnlyIssues(false)
    run('evaluate',{restart:done})
  }
  return <section className="gv-quality">
    <div className="gv-scores">{indicators.map(([label,value,goal]) =>
      <div key={label}><small>{label}</small><strong>{value}</strong><small>目标 {goal}</small></div>)}
    </div>
    <div className="gv-between gv-run">
      <div aria-live="polite"><strong>已测 {count} / {total}</strong>　<span>已复核 {checked} / {total}</span></div>
      {s.step === 4 && (running ?
        <button onClick={pause} disabled={pausing}>{pausing ? '本题完成后暂停' : '暂停评测'}</button> :
        <button className={done ? '' : 'primary'} onClick={start} disabled={busy}>
          {done ? '重新评测' : count ? '继续评测' : '开始评测'}
        </button>)}
    </div>
    {!done && <><progress max={total} value={count} aria-label="已测题数" />
      <p>{s.mode === 'pilot' ? '仅运行本机检索，演练结果不计入实库验收。' :
        '逐题调用 WeKnora 和企业模型，每题完成后保存。断开后可从下一题继续。'}</p></>}
    {delta && count > 0 && <details className="gv-delta">
      <summary>改善 {delta.improved.length} · 退步 {delta.regressed.length} · 持平 {delta.same} · 不可比 {delta.unmatched}</summary>
      <small>与 {new Date(s.previous!.at).toLocaleString('zh-CN')} 留存的同版结果比较。仅比较相同问题、标准依据与判分点的选条结果，人工评分单独记录。</small>
      {delta.regressed.concat(delta.improved).map(i =>
        <button key={i} onClick={()=>{setOnlyIssues(false);select(i)}}>{delta.regressed.includes(i)?'退步':'改善'} · 第 {i+1} 题</button>)}
    </details>}
    {row && <>
      <div className="gv-between gv-filter">
        <div className="gv-tools">
          <button aria-pressed={!filtering} onClick={()=>setOnlyIssues(false)}>全部 {count}</button>
          <button disabled={!errors.length} aria-pressed={filtering} onClick={()=>{setOnlyIssues(true);select(errors[0]!)}}>仅看异常 {errors.length}</button>
        </div>
        <small>退步和错误优先</small>
      </div>
      <div ref={numbers} className="gv-nums" aria-label="选择题目">{list.map(i => {
        const r=s.rows[i]!
        const reason=issue(r)
        return <button key={i} aria-label={'第 '+(i+1)+' 题 '+(reason||'选条相符')} aria-pressed={current===i}
          title={r.query} className={reason?'gv-problem':''} onClick={()=>select(i)}>
          {i+1}{r.correct===null ? reason?' !':'' : r.correct?' ✓':' ×'}
        </button>
      })}</div>
      <div className="gv-between gv-case">
        <h2>第 {current+1} 题　{row.query}</h2>
        <strong className={problem?'gv-problem':''}>{problem || (row.correct ? '已判对':'选条相符')}</strong>
      </div>
      {problem && <p>{remedies[problem]}</p>}
      <Evidence answer={row}/>
      <p>参考 · {row.ref || '应拒答'}　{row.expected}</p>
      {s.step === 4 && <div className="gv-tools">
        <button disabled={busy || row.answeredRef!==row.ref} onClick={()=>grade(true)}>判对</button>
        <button disabled={busy} onClick={()=>grade(false)}>判错</button>
        {row.correct!==null && <small>{row.correct?'已判对':'已判错'}</small>}
      </div>}
      <button onClick={onExport} disabled={busy}>导出评测记录</button>
    </>}
  </section>
}
