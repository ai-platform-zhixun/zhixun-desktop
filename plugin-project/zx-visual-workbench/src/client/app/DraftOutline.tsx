import { useState } from 'react'
import type { DraftRegion } from '../../shared/draftRegions'
import type { Lang } from '../i18n'

export function DraftRegionOutline({ regions, lang, submit, insert }: {
  regions: DraftRegion[]; lang: Lang; submit?: (prompt: string) => boolean; insert?: (prompt: string) => boolean
}) {
  const zh = lang === 'zh'
  const [deferred, defer] = useState(false)
  const [error, setError] = useState(false)
  const pending = regions.find(region => region.question)
  const ready = regions.filter(r => r.blockIds.length)
  return <nav className="vw-gallery-draft-context vw-draft-regions" aria-label={zh ? '业务区域' : 'Sections'}>
    {ready.map((region, index) => <button key={region.id} type="button" className="vw-gallery-button"
      onClick={event => {
        const panels = event.currentTarget.closest('.vw-gallery-draft-scroll')?.querySelectorAll<HTMLElement>('.zx-infinite-card > .zx-panel')
        panels?.[index]?.scrollIntoView({ block: 'nearest' })
        if (insert) setError(!insert(zh ? '只修改第' + (index + 1) + '张「' + region.title + '」，' : 'Only edit card ' + (index + 1) + ' (' + region.title + '), '))
      }}>{region.title}</button>)}
    {pending?.question && (deferred
      ? <button type="button" className="vw-gallery-button" onClick={() => defer(false)}>{zh ? '继续确认' : 'Resume'} · {pending.title}</button>
      : <><p>{pending.title} · {pending.question.text}</p>
        {pending.question.options.map(label => <button type="button" className="vw-gallery-button" key={label} disabled={!submit}
          onClick={() => setError(!submit?.(zh ? pending.title + '按' + label + '计算' : pending.title + ' — ' + label))}>{label}</button>)}
        <button type="button" className="vw-gallery-button" onClick={() => defer(true)}>{zh ? '稍后再做' : 'Later'}</button></>)}
    {error && <p role="status">{zh ? '请先处理输入框里的内容，或稍后重试。' : 'Check the composer and try again.'}</p>}
  </nav>
}
