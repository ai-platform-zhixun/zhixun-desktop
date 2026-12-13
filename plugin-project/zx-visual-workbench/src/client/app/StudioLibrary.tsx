import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'
import type { BoundData } from '../../shared/transforms'
import { allowsWorkbenchComponent } from '../../shared/workbenchScope'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import { ComponentSample, componentSample } from './ComponentSample'
import { galleryComponentCategories, galleryVariantPreview, type GalleryComponentEntry } from './galleryComponentCatalog'
import type { StudioComponent } from './StudioData'

export const STUDIO_PALETTES = {
  insight: ['#5683d5','#559f9c','#ad87c5','#c08b50','#7890af','#c38391'],
  jade: ['#28856a','#4f9098','#8499c6','#ac7c4c','#7f93a0','#98839b'],
  gray: ['#526479','#78889c','#9da8b6','#59667a','#8993a2','#afb6c0'],
}

const starterPresets = [
  ['bar','chart.bar','柱状图','Column chart',{}],
  ['horizontal','chart.bar','横向条形图','Horizontal bar',{orientation:'horizontal'}],
  ['pie','chart.pie','环形图','Donut',{mode:'donut'}],
  ['line','chart.line','折线图','Line chart',{}],
  ['metric','ui.metric-card','指标卡','Metric card',{}],
  ['stacked','chart.bar','堆叠柱状图','Stacked column',{mode:'stacked'}],
  ['table','ui.table','表格','Table',{}],
] as const

function preparedComponent(key: string, entry: GalleryComponentEntry, lang: Lang): StudioComponent {
  const { previewConfig } = galleryVariantPreview(entry.definition,entry.values ?? {})
  const { config,style } = componentSample(entry.definition,{previewConfig})
  const { sampleSigned: _sampleSigned, comboPreviewSeries: _previewSeries, ...props } = config
  if (entry.id === 'chart.bar') {
    const grouped = ['grouped','stacked','percent-stacked'].includes(String(props.mode))
    Object.assign(props,{barRadius:3,maxBarWidth:props.orientation === 'horizontal' ? 16 : 34,
      colorMode:grouped ? 'series' : 'accent',showLegend:grouped,showValues:!grouped})
  }
  if (entry.id === 'ui.metric-card') props.aggregation = 'sum'
  return {key,definition:entry.definition,name:entry.name[lang],props,
    style:{...style,accent:STUDIO_PALETTES.insight[0],palette:STUDIO_PALETTES.insight}}
}

export function starterStudioComponents(lang: Lang): StudioComponent[] {
  return starterPresets.flatMap(([key,id,zh,en,values])=>{
    const definition = registry.get(id)
    return definition ? [preparedComponent(key,{id,definition,name:{zh,en},values},lang)] : []
  })
}

const registered = registry.all().filter(definition=>allowsWorkbenchComponent(definition.id))
const catalogGroups = galleryComponentCategories.map(group=>({ ...group,
  components:group.components.filter(entry=>allowsWorkbenchComponent(entry.id)),
})).filter(group=>group.components.length > 0)
const covered = new Set(catalogGroups.flatMap(group=>group.components.map(entry=>entry.id)))
const otherGroups = [
  { id:'content',name:{zh:'表格与控件',en:'Tables and controls'},filter:(entry: typeof registered[number])=>entry.kind === 'ui' },
  { id:'business',name:{zh:'业务与关系',en:'Business and relationships'},filter:(entry: typeof registered[number])=>entry.kind !== 'ui' },
].map(group=>({id:group.id,name:group.name,components:registered.filter(entry=>!covered.has(entry.id) && group.filter(entry))
  .map(definition=>({id:definition.id,definition,name:definition.name} satisfies GalleryComponentEntry))})).filter(group=>group.components.length)
const groups = [...catalogGroups,...otherGroups]

