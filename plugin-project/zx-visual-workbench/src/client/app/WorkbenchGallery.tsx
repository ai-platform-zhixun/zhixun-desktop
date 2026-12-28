import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import type { WorkspaceHistory } from '@deepseek-ai/dsh-client-ui-workspace/client'
import { api, type GalleryWorkspaceState, type TemplateMeta } from '../api'
import { GALLERY_TEMPLATE_CATEGORIES, galleryTemplateCategory, type GalleryTemplateCategory } from '../../shared/galleryTemplates'
import { insertComponent } from '../../shared/editing'
import type { OfficialExample } from '../../shared/officialExamples'
import { DRAFT_PLANS, inferDraftPlanId, QUICK_DRAFT_PLANS, quickDraftPrompt, templateDraftPrompt } from '../../shared/draftPlans'
import { splitGallerySessionTitle, uniqueGallerySessionTitles } from '../../shared/gallerySessionTitles'
import type { CreationComponent, ProjectMeta, StudioKind, WorkbenchDoc } from '../../shared/types'
import { loadSessionWorkbench, publishWorkbenchOpen, type WorkbenchReceipt } from '../sessionNavigation'
import { makeT, type Lang } from '../i18n'
import { WorkbenchIcon } from '../WorkbenchIcon'
import { GalleryComponentDirectory } from './GalleryComponentDirectory'
import { GalleryComponentDetails } from './GalleryComponentDetails'
import { GalleryDetails } from './GalleryDetails'
import { findGallerySampleUsage, getGallerySampleReference } from './gallerySampleUsage'
import { getDraftComponentGuidance } from '../../shared/draftComponentGuidance'
import { GalleryOfficialExamples } from './GalleryOfficialExamples'
import { availableGalleryFacets, bindableGroupForSample, componentEntryKey, frequentlyUsedChartTypes, galleryChartFacets, galleryChartGroups, galleryLibraryCounts, galleryLibraryResults, selectableLibraryCounts,
  type GalleryChartGroupId, type LibraryFacet, type LibraryKind } from './galleryChartLibrary'
import { OfficialExampleFrame } from '../officialExamples/OfficialExampleFrame'
import { officialExampleComponent } from '../officialExamples/component'
import { componentSample } from './ComponentSample'
import { blankWorkbench } from './workbenchDocument'
import { EChartsLinkagePreview } from './EChartsLinkagePreview'
import { galleryVariantPreview, type GalleryComponentEntry } from './galleryComponentCatalog'
import { galleryExamples } from './galleryExamples'
import { GalleryCardContent } from './GalleryCardContent'
import { GalleryWorkPreview, type GalleryWork } from './GalleryWorkPreview'
import { GalleryWelcome, GalleryWelcomeHeader, galleryWelcomeCopy } from './GalleryWelcome'
import { GALLERY_WELCOME_CSS } from './galleryWelcome.css'
import { GALLERY_CSS } from './workbenchGallery.css'
import { CreationStudio } from './CreationStudio'
import type { ProjectConversationInput } from '../ProjectConversation'

const WORKSPACE_NAME = '数图工作区'
const THEME_ATTRIBUTE = 'data-ds-dark-theme'
const PREVIEW_BINDING_KEY = 'zx-visual-workbench:gallery-binding'
const masonryExamples = [...galleryExamples].sort((left, right) => left.ratio - right.ratio)
const libraryKinds = ['all', 'bindable', 'sample'] as const

type Layout = 'masonry' | 'grid'
type GalleryMenu = 'template' | 'component'
type Scope = { kind: 'welcome' | 'compose' | 'all' | 'own' } | { kind: 'template'; category?: GalleryTemplateCategory }
  | { kind: 'component'; category?: GalleryChartGroupId; facet?: LibraryFacet } | { kind: 'linkage' } | {kind:'studio'; mode:StudioKind}
type GalleryExample = typeof galleryExamples[number]
type Details = SavedDetails | { kind: 'work'; work: GalleryExample } | { kind: 'component'; entry: GalleryComponentEntry }
  | { kind: 'official-example'; example: OfficialExample }

type SavedDetails = { kind: 'saved'; work: GalleryWork; title: string; description?: string }

interface GalleryNavigation {
  connectWorkspace(workspaceId: string): Promise<string>
  openSession(sessionId: string, options: { preservePanel: true }): void
}

