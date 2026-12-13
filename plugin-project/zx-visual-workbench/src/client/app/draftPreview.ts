import type { Block, DataSource, Page, WorkbenchDoc } from '../../shared/types'
import { inferDraftPlanId, requiresCustomTravelExample } from '../../shared/draftPlans'
import { draftCardTitles } from '../../shared/draftTitles'
import { validateDraftExample } from '../../shared/draftExamples'
import { isSampleDataset } from '../../shared/datasetSnapshot'
import { makeT, type Lang } from '../i18n'
import { registry } from '../registry'
import { componentSample } from './ComponentSample'
import type { ComponentDefinition } from '../registry/types'
import { travelDraftExample, travelExampleMatchesGoal } from '../../shared/draftTravelExample'
import { findDraftExampleScene, sceneDraftExample } from '../../shared/draftSceneExamples'

type Sample = ReturnType<ComponentDefinition['sample']> | NonNullable<Block['draftExample']>
const rateTitle = /率|conversion|progress|completion/iu
const nonAdditiveRate = /(?:离职率|出勤率|转化率|完成率|通过率|合格率|达成率|(?:attrition|turnover|attendance|conversion|completion|pass) rates?)/iu

function sceneSample(block: Block, component: ComponentDefinition, scene: ReturnType<typeof findDraftExampleScene>, lang: Lang, index: number): Sample {
  const contextual = sceneDraftExample(block, component, scene, lang, index)
  if (contextual) return contextual
  const sample = component.sample()
  if (component.kind !== 'process' || !sample.mapping.label) return sample
  const field = sample.mapping.label
  const actions = scene.actions[lang]
  const names = [...new Set(sample.rows.map(row => row[field]).filter(name => typeof name === 'string' && name !== ''))]
  return { ...sample, rows: sample.rows.map(row => {
    const slot = names.indexOf(row[field])
    return slot === -1 ? row : { ...row, [field]: actions[slot % actions.length] + (slot >= actions.length ? ` ${slot + 1}` : '') }
  }) }
}

export interface DraftPresentation {
  doc: WorkbenchDoc
  sourcePage?: Page
  illustrative: boolean
  substituted: boolean
  nonAdditiveShare?: boolean
}

/**
 * Render a review copy with isolated, scene-aware sample bindings and a readable substitute for obsolete components.
 * @param doc Original revision, including its saved sources and bindings.
 * @param pageIndex Page under review.
 * @param lang Preview language.
 * @returns Presentation data whose illustrative sources must never be persisted.
 */
