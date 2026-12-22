/** Settings preference row: a label, a one-line description, and a selector menu. */
import { useRef, useState } from 'react'
import { Menu } from './Menu.tsx'
import { IconChevronDownOutlineRegular } from './icons/index.tsx'
import css from './PreferenceRow.module.css'

/**
 * Render a preference label and its menu; selection restores focus before publishing the new value.
 * @param props.title - localized preference name.
 * @param props.description - localized supporting copy under the name.
 * @param props.value - selected option id.
 * @param props.selectedLabel - localized label of the selected option.
 * @param props.options - every option in menu order.
 * @param props.onSelect - receives the chosen option id.
 * @returns the settings row.
 */
export function PreferenceRow({ title, description, value, selectedLabel, options, onSelect }: {
  title: string
  description: string
  value: string
  selectedLabel: string
  options: readonly { id: string; label: string }[]
  onSelect: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const selectorRef = useRef<HTMLButtonElement>(null)
  const closeMenu = () => { setOpen(false) }
  const selectMode = (id: string) => {
    selectorRef.current?.focus({ preventScroll: true })
    closeMenu()
    onSelect(id)
  }
  const selector = (
    <button
      ref={selectorRef}
      type="button"
      className={css.selector}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={() => { setOpen(value => !value) }}
    >
      {selectedLabel}
      <IconChevronDownOutlineRegular className={css.chevron} />
    </button>
  )

  return (
    <div className={css.row}>
      <div className={css.rowText}>
        <div className={css.title}>{title}</div>
        <div className={css.desc} data-settings-description="">{description}</div>
      </div>
      <Menu
        open={open}
        onClose={closeMenu}
        items={options}
        selectedId={value}
        onSelect={selectMode}
        align="end"
        portal
        anchor={selector}
      />
    </div>
  )
}
