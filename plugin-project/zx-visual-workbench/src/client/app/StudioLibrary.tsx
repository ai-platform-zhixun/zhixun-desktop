import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { BoundData } from '../../shared/transforms'
import { allowsWorkbenchComponent } from '../../shared/workbenchScope'
import type { Lang } from '../i18n'
import { registry } from '../registry'
import { ComponentSample, componentSample } from './ComponentSample'
import { availableGalleryFacets, componentEntryKey, galleryChartFacets, galleryChartGroups, galleryLibraryResults,
  type GalleryChartGroupId, type LibraryFacet } from './galleryChartLibrary'
import { galleryVariantPreview, type GalleryComponentEntry } from './galleryComponentCatalog'
import type { StudioComponent } from './StudioData'

export const STUDIO_PALETTES = {
  insight: ['#5683d5','#559f9c','#ad87c5','#c08b50','#7890af','#c38391'],
  jade: ['#28856a','#71b89d','#185943','#a6cda5','#518f7e','#b0d6c8'],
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
    style:{...style,accent:STUDIO_PALETTES.jade[0],palette:STUDIO_PALETTES.jade}}
}

export function starterStudioComponents(lang: Lang): StudioComponent[] {
  return starterPresets.flatMap(([key,id,zh,en,values])=>{
    const definition = registry.get(id)
    return definition ? [preparedComponent(key,{id,definition,name:{zh,en},values},lang)] : []
  })
}

const originalLibrary = galleryLibraryResults(undefined,undefined,'').bindable.filter(entry=>allowsWorkbenchComponent(entry.id))
const covered = new Set(originalLibrary.map(entry=>entry.id))
const extraComponents = registry.all().filter(definition=>allowsWorkbenchComponent(definition.id) && !covered.has(definition.id))
const groups = [
  ...galleryChartGroups,
  {id:'content',name:{zh:'表格与控件',en:'Tables and controls'}},
  {id:'business',name:{zh:'业务与关系',en:'Business and relationships'}},
] as const
const featureCategories = availableGalleryFacets(undefined).map(id=>({id:`facet:${id}` as const,name:galleryChartFacets.get(id)!}))
type StudioCategory = typeof groups[number]['id'] | `facet:${LibraryFacet}` | 'favorites' | ''

export function studioCatalog(lang: Lang): StudioComponent[] {
  const sampleOfEachType = galleryChartGroups.flatMap(group=>galleryLibraryResults(group.id,undefined,'').bindable.slice(0,1))
  const ordered = new Map<string,GalleryComponentEntry>()
  for (const entry of [...sampleOfEachType,...originalLibrary]) {
    if (allowsWorkbenchComponent(entry.id)) ordered.set(componentEntryKey(entry),entry)
  }
  return [...[...ordered].map(([key,entry])=>preparedComponent(key,entry,lang)),
    ...extraComponents.map(definition=>preparedComponent(`extra:${definition.id}`,{id:definition.id,definition,name:definition.name},lang))]
}

export interface StudioCardPreview { data?: BoundData; note?: string }

export function LibraryCard({component,preview,selected,onSelect,showPreview=true}: {
  component:StudioComponent; preview?:(component:StudioComponent)=>StudioCardPreview; selected?:boolean;
  onSelect:()=>void; showPreview?:boolean
}): ReactElement {
  const definition = component.definition
  const result = showPreview ? preview?.(component) : undefined
  const sample = result?.data && {rows:result.data.rows.slice(0,24),mapping:result.data.mapping as Record<string,string>}
  return <article className="zx-studio-component-card" data-component-key={component.key} data-selected={selected}>
    <div className="zx-studio-component-art" aria-hidden="true">
      {showPreview && <div className="zx-studio-thumbnail" data-preview-source={sample ? 'data' : 'example'}>
        <ComponentSample definition={definition} width={220} height={104} previewConfig={component.props} previewStyle={component.style}
          sample={sample} thumbnail /></div>}
    </div>
    <strong>{component.name}</strong>
    {result?.note && <small>{result.note}</small>}
    <button className="zx-studio-card-choice" type="button" aria-label={component.name} aria-description={result?.note}
      aria-pressed={Boolean(selected)} onClick={onSelect} />
  </article>
}

