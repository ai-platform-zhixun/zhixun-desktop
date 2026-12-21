import { Icon } from './Icon.tsx'
import type { Board } from '../shared/workbench.ts'

// A static mark for the three stages, independent of project metrics.
function Blueprint(){
  return <svg className="ck-blueprint" aria-hidden="true" viewBox="0 0 280 130" fill="none" stroke="currentColor">
    <g opacity=".38">
      <path d="M2 110 219 1M37 130 277 10M132 130 276 58M2 30 202 130M31 0 277 123M121 0 277 78"/>
      <path d="M68 44 98 59M163 99l44 22M222 32l-36 18" strokeWidth="2"/>
    </g>
    {[36,18,0].map(n=><g key={n} transform={'translate(0 '+n+')'} strokeLinejoin="round">
      <path d="m85 44 58-29 58 29v6l-58 29-58-29Z" fill="#264aba" stroke="#8ab3ff"/>
      <path d="m85 44 58-29 58 29-58 29Z" fill={n?'#3357c5':'#527fff'} stroke="#accaff"/>
      <path d="m91 51 4 2m3 1 4 2" stroke="#b4fffa" strokeWidth="2"/>
    </g>)}
    <path d="m132 37-18 1 6 10m41-8 6 10-18 1m3-20-21 26" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
    <g fill="#86ecea" stroke="none"><circle cx="68" cy="44" r="3"/><circle cx="222" cy="32" r="3"/><circle cx="207" cy="121" r="3"/></g>
  </svg>
}

const taskIcons=['folder','branch','stack','ripple','wiki','search','link'] as const
const steps = [
  ['项目结构','识别可分析的 JS、TS 和组件文件'],
  ['代码关系','用 TypeScript 复核调用方和被调用方'],
  ['架构导航','按目录归纳模块和入口'],
  ['功能识别','将已知功能与实际代码逐一匹配'],
  ['基础 Wiki','整理专题、模块和引用'],
  ['研发检索','建立本地符号和正文索引'],
  ['知识关联','把文档引用关联到具体文件和行号'],
]
export type Operation = 'status'|'prepare'|'verify'|'activate'

export function BuildBoard({board,busy,run,enhance,name}:{
  board:Board;busy:boolean;run:(action:Operation)=>void;enhance:()=>void;name:string
}) {
  const {project,candidate,engines,stale}=board
  const ready=candidate?.verified
  const obsolete=project?.notes.filter(n=>n.generation!==project.generation).length ?? 0
  const complete=!!project && !stale && !candidate
  const phase=complete?3:ready?2:candidate?1:0
  return <div className="ck-build">
    <section aria-label="建设任务" className="ck-board">
      <div className="ck-banner">
        <Blueprint/>
        <div className="ck-repo-title"><Icon name="branch"/>{name}</div>
        <h2>{complete?'项目知识已启用':ready?'验证通过，等待启用':candidate?'候选版本待验证':stale?'项目知识需要更新':'构建项目知识'}</h2>
        <p>{project ? '当前索引 '+project.generation.slice(0,10)+' · '+project.modules.length+' 个模块' :
            stale ? '现有索引与源码或引擎不匹配，请重新建设。' : '从本地源码生成调用图谱、模块导航和基础 Wiki。'}</p>
      </div>
      <div className="ck-board-head ck-pipeline">
        <ol className="ck-progress" aria-label="建设进度">
          {['生成候选','验证','启用'].map((s,i)=><li key={s} data-on={i<phase} aria-current={i===phase?'step':undefined}>
            <b>{i<phase?<Icon name="done" size={14}/>:i+1}</b>{s}
          </li>)}
        </ol>
        <div className="ck-tabs">
          {candidate && <button disabled={busy} onClick={()=>run('prepare')}>重新生成</button>}
          <button className="ck-primary" disabled={busy} onClick={()=>run(!candidate?'prepare':ready?'activate':'verify')}>
            <Icon name={ready?'done':'run'}/>{!candidate?'开始建设':ready?'启用此版本':'验证候选'}
          </button>
        </div>
      </div>
      <h3 className="ck-section-title">基础建设</h3>
      {candidate?.cached && <small>源码与引擎未变化，复用已有快照。</small>}
      <ol className="ck-tasks">{steps.map(([label,hint],i)=>
        <li key={label} className="ck-task"><Icon name={taskIcons[i]} size={17}/>
          <strong>{label}</strong><small>{candidate?.tasks[i]?.evidence ?? hint}</small>
          <span data-checked={ready||complete}>{(ready||complete)&&<Icon name="done" size={15}/>}{ready?'已检查':candidate?'待验证':stale?'待更新':project?'已启用':'待建设'}</span>
        </li>)}</ol>
      {ready && <div className="ck-checks"><strong>结构验证通过</strong><p>{candidate.checks.join(' · ')}</p></div>}
      <div className="ck-board-head ck-enhance">
        <div><h3>增强建设 <small>可选</small></h3>
          <p>给具体符号补充业务规则、设计取舍或测试要求。{project && '已保存 '+project.notes.length+' 条，跨版本待复核 '+obsolete+' 条。'}</p>
        </div>
        <button disabled={busy||!project} onClick={enhance}><Icon name="plus"/>补充知识</button>
      </div>
      <details className="ck-engines"><summary>知识引擎 · {engines.find(e=>e.state==='active')?.name} + TypeScript</summary>
        {engines.map(e=><p key={e.id}>{e.name} {e.version} · {{structure:'结构分析',path:'执行路径',wiki:'Wiki 草稿'}[e.capability]} · {e.state==='active'?'本地启用':'预留，未接入'}</p>)}
      </details>
    </section>
  </div>
}
