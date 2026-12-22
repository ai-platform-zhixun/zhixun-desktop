import type { ReactElement } from 'react'
import type { Block, StudioPlan } from '../../shared/types'
import type { Lang } from '../i18n'
import { SchemaForm } from './SchemaForm'
import { LibraryCard, STUDIO_PALETTES, type StudioCardPreview } from './StudioLibrary'
import type { StudioComponent } from './StudioData'

const palettes = [
  ['jade', '青绿', 'Jade'], ['gray', '中性灰', 'Slate'], ['insight', '洞察蓝', 'Insight blue'],
] as const

export function ChartStudioOptions({ lang, chart, choices, plan, preview, onChoose, onSaveView, onView, onResize, onStyle }: {
  lang: Lang; chart?: StudioComponent; choices: StudioComponent[]; plan: StudioPlan
  preview: (component: StudioComponent) => StudioCardPreview
  onChoose: (component: StudioComponent) => void; onSaveView: () => void; onView: (block: Block) => void
  onResize: (width: number, height: number) => void; onStyle: (props: Block['props'], style: Block['style']) => void
}): ReactElement {
  const t = (zh: string, en: string) => lang === 'zh' ? zh : en
  const available = choices.filter(choice => preview(choice).data && !['metric','table'].includes(choice.key))
  const selection = palettes.find(([name]) => STUDIO_PALETTES[name][0] === chart?.style.accent)?.[0]
  return <aside className="zx-chart-options" aria-label={t('图表设置','Chart settings')}>
    <section className="zx-chart-option-section">
      <h3>{t('展示样式','Chart views')}</h3>
      {chart ? <div className="zx-chart-view-choices" role="group" aria-label={t('切换展示样式','Switch chart view')}>
        {available.map(choice => <LibraryCard component={choice} preview={preview} key={choice.key}
          selected={choice.definition.id===chart.definition.id && (choice.definition.id!=='chart.bar' ||
            (choice.props.orientation==='horizontal')===(chart.props.orientation==='horizontal') && (choice.props.mode??'single')===(chart.props.mode??'single'))}
          onSelect={()=>onChoose(choice)} />)}
      </div> : <p>{t('绑定数据后可切换图型。','Choose data to switch between chart types.')}</p>}
      {chart && <>
        {!!plan.views?.length && <ul className="zx-chart-saved-views" aria-label={t('已保存的视图','Saved views')}>
          {plan.views.map((view, index) => <li key={index}>
            <button className="vw-gallery-button" type="button" onClick={() => onView(view.block)}>{view.title}</button>
          </li>)}
        </ul>}
        <button type="button" className="zx-studio-text-action" onClick={onSaveView}>
          {t('保存当前视图','Save current view')}
        </button>
      </>}
    </section>
    {chart && <section className="zx-chart-option-section">
      <h3>{t('配色','Palette')}</h3>
      <div className="zx-chart-palettes" role="group" aria-label={t('配色','Palette')}>
        {palettes.map(([name,zh,en]) => <button type="button" className="vw-gallery-button" key={name}
          aria-pressed={name === selection} onClick={() => onStyle(chart.props, {
            ...chart.style, palette: STUDIO_PALETTES[name], accent: STUDIO_PALETTES[name][0],
          })}><span aria-hidden="true" style={{ background: STUDIO_PALETTES[name][0] }} />{t(zh,en)}</button>)}
      </div>
      <details className="zx-studio-config">
        <summary>{t('组件属性','Component properties')}</summary>
        <SchemaForm schema={chart.definition.propsSchema} value={chart.props} lang={lang}
          onChange={props => onStyle(props,chart.style)} />
      </details>
    </section>}
    <section className="zx-chart-option-section">
      <h3>{t('尺寸','Dimensions')}</h3>
      <div className="zx-chart-size-presets" role="group" aria-label={t('尺寸预设','Size presets')}>
        {([[960,540,'横版','Wide'], [720,720,'方形','Square'], [640,840,'纵版','Tall']] as const).map(([width,height,zh,en]) =>
          <button type="button" className="vw-gallery-button" key={zh} aria-pressed={plan.width === width && plan.height === height}
            onClick={() => onResize(width,height)}>{t(zh,en)}</button>)}
      </div>
      <div className="zx-chart-size-fields">
        <label>{t('宽度','Width')}<SizeField label={t('宽度（px）','Width (px)')} value={plan.width} min={360}
          onChange={value => onResize(value,plan.height)} /></label>
        <label>{t('高度','Height')}<SizeField label={t('高度（px）','Height (px)')} value={plan.height} min={200}
          onChange={value => onResize(plan.width,value)} /></label>
      </div>
    </section>
  </aside>
}

function SizeField({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (value: number) => void }): ReactElement {
  return <input key={value} type="number" aria-label={label} defaultValue={value} min={min} max={4000} step={1} required
    onBlur={event => {
      const input = event.currentTarget
      if (!input.validity.valid) input.value = String(value)
      else if (input.valueAsNumber !== value) onChange(input.valueAsNumber)
    }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} />
}
