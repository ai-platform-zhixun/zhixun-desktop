import {useState} from 'react'
import {ArrowRight,ChevronRight,ArrowUpRight,FlaskConical,Download,LockKeyhole,Search} from 'lucide-react'
import {data,byRef,body,describe,evaluate,rules,search,summarize,type Result,type State} from './model'
import {B,Heading,Evidence,Refs,type Tools} from './ui'

const measures=['单条召回 · 前五','单条选对','正确留空','多条选全']
export function Scores({rows}:{rows:Result[]}){
 return <div className="scores">{summarize(rows).map((v,i)=><div key={i}><small>{measures[i]}</small><strong>{v}</strong></div>)}</div>
}
type Props=Tools&{s:State;rows:Result[];pick:(i:number)=>void;compare:boolean;toggle:(v:boolean)=>void;adopt:(ids:number[])=>void;test:(q:string)=>void;assign:(msg:string)=>void}
export function Quality(p:Props){
 const {s,rows,pick,open,pdf,compare,toggle,adopt,test,assign}=p
 const [group,set]=useState('不符'),[plan,change]=useState<number[]>(s.rules)
 const r=rows[s.issue]||rows[84], wrong=rows.filter(x=>!x.ok)
 const hint=/收费|几块|年费|金额/.test(r.q)?2:r.need.length>1?3:r.need.includes('第八条')?0:1
 const visible=group==='不符'?wrong:group==='全部'?rows:rows.filter(item=>item.group===group)
 const next=compare?evaluate(rows,plan):rows
 const improved=next.filter((x,i)=>x.ok&&!rows[i].ok), worse=next.filter((x,i)=>!x.ok&&rows[i].ok)
 const changed=rules.some((_,i)=>plan.includes(i)!==s.rules.includes(i))
 const detail=next[s.issue]
 return <><Heading name={compare?'复测对比':'质量评测'} sub={rows.length+' 题 · '+wrong.length+' 题选证不符 · 未评判模型答案'}><B onClick={()=>test(r.q)}>去试问<ArrowUpRight/></B></Heading>
 {compare?<><div className="panel pad"><h3>选择本轮试验规则</h3><p>调整后立即用相同题集重算。检索只读取问题和条文，预期依据仅用于评分。</p>{rules.map(([title,desc],i)=><label key={i} className="rule"><input type="checkbox" checked={plan.includes(i)} onChange={()=>change(plan.includes(i)?plan.filter(n=>n!==i&&(i!==0||n!==4)):plan.concat(i))}/><span><b>{title}</b>{s.rules.includes(i)&&<small>　当前使用</small>}<small>{desc}</small></span></label>)}{plan.includes(0)&&<label className="rule amber"><input type="checkbox" data-act="broad" checked={plan.includes(4)} onChange={()=>change(plan.includes(4)?plan.filter(n=>n!==4):plan.concat(4))}/><span><b>对照试验 · 放宽批复匹配</b><small>忽略“使用费”和“收到批复后”等限定，观察缴费题是否退步。仅供对照。</small></span></label>}</div>
 <div className="panel pad"><h3>修复 {improved.length} 题　新增错误 {worse.length} 题　仍不符 {next.filter(x=>!x.ok).length} 题</h3>
 <div className="scroll"><table><thead><tr><th>版本</th>{measures.map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{[rows,next].map((list,i)=><tr key={i}><td>{i?'试验':'当前'}</td>{summarize(list).map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div>
 {worse.length>0&&<p className="amber">本次试验使通过的旧题出现错误。请缩小规则范围，消除退步后再采用。</p>}<p className="note">{r.q}<br/>{describe(r.use)}　→　{describe(detail.use)}　·　{detail.why}</p>
 {next.map((v,i)=>rows[i].ok!==v.ok&&<div className="line" key={i}><b className={v.ok?'teal':'amber'}>{v.ok?'修复':'退步'}　</b>{v.q}<small>{describe(rows[i].use)} → {describe(v.use)}</small></div>)}
 <details><summary>仍未通过的题目</summary>{next.filter(x=>!x.ok).map(x=><p key={x.q}>{x.q}　{describe(x.use)} / 应为 {describe(x.need)}</p>)}</details></div>
 <div className="dock"><B onClick={()=>toggle(false)}>放弃试验</B><B act="adopt" v="default" disabled={!changed||worse.length>0||plan.includes(4)} onClick={()=>{adopt(plan);toggle(false)}}>{worse.length?'有退步，先调整':plan.includes(4)?'仅供对照':'采用到本机候选'}<ArrowRight/></B></div></>:<>
 <div className="panel pad"><Scores rows={rows}/><div className="between"><small>启用 {s.rules.length} 项规则 · 单条、拒答与跨条分开计分</small><B act="compare" onClick={()=>{change([...new Set([...s.rules,hint])]);toggle(true)}}><FlaskConical/>调整规则并复测</B></div></div>
 <div className="panel pad"><div className="between"><h3>{r.group} · {r.why}</h3><B onClick={()=>assign('复核题目「'+r.q+'」')}>转为任务</B></div><h4>{r.q}</h4>
 <div className="pair">{[r.use,r.need].map((list,i)=><article key={i}><small>{i?'预期依据':'实际选证'}</small>{list.length?list.map(ref=><div key={ref}><B v="ghost" onClick={()=>open(byRef(ref).id)}>{ref}<ArrowUpRight/></B><p>{body(byRef(ref)).slice(0,130)}</p></div>):<p>{i?'无依据，应拒答':'未选出依据'}</p>}</article>)}</div>
 <p className="note">{r.ok?'选证符合预设，仍需人工核对完整回答。':r.need.includes('第八条')&&r.need.length===1?'交易所收到申请后作批复，申请人收到批复后缴费。两条都是 10 个交易日，主体和起算点不同。':r.why==='缺依据'?'检索到了所需条款，但最终只选择了部分依据。':r.why==='未召回'?'前五条缺少必要来源，先检查用词和检索范围。':r.why==='应拒答'?'有相关条文，仍然缺少直接证据。':'已有候选，请逐条检查适用条件。'}</p>
 <details><summary>查看前五候选与原页</summary>{r.refs.map(ref=><Evidence key={ref} d={byRef(ref)} pdf={pdf}/>)}</details></div>
 <div className="panel pad"><div className="between"><h3>逐题检查</h3><select aria-label="题目筛选" value={group} onChange={e=>set(e.target.value)}>{['不符','全部',...new Set(rows.map(r=>r.group))].map(x=><option key={x}>{x}</option>)}</select></div>
 {visible.map(x=><button key={x.q} className={'line between '+(x===r?'chosen':'')} onClick={()=>pick(rows.indexOf(x))}><span>{x.q}</span><small>{x.why}<ChevronRight/></small></button>)}</div></>}
 </>
}

const sampleIds=[84,8,96,101,46]
const sampleNames=['申请回复','缴费时限','金额拒答','跨条比较','平仓数量']
function example(q:string,refs:string[]){
 const i=data.rows.findIndex(x=>x.q===q)
 if(i===84&&refs.includes('第八条'))return '交易所应从收到申请材料之日起，10 个交易日内作出批复。'
 if(i===8&&refs.includes('第九条'))return '会员或境外特殊参与者应在收到同意批复后 10 个交易日内缴费、办理手续。'
 if(i===101&&refs.length===2)return '采用标准仓单时，申请合约的买卖数量须等于提交的标准仓单数量。采用其他现货时，不得超过现货买卖数量。'
 if(i===46&&refs.includes('第四十七条'))return '不能。申请日闭市时，申请合约的平仓数量不得超过相应的持仓量。'
 return ''
}
export function Service({s,rows,ask,open,pdf,exportFile,assign}:{s:State;rows:Result[];ask:(q:string)=>void;exportFile:()=>void;assign:Props['assign']}&Tools){
 const [value,set]=useState(s.trial)
 const hit=search(s.trial,s.rules),row=rows.find(x=>x.q===s.trial)
 const ok=row?.ok, text=ok&&example(s.trial,hit.use)
 return <><Heading name="服务试问" sub="检索本机 74 条 · 未调用生成模型"><B act="export" onClick={exportFile}><Download/>导出交接单</B></Heading>
 <div className="panel pad"><div className="row">{sampleIds.map((id,i)=><B key={i} v={s.trial===data.rows[id].q?'soft':'ghost'} act={'sample-'+i} onClick={()=>{ask(data.rows[id].q);set(data.rows[id].q)}}>{sampleNames[i]}</B>)}</div>
 <form className="query" onSubmit={e=>{e.preventDefault();if(value.trim())ask(value.trim())}}><input maxLength={240} value={value} aria-label="试问" onChange={e=>set(e.target.value)} placeholder="输入实际业务问法"/><B type="submit" v="default" disabled={!value.trim()}><Search/>试问</B></form>
 <h4>{s.trial}</h4>
 <div className="note"><strong>{!row?'新问法 · 待核对':!ok?'拦截 · '+row.why:!hit.use.length?'无依据 · 应拒答':'选证符合预设'}</strong><p>{text?'参考答复（人工拟稿）　'+text:!ok&&row?'当前结果与题集不符，不能据此给出业务答复。':!hit.use.length?'在本办法中未找到足够的依据，建议查验其他适用文件。':'请核对候选条款、主体与例外条件。'}</p></div>
 <div className="line between"><span>实际选证</span><Refs refs={hit.use} open={open}/></div>
 {row&&<div className="line between"><span>预期依据</span><Refs refs={row.need} open={open}/></div>}
 <details><summary>检索候选与原页</summary>{hit.refs.map(x=><Evidence key={x} d={byRef(x)} pdf={pdf}/>)}</details>
 <B onClick={()=>assign('核验试问「'+s.trial+'」')}>加入跟进任务</B></div>
 <div className="panel pad"><h3 className="row amber"><LockKeyhole/>暂缓开放服务</h3><p>仍有 {rows.filter(x=>!x.ok).length} 题选证不符。企业实库、权限隔离、模型回答、独立盲评和撤回能力尚未验收。导出交接单仅供下一位治理人员接手。</p></div></>
}
