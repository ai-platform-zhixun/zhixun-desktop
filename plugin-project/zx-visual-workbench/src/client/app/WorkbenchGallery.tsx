import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import type { WorkspaceHistory } from '@deepseek-ai/dsh-client-ui-workspace/client'
import { api, type GalleryWorkspaceState, type TemplateMeta } from '../api'
import { GALLERY_TEMPLATE_CATEGORIES, galleryTemplateCategory, type GalleryTemplateCategory } from '../../shared/galleryTemplates'
import type { CreationComponent, ProjectMeta, WorkbenchDoc } from '../../shared/types'
import { loadSessionWorkbench, publishWorkbenchOpen, type WorkbenchReceipt } from '../sessionNavigation'
import type { Lang } from '../i18n'
import { WorkbenchIcon } from '../WorkbenchIcon'
import { GalleryComponentDirectory } from './GalleryComponentDirectory'
import { GalleryComponentDetails } from './GalleryComponentDetails'
import { filterGalleryComponents, galleryComponentCategories, galleryVariantPreview, type ChartFindMode,
  type GalleryComponentCategory, type GalleryComponentEntry } from './galleryComponentCatalog'
import { galleryExamples } from './galleryExamples'
import { GalleryCardContent } from './GalleryCardContent'
import { GalleryWorkPreview, type GalleryWork } from './GalleryWorkPreview'
import { GALLERY_CSS } from './workbenchGallery.css'

const WORKSPACE_NAME = '数图工作区'
const THEME_ATTRIBUTE = 'data-ds-dark-theme'
const PREVIEW_BINDING_KEY = 'zx-visual-workbench:gallery-binding'
const masonryExamples = [...galleryExamples].sort((left, right) => left.ratio - right.ratio)
const galleryComponentCount = galleryComponentCategories.reduce((total, group) => total + group.components.length, 0)

type Layout = 'masonry' | 'grid'
type GalleryMenu = 'template' | 'component'
type Scope = { kind: 'all' | 'own' } | { kind: 'template'; category?: GalleryTemplateCategory }
  | { kind: 'component'; category?: GalleryComponentCategory }
type GalleryExample = typeof galleryExamples[number]
type Details = SavedDetails | { kind: 'work'; work: GalleryExample } | { kind: 'component'; entry: GalleryComponentEntry }

type SavedDetails = { kind: 'saved'; work: GalleryWork; title: string; description?: string }

interface GalleryNavigation {
  connectWorkspace(workspaceId: string): Promise<string>
  openSession(sessionId: string, options: { preservePanel: true }): void
}

