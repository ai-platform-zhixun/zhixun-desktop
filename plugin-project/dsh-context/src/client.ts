import { createElement as h } from 'react'
import { DICTS } from './client/i18n'
import { registerContextCommand } from './client/command'
import { makeContextModal } from './client/components/contextModal'
import { makeContextSection } from './client/components/contextPanel'
import { makeOverviewPanel } from './client/components/overviewPanel'
import { resetSessionWarm } from './client/prefetch'
import { disposeRetention } from './client/retention'
import { resetTimelineDetailStores } from './client/timelineSource'
import { clearAttachmentPaths } from './client/attachmentSource'
import { makeBasicSettings, makePluginConfigCard } from './client/components/settingsCard'
import { watchInsightPage } from './client/insightPage'
import { modalStoreOf } from './client/modalStore'
import { PLUGIN_NAME } from './client/meta'
import { CONTEXT_VIEW_ID, asRecord, entrySeated, type ClientCtx } from './client/services'
import { createContextSettings, type ConfigFormsFace, type SettingsField } from './client/settings'
import { makeContextView } from './client/components/contextView'
import { makeContextJumpButton } from './client/components/contextJump'
import { makeFleetView } from './client/components/fleetView'
import { watchFleetTab } from './client/fleetTab'
import { makeAgentHeads } from './client/agentHeads'
import { watchHistoryFaces } from './client/historyPage'
import { registerCostRefresh, resetCostRefresh } from './client/costRefresh'
import { watchPlacement } from './client/placement'
import { watchGate } from './client/toggleGate'
import { watchSidebarContextTab } from './client/sidebar'
import { makeViewKit } from './client/viewkit'

import './client/styles/tailwind.css'
import './client/styles/base.css'
import './client/styles/stats.css'
import './client/styles/jump.css'
import './client/styles/settings.css'
import './client/styles/stackedBar.css'
import './client/styles/timelineChart.css'
import './client/styles/timelineMilestone.css'
import './client/styles/requestDetail.css'
import './client/styles/events.css'
import './client/styles/fileCard.css'
import './client/styles/commandPanel.css'
import './client/styles/modal.css'
import './client/styles/browser.css'
import './client/styles/detailSections.css'
import './client/styles/attachments.css'
import './client/styles/agentGraph.css'
import './client/styles/fleet.css'
import './client/styles/pulse.css'
import './client/styles/overview.css'
import './client/styles/contextPanel.css'
import './client/styles/dateRange.css'

const NS = PLUGIN_NAME
const CONFIG_ID = 'dsh-context'

function refreshCostDependents(ctx: ClientCtx): void {
  try {
    const sessions = ctx.get('sessions') as {
      refresh?(): unknown
      getSnapshot?(): unknown
      refreshProjections?(id: string): unknown
    } | undefined
    if (sessions === undefined) return
    void Promise.resolve(sessions.refresh?.()).catch(() => {})
    const state = asRecord(sessions.getSnapshot?.())
    const current = typeof state?.current === 'string' ? state.current : undefined
    if (current !== undefined) void Promise.resolve(sessions.refreshProjections?.(current)).catch(() => {})
  } catch {
  }
}

const JUMP_SLOT = 'conversation.chat.assistant-actions'
const JUMP_ID = 'context-jump'