const COPY = {
  zh: {
    all: '全部作品', template: '模板', own: '我的数图', templates: '模板库', allTemplates: '全部模板',
    components: '组件库', componentDirectory: '组件目录', searchComponents: '搜索组件', typeSearch: '按图型搜索', allComponents: '全部组件',
    moreChartTypes: '更多图型', fewerChartTypes: '收起图型',
    linkage: '联动预览',
    welcome: '欢迎页', home: '返回欢迎页', picks: '已选组件', collapseSidebar: '收起侧栏', expandSidebar: '展开侧栏',
    noComponents: '没有符合条件的组件', componentItems: '个组件',
    exampleItems: '个样例', libraryKinds: { all: '全部', bindable: '可绑定数据', sample: '内置样例' },
    libraryKindLabel: '显示内容', chartType: '图形与功能', allChartTypes: '全部图形',
    originalData: '内置样例数据', addToCanvas: '添加到画布',
    overview: '概览汇报', compare: '趋势对比', mix: '构成转化', delivery: '项目流程', workforce: '人力资源', personal: '我的模板', history: '历史会话', current: '当前会话',
    title: '数图工作台', gallery: '作品', search: '搜索作品', searchTemplates: '搜索模板名称或用途', templateCount: '套模板', noTemplates: '没有符合条件的模板', myTemplatesEmpty: '在画布中将作品保存为工作台模板后，就能在这里使用。', masonry: '瀑布流', grid: '整齐网格', layout: '展示方式',
    details: '查看详情', closeDetails: '关闭详情', noWorks: '没有符合条件的作品', preview: '预览', items: '件作品',
    create: '新建数图', creationGuide: '描述你关心的问题，先用示意数据看效果。', promptHeading: '快速出草稿', useRecommendation: '按推荐生成',
    promptUnavailable: '输入框还在准备，请稍后再试。', aiHeading: '想用数图展示什么？',
    templateDescription: '预览示意数据和版式，选一套开始设计。', componentDescription: '先选图表，再由 AI 编排。', blankDescription: '直接进入画布，自由摆放和编辑。', chooseComponents: '自选组件', fromTemplate: '从模板创建', emptyCanvas: '空白画布',
    useTemplate: '使用模板', templateChat: '模板', resume: '继续编辑', blank: '新会话', untitled: '未命名', chat: '会话', closeChat: '关闭会话', noChats: '暂无会话',
    selectComponents: '选组件', arrange: '让 AI 构图', pick: '选中', selected: '已选', selectionLimit: '最多选择 12 个组件',
    loading: '正在打开数图工作台', unavailable: '智询会话组件暂不可用', retry: '重试',
    navigation: '数图分类', refine: '优化提示词', original: '你的原始需求', suggestion: '推荐方案（可编辑）',
    generate: '采用并发送', cancel: '取消', emptyRequirement: '先在消息输入框写下你的需求，再优化提示词。',
    refineError: '会话输入已变化，或含引用和附件。请返回输入框确认后再继续。',
    refining: 'AI 正在完善需求', refinedByAI: 'AI 构图建议', editedSuggestion: '已保留你编辑的建议',
    refineFallback: 'AI 建议暂不可用，已载入构图建议。', retryRefine: '重试 AI 建议', targetPending: '请等待草稿页面同步后再发送。',
  },
  en: {
    all: 'All work', template: 'Template', own: 'My work', templates: 'Templates', allTemplates: 'All templates',
    components: 'Component library', componentDirectory: 'Component catalog', searchComponents: 'Search components', typeSearch: 'Search by chart type', allComponents: 'All components',
    moreChartTypes: 'More chart types', fewerChartTypes: 'Fewer chart types',
    linkage: 'Linked charts',
    welcome: 'Welcome', home: 'Back to welcome', picks: 'Selected components', collapseSidebar: 'Collapse sidebar', expandSidebar: 'Expand sidebar',
    noComponents: 'No matching components', componentItems: 'components',
    exampleItems: 'samples', libraryKinds: { all: 'All', bindable: 'Data-bindable', sample: 'Built-in samples' },
    libraryKindLabel: 'Show', chartType: 'Chart type and features', allChartTypes: 'All chart types',
    originalData: 'Built-in sample data', addToCanvas: 'Add to canvas',
    overview: 'Reports', compare: 'Trends and comparisons', mix: 'Breakdown and conversion', delivery: 'Projects and processes', workforce: 'Human resources', personal: 'My templates', history: 'Recent chats', current: 'Current chat',
    title: '数图工作台', gallery: 'Work gallery', search: 'Search work', searchTemplates: 'Search templates by name or purpose', templateCount: 'templates', noTemplates: 'No matching templates', myTemplatesEmpty: 'Save a workbench as a template in the canvas to use it here.', masonry: 'Masonry', grid: 'Even grid', layout: 'Gallery layout',
    details: 'View details', closeDetails: 'Close details', noWorks: 'No matching work', preview: ' preview', items: 'items',
    create: 'New work', creationGuide: 'Describe your goal to preview a draft with sample data.', promptHeading: 'Create a quick draft', useRecommendation: 'Use recommended layout',
    promptUnavailable: 'The input is still loading. Try again shortly.', aiHeading: 'What would you like to visualize?',
    templateDescription: 'Start with a layout for your use case.', componentDescription: 'Choose charts for AI to arrange.', blankDescription: 'Open the canvas and build your layout.', chooseComponents: 'Choose components', fromTemplate: 'Start from a template', emptyCanvas: 'Blank canvas',
    useTemplate: 'Use template', templateChat: 'Template', resume: 'Continue editing', blank: 'New Session', untitled: 'Untitled', chat: 'Chat', closeChat: 'Close chat', noChats: 'No chats yet',
    selectComponents: 'Select components', arrange: 'Arrange with AI', pick: 'Select', selected: 'Selected', selectionLimit: 'Select up to 12 components',
    loading: 'Opening Visual Workbench', unavailable: 'Chat is temporarily unavailable', retry: 'Retry',
    navigation: 'Visualization categories', refine: 'Improve prompt', original: 'Your original request', suggestion: 'Suggested design (editable)',
    generate: 'Use and send', cancel: 'Cancel', emptyRequirement: 'Write your request in the chat input before improving it.',
    refineError: 'The chat input changed or contains references or attachments. Review it before continuing.',
    refining: 'AI is refining your requirements', refinedByAI: 'AI design suggestion', editedSuggestion: 'Your edits have been kept',
    refineFallback: 'AI refinement is unavailable. A suggested layout is ready.', retryRefine: 'Retry AI suggestion', targetPending: 'Wait for the draft page to sync before sending.',
  },
}

interface RefinedDraft {
  sessionId: string
  original: string
  draftRev: number
  suggestion: string
  phase: 'loading' | 'ai' | 'fallback'
  edited: boolean
}

