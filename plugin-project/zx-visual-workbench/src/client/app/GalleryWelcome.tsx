import { useEffect, useId, useState, type ReactElement } from 'react'
import type { StudioKind } from '../../shared/types'
import { api } from '../api'
import type { Lang } from '../i18n'
import type { WorkbenchReceipt } from '../sessionNavigation'
import { WorkbenchIcon } from '../WorkbenchIcon'

type StartAction = 'single' | 'group' | 'board'

export const galleryWelcomeCopy = {
  zh: {
    back: '返回智询', brand: '智询', home: '数图首页', library: '我的数图', compose: 'AI 草稿与资料',
    single: '制作一张图', group: '制作一组图', board: '制作一个看板',
    names: { chart: '单图', group: '图组', board: '看板' },
    hints: { chart: '用数据绘制图表', group: '组合多张关联图表', board: '编排完整数据看板' },
    recent: '最近编辑', sessions: '会话作品', search: '搜索作品名称', empty: '暂无最近编辑的作品',
    emptySessions: '暂无会话作品', noMatches: '没有匹配的作品', loading: '正在读取作品', retry: '重试',
    failed: '暂时无法读取作品', unavailable: '当前工作区不可用', untitled: '未命名作品',
  },
  en: {
    back: 'Back to Zhixun', brand: 'Zhixun', home: 'Charts home', library: 'My visuals', compose: 'AI drafts and resources',
    single: 'Make a chart', group: 'Make a chart group', board: 'Make a dashboard',
    names: { chart: 'Chart', group: 'Group', board: 'Dashboard' },
    hints: { chart: 'Plot your data', group: 'Link related charts', board: 'Arrange a dashboard' },
    recent: 'Recently edited', sessions: 'From chats', search: 'Search by name', empty: 'No recent projects',
    emptySessions: 'No work from chats', noMatches: 'No matching results', loading: 'Loading projects', retry: 'Retry',
    failed: 'Could not load projects', unavailable: 'Workspace unavailable', untitled: 'Untitled project',
  },
}

