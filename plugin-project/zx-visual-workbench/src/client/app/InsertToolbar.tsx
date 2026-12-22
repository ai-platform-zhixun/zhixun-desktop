import type { ReactElement } from 'react'
import type { Lang } from '../i18n'
import { registry } from '../registry'

const shortcuts = [
  ['chart.bar', 'M3 3v14h15M6 14V9h2v5zm5 0V4h2v10zm5 0V7h2v7z'],
  ['chart.line', 'M2 3v14h16M5 13l4-6 4 4 5-8'],
  ['chart.pie', 'M9 3a7 7 0 1 0 8 8H9zM12 2v6h6a7 7 0 0 0-6-6z'],
  ['ui.metric-card', 'M2 4h16v12H2zM5 8h4m-4 4h2m4 0 2-3 2 1'],
  ['ui.table', 'M2 3h16v14H2zM2 8h16M2 12h16M8 8v9'],
  ['ui.text-block', 'M3 6V3h14v3m-7-3v14m-4 0h8'],
] as const

interface InsertToolbarProps {
  lang: Lang
  disabled: boolean
  onInsert: (id: string) => void
  onCollapse: () => void
}

export function InsertToolbar({ lang, disabled, onInsert, onCollapse }: InsertToolbarProps): ReactElement {
  const zh = lang === 'zh'
  return <>
    <div className="vw-insert-list" role="group" aria-label={zh ? '常用组件' : 'Common components'}>
      {shortcuts.map(([id, path]) => {
        const component = registry.get(id)
        if (!component) return null
        const label = component.name[lang]
        const action = (zh ? '插入' : 'Insert ') + label
        return <button type="button" className="vw-btn vw-btn-ghost" key={id} aria-label={action} title={action}
          disabled={disabled} onClick={() => onInsert(id)}>
          <svg aria-hidden="true" viewBox="0 0 20 20"><path d={path}/></svg><span>{zh && id === 'ui.table' ? '表格' : zh && id === 'ui.text-block' ? '文本' : label}</span>
        </button>
      })}
    </div>
    <button type="button" className="vw-btn vw-btn-ghost vw-insert-fold" onClick={onCollapse}
      title={zh ? '收起组件栏' : 'Collapse toolbar'} aria-label={zh ? '收起组件栏' : 'Collapse toolbar'}>
      <svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 12 5-5 5 5"/></svg>
    </button>
  </>
}
