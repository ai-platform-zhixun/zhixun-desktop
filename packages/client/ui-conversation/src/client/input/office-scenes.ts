/** The five first-turn entry points on the Zhixun desktop home. */
export const OFFICE_SCENES = ['创作文档', '研读资料', '分析数据', '制作 PPT', '整理会议'] as const
export type OfficeScene = typeof OFFICE_SCENES[number]

export const OFFICE_SCENE_PLACEHOLDERS: Readonly<Record<OfficeScene, string>> = {
  '创作文档': '可上传 Word 草稿，也可直接描述需求。\n例如，帮我把这份草稿写成一份全员系统维护通知。',
  '研读资料': '可上传 PDF 或 Word 资料。\n例如，这份 PDF 里的差旅报销要经过哪些审批？请标出页码。',
  '分析数据': '可上传 Excel 或 CSV 表格。\n例如，按部门汇总上月费用，找出超预算最多的部门。',
  '制作 PPT': '可上传 Word 提纲、Excel 数据或现有 PPT。\n例如，把这份月报做成 5 页汇报 PPT，突出进展和下一步。',
  '整理会议': '可上传会议记录，也可粘贴转写稿。\n例如，整理会议纪要，列出已定事项、负责人和截止日期。',
}

export function withOfficeScene(text: string, scene: OfficeScene): string {
  const label = `办公场景：${scene}`
  return text === '' ? label : `${text}\n\n${label}`
}