function PreviewRail({lang,listKey,children}: {
  lang:Lang; listKey:string; children:(visible: ReadonlySet<string>)=>ReactNode
}): ReactElement {
  const zh = lang === 'zh'
  const rail = useRef<HTMLDivElement>(null)
  const [edges,setEdges] = useState({left:false,right:false})
  const [visible,setVisible] = useState<ReadonlySet<string>>(new Set())

  useEffect(()=>{
    const node = rail.current
    if (!node) return
    node.scrollLeft = 0
    const updateEdges = () => {
      const left = node.scrollLeft > 1
      const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1
      setEdges(current=>current.left === left && current.right === right ? current : {left,right})
    }
    const resize = new ResizeObserver(updateEdges)
    resize.observe(node)
    node.addEventListener('scroll',updateEdges,{passive:true})
    updateEdges()
    const observer = new IntersectionObserver(entries=>{
      setVisible(current=>{
        const keys = new Set(current)
        for (const entry of entries) {
          const key = (entry.target as HTMLElement).dataset.componentKey
          if (key) {
            if (entry.isIntersecting) keys.add(key)
            else keys.delete(key)
          }
        }
        return keys
      })
    },{root:node,rootMargin:'0px 160px'})
    for (const item of node.children) observer.observe(item)
    return ()=>{observer.disconnect();resize.disconnect();node.removeEventListener('scroll',updateEdges)}
  },[listKey])

  function scroll(direction: -1 | 1): void {
    const node = rail.current
    if (!node) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollBy({left:direction * Math.max(104,node.clientWidth-104),behavior:smooth ? 'smooth' : 'auto'})
  }

  return <div className="zx-studio-preview-rail">
    <button type="button" className="vw-gallery-button zx-studio-rail-arrow" onClick={()=>scroll(-1)} disabled={!edges.left}
      aria-label={zh ? '向左滚动组件' : 'Scroll components left'}><span aria-hidden="true">‹</span></button>
    <div ref={rail} className="zx-studio-component-grid zx-studio-rail-track" role="region" tabIndex={0}
      aria-label={zh ? '组件预览工具条' : 'Component preview toolbar'} onKeyDown={event=>{
        if (event.target !== event.currentTarget || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
        event.preventDefault();scroll(event.key === 'ArrowLeft' ? -1 : 1)
      }}>{children(visible)}</div>
    <button type="button" className="vw-gallery-button zx-studio-rail-arrow" onClick={()=>scroll(1)} disabled={!edges.right}
      aria-label={zh ? '向右滚动组件' : 'Scroll components right'}><span aria-hidden="true">›</span></button>
  </div>
}

export function StudioLibrary({lang,components,favorites,selected,preview,onSelect,heading,onBrowseAll,expanded=false}: {
  lang:Lang; components:StudioComponent[]; selected?:StudioComponent; preview?:(component:StudioComponent)=>StudioCardPreview;
  onSelect:(component:StudioComponent)=>void; favorites?:StudioComponent[]; expanded?:boolean
  heading?:string; onBrowseAll?:()=>void
}): ReactElement {
  const zh = lang === 'zh'
  const [category,setCategory] = useState<StudioCategory>(expanded ? '' : 'favorites')
  const [search,setSearch] = useState('')
  const [limit,setLimit] = useState(18)
  const visible = useMemo(()=>{
    const terms = search.normalize('NFKC').trim().toLowerCase().split(/\s+/u).filter(Boolean)
    if (category === 'favorites') {
      const items = favorites ?? []
      return selected && !items.some(item=>item.definition.id === selected.definition.id && item.name === selected.name)
        ? [...items,{...selected,key:`active:${selected.key}`}] : items
    }
    const facet = category.startsWith('facet:') ? category.slice(6) as LibraryFacet : undefined
    const originalCategory = galleryChartGroups.find(group=>group.id === category)?.id as GalleryChartGroupId | undefined
    const relevant = new Set(galleryLibraryResults(originalCategory,facet,search).bindable.map(componentEntryKey))
    return components.filter(component=>{
      if (component.key.startsWith('extra:')) {
        return (!category || (category === 'content' ? component.definition.kind === 'ui' : category === 'business' && component.definition.kind !== 'ui')) &&
          terms.every(term=>[component.name,component.definition.name.zh,component.definition.name.en,component.definition.id,...component.definition.keywords]
            .some(value=>value.toLowerCase().includes(term)))
      }
      return category !== 'content' && category !== 'business' && relevant.has(component.key)
    })
  },[category,components,favorites,search,selected])
  const cards = (inView?: ReadonlySet<string>)=>visible.slice(0,expanded ? limit : undefined).map(component=>{
    const isSelected = selected?.name === component.name && selected.definition.id === component.definition.id
    const displayed = isSelected && selected ? {...component,props:selected.props,style:selected.style} : component
    return <LibraryCard key={component.key} component={displayed} preview={preview} selected={isSelected}
      showPreview={!inView || inView.has(component.key) || isSelected} onSelect={()=>{if (!isSelected || expanded) onSelect(component)}} />
  })
  return <div className="zx-studio-library-content" data-expanded={expanded}>
    {expanded &&
      <input type="search" placeholder={zh ? '搜索图型、组件或用途' : 'Search chart types and components'}
        aria-label={zh ? '搜索组件' : 'Search components'} value={search} onChange={event=>{setSearch(event.target.value);setLimit(18)}} />}
      <div className="zx-studio-library-filters">
        {heading && <h2>{heading}</h2>}
        <label>{zh ? '组件分类' : 'Component type'} <select aria-label={zh ? '组件分类' : 'Component type'} value={category}
          onChange={event=>{setCategory(event.target.value as StudioCategory);setLimit(18)}}>
          {!expanded && <option value="favorites">{zh ? '常用' : 'Popular'}</option>}
          <option value="">{zh ? '全部分类' : 'All types'}</option>
          {groups.map(group=><option key={group.id} value={group.id}>{group.name[lang]}</option>)}
          {featureCategories.map(group=><option key={group.id} value={group.id}>{group.name[lang]}</option>)}
        </select></label>
        {expanded && <span>{visible.length} {zh ? '个选项' : 'options'}</span>}
        {onBrowseAll && <button type="button" className="vw-gallery-button zx-studio-browse-all" onClick={onBrowseAll}>
          {zh ? '全部组件' : 'All components'}</button>}
      </div>
    {visible.length > 0 && (expanded ? <div className="zx-studio-component-grid">{cards()}</div>
      : <PreviewRail lang={lang} listKey={`${category}:${visible.map(component=>component.key).join('|')}`}>{cards}</PreviewRail>)}
    {!visible.length && <p role="status">{zh ? '没有找到匹配的组件。' : 'No matching components.'}</p>}
    {expanded && visible.length > limit && <button type="button" className="vw-gallery-button" onClick={()=>setLimit(current=>current+18)}>
      {zh ? `显示更多组件（还有 ${visible.length-limit} 个）` : `Show more components (${visible.length-limit} remaining)`}</button>}
  </div>
}