export function draftPreviewDocument(doc: WorkbenchDoc, pageIndex: number, lang: Lang): DraftPresentation {
  const page = doc.pages[pageIndex]
  if (!page) return { doc, illustrative: false, substituted: false }
  const scene = findDraftExampleScene(doc, page)
  const t = makeT(lang)
  const sources = new Map(doc.dataSources.map(source => [source.id, source]))
  const titleContext = [doc.name, page.name, ...page.blocks.map(block => block.title ?? '')].join('\n')
  const titlePlan = inferDraftPlanId(titleContext)
  const travel = !page.draftContext?.design && (titlePlan === 'travel' || titlePlan === 'travel-count')
  const countOnly = titlePlan === 'travel-count'
  const customTravel = travel && requiresCustomTravelExample(titleContext)
  const titles = draftCardTitles(page.blocks.map(block => {
    const component = registry.get(block.componentId)
    return { ...block, componentNames: component ? [component.name.zh, component.name.en] : [] }
  }), titlePlan, lang)
  const displayPage: Page = { ...page, blocks: page.blocks.map((block, index) => {
    const bound = !block.binding.pending && Boolean(sources.get(block.binding.sourceId)?.rows.length)
    const title = page.draftContext?.design ? block.title : titles[index]
    return bound || !title || !registry.get(block.componentId) ? block : { ...block, title }
  }) }
  const samples: DataSource[] = []
  let illustrative = false
  let substituted = false
  let nonAdditiveShare = false
  const blocks = displayPage.blocks.map((block, index) => {
    const component = registry.get(block.componentId)
    if (!component) {
      substituted = true
      return { ...block, componentId: 'ui.text-block', title: block.title || block.componentId,
        props: { text: `${t('draft.unavailableComponent')} (${block.componentId})` }, style: {} }
    }
    const source = sources.get(block.binding.sourceId)
    if (source && source.classification !== 'pending' && !block.binding.pending) {
      illustrative ||= isSampleDataset(source)
      return block
    }
    if (source?.dataset?.status === 'unreadable' || block.binding.version || block.binding.datasetId) return block
    const proposed = validateDraftExample(block.draftExample, component.fields, component.id)
    const example = proposed && (!travel || customTravel || travelExampleMatchesGoal(proposed, block.title ?? '', countOnly)) ? proposed : undefined
    const previewSample = block.previewSample === 'component' && !block.draftExample &&
      (block.binding.pending || source?.classification === 'pending')
    if (!example && (block.draftExample === null || customTravel && !previewSample)) return block
    if (!example && component.dataOptional) {
      if (!['ui.text-block', 'ui.annotation'].includes(component.id) || typeof block.props.text === 'string' && block.props.text.trim()) return block
      illustrative = true
      return { ...block, props: { ...block.props, text: scene.note[lang] } }
    }
    // Keep labels in the business context. Some gallery variants need their own columns.
    const variantSample = component.id === 'chart.bar' && (block.props.mode === 'ranking' || block.props.sampleSigned === true)
      || component.id === 'chart.line' && block.props.intervalBand === true || component.id === 'chart.combo'
    const sample = example ?? (previewSample
      ? (!variantSample && sceneDraftExample(block, component, scene, lang, index))
        || componentSample(component, { previewConfig: block.props }).sample
      : travel ? travelDraftExample(block, lang, countOnly) : sceneSample(block, component, scene, lang, index))
    if (!sample?.rows.length) return block
    let sourceId = `draft-preview:${block.id}`
    while (sources.has(sourceId)) sourceId = `_${sourceId}`
    const previewSource: DataSource = { id: sourceId, name: t('draft.sample'), kind: 'inline', rows: sample.rows }
    sources.set(sourceId, previewSource)
    samples.push(previewSource)
    illustrative = true
    const title = block.title ?? ''
    if (['chart.pie', 'dsh-context.donut'].includes(component.id) && nonAdditiveRate.test(title)) nonAdditiveShare = true
    let props = component.id === 'ui.metric-card' && block.props.unit === undefined && rateTitle.test(title)
      ? { ...block.props, unit: '%' } : block.props
    if (travel && component.id === 'dsh-context.donut' && props.unit === undefined) {
      const field = sample.mapping.value
      const unit = field === '次数' ? '次' : field === '费用（元）' ? '元' : field === 'Trips' ? 'trips' : field === 'Expenses (CNY)' ? 'CNY' : undefined
      if (unit) props = { ...props, unit }
    }
    if (['ui.metric-card', 'ui.number-display'].includes(component.id) && props.unit === undefined) {
      const field = sample.mapping.value ?? ''
      const unit = field.match(/[（(]([^（）()]{1,8})[）)]$/u)?.[1]
        ?? (travel && lang === 'zh' ? field === '次数' ? '次' : field === '天数' ? '天' : undefined : undefined)
      if (unit) props = { ...props, unit }
    }
    if (component.id === 'chart.combo' && block.props.composition === 'custom') {
      const [measure, comparison, previous] = sample.mapping.value?.split(',') ?? []
      if (measure && comparison && previous) props = { ...props, comboPreviewSeries: [
        { name: measure, kind: 'bar', axis: 'left' }, { name: comparison, kind: 'line', axis: 'left' },
        { name: previous, kind: 'scatter', axis: 'left' },
      ] }
    }
    return { ...block, props, binding: { sourceId, mapping: sample.mapping, transforms: [] } }
  })
  return { sourcePage: displayPage, illustrative, substituted, nonAdditiveShare, doc: {
    ...doc, interactions: [], dataSources: [...doc.dataSources, ...samples],
    pages: doc.pages.map((item, index) => index === pageIndex ? { ...page, blocks } : item),
  } }
}
