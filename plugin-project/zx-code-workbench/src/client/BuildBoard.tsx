import type { ReactNode } from 'react'
import type { Board } from '../shared/workbench.ts'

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

export function BuildBoard({board,busy,run,enhance,assistant}:{
  board:Board;busy:boolean;run:(action:Operation)=>void;enhance:()=>void;assistant:ReactNode
}) {
  const {project,candidate,engines,stale}=board
  const ready=candidate?.verified
  const obsolete=project?.notes.filter(n=>n.generation!==project.generation).length ?? 0
  return <div className="ck-build">
    <section aria-label="建设任务" className="ck-board">
      <div className="ck-board-head">
        <div><h2>基础建设</h2>
          <p>{project ? '正在使用 '+project.generation.slice(0,10)+' · '+project.modules.length+' 个模块' :
            stale ? '旧知识与当前源码或引擎不匹配，请重新建设。' : '已连接本地项目，启用前不会替换现有知识。'}</p>
        </div>
        <div className="ck-tabs">
          {candidate && <button disabled={busy} onClick={()=>run('prepare')}>重新生成</button>}
          <button className="ck-primary" disabled={busy} onClick={()=>run(!candidate?'prepare':ready?'activate':'verify')}>
            {!candidate?'开始建设':ready?'启用此版本':'验证候选'}
          </button>
        </div>
      </div>
      <div className="ck-progress">
        {['生成候选','验证','启用'].map((s,i)=><span key={s} data-on={(!candidate && !!project && !stale) || (i===0?!!candidate:i===1?ready:false)}>{s}</span>)}
      </div>
      {candidate?.cached && <small>源码与引擎未变化，复用已有快照。</small>}
      <ol className="ck-tasks">{steps.map(([label,hint],i)=>
        <li key={label} className="ck-task"><span>{String(i+1).padStart(2,'0')}</span>
          <strong>{label}</strong><small>{candidate?.tasks[i]?.evidence ?? hint}</small>
          <span>{ready?'已检查':candidate?'待验证':stale?'待更新':project?'已启用':'待建设'}</span>
        </li>)}</ol>
      {ready && <div className="ck-checks"><strong>结构验证通过</strong><p>{candidate.checks.join(' · ')}</p></div>}
      <div className="ck-board-head ck-enhance">
        <div><h3>增强建设 <small>可选</small></h3>
          <p>给具体符号补充业务规则、设计取舍或测试要求。{project && '已保存 '+project.notes.length+' 条，跨版本待复核 '+obsolete+' 条。'}</p>
        </div>
        <button disabled={busy||!project} onClick={enhance}>补充知识</button>
      </div>
      <details className="ck-engines"><summary>知识引擎 · {engines.find(e=>e.state==='active')?.name} + TypeScript</summary>
        {engines.map(e=><p key={e.id}>{e.name} {e.version} · {{structure:'结构分析',path:'执行路径',wiki:'Wiki 草稿'}[e.capability]} · {e.state==='active'?'本地启用':'预留，未接入'}</p>)}
      </details>
    </section>
    <aside className="ck-assistant"><h3>建设助手</h3>{assistant}</aside>
  </div>
}
