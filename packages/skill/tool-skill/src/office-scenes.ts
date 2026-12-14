import type { UserMessage } from '@deepseek-ai/dsh-session'

const groups = new Map<string, readonly string[]>([
  ['办公场景：创作文档', ['office', 'office-docx', 'team-communication', 'weekly-review', 'policy-process-draft']],
  ['办公场景：研读资料', ['office', 'material-check', 'evidence-evaluation']],
  ['办公场景：分析数据', ['office', 'office-xlsx', 'table-clean-merge', 'table-reconciliation', 'data-summary-charts']],
  ['办公场景：制作 PPT', ['office', 'executive-brief', 'office-pptx', 'document-delivery-check']],
  ['办公场景：整理会议', ['office', 'meeting-notes', 'work-plan-milestones', 'office-docx']],
])

/** Consume the last line of a direct desktop submission. Attachment bodies and quoted lines do not select scenes. */
export function officeSceneSkillNames(messages: readonly UserMessage[]): ReadonlySet<string> {
  const names = new Set<string>()
  for (const message of messages) {
    if (message.source.kind !== 'user') continue
    for (const block of message.content) {
      if (block.type !== 'text') continue
      const lastLine = block.text.trimEnd().split('\n').at(-1)?.trimEnd() ?? ''
      for (const name of groups.get(lastLine) ?? []) names.add(name)
    }
  }
  return names
}
