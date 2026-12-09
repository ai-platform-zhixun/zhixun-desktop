import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { WorkspaceHistory } from '@deepseek-ai/dsh-client-ui-workspace/client'
import { api, type GalleryWorkspaceState } from '../api'
import type { Lang } from '../i18n'
import { WorkbenchIcon } from '../WorkbenchIcon'
import { GalleryComponentDirectory } from './GalleryComponentDirectory'
import { GalleryComponentDetails } from './GalleryComponentDetails'
import { filterGalleryComponents, galleryComponentCategories, type ChartFindMode,
  type GalleryComponentCategory, type GalleryComponentEntry } from './galleryComponentCatalog'
import { galleryExamples } from './galleryExamples'
import { GalleryCardContent } from './GalleryCardContent'
import { GALLERY_CSS } from './workbenchGallery.css'

const WORKSPACE_NAME = '数图工作区'
const CATEGORIES = ['people', 'business', 'project'] as const
const THEME_ATTRIBUTE = 'data-ds-dark-theme'
const PREVIEW_BINDING_KEY = 'zx-visual-workbench:gallery-binding'

type Layout = 'masonry' | 'grid'
type GalleryMenu = 'template' | 'component' | 'own'
type Scope = { kind: 'all' | 'own' } | { kind: 'template'; category?: typeof CATEGORIES[number] }
  | { kind: 'component'; category: GalleryComponentCategory }
type GalleryExample = typeof galleryExamples[number]
type Details = { kind: 'work'; work: GalleryExample } | { kind: 'component'; entry: GalleryComponentEntry }

interface GalleryNavigation {
  connectWorkspace(workspaceId: string): Promise<string>
  openSession(sessionId: string, options: { preservePanel: true }): void
}

const COPY = {
  zh: {
    all: '全部作品', allShort: '全部', template: '模板', own: '我的数图', templates: '模板库', allTemplates: '全部模板',
    components: '组件库', componentDirectory: '组件目录', searchComponents: '搜索组件',
    chartBrowse: '查找图表', shape: '按图形', purpose: '按用途',
    noComponents: '没有符合条件的组件', componentItems: '个组件', chartItems: '个图表示例', allOwn: '全部数图',
    people: '人才与组织', business: '经营分析', project: '项目管理', history: '历史会话', current: '当前会话',
    title: '数图工作台', gallery: '作品', search: '搜索作品', masonry: '瀑布流', grid: '整齐网格', layout: '展示方式',
    details: '查看详情', closeDetails: '关闭详情', noWorks: '没有符合条件的作品', preview: '预览', items: '件作品',
    newChat: '新建会话', blank: '新会话', untitled: '未命名', chat: '会话', closeChat: '关闭会话', noChats: '暂无会话',
    loading: '正在打开数图工作台', unavailable: '智询会话组件暂不可用', retry: '重试',
    editCanvas: '编辑画布', navigation: '数图分类',
  },
  en: {
    all: 'All work', allShort: 'All', template: 'Template', own: 'My work', templates: 'Templates', allTemplates: 'All templates',
    components: 'Component library', componentDirectory: 'Component catalog', searchComponents: 'Search components',
    chartBrowse: 'Browse charts', shape: 'By chart type', purpose: 'By purpose',
    noComponents: 'No matching components', componentItems: 'components', chartItems: 'chart examples', allOwn: 'All visualizations',
    people: 'People and organization', business: 'Operations', project: 'Projects', history: 'Recent chats', current: 'Current chat',
    title: 'Visual Workbench', gallery: 'Work gallery', search: 'Search work', masonry: 'Masonry', grid: 'Even grid', layout: 'Gallery layout',
    details: 'View details', closeDetails: 'Close details', noWorks: 'No matching work', preview: ' preview', items: 'items',
    newChat: 'New chat', blank: 'New Session', untitled: 'Untitled', chat: 'Chat', closeChat: 'Close chat', noChats: 'No chats yet',
    loading: 'Opening Visual Workbench', unavailable: 'Chat is temporarily unavailable', retry: 'Retry',
    editCanvas: 'Edit canvas', navigation: 'Visualization categories',
  },
}

