/** The gallery separates reusable pages from insertable groups. */
export const GALLERY_TEMPLATE_CATEGORIES = ['overview', 'compare', 'mix', 'delivery', 'workforce', 'personal'] as const
export type GalleryTemplateCategory = typeof GALLERY_TEMPLATE_CATEGORIES[number]
export const PROJECT_DELIVERY_TEMPLATE = { id: 'template-project-delivery', zh: '项目交付总览', en: 'Project delivery overview' } as const

export const starterCategories = {
  'template-monthly': 'overview',
  'template-weekly': 'overview',
  'template-trend': 'compare',
  'template-targets': 'compare',
  'template-budget': 'mix',
  'template-conversion': 'mix',
  'template-schedule': 'delivery',
  [PROJECT_DELIVERY_TEMPLATE.id]: 'delivery',
  'template-workflow': 'delivery',
  'template-employee-portrait': 'workforce',
  'template-staffing-overview': 'workforce',
  'template-team-hours': 'workforce',
  'template-region-attainment': 'overview',
} as const satisfies Record<string, GalleryTemplateCategory>

export function galleryTemplateCategory(id: string): GalleryTemplateCategory | undefined {
  if (id.startsWith('custom-')) return 'personal'
  return Object.hasOwn(starterCategories, id) ? starterCategories[id as keyof typeof starterCategories] : undefined
}
