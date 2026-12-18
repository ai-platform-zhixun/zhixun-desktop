import React, {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BookOpenText, Network, Moon, Sun, ArrowUpRight, GitBranch, FileCode2, Expand, Shrink} from 'lucide-react'
import {Network as Original} from 'network:original'
import {Network as GitNexus} from 'network:gitnexus'
import {Network as CodeGraph} from 'network:codegraph'
import {Network as Graphify} from 'network:graphify'
import {Network as TypeScript} from 'network:typescript'

const canvases={original:Original,gitnexus:GitNexus,typescript:TypeScript,codegraph:CodeGraph,graphify:Graphify}
const titles={original:'入口可见性',gitnexus:'GitNexus 1.6.12',typescript:'TypeScript 6.0.3',codegraph:'CodeGraph 1.6.7',graphify:'Graphify 0.9.131'}
type Source = keyof typeof canvases
const {labels,changed,shared} = RESEARCH
function Review(){
  const [source,pick]=useState<Source>('original')
  const [dark,toggle]=useState(false)
  const [wide,expand]=useState(false)
  const [step,go]=useState(3)
  const data=labels[source]
  const demo=source==='original'
  const gn=source==='gitnexus'
  const Canvas=canvases[source]
  const active=data.spots[step]
  function select(value:Source) {
    const target=labels[value].spots.findIndex(n=>n.name===active.name && n.file===active.file)
    go(target<0 ? (value==='original'?3:0) : target)
    pick(value)
  }
  return <main className={(dark?'dark ':'')+(wide?'wide':'')}>
    <header><strong><BookOpenText/>智询</strong>
      <span className="project"><GitBranch/>zhixun-desktop</span>
      <label>图谱来源<select id="source" value={source} onChange={e=>select(e.target.value as Source)}>
        <option value="original">RepoWiki · 原型标注</option>
        <option value="gitnexus">GitNexus · MCP 快照</option>
        <option value="codegraph">CodeGraph · SDK 快照</option>
        <option value="graphify">Graphify · 纯代码快照</option>
        <option value="typescript">TypeScript · 对照组</option>
      </select></label>
      <button onClick={()=>toggle(!dark)} aria-label="切换主题">{dark?<Sun/>:<Moon/>}</button>
    </header>
    <aside>
      <div className="question">{demo?'新增工作台，怎样让它独立显示？':'从历史会话打开数图，谁在读取作品，如何校验版本？'}</div>
      <h2><Network/>{titles[source]}</h2>
      {demo?<><p>原型按数图是否注册来筛选入口。如今抽屉已经逐项检查面板标识，自带面板也可以直接显示。</p>
        <p className="muted">图中六步来自旧版人工标注。当前实现可查 published.tsx 的 useAvailableWorktables。</p>
        <button className="action" onClick={()=>select('gitnexus')}>查看 GitNexus 实测 <ArrowUpRight/></button></>:
        <><p>在这批样本中，loadSessionWorkbench 有 {data.from.length} 个直接调用方，调用了 4 个函数。点选亮线上的节点可核对位置。</p>
        <h3>直接调用方</h3>
        {data.from.map(name=><div className="caller" key={name}>{name}</div>)}
        <p className="muted">{source==='codegraph'?'SDK 还返回 3 个导入文件。导入和类型引用均不计入调用。':source==='graphify'?'从 17 个社区中提取有明确调用依据的关系。间接推断和导入不计入调用。':gn?'MCP 已核验全部调用记录与焦点两层上下游。相同起点和终点合并绘制。':'现有工作台将匿名回调独立列出。GitNexus 的相应调用归在外层组件。'}</p>
        <button className="action" onClick={()=>select(gn?'typescript':'gitnexus')}>切换到 {gn?'TypeScript':'GitNexus'} <ArrowUpRight/></button></>}
      <div className="scope"><b>{demo?'15 个文件 · 设计原型':'18 个文件 · 固定样本'}</b>
      <p>{demo?'背景含定义、引用、调用和导入。亮线是问题涉及的功能步骤。':'四种分析结果均基于同一份源码。不同引擎对匿名回调的归属可能不同。'}</p>
      {!demo&&<details><summary>与工作区有差异的 {changed.length} 个文件</summary><p>{changed.join('、')}</p></details>}
      <a href="impact.html">查看双仓影响分析 <ArrowUpRight/></a>
      <a href={demo?'index.html':'mcp.html'}>{demo?'打开原始问答原型':'打开原始调用图'}<ArrowUpRight/></a>
      </div>
    </aside>
    <section className="feature">
      <div className="title"><Network/><b>{demo?'入口可见性':'历史作品修订校验'}</b>
      <button aria-label="切换画布大小" onClick={()=>expand(!wide)}>{wide?<Shrink/>:<Expand/>}</button></div>
      <Canvas key={source} spots={data.spots} active={active.key} choose={key=>go(data.spots.findIndex(s=>s.key===key))} lines={data.lines} planned={false}/>
      <footer>
        <nav>{data.spots.map((s,i)=><button key={s.key} aria-current={i===step} onClick={()=>go(i)}>{s.title}</button>)}</nav>
        <div className="ref"><FileCode2/><b>{active.name}</b> {active.file}:{active.line}<small>{demo?'历史标注':'样本定位'}</small></div>
      </footer>
    </section>
  </main>
}
createRoot(document.getElementById('app')!).render(<Review/>)
