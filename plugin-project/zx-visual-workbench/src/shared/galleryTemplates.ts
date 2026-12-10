/** Templates offered by the Workbench home catalog. */
export const GALLERY_TEMPLATE_CATEGORIES = ['people', 'project', 'reporting'] as const

export type GalleryTemplateCategory = typeof GALLERY_TEMPLATE_CATEGORIES[number]

const categoryById: Readonly<Record<string, GalleryTemplateCategory>> = {
  'template-organization-personnel-structure': 'people',
  'template-employee-personal-profile': 'people',
  'template-rd-project': 'project',
  'template-meeting': 'reporting',
}

export function galleryTemplateCategory(id: string): GalleryTemplateCategory | undefined {
  return Object.hasOwn(categoryById, id) ? categoryById[id] : undefined
}
