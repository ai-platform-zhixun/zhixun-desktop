/** The five first-turn entry points on the Zhixun desktop home. */
export const OFFICE_SCENES = ['创作文档', '研读资料', '分析数据', '制作 PPT', '整理会议'] as const
export type OfficeScene = typeof OFFICE_SCENES[number]

export function withOfficeScene(text: string, scene: OfficeScene): string {
  const label = `办公场景：${scene}`
  return text === '' ? label : `${text}\n\n${label}`
}
