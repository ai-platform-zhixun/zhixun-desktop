import { useMemo, useState } from 'react'
import { storyInput, storyPrompt, suggestedStoryboard, validStoryboard, viewIds, views, type Storyboard, type StoryView } from '../../shared/draftStoryboard'
import { makeT } from '../i18n'
import { blankWorkbench } from './workbenchDocument'
import { draftPreviewDocument } from './draftPreview'
import { DraftDocumentPreview } from './GalleryWorkPreview'
import { GalleryDetails } from './GalleryDetails'

/** The planning view never creates a revision. Only the confirmed brief enters the session. */
function illustrate(plan: Storyboard, theme: 'light' | 'dark') {
  const doc = blankWorkbench(makeT('zh'))
  const input = storyInput(plan)
  doc.name = plan.title
  doc.theme.mode = theme
  const page = doc.pages[0]!
  page.name = plan.title
  page.layout = plan.format === '会议投屏' ? 'grid' : 'rows'
  page.blocks = input.charts.map((item, i) => ({
    id: 'preview-' + i, componentId: item.componentId, title: item.title,
    x: 0, y: 0, w: item.columns, h: item.rows, props: item.props ?? {}, style: {},
    binding: { sourceId: 'pending', mapping: {}, transforms: [], pending: true },
    draftExample: { mapping: item.example.mapping, rows: input.draftExamples.find(d => d.id === item.example.dataset)!.rows },
  }))
  return draftPreviewDocument(doc, 0, 'zh')
}

const steps = ['目标与画幅', '区域与组件', '整页预览']
export function DraftPlanner({ goal, theme, close, submit }: {
  goal: string
  theme: 'light' | 'dark'
  close: () => void
  submit: (prompt: string) => boolean
}) {
  const [step, setStep] = useState(0)
  const [plan, setPlan] = useState(() => suggestedStoryboard(goal))
  const [error, setError] = useState(false)
  const valid = validStoryboard(plan)
  const sample = useMemo(() => valid ? illustrate(plan, theme) : undefined, [valid, plan, theme])
  const update = (value: Partial<Storyboard>) => setPlan(previous => ({ ...previous, ...value }))
  const setView = (index: number, view: StoryView) => update({ sections: plan.sections.map((item, i) => index === i ? view : item) })
  const available = viewIds.filter(id => !plan.sections.includes(id)
    && !(id === 'bars' && plan.sections.includes('rank')) && !(id === 'rank' && plan.sections.includes('bars')))
  const compact = plan.format === '会议投屏'
  const fieldsValid = validStoryboard({ ...plan, sections: ['rank'] })
  const disabled = !fieldsValid || step > 0 && !valid
  const move = (index: number, next: number) => {
    const sections = plan.sections.slice()
    const current = sections[index]
    const other = sections[next]
    if (!current || !other) return
    sections[index] = other
    sections[next] = current
    update({ sections })
  }
  return <GalleryDetails title="分步设计" description="先用示意数据看效果，确认后生成可继续修改的草稿。" closeLabel="关闭分步设计"
    onClose={close} actions={<>
      <button className="vw-gallery-button" type="button" onClick={() => step ? setStep(step - 1) : close()}>{step ? '上一步' : '取消'}</button>
      <button className="vw-gallery-button vw-gallery-primary-action" type="button" disabled={disabled}
        onClick={() => step < 2 ? setStep(step + 1) : setError(!submit(storyPrompt(plan)))}>
        {step === 2 ? '生成这份草稿' : '下一步'}
      </button>
    </>}>
    <div className="vw-plan">
      <div className="vw-plan-controls">
        <ol>{steps.map((label, index) => <li key={label} aria-current={step === index ? 'step' : undefined}>{index + 1}　{label}</li>)}</ol>
        {goal && <details><summary>原始需求</summary><p>{goal}</p></details>}
        {step === 0 && <>
          <h3>这页要比较什么？</h3>
          <p>适合费用、数量等可加总的指标。比率、流程或其他需求请直接在会话里描述。</p>
          {([['title', '页面标题'], ['dimension', '比较对象'], ['measure', '汇总指标'], ['unit', '单位']] as const).map(([key, label]) =>
            <label key={key}>{label}<input value={plan[key]} maxLength={key === 'unit' ? 6 : key === 'title' ? 48 : 24}
              onChange={event => update({ [key]: event.target.value })} /></label>)}
          <h3>在哪里看？</h3>
          <div className="vw-plan-formats">{(['会议投屏', '纵向阅读'] as const).map(format => <button type="button" key={format}
            className="vw-gallery-button" aria-pressed={plan.format === format} onClick={() => update({ format })}>{format}</button>)}</div>
          <p>{compact ? '优先两图并排，明细通栏。' : '每区占一行，向下滚动查看。'}</p>
          {!fieldsValid && <p role="alert">请填写标题、不同的对象和可加总指标，以及对应单位。</p>}
        </>}
        {step === 1 && <>
          <h3>按什么顺序展示？</h3>
          <p>从上到下排列。切换组件后可直接查看效果。</p>
          {plan.sections.map((id, index) => <div className="vw-plan-section" key={id}>
            <select aria-label={'区域 ' + (index + 1)} value={id} onChange={event => setView(index, event.target.value as StoryView)}>
              {viewIds.map(option => <option value={option} key={option} disabled={id !== option && !available.includes(option)
                && !(id === 'rank' && option === 'bars' || id === 'bars' && option === 'rank')}>{views[option].label}</option>)}
            </select>
            <button type="button" className="vw-gallery-button" disabled={!index} aria-label={'上移' + views[id].label} onClick={() => move(index, index - 1)}>↑</button>
            <button type="button" className="vw-gallery-button" disabled={index === plan.sections.length - 1} aria-label={'下移' + views[id].label} onClick={() => move(index, index + 1)}>↓</button>
            <button type="button" className="vw-gallery-button" disabled={plan.sections.length === 1} aria-label={'移除' + views[id].label}
              onClick={() => update({ sections: plan.sections.filter(item => item !== id) })}>×</button>
            <p>{views[id].hint}</p>
          </div>)}
          {available.length > 0 && <button className="vw-gallery-button" type="button"
            onClick={() => update({ sections: [...plan.sections, available[0]!] })}>添加区域</button>}
          {!valid && <p role="alert">投屏最多安排三个区域，三块时请将表格置底。也可以<button type="button" className="vw-gallery-button"
            onClick={() => update({ format: '纵向阅读' })}>改为纵向阅读</button></p>}
        </>}
        {step === 2 && <>
          <h3>{plan.title}</h3>
          <p>{plan.format} · {plan.sections.length} 个区域</p>
          {plan.sections.map((id, i) => <p key={id}><b>{i + 1}　{views[id].label}</b><br />{views[id].hint}</p>)}
          <p>确认后将按这份大纲发送到当前会话{goal ? '，替换输入框里的原需求' : ''}。可返回上一步调整。</p>
        </>}
        {error && <p role="alert">会话或输入内容有变化。请关闭后重新打开分步设计。</p>}
      </div>
      <div className="vw-plan-paper vw-gallery-draft-scroll">
        <div className="vw-plan-heading"><h3>{plan.title}</h3><span>效果示意</span></div>
        {sample ? <DraftDocumentPreview key={plan.sections.join('-') + plan.format} presentation={sample} lang="zh" pageIndex={0} />
          : <p role="status">调整当前设置后即可预览。</p>}
      </div>
    </div>
  </GalleryDetails>
}
