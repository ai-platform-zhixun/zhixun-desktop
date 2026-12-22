import * as React from 'react'
import { createRoot } from 'react-dom/client'
import * as jsx from 'react/jsx-runtime'
import { createPublishedViews } from '../../dsh-worktable/01_content/src/client/published.tsx'

let panel: string | null = null
const listeners = new Set<() => void>()
const registrations = new Map<string, () => React.ReactElement>()
const layout = {
  selectPanel(next: string | null) { panel = next; listeners.forEach(update => update()) },
  panelInfo: {
    getSnapshot: () => panel,
    subscribe(update: () => void) { listeners.add(update); return () => listeners.delete(update) },
  },
}
const views = createPublishedViews({
  selectPanel: layout.selectPanel,
  panelInfo: { ...layout.panelInfo, getSnapshot: () => ({ activePanelId: panel }) },
}, {
  entries: () => Array.from(registrations.keys(), key => ({ options: { key } })),
  subscribe(_name, update) { return layout.panelInfo.subscribe(update) },
})
interface PreviewWindow {
  __ModuleLoader__?: {
    load(input: { factory(require: (name: string) => unknown): { apply(context: unknown): void } }): void
  }
}
(window as PreviewWindow).__ModuleLoader__ = {
  load({ factory }) {
    const plugin = factory(name => {
      if (name === 'react') return React
      if (name === 'react/jsx-runtime') return jsx
      throw new Error('Unsupported preview import ' + name)
    })
    plugin.apply({
      layout,
      slots: {
        inject(_name: string, setup: () => unknown) { return setup() },
        register(options: { name: string; key: string }, render: () => React.ReactElement) {
          if (options.name === 'main') registrations.set(options.key, render)
          return () => registrations.delete(options.key)
        },
      },
      get: (key: string) => key === 'worktableDrawer' ? views : undefined,
      on: () => () => undefined,
      effect: (setup: () => unknown) => setup(),
    })
  },
}

function Shell() {
  const current = React.useSyncExternalStore(layout.panelInfo.subscribe, layout.panelInfo.getSnapshot)
  const [dark, setDark] = React.useState(Boolean(new URLSearchParams(location.search).get('dark')))
  React.useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])
  const Panel = current ? registrations.get(current) : undefined
  return <div className="preview-shell">
    <aside className="preview-sidebar">
      <strong>智询</strong>
      <button className="preview-theme" type="button" onClick={() => setDark(!dark)}>{dark ? '浅色主题' : '深色主题'}</button>
      <views.Drawer wide />
    </aside>
    <div className="preview-main">{Panel ? <Panel /> : <main className="preview-start"><h1>智询</h1><p>从左下方工作台打开代码知识工作台。</p></main>}</div>
  </div>
}
const script = document.createElement('script')
script.src = '/client.js'
script.onload = () => {
  if (!new URLSearchParams(location.search).has('launcher')) layout.selectPanel('zx-code-workbench')
  createRoot(document.querySelector('#root')!).render(<Shell />)
}
document.head.append(script)
