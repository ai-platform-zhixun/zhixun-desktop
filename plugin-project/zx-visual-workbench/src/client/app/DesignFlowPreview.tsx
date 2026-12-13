import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Lang } from '../i18n'
import { areaPrompt, designIssue, designRects, type DesignFlow } from '../../shared/designFlow'
import { DESIGN_LAYOUTS } from '../../shared/designLayouts'
import { WorkbenchPage } from '../runtime/WorkbenchPage'
import type { DraftPresentation } from './draftPreview'
import { DraftActions, DraftZoom } from './DraftControls'

const copy = {
  zh: {
    steps: ['业务目标', '页面画幅', '内容规划', '整体布局', '区域设计', '视觉完善', '整页检查'],
    states: ['待完善', '已推荐', '待确认', '已明确', '需调整'], later: '已暂缓', advice: '查看建议', resume: '继续设计',
    fill: '按推荐补齐', plan: '规划内容', outline: '设计大纲', preview: '预览', work: '草稿工作区', progress: '设计进度',
    modify: '修改建议', choose: '更换组件', inspect: '检查整页', layout: '选择整体布局', adjust: '调整布局',
    options: '选择表达', theme: '调整草稿主题', frame: '调整页面画幅', goal: '调整设计目标',
    empty: '画幅已确定，可以规划要展示的内容', scroll: '滚动长页', fixed: '单屏',
    pageActions: '页面操作', areaActions: '区域操作',
    error: '请先处理输入框中的内容，或等待当前操作结束',
    areaCount: (ready: number, count: number) => `${ready}/${count} 个区域已绘制`,
    columns: (n: number) => n === 12 ? '通栏' : `${n} / 12 列`,
  },
  en: {
    steps: ['Goal', 'Page size', 'Content', 'Layout', 'Areas', 'Appearance', 'Review'],
    states: ['Open', 'Suggested', 'Needs confirmation', 'Defined', 'Needs changes'], later: 'Later', advice: 'Review suggestion', resume: 'Resume',
    fill: 'Complete remaining', plan: 'Plan content', outline: 'Design outline', preview: 'Preview', work: 'Draft workspace', progress: 'Design progress',
    modify: 'Revise', choose: 'Change component', inspect: 'Check page', layout: 'Choose layout', adjust: 'Adjust layout',
    options: 'Choose view', theme: 'Theme', frame: 'Page size', goal: 'Revise goal',
    empty: 'The page frame is ready for content planning', scroll: 'Scrolling page', fixed: 'Single screen',
    pageActions: 'Page actions', areaActions: 'Area actions',
    error: 'Finish the current action or clear the composer first',
    areaCount: (ready: number, count: number) => `${ready}/${count} areas rendered`,
    columns: (n: number) => n === 12 ? 'Full width' : `${n} / 12 columns`,
  },
}

type Copy = typeof copy[Lang]