function apply(ctx: ClientCtx): void {
  if (entrySeated(ctx, JUMP_SLOT, JUMP_ID)) return
  ctx.effect(() => {
    return ctx.locale.register(NS, DICTS)
  }, 'zx-context: dictionaries')
  const t = ctx.locale.bind(NS)

  const kit = makeViewKit(t, ctx.locale)
  ctx.effect(() => () => {
    resetSessionWarm()
    resetTimelineDetailStores()
    clearAttachmentPaths()
    resetCostRefresh()
    disposeRetention()
  }, 'zx-context: warm-up timers')
  ctx.effect(() => registerCostRefresh(() => { refreshCostDependents(ctx) }), 'zx-context: cost refresh')
  watchHistoryFaces(ctx)
  const settings = createContextSettings()
  const heads = makeAgentHeads()
  const ContextView = makeContextView(ctx, kit, settings, heads)
  const FleetView = makeFleetView(ctx, kit, heads)

  ctx.effect(() => watchPlacement(settings, {
    tab: () => ctx.slots.inject('conversation.view', () => ctx.slots.register(
      { name: 'conversation.view', id: CONTEXT_VIEW_ID, order: 20, locale: NS, label: () => t('tab.context') },
      props => h(ContextView, props),
    )),
    sidebar: () => watchSidebarContextTab(ctx, ContextView, t, NS),
  }), 'zx-context: placement')

  ctx.effect(() => watchFleetTab(
    ctx,
    settings,
    props => h(FleetView, props as unknown as Parameters<typeof FleetView>[0]),
    t,
    NS,
  ), 'zx-context: fleet tab')

  const ContextJump = makeContextJumpButton(ctx, kit, settings)
  ctx.slots.inject(JUMP_SLOT, () => {
    return ctx.slots.register(
      { name: JUMP_SLOT, id: JUMP_ID, order: 20, locale: NS },
      props => h(ContextJump, props),
    )
  })

  const installSection = (): (() => void) => {
    try {
      const ContextSection = makeContextSection(ctx, kit)
      const dispose = ctx.slots.inject('conversation.session.panel.section', () => {
        try {
          return ctx.slots.register(
            { name: 'conversation.session.panel.section', id: 'zx-context', order: 10, locale: NS, label: () => t('tab.context') },
            props => h(ContextSection, props),
          )
        } catch {
          return () => {}
        }
      })
      return typeof dispose === 'function' ? dispose as () => void : () => {}
    } catch {
      return () => {}
    }
  }
  ctx.effect(() => watchGate(
    settings.store,
    () => settings.sessionPanelCard() === 'show',
    () => [installSection()],
  ), 'zx-context: session panel card')

  registerContextCommand(ctx, kit)
  const ContextModal = makeContextModal(ctx, kit, settings)
  ctx.slots.inject('conversation.input.overlay', () => {
    return ctx.slots.register(
      { name: 'conversation.input.overlay',
        id: 'context-modal',
        order: 10,
        locale: NS,
        inject: (sessionId = '') => ({ hooks: { contextModal: modalStoreOf(sessionId) }, warm: true }) },
      props => h(ContextModal, props),
    )
  })

  const OverviewPanel = makeOverviewPanel(ctx, kit, settings)
  ctx.effect(() => watchInsightPage(
    ctx,
    settings,
    props => h(OverviewPanel, props as unknown as Parameters<typeof OverviewPanel>[0]),
    t,
    NS,
  ), 'zx-context: insight page')

  const BasicSettings = makeBasicSettings(kit, settings, 'page')
  ctx.effect(() => {
    const dispose = ctx.slots.inject('settings.section', () => ctx.slots.register(
      { name: 'settings.section', id: PLUGIN_NAME, order: 26, locale: NS, label: () => t('ov.title') },
      () => h(BasicSettings),
    ))
    return typeof dispose === 'function' ? () => { dispose() } : () => {}
  }, 'zx-context: personal settings')

  const cardFace = (): {
    hooks: { contextSettings: typeof settings.store }
    set: (field: SettingsField, value: string) => void
  } => ({
    hooks: { contextSettings: settings.store },
    set: (field, value) => { settings.set(field, value) },
  })

  ctx.inject(['configForms'], (raw) => {
    const c = raw as ClientCtx & { configForms?: ConfigFormsFace }
    const forms = c.configForms
    if (forms === undefined || typeof forms.get !== 'function' || typeof forms.whileServed !== 'function') return
    c.effect(() => settings.attach(forms.get(CONFIG_ID)), 'zx-context: config forms')
    const PluginConfigCard = makePluginConfigCard(kit)
    c.effect(() => forms.whileServed([CONFIG_ID], () => {
      return c.slots.inject('plugins.bundle.config', () => {
        return c.slots.register(
          { name: 'plugins.bundle.config', key: NS, locale: NS, inject: cardFace },
          props => h(PluginConfigCard, props as unknown as Parameters<typeof PluginConfigCard>[0]),
        )
      }) as () => void
    }), 'zx-context: plugins-page card')
  })
}

module.exports = {
  name: PLUGIN_NAME,
  inject: ['slots', 'locale'],
  apply,
}