export function studioCatalog(lang: Lang): StudioComponent[] {
  const byType = groups.map(group=>group.components.map((entry: GalleryComponentEntry)=>
    preparedComponent(`${group.id}:${entry.id}:${entry.variant ?? 'base'}`,entry,lang)))
  return [...byType.flatMap(components=>components.slice(0,1)),...byType.flatMap(components=>components.slice(1))]
}

export interface StudioCardPreview { data?: BoundData; note?: string }

function LibraryCard({component,preview,selected,onSelect}: {
  component:StudioComponent; preview?:StudioCardPreview; selected?:boolean; onSelect:()=>void
}): ReactElement {
  const definition = component.definition
  const sample = preview?.data && {rows:preview.data.rows.slice(0,24),mapping:preview.data.mapping as Record<string,string>}
  return <article className="zx-studio-component-card" data-selected={selected}>
    <div className="zx-studio-component-art" aria-hidden="true">
      <div className="zx-studio-thumbnail"><ComponentSample definition={definition} width={220} height={104} previewConfig={component.props} previewStyle={component.style}
        sample={sample} thumbnail /></div>
    </div>
    <strong>{component.name}</strong>
    {preview?.note && <small>{preview.note}</small>}
    <button className="zx-studio-card-choice" type="button" aria-label={component.name} aria-description={preview?.note}
      aria-pressed={Boolean(selected)} onClick={onSelect} />
  </article>
}

export function StudioLibrary({lang,components,selected,preview,onSelect,expanded=false}: {
  lang:Lang; components:StudioComponent[]; selected?:StudioComponent; preview?:(component:StudioComponent)=>StudioCardPreview;
  onSelect:(component:StudioComponent)=>void; expanded?:boolean
}): ReactElement {
  const zh = lang === 'zh'
  const [category,setCategory] = useState('')
  const [search,setSearch] = useState('')
  const [limit,setLimit] = useState(18)
  const visible = useMemo(()=>{
    const terms = search.normalize('NFKC').trim().toLowerCase().split(/\s+/u).filter(Boolean)
    const relevant = expanded && category ? components.filter(component=>component.key.startsWith(category+':')) : components
    return relevant.filter(component=>terms.every(term=>[
      component.name,component.definition.name.zh,component.definition.name.en,component.definition.id,...component.definition.keywords,
    ].some(value=>value.toLowerCase().includes(term))))
  },[category,components,expanded,search])
  return <div className="zx-studio-library-content" data-expanded={expanded}>
    {expanded && <>
      <input type="search" placeholder={zh ? '搜索图型、组件或用途' : 'Search chart types and components'}
        aria-label={zh ? '搜索组件' : 'Search components'} value={search} onChange={event=>{setSearch(event.target.value);setLimit(18)}} />
      <div className="zx-studio-library-filters">
        <label>{zh ? '组件分类' : 'Component type'} <select aria-label={zh ? '组件分类' : 'Component type'} value={category}
          onChange={event=>{setCategory(event.target.value);setLimit(18)}}>
          <option value="">{zh ? '全部分类' : 'All types'}</option>
          {groups.map(group=><option key={group.id} value={group.id}>{group.name[lang]}</option>)}
        </select></label>
        <span>{visible.length} {zh ? '个选项' : 'options'}</span>
      </div>
    </>}
    <div className="zx-studio-component-grid">{visible.slice(0,expanded ? limit : undefined).map(component=>{
      const isSelected = selected?.name === component.name && selected.definition.id === component.definition.id
      return <LibraryCard key={component.key} component={component} preview={preview?.(component)} selected={isSelected} onSelect={()=>onSelect(component)} />
    })}</div>
    {expanded && !visible.length && <p role="status">{zh ? '没有找到匹配的组件。' : 'No matching components.'}</p>}
    {expanded && visible.length > limit && <button type="button" className="vw-gallery-button" onClick={()=>setLimit(current=>current+18)}>
      {zh ? `显示更多组件（还有 ${visible.length-limit} 个）` : `Show more components (${visible.length-limit} remaining)`}</button>}
  </div>
}
