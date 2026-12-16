import type { ReactElement } from 'react'
import type { Lang } from '../i18n'

type StartAction = 'single' | 'group' | 'board'

export const galleryWelcomeCopy = {
  zh: {
    title: '用图看数据', intro: '制作一张图，或把已有的图组合成看板。',
    single: '制作一张图', singleHint: '选一份数据，切换图型与视图',
    group: '制作一组图', groupHint: '把几个相关的图放在一起',
    board: '制作一个看板', boardHint: '把图和图组排成一页',
    dashboard: '人力资源看板', example: '示例', employees: '在职员工', hired: '本月入职', left: '本月离职',
    people: '人', trend: '月度在职趋势', departments: '部门人数分布',
    months: ['7 月', '8 月', '9 月', '10 月', '11 月'], teams: ['研发', '交付', '运营', '销售', '职能'],
  },
  en: {
    title: 'See your data in charts', intro: 'Make a chart, or bring your charts together on a dashboard.',
    single: 'Make a chart', singleHint: 'Choose data, then try chart types and views',
    group: 'Make a chart group', groupHint: 'Bring related charts together',
    board: 'Make a dashboard', boardHint: 'Lay out charts and groups on one page',
    dashboard: 'HR dashboard', example: 'Example', employees: 'Active staff', hired: 'Hires this month', left: 'Departures this month',
    people: '', trend: 'Monthly headcount', departments: 'Headcount by team',
    months: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov'], teams: ['R&D', 'Delivery', 'Ops', 'Sales', 'Support'],
  },
}

const actions: readonly StartAction[] = ['single', 'group', 'board']
const icons: Record<StartAction, string> = {
  single: 'M3 4v16h18M7 16v-5m5 5V7m5 9v-7',
  group: 'M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z',
  board: 'M3 4h18v16H3zM3 8h18M10 8v12',
}

// The welcome illustration uses its own illustrative totals and never reads a user's dataset.
const headcounts = [224, 227, 234, 241, 248]
const headcountsByTeam = [92, 61, 43, 34, 18]

function ExampleChart({ series, labels, style }: {
  series: number[]
  labels: string[]
  style: 'line' | 'bar'
}): ReactElement {
  const left = 26
  const top = 13
  const span = 194
  const height = 82
  const bottom = top + height
  const min = style === 'line' ? 210 : 0
  const max = style === 'line' ? 250 : 100
  const step = span / series.length
  const y = (value: number) => bottom - (value - min) / (max - min) * height
  const points = series.map((value, index) => [left + (index + 0.5) * step, y(value)])
  const line = points.map(([x, position]) => `${x},${position}`).join(' ')
  return <svg viewBox="0 0 226 112" className="vw-welcome-plot" aria-hidden="true">
    {[max, (min + max) / 2, min].map(value => <g key={value}>
      <path className="vw-welcome-plot-grid" d={`M${left} ${y(value)}H${left + span}`} />
      <text x={left - 5} y={y(value) + 3} textAnchor="end">{value}</text>
    </g>)}
    {style === 'line' ? <>
      <polygon className="vw-welcome-plot-area" points={`${points[0][0]},${bottom} ${line} ${points.at(-1)![0]},${bottom}`} />
      <polyline className="vw-welcome-plot-line" points={line} />
      {points.map(([x, position]) => <circle className="vw-welcome-plot-bar" key={x} cx={x} cy={position} r={2} />)}
    </> : points.map(([x, position]) =>
      <rect className="vw-welcome-plot-bar" key={x} x={x - 8} y={position} width={16} height={bottom - position} rx={2} />)}
    {points.map(([x], index) => <text key={x} x={x} y={108} textAnchor="middle">{labels[index]}</text>)}
  </svg>
}

export function GalleryWelcome({ lang, singleDisabled, onStart }: {
  lang: Lang
  singleDisabled: boolean
  onStart: (action: StartAction) => void
}): ReactElement {
  const copy = galleryWelcomeCopy[lang]
  return <section className="vw-gallery-welcome">
    <div className="vw-welcome-intro">
      <h1>{copy.title}</h1>
      <p>{copy.intro}</p>
      <div className="vw-welcome-actions">
        {actions.map(action => <button key={action} type="button" className="vw-welcome-action"
          data-creation={action} disabled={action === 'single' && singleDisabled}
          aria-label={copy[action]} onClick={() => onStart(action)}>
          <span className="vw-welcome-action-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[action]} /></svg>
          </span>
          <span><strong>{copy[action]}</strong><small>{copy[`${action}Hint`]}</small></span>
          <svg className="vw-welcome-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
        </button>)}
      </div>
    </div>
    <section className="vw-welcome-dashboard" aria-label={`${copy.dashboard} · ${copy.example}`}>
      <header><h2>{copy.dashboard}</h2><span>{copy.example}</span></header>
      <div className="vw-welcome-metrics">
        {([[copy.employees, 248], [copy.hired, 16], [copy.left, 9]] as const).map(([label, value]) =>
          <div key={label}><span>{label}</span><p><strong>{value}</strong><small>{copy.people}</small></p></div>)}
      </div>
      <div className="vw-welcome-panels">
        <section><h3>{copy.trend}</h3><ExampleChart series={headcounts} labels={copy.months} style="line" /></section>
        <section><h3>{copy.departments}</h3><ExampleChart series={headcountsByTeam} labels={copy.teams} style="bar" /></section>
      </div>
    </section>
  </section>
}
