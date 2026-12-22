import { useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { Donut } from '../../../../plugin-project/dsh-context/src/client/components/donut'

const breakdown = [
  {
    key: 'delivered', label: '已交付', color: 'var(--context-green)',
    details: [{ label: '功能交付', count: 30 }, { label: '文档归档', count: 12 }],
  },
  {
    key: 'acceptance', label: '待验收', color: 'var(--context-amber)',
    details: [{ label: '业务复核', count: 7 }, { label: '技术验收', count: 5 }],
  },
  {
    key: 'active', label: '进行中', color: 'var(--context-blue)',
    details: [{ label: '开发调整', count: 4 }, { label: '资料准备', count: 2 }],
  },
].map(group => ({ ...group, value: group.details.reduce((sum, row) => sum + row.count, 0) }))
const total = breakdown.reduce((sum, row) => sum + row.value, 0)

function ContextDonutDemo() {
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const highlightKey = hoverKey ?? selectedKey
  const selectedGroup = breakdown.find(group => group.key === selectedKey)
  const visibleGroups = selectedGroup ? [selectedGroup] : breakdown

  function toggleGroup(key: string) {
    setSelectedKey(previous => previous === key ? null : key)
  }

  return (
    <main className="context-dashboard context-theme-dark context-react-demo">
      <header className="context-card context-summary">
        <h1>项目交付构成</h1>
        <p>跨卡片筛选 · 演示数据</p>
      </header>
      <div className="context-panels">
        <section className="context-card" aria-labelledby="delivery-heading">
          <h2 id="delivery-heading"><i className="context-icon context-icon-donut" aria-hidden="true" />事项状态分布</h2>
          <div className="context-ring-row">
            <Donut segments={breakdown} centerTop={String(total)} centerSub="交付事项" size={96}
              hoverKey={highlightKey} onHoverKey={setHoverKey} />
            <div className="lc-sl" onMouseLeave={() => setHoverKey(null)}>
              {breakdown.map(group => (
                <button key={group.key} type="button"
                  className={'lc-sl-row' + (highlightKey === group.key ? ' lc-sl-row-on' : '')}
                  aria-pressed={selectedKey === group.key}
                  aria-controls="delivery-details"
                  onMouseEnter={() => setHoverKey(group.key)}
                  onFocus={() => setHoverKey(group.key)} onBlur={() => setHoverKey(null)}
                  onClick={() => toggleGroup(group.key)}>
                  <span className="lc-sl-main">
                    <i className="lc-sl-dot" style={{ background: group.color }} aria-hidden="true" />
                    <span className="lc-sl-label">{group.label}</span>
                    <span className="lc-sl-pct">{group.value / total * 100}%</span>
                  </span>
                  <span className="lc-sl-sub">{group.value} 项</span>
                </button>
              ))}
            </div>
          </div>
          <small>悬停查看分布，点击图例筛选明细。</small>
        </section>
        <section className="context-card" id="delivery-details" aria-labelledby="detail-heading">
          <header className="context-linked-header">
            <h2 id="detail-heading"><i className="context-icon context-icon-breakdown" aria-hidden="true" />事项明细</h2>
            <button type="button" className="context-badge" aria-pressed={selectedKey === null}
              onClick={() => { setSelectedKey(null); setHoverKey(null) }}>全部</button>
          </header>
          <small role="status">{selectedGroup?.label ?? '全部状态'} · {selectedGroup?.value ?? total} 项</small>
          <div className="context-breakdown">
            {visibleGroups.map(group => (
              <article key={group.key} className="context-linked-group" style={{ '--series': group.color } as CSSProperties}>
                <h3><button type="button" aria-pressed={selectedKey === group.key}
                  onClick={() => { toggleGroup(group.key); setHoverKey(null) }}>
                  <i aria-hidden="true" /><strong>{group.label}</strong><span>{group.value} 项</span>
                </button></h3>
                <dl>{group.details.map(row => (
                  <div key={row.label}><dt>{row.label}</dt><dd>{row.count} 项</dd></div>
                ))}</dl>
              </article>
            ))}
          </div>
        </section>
      </div>
      <footer><a href="./index.html">返回示例总览</a></footer>
    </main>
  )
}

const target = document.getElementById('app')
if (!target) throw new Error('缺少验证页挂载容器')
createRoot(target).render(<ContextDonutDemo />)

