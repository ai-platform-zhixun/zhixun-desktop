/** The gallery separates reusable pages from insertable groups. */
export const GALLERY_TEMPLATE_CATEGORIES = ['overview', 'compare', 'mix', 'delivery', 'personal'] as const
export type GalleryTemplateCategory = typeof GALLERY_TEMPLATE_CATEGORIES[number]

export const starterCategories = {
  'template-monthly': 'overview',
  'template-weekly': 'overview',
  'template-trend': 'compare',
  'template-targets': 'compare',
  'template-budget': 'mix',
  'template-conversion': 'mix',
  'template-schedule': 'delivery',
  'template-workflow': 'delivery',
} as const satisfies Record<string, GalleryTemplateCategory>

export function galleryTemplateCategory(id: string): GalleryTemplateCategory | undefined {
  if (id.startsWith('custom-')) return 'personal'
  return Object.hasOwn(starterCategories, id) ? starterCategories[id as keyof typeof starterCategories] : undefined
}
