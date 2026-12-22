import { useId, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { categoryForKey, COMPONENT_CATEGORIES } from './componentCategories'
import type { ComponentCategory } from './componentCategories'

export function ComponentTabs({ t, children, value: controlled, onChange }: {
  t: (key: string) => string
  children: (category: ComponentCategory) => ReactNode
  value?: ComponentCategory
  onChange?: (category: ComponentCategory) => void
}): ReactElement {
  const [internal, setInternal] = useState<ComponentCategory>('charts')
  const category = controlled ?? internal
  const setCategory = (value: ComponentCategory) => {
    if (controlled === undefined) setInternal(value)
    onChange?.(value)
  }
  const base = useId()
  const buttons = useRef<Partial<Record<ComponentCategory, HTMLButtonElement>>>({})
  const tabId = (value: ComponentCategory) => `${base}-tab-${value}`
  const panelId = (value: ComponentCategory) => `${base}-panel-${value}`
  return (
    <>
      <div className="vw-component-tabs" role="tablist" aria-label={t('catalog.categories')}>
        {COMPONENT_CATEGORIES.map(value => (
          <button
            key={value}
            ref={node => { if (node) buttons.current[value] = node }}
            className="vw-tab vw-tone-blue"
            type="button"
            role="tab"
            id={tabId(value)}
            aria-controls={panelId(value)}
            aria-selected={value === category}
            tabIndex={value === category ? 0 : -1}
            onClick={() => setCategory(value)}
            onKeyDown={event => {
              const next = categoryForKey(value, event.key)
              if (next === undefined) return
              event.preventDefault()
              setCategory(next)
              buttons.current[next]?.focus()
            }}
          >
            {t(`catalog.category.${value}`)}
          </button>
        ))}
      </div>
      {COMPONENT_CATEGORIES.map(value => (
        <div key={value} role="tabpanel" id={panelId(value)} aria-labelledby={tabId(value)} hidden={value !== category} tabIndex={0}>
          {value === category ? children(value) : null}
        </div>
      ))}
    </>
  )
}