function subscribeTheme(notify: () => void): () => void {
  const observer = new MutationObserver(notify)
  observer.observe(document.body, { attributes: true, attributeFilter: [THEME_ATTRIBUTE] })
  return () => observer.disconnect()
}

function readTheme(): 'light' | 'dark' {
  return document.body.hasAttribute(THEME_ATTRIBUTE) ? 'dark' : 'light'
}

async function loadGalleryWorkspace(signal: AbortSignal): Promise<GalleryWorkspaceState> {
  const state = await api.galleryWorkspace(signal)
  if (state.workspace) return state
  let legacyName: string | undefined
  try {
    const previous = JSON.parse(localStorage.getItem(PREVIEW_BINDING_KEY) ?? 'null') as { workspaceName?: unknown; sessionName?: unknown } | null
    if (previous?.workspaceName === WORKSPACE_NAME && typeof previous.sessionName === 'string') {
      legacyName = previous.sessionName.trim().slice(0, 64) || undefined
    }
  } catch {}
  const opened = await api.openGalleryWorkspace(signal, legacyName)
  if (legacyName && opened.activeSessionId) {
    try { localStorage.removeItem(PREVIEW_BINDING_KEY) } catch {}
  }
  return opened
}

function GallerySection({ name, children, open, onToggle }: {
  name: string
  children: ReactNode
  open: boolean
  onToggle: () => void
}): ReactElement {
  const label = useId()
  const content = useId()
  return (
    <section aria-labelledby={label} className="vw-gallery-side-section">
      <h2>
        <button id={label} className="vw-gallery-section-toggle" type="button" aria-expanded={open} aria-controls={content}
          onClick={onToggle}>
          <span>{name}</span><span className="vw-gallery-section-chevron" aria-hidden="true">›</span>
        </button>
      </h2>
      <div id={content} className="vw-gallery-side-content" hidden={!open}>{children}</div>
    </section>
  )
}

function GalleryDetails({ title, description, closeLabel, children, onClose }: {
  title: string
  description: string
  closeLabel: string
  children: ReactNode
  onClose: () => void
}): ReactElement {
  const node = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = node.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { dialog?.close() }
  }, [])
  const close = () => { node.current?.close(); onClose() }
  return (
    <dialog ref={node} className="vw-gallery-details" aria-labelledby={label} onCancel={event => {
      event.preventDefault()
      close()
    }}>
      <div className="vw-gallery-details-frame">
        <header>
          <div>
            <h2 id={label}>{title}</h2>
            <p>{description}</p>
          </div>
          <button type="button" className="vw-gallery-button" aria-label={closeLabel} title={closeLabel} autoFocus onClick={close}>×</button>
        </header>
        <div className="vw-gallery-details-scroll" tabIndex={0} role="region" aria-labelledby={label}>
          {children}
        </div>
      </div>
    </dialog>
  )
}

