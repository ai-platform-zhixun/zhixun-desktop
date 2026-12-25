/** Versioned worktables listed in the sidebar drawer. */
import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { zh, type WorktableKey } from './locales'
import { Arrange, useOrder } from './drawer-order'

type Translate = (key: WorktableKey) => string
type PanelProps = { t?: Translate }

type PublishedLayout = {
  panelInfo: {
    getSnapshot: () => { activePanelId: string | null }
    subscribe: (listener: () => void) => () => void
  }
  selectPanel: (id: string | null, options?: { collapseSidebar?: boolean }) => void
}

type PublishedEntry = {
  id: string
  name: WorktableKey
  icon: ReactNode
}

type PublishedWorktable = PublishedEntry & {
  Panel?: (props: PanelProps & { onBack: () => void }) => React.JSX.Element
}

type MainPanelRoster = {
  entries: (name: 'main') => readonly { options: { key?: string } }[]
  subscribe: (name: 'main', listener: () => void) => () => void
}

const visualWorkbenchId = 'zx-visual-workbench'
const codeWorkbenchId = 'zx-code-workbench'
const collapsedPreference = 'dsh.worktable.publishedDrawer.collapsed.v1'

const milestones = [
  { name: 'published.sample.scope', state: 'published.sample.complete', tone: 'complete' },
  { name: 'published.sample.development', state: 'published.sample.inProgress', tone: 'progress' },
  { name: 'published.sample.release', state: 'published.sample.pending', tone: 'pending' },
] as const

function translateChinese(key: WorktableKey): string {
  return zh[key]
}

function DevelopmentSample({ t = translateChinese, onBack }: PanelProps & { onBack: () => void }) {
  return (
    <main className="dsh-wt_publishedPage">
      <div className="dsh-wt_publishedContent">
        <button type="button" className="dsh-wt_publishedBack" onClick={onBack}>
          <span aria-hidden>←</span> {t('published.backToConversation')}
        </button>
        <header className="dsh-wt_publishedHeading">
          <h1>{t('published.sample.name')}</h1>
          <p>{t('published.sample.description')}</p>
        </header>
        <section className="dsh-wt_publishedMilestones" aria-labelledby="wt-development-milestones">
          <header>
            <h2 id="wt-development-milestones">{t('published.sample.milestones')}</h2>
            <span>{t('published.sample.data')}</span>
          </header>
          <ol>
            {milestones.map(({ name, state, tone }) => (
              <li key={name} data-tone={tone}>
                <span>{t(name)}</span>
                <span className="dsh-wt_milestoneState">{t(state)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  )
}

/** The only items presented as installed worktables. */
export const publishedWorktables: readonly PublishedWorktable[] = [
  {
    id: 'zx-office',
    name: 'published.office.name',
    icon: <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{display:'block'}}>
      <path fill="#3478E5" d="M4.5 1h7L17.5 7v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z"/>
      <path fill="#BFD9FF" d="M11.5 1v4.5A1.5 1.5 0 0 0 13 7h4.5Z"/>
      <path stroke="white" strokeWidth="1.4" strokeLinecap="round" d="M6 9h8M6 12h8M6 15h5"/>
    </svg>,
  },
  {
    id: 'wt-development-sample',
    name: 'published.sample.name',
    icon: '🧩',
    Panel: DevelopmentSample,
  },
  {
    id: visualWorkbenchId,
    name: 'published.visual.name',
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}>
      <rect x="3" y="3" width="8" height="8" rx="2" fill="#2879ef" />
      <rect x="13" y="3" width="8" height="5" rx="2" fill="#00b6a5" />
      <rect x="13" y="10" width="8" height="11" rx="2" fill="#00c653" />
      <rect x="3" y="13" width="8" height="8" rx="2" fill="#ff9d00" />
    </svg>,
  },
  {
    id: 'zx-hr-profile',
    name: 'published.hr.name',
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}>
      <circle cx="16.5" cy="8" r="3.5" fill="#62cbb2"/>
      <path d="M11 19a5.5 5.5 0 0 1 11 0Z" fill="#62cbb2"/>
      <circle cx="9" cy="7" r="4" fill="#169873"/>
      <path d="M1 20a8 8 0 0 1 16 0Z" fill="#169873"/>
    </svg>,
  },
  {
    id: codeWorkbenchId,
    name: 'published.code.name',
    icon: <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true" fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{display:'block'}}>
      <rect width="20" height="20" rx="4.5" fill="#5555D9"/>
      <path d="M6 6.8 2.8 10 6 13.2M14 6.8l3.2 3.2-3.2 3.2" stroke="#fff"/>
      <path d="M11.4 4.8 8.6 15.2" stroke="#82F5EB"/>
    </svg>,
  },
  {
    id: 'zx-data-workbench',
    name: 'published.ontology.name',
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}>
      <path d="M12 5 5 18h14L12 5Z" fill="none" stroke="#4084B2" strokeWidth="2.2" strokeLinejoin="round"/>
      <rect x="8" y="1" width="8" height="8" rx="2" fill="#3478E5"/>
      <circle cx="5" cy="18" r="4" fill="#00AA96"/>
      <circle cx="19" cy="18" r="4" fill="#8266DC"/>
    </svg>,
  },
  {
    id: 'zx-governance',
    name: 'published.governance.name',
    icon: <svg width="1em" height="1em" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
      <ellipse cx="9" cy="4.5" rx="6.5" ry="2.5" />
      <path d="M2.5 4.5v10C2.5 16 5.4 17 9 17M15.5 4.5v5M2.5 9.5C2.5 11 5.4 12 9 12h1M11 15l2.2 2.2 4.8-5" />
    </svg>,
  },
]

