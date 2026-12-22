import { Icon } from './Icon.tsx'
import type { Board } from '../shared/workbench.ts'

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
        {engines.filter(e=>e.state==='active').map(e=><p key={e.id}>{e.name} {e.version} · {{structure:'结构分析',path:'执行路径',wiki:'Wiki 草稿'}[e.capability]} · 本地启用</p>)}
      </details>
    </section>
  </div>
}
