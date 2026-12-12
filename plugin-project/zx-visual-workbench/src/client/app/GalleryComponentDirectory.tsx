import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import type { ComponentDefinition } from '../registry/types'
import { COMPACT_CSS, compactClass } from '../runtime/compactStyle'
import { useElementSize } from '../runtime/useElementSize'
import { ComponentSample, type SamplePreviewOptions } from './ComponentSample'
import { GalleryCardContent } from './GalleryCardContent'
import { ProcessThumbnail } from './ProcessThumbnail'
import { galleryVariantPreview, type GalleryComponentEntry, type GalleryComponentGroup } from './galleryComponentCatalog'

type Theme = 'light' | 'dark'

const detailMinWidth = new Set(['chart.sunburst', 'chart.graph', 'chart.scatter', 'process.gantt', 'process.dependency-graph'])

export function GalleryComponentPreview({ definition, theme, thumbnail = false, previewConfig, includeSampleGroup, sample, interaction }: SamplePreviewOptions & {
  definition: ComponentDefinition<unknown>
  theme: Theme
  thumbnail?: boolean
  previewConfig?: Record<string, unknown>
  includeSampleGroup?: boolean
}): ReactElement {
  const [ref, size] = useElementSize()
  const [visible, setVisible] = useState(!thumbnail || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const node = ref.current
    if (!thumbnail || !node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => { if (entry) setVisible(entry.isIntersecting) }, { rootMargin: '160px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, thumbnail])
  return (
    <div className={thumbnail ? 'vw-gallery-component-thumbnail' : 'vw-gallery-component-preview'}
      {...(thumbnail ? { inert: '', 'aria-hidden': true } : {})}>
      <div ref={ref} className={`vw-gallery-component-render ${compactClass(theme)}`}
        style={!thumbnail && detailMinWidth.has(definition.id) ? { minWidth: 320 } : undefined}>
        {visible && size.width > 0 && size.height > 0 && (
          thumbnail && definition.kind === 'process'
            ? <ProcessThumbnail id={definition.id} />
            : <ComponentSample definition={definition} width={size.width} height={size.height}
              thumbnail={thumbnail && definition.kind === 'chart'} previewConfig={previewConfig} includeSampleGroup={includeSampleGroup}
              sample={sample} interaction={interaction} />
        )}
      </div>
    </div>
  )
}

export function GalleryComponentDirectory({ groups, showGroupHeadings, lang, theme, detailLabel, livePreview = false, selectionFor, onOpen }: {
  groups: GalleryComponentGroup[]
  showGroupHeadings: boolean
  lang: Lang
  theme: Theme
  detailLabel: string
  livePreview?: boolean
  selectionFor?: (entry: GalleryComponentEntry) => Parameters<typeof GalleryCardContent>[0]['selection']
  onOpen: (entry: GalleryComponentEntry) => void
}): ReactElement {
  return (
    <div className="vw-gallery-component-groups">
      <style>{COMPACT_CSS}</style>
      {groups.map(group => (
        <section key={group.id} aria-label={group.name[lang]}>
          {showGroupHeadings && <h2>{group.name[lang]}</h2>}
          <div className="vw-gallery-component-grid" data-live-preview={livePreview}>
            {group.components.map(entry => (
              <article key={entry.variant ? `${entry.id}:${entry.variant}` : entry.id} className="vw-gallery-card"
                data-component-id={entry.id} data-component-kind={entry.definition.kind} data-component-variant={entry.variant}>
                <GalleryCardContent title={entry.name[lang]} heading={showGroupHeadings ? 'h3' : 'h2'} detailLabel={detailLabel} detailInHeader
                  selection={selectionFor?.(entry)}
                  onOpen={() => onOpen(entry)}
                  preview={<GalleryComponentPreview definition={entry.definition} theme={theme} thumbnail={!livePreview}
                    {...(entry.values && galleryVariantPreview(entry.definition, entry.values))} />} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
