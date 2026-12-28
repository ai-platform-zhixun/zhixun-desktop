/** Desktop installations can supply a main panel without a standalone launcher. */
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { IconDataOutlineRegular, IconDeliverDocRegular, IconSkillOutlineRegular, IconUsersOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { FactoryComponentPropsOf } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SidebarPanelMetadata } from './contract/slots.ts'
import type { SidebarKey } from './locales.ts'

const entries = [
  { id: 'skills-manager', label: 'desktop.skills', Icon: IconSkillOutlineRegular },
  { id: 'zx-office', label: 'desktop.office', Icon: IconDeliverDocRegular },
  { id: 'zx-hr-profile', label: 'desktop.hr', Icon: IconUsersOutlineRegular },
  { id: 'zx-visual-workbench', label: 'desktop.visual', Icon: IconDataOutlineRegular },
] as const

/** Keep the registered main key for selection, active state and automatic sidebar collapse. */
export function desktopPanels(keys: readonly (string | undefined)[], t: (key: SidebarKey) => string): SidebarPanelMetadata[] {
  const available = new Set(keys)
  return entries.flatMap(({ id, label }, order) =>
    available.has(id) ? [{ id: id as MainPanelId, order, label: t(label) }] : [])
}

/** Native panel rows request the same glyph at rail and expanded sizes. */
export function DesktopPanelIcon({ id, size }: FactoryComponentPropsOf<'sidebar.panel.icon'>) {
  const entry = entries.find(item => item.id === id)
  return entry ? <entry.Icon size={size} /> : null
}