export function WorkbenchGallery({ lang, onOpenCanvas, useWorkspaceHistory, navigation, renderConversation }: {
  lang: Lang
  onOpenCanvas: () => void
  useWorkspaceHistory: (workspaceId: string) => WorkspaceHistory | undefined
  navigation?: GalleryNavigation
  renderConversation?: (sessionId: string) => ReactElement
}): ReactElement {
  const copy = COPY[lang]
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'light' as const)
  const [state, setState] = useState<GalleryWorkspaceState>()
  const workspaceId = state?.workspace?.id
  const nativeHistory = useWorkspaceHistory(workspaceId ?? '')
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const action = useRef(false)
  const [error, setError] = useState('')
  const [chatOpen, setChatOpen] = useState(false)
  const mounted = useRef(false)
  const [details, setDetails] = useState<Details>()
  const [scope, setScope] = useState<Scope>({ kind: 'all' })
  const [expandedMenu, setExpandedMenu] = useState<GalleryMenu>()
  const [layout, setLayout] = useState<Layout>('masonry')
  const [search, setSearch] = useState('')
  const [componentSearch, setComponentSearch] = useState('')
  const [chartFindMode, setChartFindMode] = useState<ChartFindMode>('shape')
  const collection = useRef<HTMLDivElement>(null)
  const works = useId()
  const history = useId()

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoadError('')
    void loadGalleryWorkspace(controller.signal).then(next => {
      if (!controller.signal.aborted) setState(next)
    }, failure => {
      if (!controller.signal.aborted) setLoadError(failure instanceof Error ? failure.message : String(failure))
    })
    return () => controller.abort()
  }, [attempt])

  const chatName = (chat: { title: string; blank: boolean }) => chat.blank ? copy.blank : chat.title || copy.untitled
  const chats = nativeHistory?.rows ?? []
  const activeChat = nativeHistory?.active
  const visibleChat = chatOpen ? activeChat : undefined
  const blocked = !nativeHistory?.ready || !navigation || !renderConversation || busy
  const inComponents = scope.kind === 'component'
  const inCharts = inComponents && scope.category === 'charts'
  const byPurpose = inCharts && chartFindMode === 'purpose'
  const componentGroups = inComponents ? filterGalleryComponents(scope.category, chartFindMode, componentSearch) : []
  const componentCount = componentGroups.reduce((total, group) => total + group.components.length, 0)
  const selectedComponentGroup = inComponents ? galleryComponentCategories.find(group => group.id === scope.category) : undefined
  const normalize = (value: string) => value.trim().toLocaleLowerCase(lang)
  const filtered = galleryExamples.filter(item => (
    scope.kind === 'all' || (scope.kind === 'own' && item.kind === 'own')
    || (scope.kind === 'template' && item.kind === 'template' && (!scope.category || item.category === scope.category))
  ) && normalize(`${item.title[lang]} ${item.description[lang]}`).includes(normalize(search)))
  const heading = inComponents ? selectedComponentGroup?.name[lang] ?? copy.components
    : scope.kind === 'template' ? scope.category ? copy[scope.category] : copy.allTemplates
    : scope.kind === 'own' ? copy.own : copy.all
  const visibleWorks = filtered.map(item => item.id).join(',')

  useLayoutEffect(() => {
    const node = collection.current
    if (node === null || layout !== 'masonry') return
    const cards = [...node.querySelectorAll<HTMLElement>(':scope > .vw-gallery-card')]
    const gap = Number.parseFloat(getComputedStyle(node).columnGap)
    const setRows = (card: HTMLElement, height: number): void => {
      const rows = String(Math.ceil(height + gap))
      if (card.style.getPropertyValue('--wg-card-rows') !== rows) card.style.setProperty('--wg-card-rows', rows)
    }

    // Each card reserves its height plus a gap. Dense placement then fills the
    // earliest free row, starting from the first column.
    const heights = cards.map(card => card.getBoundingClientRect().height)
    cards.forEach((card, index) => setRows(card, heights[index]))
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const card = entry.target as HTMLElement
        setRows(card, entry.borderBoxSize[0]?.blockSize ?? card.getBoundingClientRect().height)
      }
    })
    for (const card of cards) observer.observe(card, { box: 'border-box' })
    return () => observer.disconnect()
  }, [layout, visibleWorks])

  function showChat(id: string): void {
    navigation?.openSession(id, { preservePanel: true })
    setChatOpen(true)
  }

  function showComponents(category: GalleryComponentCategory): void {
    setComponentSearch('')
    setScope({ kind: 'component', category })
  }

  function toggleMenu(menu: GalleryMenu): void {
    const next = expandedMenu === menu ? undefined : menu
    setExpandedMenu(next)
    if (next === 'component') {
      setChartFindMode('shape')
      showComponents('charts')
    }
  }

  async function newSession(): Promise<void> {
    if (action.current || !navigation || !workspaceId) return
    action.current = true
    setBusy(true)
    setError('')
    try {
      const id = await navigation.connectWorkspace(workspaceId)
      if (mounted.current) showChat(id)
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      action.current = false
      if (mounted.current) setBusy(false)
    }
  }

  return (
    <div className="vw-gallery-shell" data-preview-theme={theme}>
      <style>{GALLERY_CSS}</style>
      <aside className="vw-gallery-sidebar">
        <header className="vw-gallery-workspace">
          <button className="vw-gallery-home" type="button" aria-label={copy.title}
            onClick={() => { setSearch(''); setScope({ kind: 'all' }) }}>
            <span className="vw-gallery-workspace-icon"><WorkbenchIcon /></span>
            <span className="vw-gallery-home-label"><strong>{copy.title}</strong>{activeChat && <span>{chatName(activeChat)}</span>}</span>
          </button>
        </header>
        <nav className="vw-gallery-side-nav" aria-label={copy.navigation}>
          <GallerySection name={copy.templates} open={expandedMenu === 'template'} onToggle={() => toggleMenu('template')}>
            <button className="vw-gallery-side-button vw-gallery-category" type="button" aria-pressed={scope.kind === 'template' && !scope.category}
              onClick={() => setScope({ kind: 'template' })}>{copy.allTemplates}<span aria-hidden="true">{galleryExamples.filter(item => item.kind === 'template').length}</span></button>
            {CATEGORIES.map(category => (
              <button key={category} className="vw-gallery-side-button vw-gallery-category" type="button"
                aria-pressed={scope.kind === 'template' && scope.category === category}
                onClick={() => setScope({ kind: 'template', category })}>{copy[category]}</button>
            ))}
          </GallerySection>
          <GallerySection name={copy.components} open={expandedMenu === 'component'} onToggle={() => toggleMenu('component')}>
            {galleryComponentCategories.map(group => (
              <button key={group.id} className="vw-gallery-side-button vw-gallery-category" type="button"
                aria-pressed={inComponents && scope.category === group.id}
                onClick={() => showComponents(group.id)}>{group.name[lang]}<span aria-hidden="true">{group.components.length}</span></button>
            ))}
          </GallerySection>
          <GallerySection name={copy.own} open={expandedMenu === 'own'} onToggle={() => toggleMenu('own')}>
            <button className="vw-gallery-side-button vw-gallery-category" type="button" aria-pressed={scope.kind === 'own'}
              onClick={() => setScope({ kind: 'own' })}>{copy.allOwn}</button>
          </GallerySection>
        </nav>
        <section className="vw-gallery-history" aria-labelledby={history}>
          <h2 id={history}>{copy.history}</h2>
          <div className="vw-gallery-history-list">
            {nativeHistory?.ready && chats.length === 0 && <p>{copy.noChats}</p>}
            {chats.map(chat => (
              <button type="button" key={chat.id} className="vw-gallery-side-button" aria-pressed={chat.id === activeChat?.id}
                aria-label={chatName(chat)} data-gallery-session-id={chat.id} disabled={blocked || chat.archived}
                onClick={() => {
                  setError('')
                  showChat(chat.id)
                }}>
                <span className="vw-gallery-chat-name" title={chatName(chat)}>{chatName(chat)}</span>
                {chat.id === activeChat?.id && <span>{copy.current}</span>}
              </button>
            ))}
          </div>
          <button type="button" className="vw-gallery-button vw-gallery-new-chat" disabled={blocked}
            onClick={() => void newSession()}><span aria-hidden="true">+</span> {copy.newChat}</button>
        </section>
      </aside>
      <section aria-label={inComponents ? copy.componentDirectory : copy.gallery} className="vw-gallery-main">
        <header className="vw-gallery-top">
          <div className="vw-gallery-heading">
            <h1 id={works}>{heading}</h1>
            <span>{inComponents ? `${componentCount} ${byPurpose ? copy.chartItems : copy.componentItems}` : `${filtered.length} ${copy.items}`}</span>
          </div>
          <div className="vw-gallery-toolbar">
            {inCharts && <div className="vw-gallery-segment vw-gallery-chart-browse" role="group" aria-label={copy.chartBrowse}>
              {(['shape', 'purpose'] as const).map(value => (
                <button type="button" key={value} aria-pressed={chartFindMode === value} onClick={() => setChartFindMode(value)}>
                  {copy[value]}
                </button>
              ))}
            </div>}
            <input className="vw-gallery-search" aria-label={inComponents ? copy.searchComponents : copy.search}
              placeholder={inComponents ? copy.searchComponents : copy.search} type="search"
              value={inComponents ? componentSearch : search}
              onChange={event => (inComponents ? setComponentSearch : setSearch)(event.target.value)} />
            {!inComponents && <div className="vw-gallery-segment" role="group" aria-label={copy.layout}>
              {(['masonry', 'grid'] as const).map(value => (
                <button type="button" key={value} aria-pressed={layout === value} onClick={() => setLayout(value)}>
                  {copy[value]}
                </button>
              ))}
            </div>}
            <button type="button" className="vw-gallery-button vw-gallery-edit" disabled={busy} onClick={onOpenCanvas}>{copy.editCanvas}</button>
          </div>
          {!inComponents && <div className="vw-gallery-filters">
            <button type="button" aria-pressed={scope.kind === 'all'} onClick={() => setScope({ kind: 'all' })}>{copy.allShort}</button>
            <button type="button" aria-pressed={scope.kind === 'template'} onClick={() => setScope({ kind: 'template' })}>{copy.template}</button>
            <button type="button" aria-pressed={scope.kind === 'own'} onClick={() => setScope({ kind: 'own' })}>{copy.own}</button>
          </div>}
        </header>
        <div className="vw-gallery-scroll">
          {loadError && <div role="alert" className="vw-gallery-chat-state">
            <span>{loadError}</span>
            <button type="button" className="vw-gallery-button" onClick={() => setAttempt(value => value + 1)}>{copy.retry}</button>
          </div>}
          {!state && !loadError && <p className="vw-gallery-empty" role="status">{copy.loading}</p>}
          {error && !chatOpen && <p role="alert" className="vw-gallery-error">{error}</p>}
          {inComponents
            ? componentCount === 0 ? <p className="vw-gallery-empty" role="status">{copy.noComponents}</p>
              : <GalleryComponentDirectory groups={componentGroups} showGroupHeadings={byPurpose || componentGroups.some(group => group.id === 'combinations')} lang={lang} theme={theme}
                detailLabel={copy.details} onOpen={entry => setDetails({ kind: 'component', entry })} />
            : filtered.length === 0 ? <p className="vw-gallery-empty" role="status">{copy.noWorks}</p>
            : <div ref={collection} className="vw-gallery-collection" data-layout={layout} aria-labelledby={works}>
                {filtered.map(item => (
                  <article key={item.id} className="vw-gallery-card" data-kind={item.kind}>
                    <GalleryCardContent title={item.title[lang]} kind={copy[item.kind]} description={item.description[lang]}
                      detailLabel={copy.details} onOpen={() => setDetails({ kind: 'work', work: item })}
                      preview={<div className="vw-gallery-image" data-portrait={item.ratio < 1}
                        style={{ aspectRatio: layout === 'masonry' ? item.ratio : 4 / 3 }}>
                        <img src={item.preview[theme]} alt={`${item.title[lang]}${copy.preview}`} />
                      </div>} />
                  </article>
                ))}
              </div>}
        </div>
        {visibleChat && <aside className="vw-gallery-chat" aria-label={copy.chat} data-open={chatOpen} aria-hidden={!chatOpen}>
          <header>
            <h2 title={chatName(visibleChat)}>{chatName(visibleChat)}</h2>
            <button type="button" className="vw-gallery-button" aria-label={copy.closeChat} title={copy.closeChat}
              onClick={() => { setChatOpen(false); setError('') }}>×</button>
          </header>
          {error && <p role="alert" className="vw-gallery-error">{error}</p>}
          <div className="vw-gallery-chat-mount">
            {renderConversation?.(visibleChat.id) ?? <p className="vw-gallery-chat-state" role="alert">{copy.unavailable}</p>}
          </div>
        </aside>}
      </section>
      {details?.kind === 'work' && <GalleryDetails title={details.work.title[lang]} description={details.work.description[lang]}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}>
        <img src={details.work.preview[theme]} alt={`${details.work.title[lang]}${copy.preview}`} />
      </GalleryDetails>}
      {details?.kind === 'component' && <GalleryDetails
        title={(details.entry.detailsName ?? (details.entry.id === 'chart.combo' ? details.entry.name : details.entry.definition.name))[lang]}
        description={(details.entry.description ?? details.entry.definition.description)[lang]}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}>
        <GalleryComponentDetails definition={details.entry.definition} initialValues={details.entry.values} theme={theme} lang={lang} />
      </GalleryDetails>}
    </div>
  )
}