function proposeDraft(text: string, lang: Lang): string {
  const plan = DRAFT_PLANS.find(entry => entry.id === inferDraftPlanId(text)) ?? DRAFT_PLANS[0]
  const parts = [...new Set(plan.slots.map(slot => slot.title[lang]))].join(lang === 'zh' ? '、' : ', ')
  return lang === 'zh'
    ? `优先遵守我的要求。其余可参考「${plan.name.zh}」的构图，考虑使用${parts}。最重要的内容占主要区域，其余作为补充。`
    : `Follow my requirements first. For the remaining decisions, consider the ${plan.name.en} layout with ${parts}. Give the primary content the most space and use the other sections for context.`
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

export function WorkbenchGallery({ lang, onReturn, onOpenCanvas, onInsertPrompt, onSubmitPrompt, onReadPrompt, onPrepareTemplatePrompt,
  useWorkspaceHistory, navigation, renderConversation, renderStudioConversation, blockedDraftTargets }: {
  lang: Lang
  onReturn?: () => void
  onOpenCanvas: (doc?: WorkbenchDoc) => void
  onInsertPrompt?: (sessionId: string, prompt: string) => boolean
  onSubmitPrompt?: (sessionId: string, prompt: string, expectedDraftRev?: number) => boolean
  onReadPrompt?: (sessionId: string) => { draft: string; draftRev: number; attachmentIds?: readonly unknown[]; occurrences?: readonly unknown[] } | undefined
  onPrepareTemplatePrompt?: (sessionId: string, prompt: string) => Promise<boolean>
  blockedDraftTargets?: ReadonlySet<string>
  useWorkspaceHistory: (workspaceId: string) => WorkspaceHistory | undefined
  navigation?: GalleryNavigation
  renderConversation?: (sessionId: string, theme: 'light' | 'dark', composerActions: ReactElement) => ReactElement
  renderStudioConversation?: (project: ProjectConversationInput) => ReactElement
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
  const [refined, setRefined] = useState<RefinedDraft>()
  const refinementRequest = useRef<AbortController>()
  const [creationId, setCreationId] = useState<string>()
  const [activeTemplate, setActiveTemplate] = useState<string>()
  const [browseSidebar, setBrowseSidebar] = useState(true)
  const [reviewing, setReviewing] = useState(false)
  const [reviewSidebar, setReviewSidebar] = useState(false)
  const sidebarOpen = reviewing ? reviewSidebar : browseSidebar
  const setSidebarOpen = reviewing ? setReviewSidebar : setBrowseSidebar
  const [pickCount, setPickCount] = useState(0)
  const [historyOpen, setHistoryOpen] = useState(true)
  const [projects, setProjects] = useState<ProjectMeta[]>()
  const [sessionWorks, setSessionWorks] = useState<WorkbenchReceipt[]>()
  const [templates, setTemplates] = useState<TemplateMeta[]>()
  const [selecting, setSelecting] = useState(false)
  const [groupCreation, setGroupCreation] = useState(false)
  const [picks, setPicks] = useState<GalleryComponentEntry[]>([])
  const [chatOpen, setChatOpen] = useState(false)
  const mounted = useRef(false)
  const [details, setDetails] = useState<Details>()
  const sampleUsage = details?.kind === 'official-example' ? findGallerySampleUsage(details.example.id) : undefined
  const sampleReference = details?.kind === 'official-example' ? getGallerySampleReference(details.example) : undefined
  const [scope, setScope] = useState<Scope>({ kind: 'welcome' })
  const [ownFilter,setOwnFilter] = useState<StudioKind | 'all'>('all')
  const studioDrafts = useRef<Partial<Record<StudioKind,WorkbenchDoc>>>({})
  const [expandedMenu, setExpandedMenu] = useState<GalleryMenu>()
  const [layout, setLayout] = useState<Layout>('masonry')
  const [search, setSearch] = useState('')
  const [componentSearch, setComponentSearch] = useState('')
  const [showMoreChartTypes, setShowMoreChartTypes] = useState(false)
  const [libraryKind, setLibraryKind] = useState<LibraryKind>('all')
  const collection = useRef<HTMLDivElement>(null)
  const composerRegion = useRef<HTMLDivElement>(null)
  const works = useId()
  const sidebar = useId()
  const history = useId()
  const historyList = useId()
  const moreChartTypes = useId()

  useEffect(() => {
    let current = true
    if (scope.kind === 'own') void api.listProjects(true).then(items => { if (current) setProjects(items) }, failure => {
      if (current) setError(failure instanceof Error ? failure.message : String(failure))
    })
    if (scope.kind === 'template' || scope.kind === 'all') void api.listTemplates(true).then(items => { if (current) setTemplates(items.filter(item => item.kind !== 'group' && galleryTemplateCategory(item.id))) }, failure => {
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

  const chats = nativeHistory?.rows ?? []
  const originalChatName = (chat: { title: string; blank: boolean }) => chat.blank ? copy.blank : chat.title || copy.untitled
  const chatTitles = uniqueGallerySessionTitles(chats.map(chat => ({ id: chat.id, name: originalChatName(chat) })))
  const chatName = (chat: Pick<WorkspaceHistory['rows'][number], 'id' | 'title' | 'blank'>) => chatTitles.get(chat.id) ?? originalChatName(chat)
  const activeChat = nativeHistory?.active
  const visibleChat = chatOpen ? activeChat : undefined
  const creationChat = Boolean(visibleChat && creationId === visibleChat.id)
  useEffect(() => {
    const node = composerRegion.current
    setReviewSidebar(false)
    if (!node) { setReviewing(false); return }
    const sync = () => {
      const open = Boolean(node.querySelector('[data-draft-open="true"]'))
      setReviewing(open)
      if (!open) setReviewSidebar(false)
    }
    const observer = new MutationObserver(sync)
    observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-draft-open'] })
    sync()
    return () => observer.disconnect()
  }, [visibleChat?.id])
  const draftTargetPending = visibleChat ? blockedDraftTargets?.has(visibleChat.id) ?? false : false
  useEffect(() => {
    setRefined(current => current?.sessionId === visibleChat?.id ? current : undefined)
    return () => refinementRequest.current?.abort()
  }, [visibleChat?.id])
  const canConnect = Boolean(nativeHistory?.ready && navigation && renderConversation)
  const blocked = !canConnect || busy
  const entry = scope.kind === 'compose'
  const welcome = scope.kind === 'welcome' && !chatOpen
  const studioOpen = scope.kind === 'studio' && !chatOpen
  const inChat = entry || chatOpen
  const missingChat = chatOpen && nativeHistory?.ready && !activeChat
  const opening = entry && !chatOpen && !error && !loadError
  // A user can reopen the native blank without replacing its draft or selections.
  useEffect(() => {
    if (!opening || !canConnect || !workspaceId || !navigation) return
    const controller = new AbortController()
    const { signal } = controller
    void (async () => {
      try {
        const id = await navigation.connectWorkspace(workspaceId)
        if (signal.aborted) return
        const saved = await api.galleryCreationSummary(id, signal)
        if (signal.aborted) return
        setPickCount(saved.componentCount)
        showChat(id, true, saved.templateName)
      } catch (failure) {
        if (!signal.aborted) setError(failure instanceof Error ? failure.message : String(failure))
      }
    })()
    return () => controller.abort()
  }, [opening, canConnect, workspaceId, scope])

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
  const inLinkage = scope.kind === 'linkage'
  const componentCategory = scope.kind === 'component' ? scope.category : undefined
  const componentFacet = scope.kind === 'component' ? scope.facet : undefined
  const relatedSampleGroup = details?.kind === 'official-example' && !sampleUsage
    ? bindableGroupForSample(details.example, componentCategory) : undefined
  const result = inComponents ? galleryLibraryResults(componentCategory, componentFacet, componentSearch) : undefined
  const activeLibraryKind = selecting ? 'bindable' : libraryKind
  const componentEntries = activeLibraryKind !== 'sample' ? result?.bindable ?? [] : []
  const sampleEntries = activeLibraryKind !== 'bindable' ? result?.builtIn ?? [] : []
  const componentFacets = inComponents ? availableGalleryFacets(componentCategory) : []
  const selectedComponentGroup = galleryChartGroups.find(group => group.id === componentCategory)
  const visibleCounts = selecting ? selectableLibraryCounts : galleryLibraryCounts
  const describeLibraryCount = (count: number) => lang === 'zh' ? `${count} 项` : `${count} items`
  const renderChartType = (group: typeof galleryChartGroups[number]) => {
    const count = visibleCounts.byType.get(group.id)!
    if (selecting && !count) return null
    return <button key={group.id} className="vw-gallery-side-button vw-gallery-category" type="button"
      aria-description={describeLibraryCount(count)}
      aria-pressed={componentCategory === group.id} data-chart-group={group.id}
      onClick={() => showComponents(group.id)}>
      {group.name[lang]}<span aria-hidden="true">{count}</span>
    </button>
  }
  const showLibraryHeadings = componentEntries.length > 0 && sampleEntries.length > 0
  const normalize = (value: string) => value.trim().toLocaleLowerCase(lang)
  const filtered = (layout === 'masonry' ? masonryExamples : galleryExamples).filter(item => (
    scope.kind === 'all' && (item.kind !== 'template' || galleryTemplateCategory(item.id) && (!templates || templates.some(template => template.id === item.id)))
    || (scope.kind === 'template' && item.kind === 'template' && templates?.some(template => template.id === item.id) && (!scope.category || item.category === scope.category))
  ) && normalize(`${item.title[lang]} ${item.description[lang]}`).includes(normalize(search)))
  const heading = inLinkage ? copy.linkage : inComponents
    ? groupCreation ? galleryWelcomeCopy[lang].group : selectedComponentGroup?.name[lang] ?? copy.components
    : scope.kind === 'template' ? scope.category ? copy[scope.category] : copy.allTemplates
    : scope.kind === 'own' ? copy.own : copy.all
  const matchingProjects = projects?.filter(item => !item.studioTemplate &&
    (ownFilter === 'all' || (item.studioKind ?? 'board') === ownFilter) &&
    normalize(`${item.name} ${item.description} ${item.assistantNote ?? ''}`).includes(normalize(search))) ?? []
  const matchingSessionWorks = sessionWorks?.filter(item => (ownFilter === 'all' || ownFilter === 'board') && normalize(item.title).includes(normalize(search))) ?? []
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
    ...matchingProjects.map(project => ({ work: { kind: 'project' as const, id: project.id }, title: project.name,
      description: [project.description,project.assistantNote && ((lang === 'zh' ? 'AI 说明 · ' : 'AI description · ') + project.assistantNote)].filter(Boolean).join('\n\n') })),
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
    endPicking()
    setActiveTemplate(template)
    setCreationId(creation ? id : undefined)
    navigation?.openSession(id, { preservePanel: true })
    setHistoryOpen(true)
    setChatOpen(true)
  }

  function sendPrompt(sessionId: string, prompt: string, submit = true): void {
    if (blockedDraftTargets?.has(sessionId)) { setError(copy.targetPending); return }
    try {
      const send = submit ? onSubmitPrompt ?? onInsertPrompt : onInsertPrompt
      if (!send?.(sessionId, prompt)) { setError(copy.promptUnavailable); return }
      setError('')
      composerRegion.current?.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')?.focus()
    } catch { setError(copy.promptUnavailable) }
  }

  function requestRefinement(draft: RefinedDraft): void {
    refinementRequest.current?.abort()
    const controller = new AbortController()
    refinementRequest.current = controller
    setRefined({ ...draft, phase: 'loading' })
    void api.refineGalleryDraft(draft.sessionId, draft.original, lang, controller.signal).then(suggestion => {
      if (controller.signal.aborted) return
      if (typeof suggestion !== 'string' || !suggestion.trim()) throw new Error(copy.refineFallback)
      setRefined(previous => previous && { ...previous, phase: 'ai', suggestion: previous.edited ? previous.suggestion : suggestion })
    }).catch(() => {
      if (!controller.signal.aborted) setRefined(previous => previous && { ...previous, phase: 'fallback' })
    })
  }

  function closeRefinement(): void {
    refinementRequest.current?.abort()
    setRefined(undefined)
    setError('')
  }

  function refinePrompt(sessionId: string): void {
    const snapshot = onReadPrompt?.(sessionId)
    if (!snapshot) { setError(copy.promptUnavailable); return }
    if (snapshot.attachmentIds?.length || snapshot.occurrences?.length) { setError(copy.refineError); return }
    if (!snapshot.draft.trim()) {
      setError(copy.emptyRequirement)
      composerRegion.current?.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')?.focus()
      return
    }
    setError('')
    requestRefinement({ sessionId, original: snapshot.draft, draftRev: snapshot.draftRev,
      suggestion: proposeDraft(snapshot.draft, lang), phase: 'loading', edited: false })
  }

  function generateRefined(draft: RefinedDraft): void {
    if (blockedDraftTargets?.has(draft.sessionId)) { setError(copy.targetPending); return }
    const heading = lang === 'zh' ? '根据这份需求生成数图草稿。' : 'Create a visual draft from this brief.'
    const original = draft.original.trim()
    const suggestion = draft.suggestion.trim()
    const prompt = [heading, original && `${lang === 'zh' ? '我的原始需求' : 'My original requirements'}\n${original}`,
      suggestion && `${lang === 'zh' ? '可调整的构图建议' : 'Optional design suggestions'}\n${suggestion}`].filter(Boolean).join('\n\n')
    if (!onSubmitPrompt?.(draft.sessionId, prompt, draft.draftRev)) { setError(copy.refineError); return }
    closeRefinement()
    composerRegion.current?.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')?.focus()
  }

  function generateRecommendation(sessionId: string): void {
    if (blockedDraftTargets?.has(sessionId)) { setError(copy.targetPending); return }
    const recommendation = lang === 'zh' ? '请根据当前会话里已经确认的需求，按你的推荐方案直接生成数图草稿。'
      : 'Create a draft now using the details we have and your recommended layout.'
    const snapshot = onReadPrompt?.(sessionId)
    if (!snapshot?.draft.trim()) { sendPrompt(sessionId, recommendation); return }
    if (!onSubmitPrompt?.(sessionId, `${recommendation}\n\n${snapshot.draft}`, snapshot.draftRev)) { setError(copy.refineError); return }
    setError('')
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

  function endPicking(): void {
    setSelecting(false)
    setGroupCreation(false)
    setPicks([])
  }

  function navigateTo(next: Scope): void {
    if (next.kind !== 'component' && next.kind !== 'linkage') endPicking()
    if (next.kind !== 'component' && next.kind !== 'linkage' && next.kind !== 'template') setExpandedMenu(undefined)
    setSearch('')
    setChatOpen(false)
    setError('')
    setScope(next)
  }

  function showComponents(category?: GalleryChartGroupId, facet?: LibraryFacet): void {
    setComponentSearch('')
    if (!category && !facet) setLibraryKind('all')
    navigateTo({ kind: 'component', category, facet })
  }

  function openComponentCanvas(entry: GalleryComponentEntry, preview: ReturnType<typeof galleryVariantPreview>): void {
    const translate = makeT(lang)
    const doc = blankWorkbench(translate)
    const title = entry.name[lang]
    const { sample, config, style } = componentSample(entry.definition, preview)
    const { sampleSigned: _sampleSigned, ...props } = config
    const next = insertComponent({ ...doc, name: title, theme: { ...doc.theme, mode: theme } }, doc.pages[0].id, entry.definition, sample, {
      title, props, style, sampleName: `${title} · ${translate('builder.sampleData')}`,
    })
    onOpenCanvas(next.doc)
  }

  function openOfficialExampleCanvas(example: OfficialExample): void {
    const definition = officialExampleComponent
    const entry = { id: definition.id, definition, name: example.name }
    openComponentCanvas(entry, galleryVariantPreview(definition, { exampleId: example.id }))
  }

  function showEntry(): void {
    // The home header replaces the sidebar, so restore its controls on the next editor visit.
    setBrowseSidebar(true)
    navigateTo({ kind: 'welcome' })
  }

  function showComposer(): void {
    navigateTo({ kind: 'compose' })
  }

  function startWelcomeCreation(type: 'single' | 'group' | 'board'): void {
    const kind = type === 'single' ? 'chart' : type
    delete studioDrafts.current[kind]
    navigateTo({kind:'studio',mode:kind})
  }

  function showTemplates(): void {
    setSearch('')
    setExpandedMenu('template')
    navigateTo({ kind: 'template' })
  }

  function toggleMenu(menu: GalleryMenu): void {
    const next = expandedMenu === menu ? undefined : menu
    setExpandedMenu(next)
    if (next === 'component' && scope.kind !== 'component') showComponents()
    if (next === 'template' && scope.kind !== 'template') showTemplates()
  }

  const keyOf = componentEntryKey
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
        const { comboPreviewSeries: _previewSeries, ...props } = entry.values ? galleryVariantPreview(entry.definition, entry.values).previewConfig : {}
        return entry.values ? { id: entry.id, props: props as CreationComponent['props'] } : { id: entry.id }
      })
      await api.setGalleryCreation(id, selection, template?.id)
      if (!mounted.current) return
      setDetails(undefined)
      setPickCount(picked.length)
      showChat(id, true, template?.name)
      if (template && onPrepareTemplatePrompt) {
        const instruction = templateDraftPrompt(template.name, lang)
        if (!await onPrepareTemplatePrompt(id, instruction) && mounted.current) setError(copy.promptUnavailable)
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
      if (doc.studio && !doc.studio.template) {
        studioDrafts.current[doc.studio.kind] = doc
        navigateTo({kind:'studio',mode:doc.studio.kind})
      } else onOpenCanvas(doc)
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
    <div className="vw-gallery-shell" data-preview-theme={theme} data-sidebar-open={!welcome && sidebarOpen} data-reviewing={reviewing}>
      <style>{GALLERY_CSS + GALLERY_WELCOME_CSS}</style>
      {!welcome && <aside className="vw-gallery-sidebar" id={sidebar} hidden={!sidebarOpen} data-history-open={historyOpen}>
        <header className="vw-gallery-workspace">
          <button className="vw-gallery-home" type="button" aria-label={copy.title}
            onClick={showEntry}>
            <span className="vw-gallery-workspace-icon"><WorkbenchIcon /></span>
            <strong>{copy.title}</strong>
          </button>
        </header>
        <nav className="vw-gallery-side-nav" aria-label={copy.navigation}>
          {(studioOpen || scope.kind === 'own') ? <button className="vw-gallery-side-button vw-gallery-primary" type="button"
            onClick={showEntry}>{copy.welcome}</button> : <>
          <button className="vw-gallery-side-button vw-gallery-primary" type="button" aria-pressed={scope.kind === 'all'}
            onClick={() => navigateTo({ kind: 'all' })}>{copy.all}</button>
          <GallerySection name={copy.templates} open={expandedMenu === 'template'} onToggle={() => toggleMenu('template')}>
            <button className="vw-gallery-side-button vw-gallery-category" type="button" aria-pressed={scope.kind === 'template' && !scope.category}
              onClick={() => navigateTo({ kind: 'template' })}>{copy.allTemplates}{templates && <span aria-hidden="true">{templates.length}</span>}</button>
            {GALLERY_TEMPLATE_CATEGORIES.map(category => (
              <button key={category} className="vw-gallery-side-button vw-gallery-category" type="button"
                aria-pressed={scope.kind === 'template' && scope.category === category}
                onClick={() => navigateTo({ kind: 'template', category })}>{copy[category]}{templates && <span aria-hidden="true">{templates.filter(item => galleryTemplateCategory(item.id) === category).length}</span>}</button>
            ))}
          </GallerySection>
          <GallerySection name={copy.components} open={expandedMenu === 'component'} onToggle={() => toggleMenu('component')}>
            <button className="vw-gallery-side-button vw-gallery-category" type="button"
              aria-description={describeLibraryCount(visibleCounts.all)}
              aria-pressed={inComponents && componentCategory === undefined} onClick={() => showComponents()}>
              {copy.allComponents}<span aria-hidden="true">{visibleCounts.all}</span>
            </button>
            {galleryChartGroups.slice(0, frequentlyUsedChartTypes).map(renderChartType)}
            <button className="vw-gallery-side-button vw-gallery-category vw-gallery-section-toggle" type="button"
              aria-expanded={showMoreChartTypes} aria-controls={moreChartTypes}
              onClick={() => setShowMoreChartTypes(current => !current)}>
              {showMoreChartTypes ? copy.fewerChartTypes : copy.moreChartTypes}
              <span className="vw-gallery-section-chevron" aria-hidden="true">›</span>
            </button>
            <div id={moreChartTypes} className="vw-gallery-side-content" hidden={!showMoreChartTypes}>
              {galleryChartGroups.slice(frequentlyUsedChartTypes).map(renderChartType)}
            </div>
          </GallerySection>
          </>}
          <button className="vw-gallery-side-button vw-gallery-primary" type="button" aria-pressed={scope.kind === 'own'}
            onClick={() => {setOwnFilter('all');navigateTo({ kind: 'own' })}}>{copy.own}</button>
          <div className="vw-gallery-side-content">
            {(['chart','group','board'] as const).map(kind => <button className="vw-gallery-side-button vw-gallery-category" type="button"
              key={kind} aria-pressed={scope.kind === 'own' && ownFilter === kind}
              onClick={() => {setOwnFilter(kind);navigateTo({kind:'own'})}}>
              {lang === 'zh' ? {chart:'图',group:'图组',board:'看板'}[kind] : {chart:'Charts',group:'Groups',board:'Dashboards'}[kind]}
            </button>)}
          </div>
          {scope.kind === 'own' && <button className="vw-gallery-side-button" type="button" onClick={showComposer}>
            {lang === 'zh' ? 'AI 草稿与资料' : 'AI drafts and resources'}
          </button>}
        </nav>
        {!studioOpen && scope.kind !== 'own' && <section className="vw-gallery-history" aria-labelledby={history}>
          <h2><button id={history} className="vw-gallery-section-toggle" type="button" aria-expanded={historyOpen}
            aria-controls={historyList} onClick={() => setHistoryOpen(!historyOpen)}>
            <span>{copy.history}</span><span className="vw-gallery-section-chevron" aria-hidden="true">›</span>
          </button></h2>
          <div id={historyList} className="vw-gallery-history-list" hidden={!historyOpen}>
            {nativeHistory?.ready && chats.length === 0 && <p>{copy.noChats}</p>}
            {chats.map(chat => {
              const name = chatName(chat)
              const title = splitGallerySessionTitle(name)
              return (
              <button type="button" key={chat.id} className="vw-gallery-side-button" aria-pressed={chat.id === activeChat?.id}
                aria-label={name} title={name} data-gallery-session-id={chat.id} disabled={blocked || chat.archived}
                onClick={() => {
                  setError('')
                  if (chat.id === visibleChat?.id) return
                  if (chat.blank) showComposer()
                  else showChat(chat.id)
                }}>
                <span className="vw-gallery-chat-label">
                  <span className="vw-gallery-chat-name">{title.base}</span>
                  {title.suffix && <span className="vw-gallery-chat-suffix">{title.suffix}</span>}
                </span>
                {chat.id === activeChat?.id && <span>{copy.current}</span>}
              </button>
              )
            })}
          </div>
        </section>}
      </aside>}
      <section aria-label={inComponents ? copy.componentDirectory : inLinkage ? copy.linkage : copy.gallery}
        className="vw-gallery-main" data-chart-library={!inChat && inComponents || undefined} data-conversation={inChat}
        data-welcome={welcome || undefined}>
        {welcome ? <GalleryWelcomeHeader lang={lang} busy={busy} onReturn={onReturn} onCompose={showComposer}
          onBrowse={kind => { setOwnFilter(kind); navigateTo({ kind: 'own' }) }} />
          : <header className="vw-gallery-top">
          <button className="vw-gallery-button vw-gallery-sidebar-toggle" type="button" aria-controls={sidebar} aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(open => !open)}>
            <span aria-hidden="true" />{sidebarOpen ? copy.collapseSidebar : copy.expandSidebar}
          </button>
          {!sidebarOpen && !inChat && <button type="button" className="vw-gallery-button" onClick={showEntry}>{copy.home}</button>}
          {!inChat && !studioOpen && <div className="vw-gallery-heading">
            <h1 id={works}>{heading}</h1>
            {!inLinkage && <span>{inComponents ? [
              activeLibraryKind !== 'sample' && `${componentEntries.length} ${copy.componentItems}`,
              activeLibraryKind !== 'bindable' && `${sampleEntries.length} ${copy.exampleItems}`,
            ].filter(Boolean).join(' · ')
              : `${scope.kind === 'own' ? matchingProjects.length + matchingSessionWorks.length : filtered.length + otherTemplates.length} ${scope.kind === 'template' ? copy.templateCount : copy.items}`}</span>}
          </div>}
          <div className="vw-gallery-toolbar">
            {!inChat && !sidebarOpen && inComponents && componentCategory && <button className="vw-gallery-button" type="button"
              onClick={() => showComponents()}>{copy.allComponents}</button>}
            {!inChat && (inLinkage || componentFacet === 'dataZoom') && <button className="vw-gallery-button" type="button"
              aria-pressed={inLinkage} onClick={() => inLinkage ? showComponents(undefined, 'dataZoom') : navigateTo({ kind: 'linkage' })}>{copy.linkage}</button>}
            {!inChat && !inLinkage && !studioOpen && <input className="vw-gallery-search" aria-label={inComponents ? copy.searchComponents : scope.kind === 'template' ? copy.searchTemplates : copy.search}
              placeholder={inComponents ? copy.typeSearch : scope.kind === 'template' ? copy.searchTemplates : copy.search} type="search"
              value={inComponents ? componentSearch : search}
              onChange={event => (inComponents ? setComponentSearch : setSearch)(event.target.value)} />}
            {!inChat && inComponents && <button type="button" className="vw-gallery-button" aria-pressed={selecting} onClick={() => {
              setError('')
              if (selecting) endPicking()
              else setSelecting(true)
            }}>{copy.selectComponents}</button>}
            {!inComponents && !inLinkage && !inChat && !studioOpen && <div className="vw-gallery-segment" role="group" aria-label={copy.layout}>
              {(['masonry', 'grid'] as const).map(value => (
                <button type="button" key={value} aria-pressed={layout === value} onClick={() => setLayout(value)}>
                  {copy[value]}
                </button>
              ))}
            </div>}
            {!studioOpen && <button type="button" className="vw-gallery-button vw-gallery-create"
              onClick={showEntry}><span aria-hidden="true">＋ </span>{copy.create}</button>}
          </div>
        </header>}
        {!inChat && inComponents && <div className="vw-gallery-library-filters">
          {!selecting && <div className="vw-gallery-segment" role="group" aria-label={copy.libraryKindLabel}>
            {libraryKinds.map(kind => <button key={kind} type="button" aria-pressed={activeLibraryKind === kind}
              onClick={() => setLibraryKind(kind)}>{copy.libraryKinds[kind]}</button>)}
          </div>}
          {componentFacets.length > 0 && <div className="vw-gallery-library-facets" role="group" aria-label={copy.chartType}>
            <button type="button" className="vw-gallery-button" aria-pressed={!componentFacet}
              onClick={() => setScope({ kind: 'component', category: componentCategory })}>{copy.allChartTypes}</button>
            {componentFacets.map(facet => <button key={facet} type="button" className="vw-gallery-button"
              data-chart-facet={facet} aria-pressed={componentFacet === facet}
              onClick={() => setScope({ kind: 'component', category: componentCategory, facet })}>
              {galleryChartFacets.get(facet)![lang]}
            </button>)}
          </div>}
        </div>}
        <div className="vw-gallery-scroll" hidden={!!visibleChat} key={`${scope.kind}:${scope.kind === 'template' ? scope.category ?? '' : ''}:${componentCategory ?? ''}:${activeLibraryKind}:${componentFacet ?? ''}`}>
          {loadError && <div role="alert" className="vw-gallery-chat-state">
            <span>{loadError}</span>
            <button type="button" className="vw-gallery-button" onClick={() => setAttempt(value => value + 1)}>{copy.retry}</button>
          </div>}
          {!state && !loadError && <p className="vw-gallery-empty" role="status">{copy.loading}</p>}
          {error && !chatOpen && <p role="alert" className="vw-gallery-error">{error}</p>}
          {welcome ? <GalleryWelcome lang={lang} singleDisabled={Boolean(loadError)} onStart={startWelcomeCreation}
            busy={busy} workspaceId={workspaceId} canOpenSession={Boolean(navigation)} onProject={openProject} onSession={openSessionWork} />
            : scope.kind === 'studio' && studioOpen ? <CreationStudio key={scope.mode} kind={scope.mode} initial={studioDrafts.current[scope.mode]}
              lang={lang} theme={theme} onChange={doc => {studioDrafts.current[scope.mode] = doc}}
              onDone={() => {setOwnFilter(scope.mode);navigateTo({kind:'own'})}}
              renderConversation={renderStudioConversation}
              onChartPrompt={(id,prompt)=>{
                const input=onReadPrompt?.(id)
                if (!input || input.draft.trim() || input.attachmentIds?.length || input.occurrences?.length) return false
                return onSubmitPrompt?.(id,prompt,input.draftRev) ?? false
              }}
              onDescribe={canConnect && navigation && workspaceId ? async text => {
                const id = await navigation.connectWorkspace(workspaceId)
                return api.refineGalleryDraft(id,text,lang,AbortSignal.timeout(27_000),'description')
              } : undefined} />
            : inChat ? <>{!visibleChat && !missingChat && state && !error && <p className="vw-gallery-empty" role="status">
            {!navigation || !renderConversation ? copy.unavailable : copy.loading}
          </p>}
            {missingChat && <button type="button" className="vw-gallery-button" onClick={showEntry}>{copy.home}</button>}
            {error && !chatOpen && <button type="button" className="vw-gallery-button" onClick={showComposer}>{copy.retry}</button>}
          </> : inLinkage ? <EChartsLinkagePreview lang={lang} theme={theme} /> : inComponents
            ? componentEntries.length + sampleEntries.length === 0 ? <p className="vw-gallery-empty" role="status">{copy.noComponents}</p>
              : <div className="vw-gallery-component-groups">
                {componentEntries.length > 0 && <GalleryComponentDirectory
                  groups={[{ id: 'bindable', name: { zh: COPY.zh.libraryKinds.bindable, en: COPY.en.libraryKinds.bindable }, components: componentEntries }]}
                  showGroupHeadings={showLibraryHeadings}
                  lang={lang} theme={theme} detailLabel={copy.details}
                  selectionFor={selecting ? entry => ({ label: `${copy.pick} ${entry.name[lang]}`,
                    checked: picks.some(item => keyOf(item) === keyOf(entry)), onChange: () => toggleSelection(entry) }) : undefined}
                  onOpen={entry => setDetails({ kind: 'component', entry })} />}
                {sampleEntries.length > 0 && <section aria-label={copy.libraryKinds.sample}>
                  {showLibraryHeadings && <h2>{copy.libraryKinds.sample}</h2>}
                  <GalleryOfficialExamples entries={sampleEntries} lang={lang} theme={theme} detailLabel={copy.details}
                    heading={showLibraryHeadings ? 'h3' : 'h2'}
                    onOpen={example => setDetails({ kind: 'official-example', example })} />
                </section>}
              </div>
            : (scope.kind === 'template' && !templates || scope.kind === 'own' && (!projects || workspaceId && !sessionWorks)) && !error
              ? <p className="vw-gallery-empty" role="status">{copy.loading}</p>
            : (scope.kind === 'own' ? personalCards.length : workCards.length) === 0 ? <p className="vw-gallery-empty" role="status">{scope.kind === 'template' ? scope.category === 'personal' && !search ? copy.myTemplatesEmpty : copy.noTemplates : copy.noWorks}</p>
            : <div ref={collection} className="vw-gallery-collection" data-layout={layout} data-scope={scope.kind}
                data-preview-pair={pairedPreviews} style={pairStyle}
                data-compact={scope.kind === 'own' && personalCards.length <= 4} aria-labelledby={works}>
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
                    {scope.kind === 'template' && <p className="vw-gallery-template-purpose">{item.description[lang]}</p>}
                    {item.kind === 'template' && templates?.some(template => template.id === item.id) && workAction({ kind: 'template', id: item.id })}
                  </article>
                ))}
              </div>}
        </div>
        {inComponents && selecting && <div className="vw-gallery-selection" role="group" aria-label={copy.selectComponents}>
          <span role="status">{copy.selected} {picks.length} / 12</span>
          <div className="vw-gallery-picks">
            {picks.map(entry => <button type="button" key={keyOf(entry)} className="vw-gallery-button"
              disabled={busy} onClick={() => toggleSelection(entry)}
              aria-label={lang === 'zh' ? '移除' + entry.name.zh : 'Remove ' + entry.name.en}>
              {entry.name[lang]} <span aria-hidden="true">×</span>
            </button>)}
          </div>
          <button type="button" className="vw-gallery-button" disabled={blocked || picks.length < (groupCreation ? 2 : 1)}
            onClick={() => void newSession(picks)}>{copy.arrange}</button>
        </div>}
        {visibleChat && <aside className="vw-gallery-chat" aria-label={copy.chat} data-open={chatOpen} aria-hidden={!chatOpen}>
          <header>
            {!reviewing && <h2 title={chatName(visibleChat)}>{creationChat && visibleChat.blank ? copy.create : chatName(visibleChat)}</h2>}
            <button type="button" className="vw-gallery-button" aria-label={copy.closeChat} title={copy.closeChat}
              onClick={() => {
                if (entry) showEntry()
                else { setChatOpen(false); setError('') }
              }}>×</button>
          </header>
          {error && <p role="alert" className="vw-gallery-error">{error}</p>}
          {creationChat && pickCount > 0 && <p className="vw-gallery-chat-template">{copy.picks} · {pickCount}</p>}
          {creationChat && activeTemplate && <p className="vw-gallery-chat-template">{copy.templateChat} · {activeTemplate}</p>}
          {creationChat && visibleChat.blank && !activeTemplate && <div className="vw-gallery-objective">
            <h3>{copy.aiHeading}</h3>
            <p>{copy.creationGuide}</p>
          </div>}
          <div className="vw-gallery-chat-mount" ref={composerRegion}>
            {renderConversation?.(visibleChat.id, theme, <div className="vw-gallery-composer-actions">
              <button type="button" className="vw-gallery-button" disabled={draftTargetPending} onClick={() => refinePrompt(visibleChat.id)}>
                {copy.refine}
              </button>
            </div>) ?? <p className="vw-gallery-chat-state" role="alert">{copy.unavailable}</p>}
          </div>
          {creationChat && visibleChat.blank && !activeTemplate && <div className="vw-gallery-start">
            <section className="vw-gallery-start-capabilities" aria-label={copy.create}>
              <div className="vw-gallery-start-methods">
                <button type="button" className="vw-gallery-button" aria-label={copy.fromTemplate} title={copy.templateDescription} onClick={showTemplates}>
                  <strong>{copy.fromTemplate}</strong><span>{copy.templateDescription}</span><span aria-hidden="true">›</span></button>
                <button type="button" className="vw-gallery-button" aria-label={copy.chooseComponents} title={copy.componentDescription} onClick={() => {
                  setExpandedMenu('component'); showComponents(); setSelecting(true)
                }}><strong>{copy.chooseComponents}</strong><span>{copy.componentDescription}</span><span aria-hidden="true">›</span></button>
                <button type="button" className="vw-gallery-button" aria-label={copy.emptyCanvas} title={copy.blankDescription} onClick={() => onOpenCanvas()}>
                  <strong>{copy.emptyCanvas}</strong><span>{copy.blankDescription}</span><span aria-hidden="true">›</span>
                </button>
              </div>
            </section>
            <section className="vw-gallery-start-prompts" aria-label={copy.promptHeading}>
              <h3>{copy.promptHeading}</h3>
              <div>{QUICK_DRAFT_PLANS.map(plan => <button type="button" className="vw-gallery-button" key={plan.id} disabled={draftTargetPending}
                onClick={() => sendPrompt(visibleChat.id, quickDraftPrompt(plan, lang))}>{plan.name[lang]}</button>)}</div>
              <div>
                <button type="button" className="vw-gallery-button" disabled={draftTargetPending} onClick={() => generateRecommendation(visibleChat.id)}>{copy.useRecommendation}</button>
              </div>
            </section>
          </div>}
        </aside>}
      </section>
      {refined && visibleChat?.id === refined.sessionId && <GalleryDetails title={copy.refine} description="" closeLabel={copy.cancel}
        onClose={closeRefinement}>
        <form className="vw-gallery-refine" onSubmit={event => { event.preventDefault(); generateRefined(refined) }}>
          <strong>{copy.original}</strong>
          <p>{refined.original.trim()}</p>
          <div className="vw-gallery-refine-state" role="status">
            <span>{refined.phase === 'loading' ? copy.refining : refined.phase === 'fallback' ? copy.refineFallback
              : refined.edited ? copy.editedSuggestion : copy.refinedByAI}</span>
            {refined.phase === 'fallback' && <button type="button" className="vw-gallery-button" onClick={() => requestRefinement(refined)}>{copy.retryRefine}</button>}
          </div>
          <label>{copy.suggestion}<textarea value={refined.suggestion} autoFocus rows={5}
            onChange={event => setRefined({ ...refined, suggestion: event.target.value, edited: true })} /></label>
          {error && <p role="alert" className="vw-gallery-error">{error}</p>}
          <button type="submit" className="vw-gallery-button" disabled={draftTargetPending || refined.phase === 'loading' && !refined.edited}>{copy.generate}</button>
        </form>
      </GalleryDetails>}
      {details?.kind === 'saved' && <GalleryDetails title={details.title} description={details.description ?? ''}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}>
        {error && <p role="alert" className="vw-gallery-error">{error}</p>}
        <GalleryWorkPreview work={details.work} title={details.title} lang={lang} theme={theme} expanded />
        {workAction(details.work)}
      </GalleryDetails>}
      {details?.kind === 'work' && <GalleryDetails title={details.work.title[lang]} description={details.work.description[lang] + (details.work.kind === 'template' ? (lang === 'zh' ? ' 预览使用示意数据。' : ' Preview uses sample data.') : '')}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}>
        {error && <p role="alert" className="vw-gallery-error">{error}</p>}
        {details.work.kind === 'template'
          ? <GalleryWorkPreview work={{ kind: 'template', id: details.work.id }} title={details.work.title[lang]} lang={lang} theme={theme} expanded />
          : <img src={details.work.preview[theme]} alt={`${details.work.title[lang]}${copy.preview}`} />}
        {details.work.kind === 'template' && templates?.some(template => template.id === details.work.id) && workAction({ kind: 'template', id: details.work.id })}
      </GalleryDetails>}
      {details?.kind === 'component' && <GalleryComponentDetails
        definition={details.entry.definition} initialValues={selecting ? picks.find(entry => keyOf(entry) === keyOf(details.entry))?.values ?? details.entry.values : details.entry.values} theme={theme} lang={lang}
        title={(details.entry.detailsName ?? (details.entry.id === 'chart.combo' ? details.entry.name : details.entry.definition.name))[lang]}
        description={(details.entry.description ?? details.entry.definition.description)[lang]}
        closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}
        onUse={preview => openComponentCanvas(details.entry, preview)}
        onPick={selecting ? values => {
          const entry = { ...details.entry, values }
          const exists = picks.some(item => keyOf(item) === keyOf(entry))
          if (exists) setPicks(picks.map(item => keyOf(item) === keyOf(entry) ? entry : item))
          else toggleSelection(entry)
          setDetails(undefined)
        } : undefined} />}
      {details?.kind === 'official-example' && <GalleryDetails title={details.example.name[lang]}
        description={copy.originalData} closeLabel={copy.closeDetails} onClose={() => setDetails(undefined)}
        actions={<>
          {sampleUsage && <button type="button" className="vw-gallery-button"
            title={sampleUsage.component.name[lang]} onClick={() => setDetails({ kind: 'component', entry: sampleUsage.component })}>
            {lang === 'zh' ? '用自己的数据' : 'Use your data'}
          </button>}
          <button type="button" className="vw-gallery-button vw-gallery-primary-action"
            onClick={() => openOfficialExampleCanvas(details.example)}>{copy.addToCanvas}</button>
        </>}>
        <div className="vw-gallery-component-preview">
          <OfficialExampleFrame example={details.example} theme={theme} lang={lang} />
        </div>
        {sampleReference && <details className="vw-gallery-preview-guide">
          <summary>{lang === 'zh' ? '样例说明' : 'Sample guide'}</summary>
          <dl className="vw-gallery-component-usage">
            <div><dt>{lang === 'zh' ? '图型' : 'Chart types'}</dt>
              <dd>{sampleReference.types.map(type => type[lang]).join(lang === 'zh' ? '、' : ', ')}</dd></div>
            <div><dt>{lang === 'zh' ? '数据来源' : 'Data source'}</dt>
              <dd>{lang === 'zh' ? '随包提供的内置数据。添加到画布后可保留样例效果。' : 'Built-in data shipped with the app. Add this sample to the canvas to keep its presentation.'}</dd></div>
            {sampleReference.actions.length > 0 && <div><dt>{lang === 'zh' ? '样例操作' : 'Sample actions'}</dt>
              <dd>{sampleReference.actions.map(action => action[lang]).join(lang === 'zh' ? '、' : ', ')}</dd></div>}
            {sampleUsage ? <>
              <div><dt>{lang === 'zh' ? '适用条件' : 'Use when'}</dt>
                <dd>{getDraftComponentGuidance(sampleUsage.component.id, sampleUsage.component.values).conditions[lang]}</dd></div>
              <div><dt>{lang === 'zh' ? '样例特点' : 'Example details'}</dt><dd>{sampleUsage.difference[lang]}</dd></div>
            </> : <div><dt>{lang === 'zh' ? '用自己的数据' : 'Use your data'}</dt>
              <dd className="vw-gallery-binding-summary">
                <div>{relatedSampleGroup
                  ? (lang === 'zh' ? '在同类图型中选一张可绑定组件，然后在画布绑定自己的字段。'
                    : 'Choose a data-bindable card in a related chart type, then map your fields on the canvas.')
                  : (lang === 'zh' ? '这个样例会保留内置数据。需要绑定业务字段时，可在组件库筛选「可绑定数据」。'
                    : 'This sample keeps its built-in data. Use the Data-bindable filter in the component library to map your own fields.')}</div>
                {relatedSampleGroup && <button type="button" className="vw-gallery-button" onClick={() => {
                  setDetails(undefined)
                  showComponents(relatedSampleGroup)
                  setLibraryKind('bindable')
                }}>{lang === 'zh' ? '查看同类可绑定组件' : 'Browse similar data-bindable components'}</button>}
              </dd></div>}
          </dl>
        </details>}
      </GalleryDetails>}
    </div>
  )
}
