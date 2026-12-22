/** Desktop-owned render locations for the installed Skills plugin. */
import type { EnterpriseSkillCatalog } from '../../../dsh-skills-manager-original/src/library-catalog.ts'

export const resourceSkillSlots = {
  'zhixun.resourceHub.skills.catalog': { kind: 'single', scope: 'root' },
  'zhixun.resourceHub.skills.manage': { kind: 'single', scope: 'root' },
} as const

export type ResourceSkillSlot = keyof typeof resourceSkillSlots

type SkillPanel = { kind: 'single'; scope: 'root'; owner: { close?: () => void } }

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    'zhixun.resourceHub.skills.catalog': Omit<SkillPanel, 'owner'> & { owner: { close?: () => void; enterpriseCatalog: EnterpriseSkillCatalog } }
    'zhixun.resourceHub.skills.manage': SkillPanel
  }
}
