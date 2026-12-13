import { areaPrompt, designRects } from '../shared/designFlow'
import { businessCandidates } from '../shared/draftBusinessCandidates'
import { componentSizeLimits } from '../shared/canvasGeometry'
import { indexDraftExampleRows } from '../shared/draftExamples'
import type { Page } from '../shared/types'
import type { CatalogComponent } from './session-workbench'

export const DRAFT_ADVISOR_TOOL = 'visual_workbench_advise'

export function draftAdvisorEvidence(page: Page, query: string, registry: readonly CatalogComponent[]) {
  const design = page.draftContext?.design
  if (!design?.areas.length) return undefined
  const area = design.areas.find(item => query.startsWith(areaPrompt(item)))
    ?? design.areas.find(item => query.includes(item.title))
  const box = area && designRects(design).rects.find(rect => rect.id === area.id)
  const choices = businessCandidates({ query: [area?.intent, query].filter(Boolean).join('；') }, registry, false)
  const samples = [...indexDraftExampleRows(design.samples)].map(([id, rows]) => ({ id, rows: rows.length,
    fields: [...new Set(rows.flatMap(Object.keys))].slice(0, 12).map(name => {
      const values = rows.map(row => row[name]).filter(value => value !== null && value !== undefined && value !== '')
      const types = [...new Set(values.map(value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:$|T)/u.test(value)
        ? 'date' : typeof value))]
      const numbers = values.filter(value => typeof value === 'number')
      return { name, types, distinct: new Set(values).size, missing: rows.length - values.length,
        ...(numbers.length && { min: Math.min(...numbers), max: Math.max(...numbers) }) }
    }) }))
  return {
    ...(area && { area: { id: area.id, title: area.title, intent: area.intent, width: box?.width, height: box?.height } }),
    samples,
    candidates: choices.filter(({ componentId }) => {
      if (!box) return true
      const { minWidth, minHeight } = componentSizeLimits(componentId)
      return minWidth <= box.width && (!design.layoutId || minHeight <= box.height)
    })
      .slice(0, 4).map(({ componentId, variant, name, fields, guidance }) => ({
      componentId, variant, name, question: guidance.question.zh, conditions: guidance.conditions.zh, limits: guidance.limits.zh,
      required: fields.filter(field => !guidance.usage?.hiddenFields?.includes(field.key) &&
        (field.required || guidance.usage?.requiredForVariant?.includes(field.key))).map(({ key, role }) => ({ key, role })),
      minColumns: guidance.geometry.minColumns, minRows: guidance.geometry.minRows,
    })),
  }
}
