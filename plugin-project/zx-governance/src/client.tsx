import type { ReactElement } from 'react'
import { Workbench } from './Workbench.tsx'
import styles from './workbench.css'
import desk from './desk.css'

type Dispose = () => void
type Session = { id: string; retainedBy: { mainView?: number } }
type UseSessions = <T>(select: (state: { byId: Record<string, Session> }) => T) => T
type Conversation = {
  input?: {
    requestDraftInitialization(binding: unknown, options: { prompt: string; whenDraftExists: 'keep' }): string
  }
}
interface ClientContext {
  slots: {
    inject(slot: string, setup: () => Dispose): Dispose
    register(options: Record<string, unknown>, render: (props: { useSessions?: UseSessions }) => ReactElement): Dispose
  }
  layout: { selectPanel(id: string | null): void }
  get(name: string): unknown
  on(event: 'internal/service', handler: (name: string) => void): Dispose
  effect(setup: () => Dispose, hint: string): unknown
}

export const name = 'zx-governance'
export const inject = ['slots', 'layout']
const label = '数据治理工作台'
const loading: UseSessions = select => select({ byId: {} })

export function apply(ctx: ClientContext) {
  ctx.effect(() => {
    const element = document.createElement('style')
    element.dataset.zxGovernance = 'styles'
    element.textContent = styles + '\n' + desk
    document.head.append(element)
    return () => element.remove()
  }, label + '样式')

  const back = () => ctx.layout.selectPanel(null)
  function Panel({ useSessions = loading }: { useSessions?: UseSessions }) {
    const active = useSessions(state => Object.values(state.byId)
      .find(session => (session.retainedBy.mainView ?? 0) > 0)?.id)
    const sessions = ctx.get('sessions') as { binding(id: string): unknown } | undefined
    const input = (ctx.get('conversation') as Conversation | undefined)?.input
    function ask(prompt: string) {
      if (!active || !sessions || !input || !prompt.trim()) return false
      try {
        const binding = sessions.binding(active)
        if (!binding || input.requestDraftInitialization(binding, { prompt, whenDraftExists: 'keep' }) !== 'applied') {
          return false
        }
      } catch {
        // A binding can be released while the user is reviewing a question.
        return false
      }
      back()
      return true
    }
    return <Workbench onBack={back} onAsk={input && sessions ? ask : undefined} />
  }
  ctx.effect(() => ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: name }, Panel)), label + '主面板')

  // Older installations may have a drawer that does not recognize this plugin.
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => {
    let remove: Dispose | undefined
    function sync() {
      const drawer = ctx.get('worktableDrawer') as { hasPanel?(id: string): boolean } | undefined
      if (drawer?.hasPanel?.(name)) {
        remove?.()
        remove = undefined
      } else {
        remove ??= ctx.slots.register({ name: 'sidebar.panellist', id: name, order: 44, label }, () =>
          <svg width="1em" height="1em" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="9" cy="4.5" rx="6.5" ry="2.5" />
            <path d="M2.5 4.5v10C2.5 16 5.4 17 9 17M15.5 4.5v5M2.5 9.5C2.5 11 5.4 12 9 12h1M11 15l2.2 2.2 4.8-5" />
          </svg>)
      }
    }
    const stop = ctx.on('internal/service', service => { if (service === 'worktableDrawer') sync() })
    sync()
    return () => { stop(); remove?.() }
  }), label + '备用入口')
}
