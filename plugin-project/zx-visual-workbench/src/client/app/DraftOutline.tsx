import { useEffect, useRef, useState } from 'react'
import type { Block } from '../../shared/types'
import { registry } from '../registry'
import type { DraftRegion } from '../../shared/draftRegions'
import type { Lang } from '../i18n'

export function DraftRegionOutline({ blocks, regions, lang, submit, insert, population }: {
  blocks: Block[]
  population?: 'all' | 'active' | undefined
  regions: DraftRegion[]; lang: Lang; submit?: ((prompt: string) => boolean) | undefined; insert?: ((prompt: string) => boolean) | undefined
}) {
  const zh = lang === 'zh'
  const [deferred, defer] = useState(false)
  const [error, setError] = useState(false)
  const pending = regions.find(region => region.question)
  const ready = regions.filter(r => r.blockIds.length)
  const outline = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = outline.current?.closest('.vw-gallery-draft-preview')
    if (!root || !insert) return
    const click = (event: Event) => {
      // The rendered charts stay inert. Hit test their actual scaled bounds instead of replaying a chart event.
      if (!(event instanceof MouseEvent) || !(event.target instanceof Element) || !event.target.closest('.vw-gallery-preview-viewport')) return
      const index = Array.from(root.querySelectorAll('.zx-infinite-card')).findIndex(card => {
        const { left, top, right, bottom } = card.getBoundingClientRect()
        return event.clientX >= left && event.clientX < right && event.clientY >= top && event.clientY < bottom
      })
      const button = outline.current?.querySelector<HTMLButtonElement>('[data-region-index="' + index + '"]')
      button?.click()
    }
    root.addEventListener('click', click)
    return () => root.removeEventListener('click', click)
  }, [insert])
  return <nav ref={outline} className="vw-gallery-draft-context vw-draft-regions" aria-label={zh ? '业务区域' : 'Sections'}>
    <details style={{ width: '100%' }}>
      <summary>{zh ? '设计大纲' : 'Outline'}　{ready.length} {zh ? '个区域' : 'sections'} <small>{zh ? '点击图表可指定修改范围' : 'Click a card to target an edit'}</small></summary>
      <div className="vw-draft-region-list">
        {ready.map(region => {
          const index = blocks.findIndex(block => region.blockIds.includes(block.id))
          const block = blocks[index]
          if (!block) return null
          return <button key={region.id} type="button" className="vw-gallery-button" disabled={!insert}
            data-region-index={index} onClick={event => {
              const scroll = event.currentTarget.closest('.vw-gallery-draft-scroll')
              const card = scroll?.querySelectorAll<HTMLElement>('.zx-infinite-card')[index]
              card?.scrollIntoView({ block: 'nearest' })
              const accepted = insert?.(zh ? '只修改第' + (index + 1) + '张「' + region.title + '」，' : 'Only edit card ' + (index + 1) + ' (' + region.title + '), ')
              setError(!accepted)
              if (accepted && card) {
                const parent = card.closest('.vw-gallery-draft-review')
                card.dataset.reviewActive = 'true'
                setTimeout(() => { delete card.dataset.reviewActive }, 1600)
                parent?.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')?.focus({ preventScroll: true })
              }
            }}>
            <span>{index + 1}　{region.title}</span><small>{registry.get(block.componentId)?.name[lang]}</small>
          </button>
        })}
      </div>
    </details>
    {population && <><p>{zh ? '人均次数 = 部门出差次数 ÷ ' + (population === 'all' ? '部门全员人数（含零出差）' : '实际出差员工去重人数')
      : 'Trips per person = trips / ' + (population === 'all' ? 'all department staff' : 'unique travelers')}</p>
      <button type="button" className="vw-gallery-button" disabled={!submit} onClick={() => setError(!submit?.(
        population === 'all' ? '部门人均出差次数按实际出差员工计算' : '部门人均出差次数按部门全员计算'))}>
        {population === 'all' ? (zh ? '改按实际出差员工' : 'Use travelers') : (zh ? '改按部门全员' : 'Use all staff')}</button></>}
    {pending?.question && (deferred
      ? <button type="button" className="vw-gallery-button" onClick={() => defer(false)}>{zh ? '继续确认' : 'Resume'} · {pending.title}</button>
      : <><p>{pending.title} · {pending.question.text}</p>
        {pending.question.options.map(label => <button type="button" className="vw-gallery-button" key={label} disabled={!submit}
          onClick={() => setError(!submit?.(pending.dependencies.includes('员工名册') ? pending.title + '按' + label + '计算'
            : zh ? '继续制作「' + pending.title + '」，我选择「' + label + '」' : pending.title + ' — ' + label))}>{label}</button>)}
        <button type="button" className="vw-gallery-button" onClick={() => defer(true)}>{zh ? '稍后再做' : 'Later'}</button></>)}
    {error && <p role="status">{zh ? '请先处理输入框里的内容，或稍后重试。' : 'Check the composer and try again.'}</p>}
  </nav>
}