const COPY = {
  zh: {
    all: '全部作品', template: '模板', own: '我的数图', templates: '模板库', allTemplates: '全部模板',
    components: '组件库', allComponents: '全部组件', componentDirectory: '组件目录', searchComponents: '搜索组件',
    chartBrowse: '查找图表', shape: '按图形', purpose: '按用途',
    noComponents: '没有符合条件的组件', componentItems: '个组件', chartItems: '个图表示例',
    people: '人才与组织', project: '项目管理', reporting: '会议汇报', history: '历史会话', current: '当前会话',
    title: '数图工作台', gallery: '作品', search: '搜索作品', masonry: '瀑布流', grid: '整齐网格', layout: '展示方式',
    details: '查看详情', closeDetails: '关闭详情', noWorks: '没有符合条件的作品', preview: '预览', items: '件作品',
    create: '新建数图', creationGuide: '告诉 AI 你想回答什么问题，或上传数据开始。', promptHeading: '试一个提示词',
    promptUnavailable: '输入框还在准备，请稍后再试。', aiHeading: 'AI 构图', aiDescription: '从目标和数据出发，生成可编辑的数图草稿。',
    templateDescription: '从业务场景的成套布局开始。', componentDescription: '先选图表和指标卡，再由 AI 编排。', blankDescription: '直接进入画布，自由摆放和编辑。', chooseComponents: '自选组件', fromTemplate: '从模板创建', emptyCanvas: '空白画布',
    useTemplate: '使用模板', templateChat: '模板', resume: '继续编辑', blank: '新会话', untitled: '未命名', chat: '会话', closeChat: '关闭会话', noChats: '暂无会话',
    selectComponents: '选组件', arrange: '让 AI 构图', pick: '选中', selected: '已选', selectionLimit: '最多选择 12 个组件',
    loading: '正在打开数图工作台', unavailable: '智询会话组件暂不可用', retry: '重试',
    navigation: '数图分类',
  },
  en: {
    all: 'All work', template: 'Template', own: 'My work', templates: 'Templates', allTemplates: 'All templates',
    components: 'Component library', allComponents: 'All components', componentDirectory: 'Component catalog', searchComponents: 'Search components',
    chartBrowse: 'Browse charts', shape: 'By chart type', purpose: 'By purpose',
    noComponents: 'No matching components', componentItems: 'components', chartItems: 'chart examples',
    people: 'People and organization', project: 'Projects', reporting: 'Meeting reports', history: 'Recent chats', current: 'Current chat',
    title: '数图工作台', gallery: 'Work gallery', search: 'Search work', masonry: 'Masonry', grid: 'Even grid', layout: 'Gallery layout',
    details: 'View details', closeDetails: 'Close details', noWorks: 'No matching work', preview: ' preview', items: 'items',
    create: 'New work', creationGuide: 'Tell AI what question to answer or upload data to start.', promptHeading: 'Try a prompt',
    promptUnavailable: 'The input is still loading. Try again shortly.', aiHeading: 'Design with AI', aiDescription: 'Turn your question and data into an editable draft.',
    templateDescription: 'Start with a layout for your use case.', componentDescription: 'Choose charts and metrics for AI to arrange.', blankDescription: 'Open the canvas and build your layout.', chooseComponents: 'Choose components', fromTemplate: 'Start from a template', emptyCanvas: 'Blank canvas',
    useTemplate: 'Use template', templateChat: 'Template', resume: 'Continue editing', blank: 'New Session', untitled: 'Untitled', chat: 'Chat', closeChat: 'Close chat', noChats: 'No chats yet',
    selectComponents: 'Select components', arrange: 'Arrange with AI', pick: 'Select', selected: 'Selected', selectionLimit: 'Select up to 12 components',
    loading: 'Opening Visual Workbench', unavailable: 'Chat is temporarily unavailable', retry: 'Retry',
    navigation: 'Visualization categories',
  },
}

const STARTER_PROMPTS = [
  { name: { zh: '人员结构', en: 'Workforce structure' }, prompt: {
    zh: '请根据我上传的员工名册创建组织人员看板。以唯一员工编号去重，按部门展示人数和人员类型，保留可联动的明细。没有数据时先生成待绑定草稿，并说明必需字段。',
    en: 'Build a workforce dashboard from my roster. Count unique employee IDs, show headcount and employment type by team, and link to details. If data is missing, create an unbound draft and list the required fields.',
  } },
  { name: { zh: '招聘漏斗', en: 'Hiring funnel' }, prompt: {
    zh: '请做一份招聘漏斗数图，按岗位展示投递、初筛、面试、录用、入职人数和相邻转化率。先确认数据是候选人明细还是阶段汇总，使用明确统计周期和去重口径。没有数据时先生成待绑定草稿。',
    en: 'Create a hiring funnel by role from application to start date. Show headcount and conversion between stages. Establish the reporting period and whether the data is candidate-level or aggregated. Create an unbound draft if data is missing.',
  } },
  { name: { zh: '生成我的提示词', en: 'Help write a prompt' }, prompt: {
    zh: '请用最多三个简短的问题了解我想解决的业务问题、数据来源和交付形式。然后帮我写一条可复制的数图创建提示词，包含图表、统计口径和需要确认的字段。',
    en: 'Ask up to three short questions about my business goal, data and deliverable. Then write a reusable Workbench prompt with the charts, calculation rules and fields to confirm.',
  } },
] as const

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

