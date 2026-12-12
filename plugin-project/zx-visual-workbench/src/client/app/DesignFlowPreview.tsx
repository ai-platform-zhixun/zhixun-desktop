import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Lang } from '../i18n'
import { areaPrompt, designIssue, designRects, type DesignFlow } from '../../shared/designFlow'
import { WorkbenchPage } from '../runtime/WorkbenchPage'
import type { DraftPresentation } from './draftPreview'

const copy = {
  zh: {
    steps: ['业务目标','页面画幅','内容规划','整体布局','区域设计','视觉完善','整页检查'],
    states: ['待完善','已推荐','待确认','已明确','需调整'], later: '已暂缓', advice: '查看建议', resume: '继续设计',
    fill: '按推荐补齐', plan: '规划内容', explain: '设计大纲', error: '请先处理输入框中的内容，或等待当前操作结束',
    modify: '修改建议', choose: '更换组件', inspect: '检查整页', enlarge: '放大', shrink: '缩小', fit: '适应宽度',
    adjust: '调整布局', options: '选择表达', theme: '调整主题', empty: '点击规划内容，选择要回答的业务问题', scroll: '滚动', fixed: '单屏',
  },
  en: {
    steps: ['Goal','Page size','Content','Layout','Areas','Appearance','Review'],
    states: ['Open','Suggested','Needs confirmation','Defined','Needs changes'], later: 'Later', advice: 'Review suggestion', resume: 'Resume',
    fill: 'Complete remaining', plan: 'Plan content', explain: 'Design outline', error: 'Finish the current action or clear the composer first',
    modify: 'Revise', choose: 'Change component', inspect: 'Check page', enlarge: 'Zoom in', shrink: 'Zoom out', fit: 'Fit width',
    adjust: 'Adjust layout', options: 'Choose view', theme: 'Theme', empty: 'Plan the questions to answer on this page', scroll: 'Scrolling', fixed: 'Single screen',
  },
}

export function DesignProgress({ lang, focus, subject }: { lang: Lang; focus: string | undefined; subject: string | undefined }) {
  const t = copy[lang === 'zh' ? 'zh' : 'en']
  return <div className="vw-flow"><nav aria-label={t.explain}><div className="vw-flow-steps">
    {t.steps.map((step, i) => <span key={step}>
      <span className="vw-flow-mark" data-state={i ? 0 : focus ? 3 : 2}>{i ? '○' : focus ? '✓' : '◉'}</span>{step}
    </span>)}
  </div></nav>
    <div className="vw-flow-brief"><strong>{subject || t.steps[0]}</strong>{focus && <span>{focus}</span>}</div>
  </div>
}

