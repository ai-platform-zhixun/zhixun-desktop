import { ECHARTS_CATEGORIES, type EChartsCategory } from '../../shared/echartsCategories'
import { officialExampleFilePath, officialExamples, type OfficialExample } from '../../shared/officialExamples'
import type { Lang } from '../i18n'
import { GalleryCardContent } from './GalleryCardContent'

const categoryNames = new Map(ECHARTS_CATEGORIES.map(([id, zh, en]) => [id, { zh, en }]))
const combinationExamples = new Set(['mix-line-bar', 'mix-timeline-finance', 'calendar-pie', 'map-iceland-pie', 'calendar-graph'])
export const officialExampleCounts = new Map(ECHARTS_CATEGORIES.map(([id]) => [
  id, officialExamples.filter(example => example.categories.includes(id)).length,
]))

export function matchingOfficialExamples(category: EChartsCategory | undefined, query: string): readonly OfficialExample[] {
  const needle = query.trim().toLowerCase()
  return officialExamples.filter(example => {
    if (category && !example.categories.includes(category)) return false
    const terms = [example.id, example.name.zh, example.name.en]
    if (combinationExamples.has(example.id)) terms.push('组合图', '混合图', 'combination', 'mixed chart')
    for (const id of example.categories) terms.push(id, categoryNames.get(id)!.zh, categoryNames.get(id)!.en)
    return terms.some(term => term.toLowerCase().includes(needle))
  })
}

export function GalleryOfficialExamples({ entries, lang, detailLabel, onOpen }: {
  entries: readonly OfficialExample[]
  lang: Lang
  detailLabel: string
  onOpen: (example: OfficialExample) => void
}) {
  return <div className="vw-gallery-component-grid">
    {entries.map(example => <article className="vw-gallery-card" key={example.id} data-official-example={example.id}>
      <GalleryCardContent title={example.name[lang]} detailLabel={detailLabel} detailInHeader
        preview={<div className="vw-gallery-component-thumbnail vw-gallery-official-thumbnail">
          <img src={officialExampleFilePath(example.thumbnail)} alt="" loading="lazy" decoding="async" />
        </div>}
        onOpen={() => onOpen(example)} />
    </article>)}
  </div>
}