const actions = [
  { type: 'single', kind: 'chart' }, { type: 'group', kind: 'group' }, { type: 'board', kind: 'board' },
] as const
const paths = {
  chart: 'M5 19v-6m7 6V5m7 14V9',
  group: 'M3 4h12v11H3zM19 9h2v11H9v-1',
  board: 'M3 4h18v16H3zM3 10h18M10 10v10',
  back: 'M20 12H4m7-7-7 7 7 7', library: 'M3 4h7v9H3zM14 4h7v5h-7zM3 17h7v3H3zM14 13h7v7h-7z',
  spark: 'm10 4 2.6 6.4L19 13l-6.4 2.6L10 22l-2.6-6.4L1 13l6.4-2.6zM19 2v6m-3-3h6', next: 'm9 5 7 7-7 7',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  empty: 'M3 4v16h18M7 16v-3m5 3v-6m5 6V8M6 9l5-4 5 1 5-4',
}
function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }): ReactElement {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={name === 'chart' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}

export function GalleryWelcomeHeader({ lang, busy, onReturn, onBrowse, onCompose }: {
  lang: Lang
  busy: boolean
  onReturn: (() => void) | undefined
  onBrowse: (kind: StudioKind | 'all') => void
  onCompose: () => void
}): ReactElement {
  const t = galleryWelcomeCopy[lang]
  const mark = document.querySelector<HTMLMetaElement>('meta[name="dsh-desktop-product-mark"]')?.content
  const [broken, setBroken] = useState(false)
  return <header className="vw-gallery-sidebar vw-welcome-bar">
    <div className="vw-welcome-brand">
      {onReturn && <button type="button" disabled={busy} onClick={onReturn} aria-label={t.back} title={t.back}><Icon name="back" /></button>}
      {mark && !broken ? <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/icon.png" />
        <img src={mark} alt="" width="24" height="24" draggable={false} onError={() => setBroken(true)} />
      </picture> : <WorkbenchIcon size={24} />}
      <strong>{t.brand}</strong>
    </div>
    <nav className="vw-gallery-side-nav" aria-label={t.library}>
      <h1 aria-current="page">{t.home}</h1>
      {actions.map(({ kind }) => <button key={kind} type="button" disabled={busy} onClick={() => onBrowse(kind)}>{t.names[kind]}</button>)}
    </nav>
    <div className="vw-welcome-links">
      <button type="button" disabled={busy} className="vw-welcome-compose" onClick={onCompose}><Icon name="spark" />{t.compose}</button>
      <button type="button" disabled={busy} onClick={() => onBrowse('all')}><Icon name="library" />{t.library}</button>
    </div>
  </header>
}

const plots = { chart: 'trend', group: 'linked', board: 'dashboard' } as const

function CardArt({ kind }: { kind: StudioKind }): ReactElement {
  const id = useId()
  const fill = 'url(#' + id + ')'
  return <svg className="vw-welcome-art" data-plot={plots[kind]} aria-hidden="true"
    viewBox="0 0 132 96" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".52" />
        <stop offset="1" stopColor="currentColor" stopOpacity=".04" />
      </linearGradient>
    </defs>
    {kind === 'chart' && <>
      <path d="M8 79H123M8 55H123M8 31H123" stroke="currentColor" strokeOpacity=".17" strokeDasharray="3 5" />
      <path d="M7 75C23 75 27 45 44 45S62 58 75 51 90 20 108 20Q117 20 125 26V80H7Z" fill={fill} />
      <path d="M7 75C23 75 27 45 44 45S62 58 75 51 90 20 108 20Q117 20 125 26" stroke="currentColor" strokeWidth="4.5" />
      <path d="M108 29V80" stroke="currentColor" strokeDasharray="3 4" opacity=".62" strokeWidth="1.6" />
      <circle cx="44" cy="45" r="4" fill="white" stroke="currentColor" strokeWidth="3" />
      <circle cx="108" cy="20" r="14" fill="currentColor" fillOpacity=".16" />
      <circle cx="108" cy="20" r="7" fill="currentColor" stroke="white" strokeWidth="3" />
    </>}
    {kind === 'group' && <>
      <path d="M12 40H120M12 83H120" stroke="currentColor" opacity=".22" strokeWidth="1.5" />
      <rect x="68" y="6" width="22" height="82" rx="8" fill={fill} opacity=".44" />
      <path d="M13 35 35 22 57 30 79 13 101 24 121 17" stroke="currentColor" strokeWidth="4" />
      <path d="M79 17V75" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" />
      {[16, 31, 22, 41, 27, 32].map((height, index) =>
        <rect key={height} x={7 + index * 22} y={82 - height} width="12" height={height} rx="3"
          fill="currentColor" opacity={index === 3 ? 1 : index % 2 ? .68 : .44} />)}
      <circle cx="79" cy="13" r="6" fill="currentColor" stroke="white" strokeWidth="3" />
      <circle cx="79" cy="43" r="4.5" fill="white" stroke="currentColor" strokeWidth="3" />
    </>}
    {kind === 'board' && <>
      <path d="M11 47a31 31 0 0 1 62 0" stroke="currentColor" strokeWidth="10" opacity=".2" />
      <path d="M11 47a31 31 0 0 1 40-29.7" stroke="currentColor" strokeWidth="10" />
      <path d="M42 47 63 27" stroke="currentColor" strokeWidth="4" />
      <circle cx="42" cy="47" r="7" fill="currentColor" stroke="white" strokeWidth="3" />
      <path d="M89 16h32M89 32h32M89 48h32" stroke="currentColor" strokeWidth="7" opacity=".18" />
      <path d="M89 16h18M89 32h28M89 48h12" stroke="currentColor" strokeWidth="7" opacity=".85" />
      <path d="M7 80 25 70 42 75 64 63 83 72 99 66 121 59V89H7Z" fill={fill} />
      <path d="M7 80 25 70 42 75 64 63 83 72 99 66 121 59" stroke="currentColor" strokeWidth="3.5" />
      <circle cx="121" cy="59" r="4" fill="currentColor" stroke="white" strokeWidth="2" />
    </>}
  </svg>
}

type WelcomeProps = {
  lang: Lang
  busy: boolean
  workspaceId: string | undefined
  singleDisabled: boolean
  canOpenSession: boolean
  onStart: (type: StartAction) => void
  onProject: (id: string) => Promise<void>
  onSession: (receipt: WorkbenchReceipt) => Promise<void>
}

type RecentWork = { id: string; title: string; kind: StudioKind; time: number } | { title: string; receipt: WorkbenchReceipt }

async function readWorks(sessions: boolean, signal: AbortSignal): Promise<RecentWork[]> {
  if (sessions) return (await api.listGalleryWorkbenches(signal)).map(receipt => ({ title: receipt.title, receipt }))
  return (await api.listProjects(true, signal)).filter(item => !item.studioTemplate)
    .map(item => ({ id: item.id, title: item.name, kind: item.studioKind ?? 'board', time: Date.parse(item.updatedAt) || 0 }))
    .sort((a, b) => b.time - a.time)
}

function RecentWorks({ lang, sessions, query, busy, onProject, onSession, canOpenSession }: WelcomeProps & {
  sessions: boolean
  query: string
}): ReactElement {
  const t = galleryWelcomeCopy[lang]
  const [rows, setRows] = useState<RecentWork[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    void readWorks(sessions, controller.signal).then(items => {
      if (!controller.signal.aborted) setRows(items)
    }, () => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [sessions, attempt])

  if (failed) return <div className="vw-welcome-message" role="alert">
    {t.failed}<button type="button" onClick={() => setAttempt(value => value + 1)}>{t.retry}</button>
  </div>
  if (!rows) return <div className="vw-welcome-message" role="status">{t.loading}</div>
  const search = query.trim().toLowerCase()
  const matches = rows.filter(row => (row.title || t.untitled).toLowerCase().includes(search))
  if (!matches.length) return <div className="vw-welcome-message" role="status">
    <Icon name={search ? 'search' : 'empty'} size={38} />
    {search ? t.noMatches : sessions ? t.emptySessions : t.empty}
  </div>
  const date = new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric' })
  return <div className="vw-welcome-list">
    {matches.map(row => {
      const receipt = 'receipt' in row ? row.receipt : undefined
      const kind = 'kind' in row ? row.kind : 'board'
      const title = row.title || t.untitled
      return <button type="button" key={'id' in row ? row.id : row.receipt.artifactId}
        data-project-id={'id' in row ? row.id : undefined} data-artifact-id={receipt?.artifactId}
        data-kind={kind} disabled={busy || Boolean(receipt && !canOpenSession)}
        onClick={() => 'id' in row ? void onProject(row.id) : void onSession(row.receipt)}>
        <Icon name={kind} size={20} /><span title={title}>{title}</span>
        {'time' in row && <small>{t.names[kind]}</small>}
        {'time' in row && row.time > 0 && <time dateTime={new Date(row.time).toISOString()}>{date.format(row.time)}</time>}
        <Icon name="next" size={14} />
      </button>
    })}
  </div>
}

export function GalleryWelcome(props: WelcomeProps): ReactElement {
  const { lang, busy, onStart, singleDisabled, workspaceId } = props
  const t = galleryWelcomeCopy[lang]
  const [sessions, setSessions] = useState(false)
  const [query, setQuery] = useState('')
  return <div className="vw-gallery-welcome" lang={lang}>
    <div className="vw-welcome-cards">
      {actions.map(({ type, kind }) => <button key={type} type="button" className="vw-welcome-action" data-creation={type}
        data-kind={kind} aria-label={t[type]} disabled={busy || (type === 'single' && singleDisabled)} onClick={() => onStart(type)}>
        <span>{t.names[kind]}<Icon name="next" size={14} /></span>
        <small>{t.hints[kind]}</small><CardArt kind={kind} />
      </button>)}
    </div>
    <div className="vw-welcome-tools">
      <div>{[false, true].map(value => <button type="button" key={String(value)} aria-pressed={value === sessions}
        onClick={() => { setSessions(value); setQuery('') }}>{value ? t.sessions : t.recent}</button>)}</div>
      <label><Icon name="search" /><input type="search" value={query} aria-label={t.search} placeholder={t.search}
        onChange={event => setQuery(event.target.value)} /></label>
    </div>
    {sessions && !workspaceId ? <div className="vw-welcome-message" role="status">{singleDisabled ? t.unavailable : t.loading}</div>
      : <RecentWorks key={sessions ? 'sessions-' + workspaceId : 'projects'} {...props} sessions={sessions} query={query} />}
  </div>
}
