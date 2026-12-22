import { useState } from 'react'
import { createRoot } from 'react-dom/client'

const items = [
  { id: 1, name: '年度预算审批', owner: '财务组', state: 'wait', date: '本周四' },
  { id: 2, name: '发布验收标准', owner: '质量组', state: 'wait', date: '本周五' },
  { id: 3, name: '提交交付周报', owner: '运营组', state: 'done', date: '本周二' },
  { id: 4, name: '同步权限清单', owner: '平台组', state: 'done', date: '本周三' },
] as const

type Filter = 'all' | 'wait' | 'done'

const filters: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'wait', label: '待处理' },
  { id: 'done', label: '已完成' },
]

function DeliveryDashboard() {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState('')
  const visible = items.filter((item) => (filter === 'all' || item.state === filter)
    && (item.name + item.owner).includes(query.trim()))

  return (
    <div className="dshell-scope">
      <main className="dshell dshell-page">
        <header className="dshell-pageHeader">
          <h1 className="dshell-title">交付事项管理</h1>
          <p className="dshell-sub">项目工作台 · 按状态查看待办并记录跟进事项</p>
        </header>
        <section className="dshell-grid" aria-label="事项指标">
          {filters.map(({ id, label }) => (
            <div className="dshell-stat" key={id}>
              <div className="dshell-statLabel">{label}</div>
              <div className="dshell-statValue">{id === 'all' ? items.length : items.filter(item => item.state === id).length}</div>
            </div>
          ))}
        </section>
        <div className="dshell-panels">
          <section className="dshell-card dshell-panelWide">
            <h2 className="dshell-panelTitle">交付事项</h2>
            <div className="dshell-tabs" role="group" aria-label="状态筛选">
              {filters.map(({ id, label }) => (
                <button type="button" key={id} className={'dshell-tab' + (filter === id ? ' dshell-tabOn' : '')}
                  aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
              ))}
            </div>
            <div className="dshell-actions">
              <input type="search" className="dshell-input dshell-filter" aria-label="搜索交付事项"
                placeholder="搜索名称或团队" value={query} onChange={(event) => setQuery(event.target.value)} />
              <button type="button" className="dshell-btn dshell-btnGhost" onClick={() => { setQuery(''); setFilter('all') }}>
                清空筛选
              </button>
            </div>
            <div className="dshell-tableScroll" tabIndex={0} role="region" aria-label="交付事项明细">
              <table className="dshell-table">
                <thead><tr><th scope="col">事项</th><th scope="col">负责团队</th><th scope="col">计划日期</th><th scope="col">状态</th></tr></thead>
                <tbody>{visible.map(item => (
                  <tr key={item.id}><td>{item.name}</td><td>{item.owner}</td><td>{item.date}</td>
                    <td><span className={'dshell-badge ' + (item.state === 'done' ? 'dshell-badgeDone' : 'dshell-badgeWait')}>
                      {item.state === 'done' ? '已完成' : '待处理'}
                    </span></td>
                  </tr>
                ))}</tbody>
              </table>
              {visible.length === 0 && <p className="dshell-muted" role="status">没有匹配的事项</p>}
            </div>
          </section>
          <section className="dshell-card">
            <h2 className="dshell-panelTitle">跟进备注</h2>
            <textarea className="dshell-textarea" rows={2} aria-label="跟进备注" value={draft} onChange={event => setDraft(event.target.value)} />
            <div className="dshell-actions">
              <button type="button" className="dshell-btn" disabled={!draft.trim()} onClick={() => setNote(draft.trim())}>记录备注</button>
              <button type="button" className="dshell-btn dshell-btnDanger" onClick={() => { setDraft(''); setNote('') }}>清空备注</button>
            </div>
            {note && <p className="dshell-sub" role="status">{note}</p>}
          </section>
          <section className="dshell-card dshell-panelText">
            <h2 className="dshell-panelTitle">事项约定</h2>
            <p className="dshell-sub">待处理事项纳入本周跟进。已完成事项保留原团队和计划日期。</p>
            <div className="dshell-divider" aria-hidden="true" />
            <p className="dshell-muted">演示数据 · 备注只保存在当前页面。</p>
          </section>
        </div>
      </main>
    </div>
  )
}

const target = document.getElementById('app')
if (!target) throw new Error('缺少工作台挂载容器')
createRoot(target).render(<DeliveryDashboard />)

