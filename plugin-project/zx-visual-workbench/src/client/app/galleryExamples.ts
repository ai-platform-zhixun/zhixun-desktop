import previews from './galleryPreviews.json'

type Localized = { zh: string; en: string }

export interface GalleryExample {
  id: string
  title: Localized
  description: Localized
  kind: 'template' | 'own'
  category: 'people' | 'business' | 'project'
  ratio: number
  preview: { light: string; dark: string }
  sessionId?: string
}

export const galleryExampleMeta = [
  {
    id: 'template-organization-personnel-structure', kind: 'template', category: 'people', ratio: 640 / 398,
    title: { zh: '组织人员结构看板', en: 'Workforce structure' },
    description: { zh: '比较部门规模、人员类型与职级构成。', en: 'Compare department sizes, employment types, and job levels.' },
  },
  {
    id: 'demo-sales-review', kind: 'own', category: 'business', sessionId: 'business-session', ratio: 640 / 795,
    title: { zh: '月度销售复盘', en: 'Monthly sales review' },
    description: { zh: '复盘营收、区域贡献、签约趋势和订单明细。', en: 'Review revenue, regional contributions, contract trends, and order details.' },
  },
  {
    id: 'template-rd-project', kind: 'template', category: 'project', ratio: 640 / 902,
    title: { zh: '研发项目推进', en: 'R&D project delivery' },
    description: { zh: '检查版本里程碑、交付进展和待处理风险。', en: 'Review milestones, delivery progress, and open risks.' },
  },
  {
    id: 'demo-retention', kind: 'own', category: 'people', sessionId: 'people-session', ratio: 640 / 365,
    title: { zh: '人员流动观察', en: 'Workforce movement' },
    description: { zh: '观察入职、离职与人员净增趋势。', en: 'Watch hiring, departures, and net workforce changes.' },
  },
  {
    id: 'template-composition-analysis', kind: 'template', category: 'business', ratio: 640 / 434,
    title: { zh: '渠道构成分析', en: 'Channel composition' },
    description: { zh: '对照渠道占比、转化漏斗与收入明细。', en: 'Compare channel shares, conversion stages, and revenue details.' },
  },
  {
    id: 'demo-customer-delivery', kind: 'own', category: 'project', sessionId: 'project-session', ratio: 640 / 402,
    title: { zh: '客户交付追踪', en: 'Client delivery tracker' },
    description: { zh: '跟踪交付进度、未完成事项与资源安排。', en: 'Track delivery progress, open items, and resource allocation.' },
  },
  {
    id: 'template-employee-personal-profile', kind: 'template', category: 'people', ratio: 640 / 1047,
    title: { zh: '员工能力与发展', en: 'Employee skills and development' },
    description: { zh: '结合能力、绩效、项目经历与学习记录制定发展计划。', en: 'Plan development using skills, performance, project experience, and learning records.' },
  },
  {
    id: 'demo-operations', kind: 'own', category: 'business', sessionId: 'business-session', ratio: 640 / 470,
    title: { zh: '经营指标监测', en: 'Business performance' },
    description: { zh: '汇总营收、目标达成率及区域趋势。', en: 'Summarize revenue, target attainment, and regional trends.' },
  },
] as const satisfies readonly Omit<GalleryExample, 'preview'>[]

export const galleryExamples: GalleryExample[] = galleryExampleMeta.map(example => ({
  ...example,
  preview: previews[example.id],
}))
