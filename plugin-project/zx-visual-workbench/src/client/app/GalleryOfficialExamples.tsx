import { useEffect, useRef, useState } from 'react'
import { ECHARTS_CATEGORIES, type EChartsCategory } from '../../shared/echartsCategories'
import { officialExampleFilePath, officialExamples, type OfficialExample } from '../../shared/officialExamples'
import type { Lang } from '../i18n'
import { OfficialExampleFrame } from '../officialExamples/OfficialExampleFrame'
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

function LiveSampleThumbnail({ example, lang, theme }: { example: OfficialExample; lang: Lang; theme: 'light' | 'dark' }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting === true), { rootMargin: '160px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} className="vw-gallery-component-thumbnail vw-gallery-official-thumbnail" aria-hidden="true">
    {visible && <OfficialExampleFrame example={example} lang={lang} theme={theme} thumbnail />}
  </div>
}

export function GalleryOfficialExamples({ entries, lang, theme, detailLabel, onOpen }: {
  entries: readonly OfficialExample[]
  lang: Lang
  theme: 'light' | 'dark'
  detailLabel: string
  onOpen: (example: OfficialExample) => void
}) {
  return <div className="vw-gallery-component-grid">
    {entries.map(example => <article className="vw-gallery-card" key={example.id} data-official-example={example.id}>
      <GalleryCardContent title={example.name[lang]} detailLabel={detailLabel} detailInHeader
        preview={example.liveThumbnail ? <LiveSampleThumbnail example={example} lang={lang} theme={theme} />
          : <div className="vw-gallery-component-thumbnail vw-gallery-official-thumbnail">
          <img src={officialExampleFilePath(example.thumbnail)} alt="" loading="lazy" decoding="async" />
        </div>}
        onOpen={() => onOpen(example)} />
    </article>)}
  </div>
}
