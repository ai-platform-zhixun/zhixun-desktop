import { useEffect, useRef, useState } from 'react'
import { officialExampleFilePath, officialExampleThumbnail, type OfficialExample } from '../../shared/officialExamples'
import type { Lang } from '../i18n'
import { OfficialExampleFrame } from '../officialExamples/OfficialExampleFrame'
import { GalleryCardContent } from './GalleryCardContent'

function SampleThumbnail({ example, lang, theme }: { example: OfficialExample; lang: Lang; theme: 'light' | 'dark' }) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!failed || !element) return
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting === true), { rootMargin: '160px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [failed])
  return <div ref={ref} className="vw-gallery-component-thumbnail vw-gallery-official-thumbnail" aria-hidden="true">
    {failed ? visible && <OfficialExampleFrame example={example} lang={lang} theme={theme} thumbnail />
      : <img src={officialExampleFilePath(officialExampleThumbnail(example, theme))} alt="" loading="lazy"
        decoding="async" onError={() => setFailed(true)} />}
  </div>
}

export function GalleryOfficialExamples({ entries, lang, theme, heading, detailLabel, onOpen }: {
  entries: readonly OfficialExample[]
  lang: Lang
  theme: 'light' | 'dark'
  heading: 'h2' | 'h3'
  detailLabel: string
  onOpen: (example: OfficialExample) => void
}) {
  return <div className="vw-gallery-component-grid">
    {entries.map(example => <article className="vw-gallery-card" key={example.id} data-official-example={example.id}>
      <GalleryCardContent title={example.name[lang]} heading={heading} detailLabel={detailLabel} detailInHeader
        preview={<SampleThumbnail key={theme} example={example} lang={lang} theme={theme} />}
        onOpen={() => onOpen(example)} />
    </article>)}
  </div>
}