function StatusMark({ state, label }: { state: number; label: string }) {
  return <span className="vw-flow-mark" data-state={state} aria-label={label} role="img" title={label}>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
      <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.35" />
      {state === 3 ? <path d="m5 8 2 2 4-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        : state === 1 || state === 2 ? <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5Z" fill="currentColor" />
        : state === 4 ? <path d="M8 4.5v4m0 2.25v.5" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" /> : null}
    </svg>
  </span>
}

function ProgressTrack({ t, stages }: { t: Copy; stages: readonly number[] }) {
  const current = stages.findIndex(state => state !== 3)
  return <ol className="vw-flow-steps" aria-label={t.progress}>
    {t.steps.map((step, index) =>
      <li key={step} data-state={stages[index]} aria-current={index === current ? 'step' : undefined}>
        <StatusMark state={stages[index]!} label={t.states[stages[index]!]!} /><span>{step}</span>
      </li>)}
  </ol>
}

export function DesignProgress({ lang, focus }: { lang: Lang; focus: string | undefined }) {
  const t = copy[lang]
  return <div className="vw-flow-waiting">
    <div><h4>{t.progress}</h4><ProgressTrack t={t} stages={[focus ? 3 : 2, 0, 0, 0, 0, 0, 0]} /></div>
    {focus && <p>{focus}</p>}
  </div>
}

export function DesignFlowPreview({ design, presentation, pageIndex, lang, run }: {
  design: DesignFlow; presentation: DraftPresentation; pageIndex: number; lang: Lang
  run?: ((prompt: string, send: boolean) => boolean) | undefined
}) {
  const t = copy[lang]
  const [focus, select] = useState(design.focus || design.areas.find(area => !area.blockIds.length && !area.deferred)?.id)
  const [mode, setMode] = useState<'preview' | 'outline'>('preview')
  const [error, fail] = useState(false)
  const [view, setView] = useState<'page' | 'width' | number>(() => design.scroll && design.height > design.width * 1.25 ? 'width' : 'page')
  const [size, resize] = useState({ width: 0, height: 0 })
  const viewport = useRef<HTMLDivElement>(null)
  const areaToReveal = useRef<string>()
  const previewTab = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    select(previous => design.areas.some(area => area.id === previous) ? previous : design.focus || undefined)
  }, [design])
  useLayoutEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => {
      const inset = getComputedStyle(element)
      resize({
        width: Math.max(0, element.clientWidth - Number.parseFloat(inset.paddingLeft) - Number.parseFloat(inset.paddingRight)),
        height: Math.max(0, element.clientHeight - Number.parseFloat(inset.paddingTop) - Number.parseFloat(inset.paddingBottom)),
      })
    }
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const page = presentation.doc.pages[pageIndex]!
  const { rects, height } = designRects(design)
  const widthScale = Math.min(1, size.width / design.width)
  const fit = Math.min(widthScale, size.height / height)
  const scale = typeof view === 'number' ? view : view === 'width' ? widthScale : fit
  useLayoutEffect(() => {
    const target = areaToReveal.current
    const element = viewport.current
    if (mode !== 'preview' || !target || !element || !size.width || !scale) return
    areaToReveal.current = undefined
    const box = rects.find(rect => rect.id === target)
    if (box) element.scrollTo({ top: Math.max(0, box.y * scale - 16) })
  }, [mode, rects, scale, size.width])
  function setFit(next: 'page' | 'width' | 1) {
    setView(next)
    viewport.current?.scrollTo(0, 0)
  }
  const picked = design.areas.find(area => area.id === focus)
  const done = design.areas.filter(area => area.blockIds.length).length
  const hasPending = design.areas.some(area => !area.deferred && !area.question && !area.blockIds.length)
  const states = design.areas.map(area => designIssue(area, page.blocks) ? 4 : area.deferred ? 0 : area.question ? 2 : area.blockIds.length ? 3 : area.suggestion ? 1 : 0)
  const stages = [design.goal ? 3 : 0, 3, design.areas.length ? 3 : 0, design.areas.length ? design.layoutConfirmed ? 3 : 1 : 0,
    [4, 2, 1, 0].find(state => states.includes(state)) ?? (done ? 3 : 0), design.checked ? 3 : done ? 1 : 0, design.checked ? 3 : 0]
  function submit(prompt: string, send = true) {
    fail(!run?.(prompt, send))
  }
  function locate(id: string) {
    select(id)
    if (mode === 'outline') {
      areaToReveal.current = id
      setMode('preview')
      previewTab.current?.focus()
    }
  }
  const pageActions = [
    { label: t.goal, execute: () => submit('调整设计目标：', false) },
    { label: t.frame, execute: () => submit('调整页面画幅') },
    { label: t.plan, execute: () => submit('选择页面内容，先看分区方案') },
    ...(design.areas.length ? [
      { label: t.layout, execute: () => submit('选择整体布局') },
      { label: t.adjust, execute: () => submit('调整整体布局，保留未提及的区域和组件：', false) },
    ] : []),
    { label: t.theme, execute: () => submit('调整草稿主题') },
    ...(hasPending ? [{ label: t.fill, execute: () => submit('按推荐补齐其余区域') }] : []),
    { label: t.inspect, disabled: !done || done !== design.areas.length || design.checked, execute: () => submit('检查整页设计') },
  ]
  const areaActions = picked ? [
    { label: picked.deferred ? t.resume : picked.question ? t.options : picked.blockIds.length ? t.choose : t.advice,
      execute: () => submit(areaPrompt(picked) + (picked.blockIds.length && !picked.question && !picked.deferred ? '，更换组件' : '')) },
    { label: t.modify, execute: () => submit(areaPrompt(picked) + '，', false) },
  ] : []
  return <div className="vw-flow" data-design-flow="" data-layout-id={design.layoutId} data-preview-state="ready">
    <div className="vw-flow-bar">
      <div className="vw-flow-tabs" role="group" aria-label={t.work}>
        <button ref={previewTab} type="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>{t.preview}</button>
        <button type="button" aria-pressed={mode === 'outline'} onClick={() => setMode('outline')}>{t.outline}</button>
      </div>
      <div className="vw-flow-tools">
        {mode === 'preview' && picked && run && <DraftActions label={t.areaActions} trigger={picked.title} actions={areaActions} />}
        {mode === 'preview'
          ? <DraftZoom lang={lang} scale={scale} view={view} onFit={setFit}
              onZoom={factor => setView(Math.max(.1, Math.min(3, scale * factor)))} />
          : run && <DraftActions label={t.pageActions} trigger={t.pageActions} actions={pageActions} />}
      </div>
    </div>
    <div className="vw-flow-meta">
      <span>{design.width} × {height} · {design.scroll ? t.scroll : t.fixed}{design.layoutId && ' · ' + DESIGN_LAYOUTS[design.layoutId][lang]}</span>
      {design.areas.length > 0 && <span>{t.areaCount(done, design.areas.length)}</span>}
    </div>
    <div ref={viewport} className="vw-flow-window" hidden={mode !== 'preview'}>
      {scale > 0 && <div className="vw-flow-paper" style={{ width: design.width * scale, height: height * scale }}>
        {!design.areas.length && <div className="vw-flow-empty">
          <p>{t.empty}</p>{run && <button type="button" className="vw-gallery-button" onClick={() => submit('选择页面内容，先看分区方案')}>{t.plan}</button>}
        </div>}
        {rects.map((box, index) => {
          const area = design.areas[index]!
          const blocks = page.blocks.filter(block => area.blockIds.includes(block.id))
          return <div key={area.id} className="vw-flow-box" data-flow-area={area.id} data-empty={!blocks.length} data-selected={area === picked}
            style={{ left: box.x * scale, top: box.y * scale, width: box.width * scale, height: box.height * scale }}>
            {blocks.length > 0 && <div className="vw-flow-render" style={{ width: box.width, transform: 'scale(' + scale + ')' }}>
              <WorkbenchPage doc={presentation.doc} page={{ ...page, blocks }} lang={lang} />
            </div>}
            <button type="button" aria-label={area.title} title={area.title} aria-pressed={area === picked}
              onClick={() => select(previous => previous === area.id ? undefined : area.id)}>
              {!blocks.length && <><span><StatusMark state={states[index]!} label={t.states[states[index]!]!} /><strong>{area.title}</strong></span>
                <small>{area.deferred ? t.later : area.question || area.intent || area.suggestion}</small></>}
            </button>
          </div>
        })}
      </div>}
    </div>
    {mode === 'outline' && <div className="vw-flow-outline">
      <section className="vw-flow-progress" aria-label={t.progress}><h4>{t.progress}</h4><ProgressTrack t={t} stages={stages} /></section>
      <section className="vw-flow-regions" aria-label={t.outline}>
        {design.goal && <p className="vw-flow-brief">{design.goal}</p>}
        {design.areas.length ? <ol className="vw-flow-areas">
          {design.areas.map((area, index) => <li key={area.id}>
            <button type="button" className="vw-flow-area-link" onClick={() => locate(area.id)}>
              <StatusMark state={states[index]!} label={area.deferred ? t.later : t.states[states[index]!]!} />
              <span>{area.title}<small>{area.question || area.intent || area.suggestion}</small></span>
              <small>{t.columns(area.columns)}</small>
            </button>
          </li>)}
        </ol> : <p>{t.empty}</p>}
      </section>
    </div>}
    {error && <p role="alert" className="vw-flow-error">{t.error}</p>}
  </div>
}