export function WorkbenchGallery({ lang, onOpenCanvas, onInsertPrompt, onPrepareTemplatePrompt, useWorkspaceHistory, navigation, renderConversation }: {
  lang: Lang
  onOpenCanvas: (doc?: WorkbenchDoc) => void
  onInsertPrompt?: (sessionId: string, prompt: string) => boolean
  onPrepareTemplatePrompt?: (sessionId: string, prompt: string) => Promise<boolean>
  useWorkspaceHistory: (workspaceId: string) => WorkspaceHistory | undefined
  navigation?: GalleryNavigation
  renderConversation?: (sessionId: string, theme: 'light' | 'dark') => ReactElement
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
  const [creationChat, setCreationChat] = useState(false)
  const [activeTemplate, setActiveTemplate] = useState<string>()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [projects, setProjects] = useState<ProjectMeta[]>()
  const [sessionWorks, setSessionWorks] = useState<WorkbenchReceipt[]>()
  const [templates, setTemplates] = useState<TemplateMeta[]>()
  const [selecting, setSelecting] = useState(false)
  const [picks, setPicks] = useState<GalleryComponentEntry[]>([])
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
  const composerRegion = useRef<HTMLDivElement>(null)
  const works = useId()
  const history = useId()
  const historyList = useId()

  useEffect(() => {
    let current = true
    if (scope.kind === 'own') void api.listProjects(true).then(items => { if (current) setProjects(items) }, failure => {
      if (current) setError(failure instanceof Error ? failure.message : String(failure))
    })
    if (scope.kind === 'template' || scope.kind === 'all') void api.listTemplates(true).then(items => { if (current) setTemplates(items.filter(item => galleryTemplateCategory(item.id))) }, failure => {
      if (current) setError(failure instanceof Error ? failure.message : String(failure))
    })
    return () => { current = false }
  }, [scope.kind])

  useEffect(() => {
    if (scope.kind !== 'own' || !workspaceId) return
    const controller = new AbortController()
    void api.listGalleryWorkbenches(controller.signal).then(items => {
      if (!controller.signal.aborted) setSessionWorks(items)
    }, failure => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : String(failure))
    })
    return () => controller.abort()
  }, [scope.kind, workspaceId])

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
  useEffect(() => {
    const node = composerRegion.current
    if (!creationChat || !visibleChat || !node) return
    const focusComposer = () => {
      const input = node.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')
      if (input) input.focus()
      return Boolean(input)
    }
    if (focusComposer()) return
    const observer = new MutationObserver(() => { if (focusComposer()) observer.disconnect() })
    observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['contenteditable'] })
    return () => observer.disconnect()
  }, [creationChat, visibleChat?.id])
  const inComponents = scope.kind === 'component'
  const inCharts = inComponents && scope.category === 'charts'
  const byPurpose = inCharts && chartFindMode === 'purpose'
  const componentGroups = inComponents ? filterGalleryComponents(scope.category, chartFindMode, componentSearch) : []
  const componentCount = componentGroups.reduce((total, group) => total + group.components.length, 0)
  const selectedComponentGroup = inComponents ? galleryComponentCategories.find(group => group.id === scope.category) : undefined
  const normalize = (value: string) => value.trim().toLocaleLowerCase(lang)
  const filtered = (layout === 'masonry' ? masonryExamples : galleryExamples).filter(item => (
    scope.kind === 'all' && (item.kind !== 'template' || galleryTemplateCategory(item.id) && (!templates || templates.some(template => template.id === item.id)))
    || (scope.kind === 'template' && item.kind === 'template' && templates?.some(template => template.id === item.id) && (!scope.category || item.category === scope.category))
  ) && normalize(`${item.title[lang]} ${item.description[lang]}`).includes(normalize(search)))
  const heading = inComponents ? selectedComponentGroup?.name[lang] ?? copy.allComponents
    : scope.kind === 'template' ? scope.category ? copy[scope.category] : copy.allTemplates
    : scope.kind === 'own' ? copy.own : copy.all
  const matchingProjects = projects?.filter(item => normalize(`${item.name} ${item.description}`).includes(normalize(search))) ?? []
  const matchingSessionWorks = sessionWorks?.filter(item => normalize(item.title).includes(normalize(search))) ?? []
  const otherTemplates = scope.kind === 'template' ? templates?.filter(item =>
    (!scope.category || galleryTemplateCategory(item.id) === scope.category) && !galleryExamples.some(example => example.id === item.id) && normalize(`${item.name} ${item.description}`).includes(normalize(search))) ?? [] : []

  const workCards = [...filtered.map(item => ({ ratio: item.ratio, example: item, template: undefined })),
    ...otherTemplates.map(item => ({ ratio: 16 / 10, example: undefined, template: item }))]
  if (layout === 'masonry') workCards.sort((left, right) => left.ratio - right.ratio)
  const pairedPreviews = layout === 'masonry' && scope.kind !== 'own' && workCards.length === 2 && workCards.every(item => item.example)
  const pairStyle = pairedPreviews ? {
    '--wg-first-track': `${Math.max(0.45, (workCards[0].ratio / workCards[1].ratio) ** 0.78)}fr`,
  } as CSSProperties : undefined
  const personalCards = [
    ...matchingSessionWorks.map(receipt => ({ work: { kind: 'session' as const, receipt }, title: receipt.title, description: undefined })),
    ...matchingProjects.map(project => ({ work: { kind: 'project' as const, id: project.id }, title: project.name, description: project.description })),
  ]
  const visibleWorks = scope.kind === 'own' ? personalCards.map(({ work }) => work.kind === 'session' ? work.receipt.artifactId : work.id).join(',')
    : workCards.map(item => item.example?.id ?? item.template?.id).join(',')

  useLayoutEffect(() => {
    const node = collection.current
    if (node === null || layout !== 'masonry') return
    const cards = [...node.querySelectorAll<HTMLElement>(':scope > .vw-gallery-card')]
    const gap = Number.parseFloat(getComputedStyle(node).columnGap)
    const setRows = (card: HTMLElement, height: number): void => {
      const rows = String(Math.ceil(height + gap))
      if (card.style.getPropertyValue('--wg-card-rows') !== rows) card.style.setProperty('--wg-card-rows', rows)
    }

    const placeCards = () => {
      const heights = cards.map(card => card.getBoundingClientRect().height)
      cards.forEach((card, index) => setRows(card, heights[index]))
      if (pairedPreviews || scope.kind !== 'template' && scope.kind !== 'own') {
        for (const card of cards) card.style.removeProperty('--wg-column')
        return
      }
      const columnCount = Number(getComputedStyle(node).getPropertyValue('--wg-grid-columns')) || 1
      const columns = Array.from({ length: columnCount }, () => ({ height: 0, indexes: [] as number[] }))
      const byHeight = heights.map((height, index) => ({ height, index })).sort((left, right) => right.height - left.height)
      for (const { height, index } of byHeight) {
        const column = columns.reduce((shortest, candidate) => candidate.height < shortest.height ? candidate : shortest)
        column.height += height + gap
        column.indexes.push(index)
      }
      columns.sort((left, right) => right.height - left.height).forEach((column, index) => {
        const value = String(index + 1)
        for (const cardIndex of column.indexes) if (cards[cardIndex].style.getPropertyValue('--wg-column') !== value) {
          cards[cardIndex].style.setProperty('--wg-column', value)
        }
      })
    }
    placeCards()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(placeCards)
    observer.observe(node)
    for (const card of cards) observer.observe(card, { box: 'border-box' })
    return () => observer.disconnect()
  }, [layout, visibleWorks, scope.kind, pairedPreviews])

  function showChat(id: string, creation = false, template?: string): void {
    setActiveTemplate(template)
    setCreationChat(creation)
    navigation?.openSession(id, { preservePanel: true })
    setHistoryOpen(true)
    setChatOpen(true)
  }

  async function openSessionWork(receipt: WorkbenchReceipt): Promise<void> {
    if (action.current || !navigation) return
    action.current = true
    setBusy(true)
    setError('')
    try {
      const workbench = await loadSessionWorkbench(receipt)
      if (!mounted.current) return
      navigation.openSession(receipt.sessionId, { preservePanel: true })
      publishWorkbenchOpen(workbench)
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      action.current = false
      if (mounted.current) setBusy(false)
    }
  }

  function showComponents(category?: GalleryComponentCategory): void {
    setComponentSearch('')
    setScope({ kind: 'component', category })
  }

  function toggleMenu(menu: GalleryMenu): void {
    const next = expandedMenu === menu ? undefined : menu
    setExpandedMenu(next)
    if (next === 'component' && !inComponents) showComponents()
  }

  const keyOf = (entry: GalleryComponentEntry) => `${entry.id}:${entry.variant ?? ''}`
  const toggleSelection = (entry: GalleryComponentEntry) => {
    const has = picks.some(item => keyOf(item) === keyOf(entry))
    if (!has && picks.length === 12) { setError(copy.selectionLimit); return }
    setError('')
    setPicks(has ? picks.filter(item => keyOf(item) !== keyOf(entry)) : [...picks, entry])
  }

  async function newSession(picked: readonly GalleryComponentEntry[] = [], templateId?: string): Promise<void> {
    if (action.current || !navigation || !workspaceId) return
    action.current = true
    setBusy(true)
    setError('')
    try {
      const template = templateId ? await api.getTemplate(templateId) : undefined
      const id = await navigation.connectWorkspace(workspaceId)
      const selection: CreationComponent[] = picked.map(entry => {
        const props = entry.values ? galleryVariantPreview(entry.definition, entry.values).previewConfig : undefined
        return { id: entry.id, props: props as CreationComponent['props'] }
      })
      await api.setGalleryCreation(id, selection, template?.id)
      if (!mounted.current) return
      setDetails(undefined)
      showChat(id, true, template?.name)
      if (template && onPrepareTemplatePrompt) {
        const dataSources = template.dataSources.map(source => (source.fields?.length ? source.fields : Object.keys(source.rows[0] ?? {}))
          .slice(0, 12).join(lang === 'zh' ? '、' : ', ')).filter(Boolean)
        const purpose = template.description ? (lang === 'zh' ? `用途：${template.description.trim()}` : `Purpose: ${template.description.trim()}`) : ''
        const fields = dataSources.length ? (lang === 'zh' ? `可用字段：${dataSources.join('；')}` : `Data fields: ${dataSources.join('; ')}`) : ''
        const instruction = lang === 'zh'
          ? `请基于「${template.name}」模板创建数图，沿用它的布局和组件。先确认会影响结果的数据范围、粒度或指标口径。如果还没有数据，请保留待绑定状态。`
          : `Create a visualization using the “${template.name}” template. Keep its layout and components. Confirm any data scope, grain or calculation that changes the result. If data is missing, leave the draft unbound.`
        if (!await onPrepareTemplatePrompt(id, [instruction, purpose, fields].filter(Boolean).join('\n')) && mounted.current) setError(copy.promptUnavailable)
      }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      action.current = false
      if (mounted.current) setBusy(false)
    }
  }

  async function openProject(id: string): Promise<void> {
    if (action.current) return
    action.current = true
    setBusy(true)
    setError('')
    try {
      const doc = await api.getProject(id)
      if (!mounted.current) return
      setDetails(undefined)
      onOpenCanvas(doc)
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      action.current = false
      if (mounted.current) setBusy(false)
    }
  }

  function workAction(work: GalleryWork): ReactElement {
    const isTemplate = work.kind === 'template'
    return <div className="vw-gallery-template-action" data-centered-action="true" data-use-template={isTemplate || undefined}>
      <button type="button" className="vw-gallery-button" disabled={isTemplate ? blocked : busy || work.kind === 'session' && !navigation}
        onClick={() => work.kind === 'template' ? void newSession([], work.id)
          : work.kind === 'session' ? void openSessionWork(work.receipt) : void openProject(work.id)}>
        {isTemplate ? copy.useTemplate : copy.resume}
      </button>
    </div>
  }

  function renderSavedCard(work: GalleryWork, title: string, description?: string): ReactElement {
    const id = work.kind === 'session' ? work.receipt.artifactId : work.id
    return <article key={id} className="vw-gallery-card" data-kind={work.kind}
      data-artifact-id={work.kind === 'session' ? id : undefined} data-project-id={work.kind === 'project' ? id : undefined}>
      <GalleryCardContent title={title} detailLabel={copy.details} detailInHeader
        onOpen={() => { setError(''); setDetails({ kind: 'saved', work, title, description }) }}
        preview={<GalleryWorkPreview work={work} title={title} lang={lang} theme={theme} natural={layout === 'masonry'} />} />
      {workAction(work)}
    </article>
  }

  return (
    <div className="vw-gallery-shell" data-preview-theme={theme}>
      <style>{GALLERY_CSS}</style>
      <aside className="vw-gallery-sidebar" data-history-open={historyOpen}>
        <header className="vw-gallery-workspace">
          <button className="vw-gallery-home" type="button" aria-label={copy.title}
            onClick={() => { setSearch(''); setScope({ kind: 'all' }) }}>
            <span className="vw-gallery-workspace-icon"><WorkbenchIcon /></span>
            <strong>{copy.title}</strong>
          </button>
        </header>
        <nav className="vw-gallery-side-nav" aria-label={copy.navigation}>
          <button className="vw-gallery-side-button vw-gallery-primary" type="button" aria-pressed={scope.kind === 'all'}
            onClick={() => setScope({ kind: 'all' })}>{copy.all}</button>
          <GallerySection name={copy.templates} open={expandedMenu === 'template'} onToggle={() => toggleMenu('template')}>
            <button className="vw-gallery-side-button vw-gallery-category" type="button" aria-pressed={scope.kind === 'template' && !scope.category}
              onClick={() => setScope({ kind: 'template' })}>{copy.allTemplates}{templates && <span aria-hidden="true">{templates.length}</span>}</button>
            {GALLERY_TEMPLATE_CATEGORIES.map(category => (
              <button key={category} className="vw-gallery-side-button vw-gallery-category" type="button"
                aria-pressed={scope.kind === 'template' && scope.category === category}
                onClick={() => setScope({ kind: 'template', category })}>{copy[category]}{templates && <span aria-hidden="true">{templates.filter(item => galleryTemplateCategory(item.id) === category).length}</span>}</button>
            ))}
          </GallerySection>
          <GallerySection name={copy.components} open={expandedMenu === 'component'} onToggle={() => toggleMenu('component')}>
            <button className="vw-gallery-side-button vw-gallery-category" type="button" aria-pressed={inComponents && !scope.category}
              onClick={() => showComponents()}>{copy.allComponents}<span aria-hidden="true">{galleryComponentCount}</span></button>
            {galleryComponentCategories.map(group => (
              <button key={group.id} className="vw-gallery-side-button vw-gallery-category" type="button"
                aria-pressed={inComponents && scope.category === group.id}
                onClick={() => showComponents(group.id)}>{group.name[lang]}<span aria-hidden="true">{group.components.length}</span></button>
            ))}
          </GallerySection>
          <button className="vw-gallery-side-button vw-gallery-primary" type="button" aria-pressed={scope.kind === 'own'}
            onClick={() => { setError(''); setScope({ kind: 'own' }) }}>{copy.own}</button>
        </nav>
        <section className="vw-gallery-history" aria-labelledby={history}>
          <h2><button id={history} className="vw-gallery-section-toggle" type="button" aria-expanded={historyOpen}
            aria-controls={historyList} onClick={() => setHistoryOpen(!historyOpen)}>
            <span>{copy.history}</span><span className="vw-gallery-section-chevron" aria-hidden="true">›</span>
          </button></h2>
          <div id={historyList} className="vw-gallery-history-list" hidden={!historyOpen}>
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
        </section>
      </aside>
      <section aria-label={inComponents ? copy.componentDirectory : copy.gallery} className="vw-gallery-main">
        <header className="vw-gallery-top">
          <div className="vw-gallery-heading">
            <h1 id={works}>{heading}</h1>
            <span>{inComponents ? `${componentCount} ${byPurpose ? copy.chartItems : copy.componentItems}` : `${scope.kind === 'own' ? matchingProjects.length + matchingSessionWorks.length : filtered.length + otherTemplates.length} ${copy.items}`}</span>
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
            {inComponents && <button type="button" className="vw-gallery-button" aria-pressed={selecting} onClick={() => {
              setSelecting(!selecting)
              if (selecting) setPicks([])
            }}>{copy.selectComponents}</button>}
            {!inComponents && <div className="vw-gallery-segment" role="group" aria-label={copy.layout}>
              {(['masonry', 'grid'] as const).map(value => (
                <button type="button" key={value} aria-pressed={layout === value} onClick={() => setLayout(value)}>
                  {copy[value]}
                </button>
              ))}
            </div>}
            <button type="button" className="vw-gallery-button vw-gallery-create" disabled={blocked}
              aria-expanded={!!visibleChat && creationChat} onClick={() => void newSession()}><span aria-hidden="true">＋ </span>{copy.create}</button>
          </div>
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
              : <GalleryComponentDirectory groups={componentGroups}
                showGroupHeadings={byPurpose || !scope.category || componentGroups.some(group => group.id === 'combinations')} lang={lang} theme={theme}
                detailLabel={copy.details} selectionFor={selecting ? entry => ({ label: `${copy.pick} ${entry.name[lang]}`,
                  checked: picks.some(item => keyOf(item) === keyOf(entry)), onChange: () => toggleSelection(entry) }) : undefined}
                onOpen={entry => setDetails({ kind: 'component', entry })} />
            : (scope.kind === 'template' && !templates || scope.kind === 'own' && (!projects || workspaceId && !sessionWorks)) && !error
              ? <p className="vw-gallery-empty" role="status">{copy.loading}</p>
            : (scope.kind === 'own' ? personalCards.length : workCards.length) === 0 ? <p className="vw-gallery-empty" role="status">{copy.noWorks}</p>
            : <div ref={collection} className="vw-gallery-collection" data-layout={layout}
                data-preview-pair={pairedPreviews} style={pairStyle}
                data-compact={scope.kind === 'own' ? personalCards.length <= 4 : scope.kind === 'template' && workCards.length <= 4} aria-labelledby={works}>
                {scope.kind === 'own' ? personalCards.map(({ work, title, description }) => renderSavedCard(work, title, description))
                  : workCards.map(({ example: item, template }) => template
                  ? renderSavedCard({ kind: 'template', id: template.id }, template.name, template.description)
                  : item && (
                  <article key={item.id} className="vw-gallery-card" data-kind={item.kind}>
                    <GalleryCardContent title={item.title[lang]} kind={copy[item.kind]} description={item.description[lang]}
                      detailLabel={copy.details} detailInHeader onOpen={() => setDetails({ kind: 'work', work: item })}
                      preview={<div className="vw-gallery-image" data-portrait={item.ratio < 1}>
                        <img src={item.preview[theme]} alt={`${item.title[lang]}${copy.preview}`} />
                      </div>} />
                    {item.kind === 'template' && templates?.some(template => template.id === item.id) && workAction({ kind: 'template', id: item.id })}
                  </article>
                ))}
              </div>}
        </div>
        {inComponents && selecting && <div className="vw-gallery-selection" role="group" aria-label={copy.selectComponents}>
          <span>{copy.selected} {picks.length}</span>
          <button type="button" className="vw-gallery-button" disabled={blocked || picks.length === 0}
            onClick={() => void newSession(picks)}>{copy.arrange}</button>
        </div>}
        {visibleChat && <aside className="vw-gallery-chat" aria-label={copy.chat} data-open={chatOpen} aria-hidden={!chatOpen}>
          <header>
            <h2 title={chatName(visibleChat)}>{creationChat ? copy.create : chatName(visibleChat)}</h2>
            <button type="button" className="vw-gallery-button" aria-label={copy.closeChat} title={copy.closeChat}
              onClick={() => { setChatOpen(false); setError('') }}>×</button>
          </header>
          {error && <p role="alert" className="vw-gallery-error">{error}</p>}
          {creationChat && activeTemplate && <p className="vw-gallery-chat-template">{copy.templateChat} · {activeTemplate}</p>}
          {creationChat && !activeTemplate && <div className="vw-gallery-start">
            <section className="vw-gallery-start-capabilities" aria-label={copy.aiHeading}>
              <div className="vw-gallery-start-lead">
                <span className="vw-gallery-start-icon" aria-hidden="true">✦</span>
                <div><h3>{copy.aiHeading}</h3><p>{copy.aiDescription}</p></div>
              </div>
              <div className="vw-gallery-start-methods">
                <button type="button" className="vw-gallery-button" aria-label={copy.fromTemplate} onClick={() => {
                  setChatOpen(false); setExpandedMenu('template'); setScope({ kind: 'template' }); setSearch('')
                }}><strong>{copy.fromTemplate}</strong><span>{copy.templateDescription}</span><span aria-hidden="true">›</span></button>
                <button type="button" className="vw-gallery-button" aria-label={copy.chooseComponents} onClick={() => {
                  setChatOpen(false); setExpandedMenu('component'); showComponents(); setSelecting(true)
                }}><strong>{copy.chooseComponents}</strong><span>{copy.componentDescription}</span><span aria-hidden="true">›</span></button>
                <button type="button" className="vw-gallery-button" aria-label={copy.emptyCanvas} onClick={() => onOpenCanvas()}>
                  <strong>{copy.emptyCanvas}</strong><span>{copy.blankDescription}</span><span aria-hidden="true">›</span>
                </button>
              </div>
            </section>
            <section className="vw-gallery-start-prompts" aria-label={copy.promptHeading}>
              <h3>{copy.promptHeading}</h3>
              <div>{STARTER_PROMPTS.map(entry => <button type="button" className="vw-gallery-button" key={entry.name.en} onClick={() => {
                try {
                  if (!onInsertPrompt?.(visibleChat.id, entry.prompt[lang])) { setError(copy.promptUnavailable); return }
                  setError('')
                  composerRegion.current?.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')?.focus()
                } catch { setError(copy.promptUnavailable) }
              }}>{entry.name[lang]}</button>)}</div>
            </section>
          </div>}
          {creationChat && <p className="vw-gallery-start-chat-label">{copy.creationGuide}</p>}
          <div className="vw-gallery-chat-mount" ref={composerRegion}>
            {renderConversation?.(visibleChat.id, theme) ?? <p className="vw-gallery-chat-state" role="alert">{copy.unavailable}</p>}
          </div>
        </aside>}
      </section>
      {details?.kind === 'saved' && <GalleryDetails title={details.title} description={details.description ?? ''}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}>
        {error && <p role="alert" className="vw-gallery-error">{error}</p>}
        <GalleryWorkPreview work={details.work} title={details.title} lang={lang} theme={theme} expanded />
        {workAction(details.work)}
      </GalleryDetails>}
      {details?.kind === 'work' && <GalleryDetails title={details.work.title[lang]} description={details.work.description[lang]}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}>
        {error && <p role="alert" className="vw-gallery-error">{error}</p>}
        <img src={details.work.preview[theme]} alt={`${details.work.title[lang]}${copy.preview}`} />
        {details.work.kind === 'template' && templates?.some(template => template.id === details.work.id) && workAction({ kind: 'template', id: details.work.id })}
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
