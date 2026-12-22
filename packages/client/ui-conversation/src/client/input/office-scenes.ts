/** The five first-turn entry points on the Zhixun desktop home. */
export const OFFICE_SCENES = ['创作文档', '研读资料', '分析数据', '制作 PPT', '整理会议'] as const
export type OfficeScene = typeof OFFICE_SCENES[number]

export const OFFICE_SCENE_GUIDANCE = {
  '创作文档': {
    materials: '可上传 Word 草稿，也可直接描述需求。',
    example: '把这份草稿改成全员系统维护通知，写清时间、影响和联系人。',
  },
  '研读资料': {
    materials: '可上传 PDF 或 Word 资料。',
    example: '这份 PDF 里的差旅报销要经过哪些审批？请标出页码。',
  },
  '分析数据': {
    materials: '可上传 Excel 或 CSV 表格。',
    example: '按部门汇总上月费用，找出超预算最多的部门。',
  },
  '制作 PPT': {
    materials: '可上传 Word 提纲、Excel 数据或现有 PPT。',
    example: '把这份月报做成 5 页汇报 PPT，突出进展和下一步。',
  },
  '整理会议': {
    materials: '可上传 Word 或 TXT 会议记录，也可粘贴转写稿。',
    example: '整理会议纪要，列出已定事项、负责人和截止日期。',
  },
} satisfies Record<OfficeScene, { materials: string; example: string }>

export function withOfficeScene(text: string, scene: OfficeScene): string {
  const label = `办公场景：${scene}`
  return text === '' ? label : `${text}\n\n${label}`
}
