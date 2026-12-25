import { useRef, type ReactElement } from 'react'
import { ConversationSlot, slot, type Native } from './client/Conversation.tsx'
import { Workbench } from './client/Workbench.tsx'
import { CodeMark } from './client/Icon.tsx'
import explorer from './client/explorer.css'
import styles from './client/workbench.css'
import { PANEL_ID, ROUTE, type Exchange } from './shared/workbench.ts'

interface ClientContext {
  slots: {
    inject(name: string, effect: () => () => void): () => void
    register(options: Record<string, unknown>, render: (props: Record<string, unknown>) => ReactElement): () => void
  }
  layout: { selectPanel(id: string | null): void }
  get(name: string): unknown
  on(event: 'internal/service', handler: (name: string) => void): () => void
  effect(effect: () => () => void, hint: string): unknown
}

type UseSessions = <T>(select: (state: { byId: Record<string, {
  id: string; retainedBy: { mainView?: number }
}> }) => T) => T

const loadingSessions: UseSessions = select => select({ byId: {} })

const exchange: Exchange = async (body, signal) => {
  const response = await fetch(ROUTE, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
  })
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : '工作台请求失败。')
  return data
}

export const name = PANEL_ID
export const inject = ['slots', 'layout']

/** Register the main panel and compatible launcher through host slots. */
export function apply(ctx: ClientContext) {
  ctx.effect(() => {
    const element = document.createElement('style')
    element.dataset.zxCodeWorkbench = 'styles'
    element.textContent = styles+'\n'+explorer
    document.head.append(element)
    return () => element.remove()
  }, '代码知识工作台样式')
  function Panel(props: Record<string, unknown>) {
    const useSessions = typeof props.useSessions === 'function' ? props.useSessions as UseSessions : loadingSessions
    const active = useSessions(snapshot => Object.values(snapshot.byId)
      .find(session => (session.retainedBy.mainView ?? 0) > 0)?.id)
    const session = useRef<string | undefined>(undefined)
    if (active) session.current = active
    const conversation = ctx.get('conversation') as {
      input?: { requestDraftInitialization(binding: unknown, options: { prompt: string; whenDraftExists: 'keep' }): string }
    } | undefined
    const sessions = ctx.get('sessions') as { binding?(id: string): unknown } | undefined
    function ask(question: string) {
      const id = session.current
      const binding = id && sessions?.binding?.(id)
      if (!binding || conversation?.input?.requestDraftInitialization(binding, { prompt: question, whenDraftExists: 'keep' }) !== 'applied') {
        return false
      }
      ctx.layout.selectPanel(null)
      return true
    }
    const native = props.SessionProvider && props.renderSlot && conversation?.input &&
      sessions?.binding && typeof (sessions as Partial<Native['sessions']>).retain === 'function'
      ? {Provider:props.SessionProvider,render:props.renderSlot,sessions,input:conversation.input} as Native : undefined
    return <Workbench picker={props.renderFactorySlot as Parameters<typeof Workbench>[0]['picker']} native={native} exchange={exchange} onBack={() => ctx.layout.selectPanel(null)}
      {...(conversation?.input && sessions ? { onAsk: ask } : {})} />
  }
  ctx.effect(() => ctx.slots.inject('main', () => {
    const stopPanel=ctx.slots.register({name:'main',key:PANEL_ID,children:{[slot]:{kind:'single',scope:'session'}}},Panel)
    const stopChild=ctx.slots.inject(slot,()=>ctx.slots.register({name:slot},
      props=><ConversationSlot {...props as unknown as Parameters<typeof ConversationSlot>[0]} />))
    return ()=>{stopChild?.();stopPanel()}
  }), '代码知识工作台主面板')
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => {
    let dispose: (() => void) | undefined
    function sync() {
      const drawer = ctx.get('worktableDrawer') as { hasPanel?(id: string): boolean } | undefined
      if (drawer?.hasPanel?.(PANEL_ID)) {
        dispose?.()
        dispose = undefined
      } else {
        dispose ??= ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 43, label: '代码知识工作台' },
          () => <CodeMark/>)
      }
    }
    const stop = ctx.on('internal/service', name => { if (name === 'worktableDrawer') sync() })
    sync()
    return () => { stop(); dispose?.() }
  }), '代码知识工作台备用入口')
}
