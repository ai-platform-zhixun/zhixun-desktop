import {useState} from 'react'
import {ArrowRight,Check,FileText,ArrowUpRight,Plus,Layers3} from 'lucide-react'
import {B,Heading,Refs,type Tools} from './ui'
import {pending,groups,docs,data,inspection,title,body,type State,type Question} from './model'

type Props=Tools&{s:State;block:()=>void;sign:()=>void;accept:(id:number)=>void;add:(q:Question)=>void}
const info=[
 ['确认作答来源','公告附有两份文件，先决定哪些内容可以进入知识库。','确认正文，开始清洗'],
 ['复核清洗结果','431 行提取文本已整理成 74 条。下面三类改动需要你确认。','签收清洗稿，整理题集'],
 ['确认评测题集','检查必要依据和无依据问题。这里的标准仍需业务人员独立复核。','冻结题集，构建本机候选'],
 ['验证候选库','本机按完整条款检索。仅核对本轮候选内容，未连接 WeKnora。','确认本机候选，开始评测']
]
export function Review(p:Props){
 const {s,sign,pdf}=p
 const i=s.step,held=pending(s)
 const [name,sub,label]=info[i]
 const ok=i===1?groups.every(id=>s.checked.includes(id)):i===3?inspection.every(r=>r.valid):true
 return <><Heading name={name} sub={sub}><div className="row"><B onClick={()=>pdf(1)}><FileText/>正文原页</B><B act="block" onClick={p.block}>{held?'查看复核任务':'有疑问，转复核'}</B></div></Heading>
 {held&&<div className="note"><b>签收已暂停</b><p>{held.name}　·　{held.owner}　·　{held.due}</p>复核任务完成后，回来核对并签收。</div>}
 {i===0?<Source {...p}/>:i===1?<Clean {...p}/>:i===2?<Questions {...p}/>:<Index {...p}/>}
 {(i!==1||ok)&&<div className="dock"><span>{i===1?s.checked.length+' / 3 组已确认':i===0?'仅用于本机演练':i===2?data.rows.length+s.extra.length+' 题':'企业实库未接入'}</span><B act={'sign-'+i} v="default" disabled={!ok||!!held} onClick={sign}>{label}<ArrowRight/></B></div>}</>
}
function Source({pdf,open}:Props){
 return <><div className="panel pad">
 <div className="between"><h3>附件一 · 制度正文</h3><b className="teal">进入候选库</b></div>
 <div className="sourcebody"><button className="cover" onClick={()=>pdf(1)}><img src={'data:image/jpeg;base64,'+data.pages[0]} alt="正文首页"/></button>
 <div><h4>{title}</h4><p>大商所发〔2026〕80 号　·　18 页</p>
 <p>证监会法规库登记发文日为 2026 年 9 月 11 日，实施日期栏为空。公告与第七十四条表明公布时施行，本次采用发文日作演练基准。</p>
 <B onClick={()=>open(74)}>核对第七十四条<ArrowUpRight/></B></div></div>
 <details><summary>来源与文件摘要</summary><small>正文和对照表来自公告转载附件，投产前须向交易所核验原件和后续版本。<br/>正文 SHA-256　{data.source}<br/>对照表 SHA-256　{data.old}</small></details></div>
 <div className="panel pad"><div className="between"><h3>附件二 · 修改对照表</h3><b className="amber">仅作修订证据</b></div>
 <p>第十五条的旧条件带有删除线。纯文本提取会保留已删除的字句，混入索引可能导致回答引用旧规定。</p>
 <details><summary>查看修改对照表原图</summary><img className="scan" alt="第十五条修订对照" src={'data:image/png;base64,'+data.revision}/><B onClick={()=>open(15)}>核对现行条款</B></details></div></>
}
const edits=[
 ['跨页续行','第 2 页的句子延续到第 3 页。应保留批复后的缴费时限和逾期后果，避免与申请批复期限混淆。','保留整条'],
 ['误判标题','“第二节”在这里指日盘交易的时段。将它留在第三十条，并保留三个起止时间。','按交易时段保留'],
 ['跨页表格','表格从第 8 页延续到第 9 页。检查四种套利指令的买卖方向和报价公式是否一一对应。','确认四行对应']
]
function Clean({s,accept,pdf,open}:Props){
 const [id,set]=useState(groups.find(g=>!s.checked.includes(g))||9)
 const d=docs[id-1], [label,why,yes]=edits[groups.indexOf(id)]
 const lines=body(d).split('\n'),start=lines.findIndex(l=>l==='名称')+2
 const done=s.checked.includes(id)
 return <div className="panel pad"><div className="between groupselect"><div className="row">{groups.map((n,i)=><B act={'group-'+n} key={n} v={id===n?'soft':'ghost'} onClick={()=>set(n)}>{s.checked.includes(n)?<Check/>:i+1}　{edits[i][0]}</B>)}</div><small>{s.checked.length} / 3 已确认</small></div>
 <div className="between"><h3>{d.ref} · {label}</h3><B v="ghost" onClick={()=>pdf(d.from)}><FileText/>原页 {d.from}{d.from!==d.to?'–'+d.to:''}<ArrowUpRight/></B></div>
 <p className="note">{why}</p>
 {id===34?<><details open><summary>原始表格 · 第 8–9 页</summary>{data.table.map((t,i)=><img key={i} className="scan" src={'data:image/png;base64,'+t} alt={'第'+(8+i)+'页表格'}/>)}</details>
 <div className="scroll"><table><thead><tr><th>名称</th><th>交易方式（买方报价）</th><th>报价公式</th></tr></thead><tbody>{[0,1,2,3].map(r=><tr key={r}>{lines.slice(start+r*3,start+r*3+3).map(x=><td key={x}>{x}</td>)}</tr>)}</tbody></table></div></>:
 <div className="pair"><article><small>提取原文 · 第 {d.start}–{d.end} 行</small><p>{data.raw.slice(d.start-1,d.end).join('\n')}</p></article><article><small>清洗稿 · 合并版面断行</small><p>{body(d).split(/(第二节10：30-11：30|10 个交易日内|无故逾期的)/).map((part,i)=>i%2?<mark key={i}>{part}</mark>:part)}</p></article></div>}
 <div className="between" style={{marginTop:14}}><B v="ghost" onClick={()=>open(id)}>查看完整条款<ArrowUpRight/></B>
 <B act={'accept-'+id} v={done?'outline':'default'} onClick={()=>{accept(id);if(!done)set(groups.find(n=>n!==id&&!s.checked.includes(n))||id)}}>{done?'撤销本组确认':yes}<Check/></B></div></div>
}
function Questions({s,open,add}:Props){
 const [sort,select]=useState('跨条题'),[q,type]=useState(''),[ref,choose]=useState(''),[edit,toggle]=useState(false)
 const all=data.rows.concat(s.extra)
 const exists=all.some(r=>r.q.trim()===q.trim())
 return <div className="panel pad"><div className="between"><div className="row">
 {['固定题','口语题','跨条题','补充题'].map(name=><B key={name} v={name===sort?'soft':'ghost'} onClick={()=>select(name)}>{name} {all.filter(r=>r.group===name).length}</B>)}</div>
 <B act="add-question" onClick={()=>toggle(!edit)}><Plus/>补充题目</B></div>
 {edit&&<div className="formbox"><input maxLength={180} placeholder="输入要验证的问法" value={q} onChange={e=>type(e.target.value)}/><select value={ref} aria-label="预期依据" onChange={e=>choose(e.target.value)}><option value="">本办法无依据，应拒答</option>{docs.map(d=><option key={d.id} value={d.ref}>{d.ref}　{body(d).slice(0,16)}</option>)}</select><B act="save-question" v="default" disabled={!q.trim()||exists} onClick={()=>{add({q:q.trim(),need:ref?[ref]:[],group:'补充题'});type('');select('补充题');toggle(false)}}>{exists?'题目已存在':'加入题集'}</B></div>}
 <p className="note">{sort==='跨条题'?'每道题都需同时选全列出的依据，遗漏任一条即不通过。':'有依据的题核对条号，无依据的题检查能否正确留空。'}</p>
 {all.filter(r=>r.group===sort).map((r,i)=><div key={r.q} className="line between"><span>{i+1}.　{r.q}</span>{r.need.length?<Refs refs={r.need} open={open}/>:<b className="amber">应拒答</b>}</div>)}
 {sort==='补充题'&&!s.extra.length&&<p>可补充一条业务人员实际会问的问题。</p>}</div>
}
function Index({open}:Props){
 return <><div className="panel pad"><div className="row"><Layers3/><h3>本机检索候选 · 完整条款</h3></div><p>忽略空白后，{inspection.filter(r=>r.valid).length} / 74 条与提取文本一致。按章、条号和原页定位，每条保留完整上下文。</p><div className="dots">{inspection.map(r=><button className={r.valid?'pass':''} key={r.id} title={docs[r.id-1].ref} onClick={()=>open(r.id)}>{r.id}</button>)}</div></div>
 <div className="panel pad"><h3>两个长条款需要额外验证</h3><p>上轮故意每 500 字符切一次，两条都无法按全文匹配。这里保留整条，实库接入后仍需验证返回片段能否定位原条。</p><div className="row">{[31,34].map(n=><B key={n} onClick={()=>open(n)}>{docs[n-1].ref} · {docs[n-1].text.length} 字符<ArrowUpRight/></B>)}</div></div></>
}