/** Bind the sidebar and sample panels to the host's main-panel selection. */
export function createPublishedViews(layout: PublishedLayout, slots: MainPanelRoster) {
  const availablePanels = () => new Set(slots.entries('main').map(entry => entry.options.key))

  function useAvailableWorktables() {
    const [available, setAvailable] = useState(availablePanels)
    useEffect(() => {
      const sync = () => setAvailable(availablePanels())
      const stop = slots.subscribe('main', sync)
      sync()
      return stop
    }, [])
    return publishedWorktables.filter(item => item.Panel !== undefined || available.has(item.id))
  }

  function Drawer({ wide, t = translateChinese }: PanelProps & { wide: boolean }) {
    const model = useOrder(useAvailableWorktables())
    const [manage, setManage] = useState(false)
    const [more, setMore] = useState(false)
    const [officePage, setOfficePage] = useState('')
    useEffect(() => {
      const sync = (e: Event) => setOfficePage((e as CustomEvent).detail)
      window.addEventListener('zx-office:page', sync)
      window.dispatchEvent(new CustomEvent('zx-office:current'))
      return () => window.removeEventListener('zx-office:page', sync)
    }, [])
    const entries = model.items.slice(0, more ? undefined : 4)
    const [active, setActive] = useState(() => layout.panelInfo.getSnapshot().activePanelId)
    const [expanded, setExpanded] = useState(() => {
      try {
        return localStorage.getItem(collapsedPreference) !== '1'
      } catch (error) {
        return true
      }
    })
    const listId = useId()
    useEffect(() => {
      const sync = () => setActive(layout.panelInfo.getSnapshot().activePanelId)
      const dispose = layout.panelInfo.subscribe(sync)
      sync()
      return dispose
    }, [])
    const select = (id: string | null) => layout.selectPanel(id, id === null ? undefined : { collapseSidebar: true })
    const toggle = (id: string) => {
      if (id === 'zx-office' && officePage && layout.panelInfo.getSnapshot().activePanelId === id) {
        window.dispatchEvent(new CustomEvent('zx-office:navigate', { detail: 'home' }))
        return
      }
      select(layout.panelInfo.getSnapshot().activePanelId === id ? null : id)
    }
    const toggleExpanded = () => {
      const next = !expanded
      setExpanded(next)
      try {
        if (next) localStorage.removeItem(collapsedPreference)
        else localStorage.setItem(collapsedPreference, '1')
      } catch (error) {
        // The current drawer still works when local storage is unavailable.
      }
    }

    return (
      <div className={wide ? 'dsh-wt_section dsh-wt_publishedDrawer' : 'dsh-wt_section dsh-wt_rail dsh-wt_publishedDrawer'}>
        <div className="dsh-wt_divider" />
        <div className="dsh-wt_drawerHeader">
        {wide && (
          <button
            type="button"
            className="dsh-wt_header dsh-wt_publishedToggle"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={toggleExpanded}
          >
            <span className="dsh-wt_title">{t('title')}</span>
            <span className="dsh-wt_layoutArrow dsh-wt_publishedChevron" aria-hidden>›</span>
          </button>
        )}
        <button className="dsh-wt_arrange" type="button" title={t('published.manage')} aria-label={t('published.manage')} onClick={() => setManage(true)}>
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 6h4m4 0h8M2 14h8m4 0h4"/><circle cx="8" cy="6" r="2"/><circle cx="12" cy="14" r="2"/></svg>
        </button>
        </div>
        {manage && <Arrange model={model} t={t} close={() => setManage(false)}/>}
        <nav id={listId} hidden={wide && !expanded} aria-label={t('title')} className={wide ? 'dsh-wt_projects' : 'dsh-wt_railBox'}>
          {entries.map(({ id, name, icon }) => (
            <button
              key={id}
              type="button"
              className={wide ? 'dsh-wt_layout' : 'dsh-wt_railBtn'}
              data-on={active === id}
              aria-pressed={active === id}
              onContextMenu={e => { e.preventDefault(); setManage(true) }}
              aria-label={wide ? undefined : t(name)}
              title={t(name)}
              onClick={() => toggle(id)}
            >
              <span className={wide ? 'dsh-wt_publishedIcon dsh-wt_layoutIcon' : 'dsh-wt_publishedIcon'} aria-hidden>{icon}</span>
              {wide && <>
                <span className="dsh-wt_layoutText"><span className="dsh-wt_layoutName">{t(name)}</span></span>
                <span className="dsh-wt_layoutArrow" aria-hidden>›</span>
              </>}
            </button>
          ))}
        </nav>
        {model.items.length>4 && (!wide || expanded) && <button type="button" className="dsh-wt_arrange" aria-label={t(more?'published.less':'published.more')} onClick={()=>setMore(!more)}>
          {wide?t(more?'published.less':'published.more'):more?'⌃':'•••'}
        </button>}
      </div>
    )
  }

  const panels = publishedWorktables.flatMap(({ id, Panel }) => Panel === undefined ? [] : [{
    id,
    render: (props: PanelProps) => <Panel {...props} onBack={() => layout.selectPanel(null)} />,
  }])
  return { Drawer, panels, hasPanel: (id: string) => publishedWorktables.some(item => item.id === id && !item.Panel) }
}
