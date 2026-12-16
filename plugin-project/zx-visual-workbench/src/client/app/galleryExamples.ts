import { PROJECT_DELIVERY_TEMPLATE, starterCategories, type GalleryTemplateCategory } from '../../shared/galleryTemplates'
import previews from './galleryPreviews.json'

type Localized = { zh: string; en: string }

export interface GalleryExample {
  id: string
  title: Localized
  description: Localized
  kind: 'template' | 'own'
  category: 'people' | 'business' | 'project' | GalleryTemplateCategory
  ratio: number
  preview: { light: string; dark: string }
  sessionId?: string
}

export const galleryExampleMeta = [
  {
    id: 'template-monthly', kind: 'template', category: starterCategories['template-monthly'], ratio: 640 / 389,
    title: { zh: '月度经营概览', en: 'Monthly overview' },
    description: { zh: '先看收入和目标，再查各区域的贡献与差距。', en: 'Review revenue, targets and regional contributions.' },
  },
  {
    id: 'template-weekly', kind: 'template', category: starterCategories['template-weekly'], ratio: 640 / 367,
    title: { zh: '团队工作周报', en: 'Weekly report' },
    description: { zh: '汇总本周工单，查看每日进度和待办分布。', en: 'Track tickets, daily completions and open work.' },
  },
  {
    id: 'template-trend', kind: 'template', category: starterCategories['template-trend'], ratio: 640 / 474,
    title: { zh: '同期趋势分析', en: 'Period comparison' },
    description: { zh: '比较两年同期走势，找出差距最大的月份。', en: 'Compare periods and locate the biggest gaps.' },
  },
  {
    id: 'template-targets', kind: 'template', category: starterCategories['template-targets'], ratio: 640 / 329,
    title: { zh: '目标达成对比', en: 'Target attainment' },
    description: { zh: '并排比较实际值和目标值，定位未达标区域。', en: 'Compare actuals against goals and identify gaps.' },
  },
  {
    id: 'template-budget', kind: 'template', category: starterCategories['template-budget'], ratio: 640 / 474,
    title: { zh: '预算构成分析', en: 'Budget breakdown' },
    description: { zh: '拆解费用占比，核对各项金额及预算执行。', en: 'Break down spending and compare it with the budget.' },
  },
  {
    id: 'template-conversion', kind: 'template', category: starterCategories['template-conversion'], ratio: 640 / 389,
    title: { zh: '阶段转化分析', en: 'Stage conversion' },
    description: { zh: '逐步查看参与人数和流失，明确转化率的分母。', en: 'Compare participation, losses and conversion between stages.' },
  },
  {
    id: PROJECT_DELIVERY_TEMPLATE.id, kind: 'template', category: starterCategories[PROJECT_DELIVERY_TEMPLATE.id], ratio: 640 / 416,
    title: { zh: PROJECT_DELIVERY_TEMPLATE.zh, en: PROJECT_DELIVERY_TEMPLATE.en },
    description: { zh: '同屏查看立项、延期、验收、里程碑和预算变动。', en: 'Review new, delayed and accepted projects, milestone progress and budget changes on one screen.' },
  },
  {
    id: 'template-schedule', kind: 'template', category: starterCategories['template-schedule'], ratio: 640 / 474,
    title: { zh: '项目进度跟踪', en: 'Project tracking' },
    description: { zh: '按时间查看阶段安排，核对任务状态和交付物。', en: 'Review the timeline, status and deliverables.' },
  },
  {
    id: 'template-workflow', kind: 'template', category: starterCategories['template-workflow'], ratio: 640 / 474,
    title: { zh: '审批流程说明', en: 'Approval workflow' },
    description: { zh: '画出办理路径和退回分支，说明各环节责任。', en: 'Map the approval path, exceptions and responsibilities.' },
  },
  {
    id: 'template-employee-portrait', kind: 'template', category: starterCategories['template-employee-portrait'], ratio: 640 / 502,
    title: { zh: '员工画像', en: 'Employee profile' },
    description: { zh: '按员工编号浏览资料、季度绩效、任职经历与项目成果。', en: 'Review an employee’s profile, performance, career and work by employee ID.' },
  },
  {
    id: 'template-staffing-overview', kind: 'template', category: starterCategories['template-staffing-overview'], ratio: 640 / 443,
    title: { zh: '组织人员概览', en: 'Workforce overview' },
    description: { zh: '核对在职人数、部门分布、任职阶段和员工花名册。', en: 'Explore headcount, departments, tenure stages and the employee roster.' },
  },
  {
    id: 'template-team-hours', kind: 'template', category: starterCategories['template-team-hours'], ratio: 640 / 500,
    title: { zh: '团队工时周报', en: 'Weekly team hours' },
    description: { zh: '对账实际工时、常规工时、核定加班与待核实记录。', en: 'Reconcile regular hours, approved overtime and records awaiting review.' },
  },
  {
    id: 'template-region-attainment', kind: 'template', category: starterCategories['template-region-attainment'], ratio: 640 / 416,
    title: { zh: '区域经营达成', en: 'Regional target attainment' },
    description: { zh: '对比月度收入目标、实际和区域差额，查看历月趋势。', en: 'Compare monthly targets, actual revenue and regional gaps, then review history.' },
  },
  {
    id: 'demo-sales-review', kind: 'own', category: 'business', sessionId: 'business-session', ratio: 640 / 795,
    title: { zh: '月度销售复盘', en: 'Monthly sales review' },
    description: { zh: '复盘营收、区域贡献、签约趋势和订单明细。', en: 'Review revenue, regional contributions, contract trends, and order details.' },
  },
  {
    id: 'demo-retention', kind: 'own', category: 'people', sessionId: 'people-session', ratio: 640 / 365,
    title: { zh: '人员流动观察', en: 'Workforce movement' },
    description: { zh: '观察入职、离职与人员净增趋势。', en: 'Watch hiring, departures, and net workforce changes.' },
  },
  {
    id: 'demo-customer-delivery', kind: 'own', category: 'project', sessionId: 'project-session', ratio: 640 / 402,
    title: { zh: '客户交付追踪', en: 'Client delivery tracker' },
    description: { zh: '跟踪交付进度、未完成事项与资源安排。', en: 'Track delivery progress, open items, and resource allocation.' },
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