export function DesignFlowPreview({ design, presentation, pageIndex, lang, run }: {
  design: DesignFlow; presentation: DraftPresentation; pageIndex: number; lang: Lang
  run?: ((prompt: string, send: boolean) => boolean) | undefined
}) {
  const t = copy[lang === 'zh' ? 'zh' : 'en']
  const [focus, select] = useState(design.focus || design.areas.find(a => !a.blockIds.length && !a.deferred)?.id)
  useEffect(() => {
    select(previous => design.areas.some(a => a.id === previous) ? previous : design.focus || design.areas[0]?.id)
    if (!design.checked) expand(true)
  }, [design])
  const [error, fail] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [size, resize] = useState({ width: 0, height: 0 })
  const [expanded, expand] = useState(!design.checked)
  const viewport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = viewport.current!
    const measure = () => resize({ width: element.clientWidth, height: element.clientHeight })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [])
  const page = presentation.doc.pages[pageIndex]!
  const fit = Math.min(size.width / design.width, design.scroll ? Infinity : size.height / design.height)
  const scale = fit * zoom
  const { rects, height } = designRects(design)
  const picked = design.areas.find(a => a.id === focus)
  const done = design.areas.filter(a => a.blockIds.length).length
  const states: number[] = design.areas.map(a => designIssue(a, page.blocks) ? 4 : a.question ? 2 : a.blockIds.length ? 3 : a.suggestion ? 1 : 0)
  const stages = [design.goal ? 3 : 0, 3, design.areas.length ? 3 : 0, design.areas.length ? design.layoutConfirmed ? 3 : 1 : 0,
    [4,2,1,0].find(n => states.includes(n)) ?? (done ? 3 : 0), design.checked ? 3 : done ? 1 : 0, design.checked ? 3 : 0]
  function submit(prompt: string, send = true) { fail(!run?.(prompt, send)) }
  function step(index: number) {
    switch (index) {
      case 0: return submit('调整设计目标：', false)
      case 1: return submit('调整页面画幅')
      case 2: return submit('选择页面内容，先看分区方案')
      case 3: return submit(design.areas.length ? '选择整体布局' : '选择页面内容，先看分区方案')
      case 4: return expand(!expanded)
      case 5: return submit('调整草稿主题')
      case 6: return submit('检查整页设计')
    }
  }
  function marker(n: number) {
    return <span className="vw-flow-mark" data-state={n} title={t.states[n]} aria-label={t.states[n]}>{['○','◐','◉','✓','⚠'][n]}</span>
  }
  function locate(id: string) {
    select(id)
    viewport.current?.querySelectorAll<HTMLElement>('[data-flow-area]').forEach(el => {
      if (el.dataset.flowArea === id) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
  }
  return <div className="vw-flow" data-design-flow="" data-preview-state="ready">
    <nav aria-label={t.explain}>
      <div className="vw-flow-steps">{t.steps.map((name, i) => <button type="button" key={name} onClick={() => step(i)}
        disabled={!run || (i === 6 && (!done || done !== design.areas.length))} aria-expanded={i === 4 ? expanded : undefined}>
        {marker(stages[i]!)}{name}</button>)}</div>
      {expanded && design.areas.length > 0 && <div className="vw-flow-areas">{design.areas.map((a, i) =>
        <button key={a.id} type="button" aria-pressed={a === picked} onClick={() => locate(a.id)}>{marker(states[i]!)}{a.title}{a.deferred && ' · ' + t.later}</button>)}</div>}
    </nav>
    <div className="vw-flow-tools">
      <span>{design.width} × {design.height} · {design.scroll ? t.scroll : t.fixed}</span>
      <button type="button" aria-label={t.shrink} disabled={zoom <= .5} onClick={() => setZoom(Math.max(.5, zoom / 1.25))}>−</button>
      <button type="button" onClick={() => setZoom(1)} title={lang === 'zh' ? '适应整页' : 'Fit page'}>{Math.round(scale * 100)}%</button>
      <button type="button" aria-label={t.enlarge} disabled={zoom >= 4} onClick={() => setZoom(Math.min(4, zoom * 1.25))}>+</button>
      <button type="button" onClick={() => setZoom(size.width / design.width / fit)} disabled={!fit}>{t.fit}</button>
      <button type="button" onClick={() => setZoom(1 / fit)} disabled={!fit}>1:1</button>
      <button type="button" disabled={!run} onClick={() => submit('调整整体布局，保留未提及的区域和组件：', false)}>{t.adjust}</button>
    </div>
    <div ref={viewport} className="vw-flow-window">
      {scale > 0 && <div className="vw-flow-paper" style={{ width: design.width * scale, height: height * scale }}>
        {!design.areas.length && <button type="button" disabled={!run} onClick={() => step(2)}>{t.empty}</button>}
        {rects.map((box, i) => {
          const a = design.areas[i]!
          const blocks = page.blocks.filter(b => a.blockIds.includes(b.id))
          return <div key={a.id} className="vw-flow-box" data-flow-area={a.id} data-empty={!blocks.length} data-selected={a === picked}
            style={{ left: box.x * scale, top: box.y * scale, width: box.width * scale, height: box.height * scale }}>
            {blocks.length > 0 && <div className="vw-flow-render" style={{ width: box.width, transform: 'scale(' + scale + ')' }}>
              <WorkbenchPage doc={presentation.doc} page={{ ...page, blocks }} lang={lang} />
            </div>}
            <button type="button" aria-label={a.title} aria-pressed={a === picked} onClick={() => locate(a.id)}>
              {!blocks.length && <><span>{marker(states[i]!)}{a.title}</span><small>{a.deferred ? t.later : a.question || a.intent || a.suggestion}</small></>}
            </button>
          </div>
        })}
      </div>}
    </div>
    <div className="vw-flow-actions">
      {picked && <><span>{picked.question || (picked.blockIds.length ? page.blocks.filter(b => picked.blockIds.includes(b.id)).map(b => b.title).join(' · ') : picked.suggestion || picked.intent) || picked.title}</span>
        <button type="button" className="vw-gallery-button" disabled={!run} onClick={() => submit(areaPrompt(picked) + (picked.blockIds.length && !picked.question && !picked.deferred ? '，更换组件' : ''), true)}>
          {picked.deferred ? t.resume : picked.question ? t.options : picked.blockIds.length ? t.choose : t.advice}</button>
        <button type="button" className="vw-gallery-button" disabled={!run} onClick={() => submit(areaPrompt(picked) + '，', false)}>{t.modify}</button></>}
      {!design.areas.length && <button type="button" className="vw-gallery-button" disabled={!run} onClick={() => step(2)}>{t.plan}</button>}
      {design.areas.some(a => !a.deferred && !a.question && !a.blockIds.length) && <button className="vw-gallery-button" type="button" disabled={!run}
        onClick={() => submit('按推荐补齐其余区域')}>{t.fill}</button>}
      {done > 0 && done === design.areas.length && !design.checked && <button className="vw-gallery-button" type="button" disabled={!run} onClick={() => step(6)}>{t.inspect}</button>}
    </div>
    {error && <p role="alert">{t.error}</p>}
  </div>
}
