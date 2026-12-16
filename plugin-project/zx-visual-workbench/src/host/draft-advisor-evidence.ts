import { areaPrompt, designRects, pendingDesignAreas, type DesignArea, type DesignFlow } from '../shared/designFlow'
import { businessCandidates } from '../shared/draftBusinessCandidates'
import { componentSizeLimits } from '../shared/canvasGeometry'
import { indexDraftExampleRows } from '../shared/draftExamples'
import { isRecord } from '../shared/schema'
import type { Page } from '../shared/types'
import type { CatalogComponent } from './session-workbench'

export const DRAFT_ADVISOR_TOOL = 'visual_workbench_advise'

export function draftAdvisorEvidence(page: Page, query: string, registry: readonly CatalogComponent[]) {
  const design = page.draftContext?.design
  if (!design?.areas.length) return undefined
  const area = design.areas.find(item => query.startsWith(areaPrompt(item)))
    ?? design.areas.find(item => query.includes(item.title))
  return { ...areaEvidence(design, area, query, registry), samples: sampleEvidence(design) }
}

export function draftBatchEvidence(design: DesignFlow, registry: readonly CatalogComponent[], repairAreaId?: string) {
  return {
    areas: pendingDesignAreas(design).filter(area => !repairAreaId || area.id === repairAreaId)
      .map(area => areaEvidence(design, area, area.suggestion, registry)),
    samples: sampleEvidence(design),
  }
}

function areaEvidence(design: DesignFlow, area: DesignArea | undefined, query: string, registry: readonly CatalogComponent[]) {
  const box = area && designRects(design).rects.find(rect => rect.id === area.id)
  const queryText = [area?.intent, area?.title, query].filter(Boolean).join('；')
  const choices = businessCandidates({ query: queryText }, registry, false)
  const fitting = (entries: typeof choices) => entries.filter(({ componentId, props }) => {
    if (!box) return true
    const { minWidth, minHeight } = componentSizeLimits(componentId, props)
    return minWidth <= box.width && (!design.layoutId || minHeight <= box.height)
  })
  const ranked = fitting(choices)
  const candidates = ranked.length ? ranked : fitting(businessCandidates({ role: area?.role }, registry, false))
  return {
    ...(area && { area: { id: area.id, title: area.title, intent: area.intent, width: box?.width, height: box?.height } }),
    candidates: candidates.slice(0, 4).map(({ componentId, variant, name, fields, guidance, props }) => {
      const { minWidth, minHeight } = componentSizeLimits(componentId, props)
      return { componentId, variant, name, question: guidance.question.zh, conditions: guidance.conditions.zh, limits: guidance.limits.zh,
        required: fields.filter(field => !guidance.usage?.hiddenFields?.includes(field.key) &&
          (field.required || guidance.usage?.requiredForVariant?.includes(field.key))).map(({ key, role }) => ({ key, role })),
        minWidth, minHeight }
    }),
  }
}

function sampleEvidence(design: DesignFlow) {
  return [...indexDraftExampleRows(design.samples)].map(([id, rows]) => ({ id, rows: rows.length,
    scope: design.samples.filter(isRecord).find(sample => sample.id === id)?.scope,
    fields: [...new Set(rows.flatMap(Object.keys))].slice(0, 12).map(name => {
      const values = rows.map(row => row[name]).filter(value => value !== null && value !== undefined && value !== '')
      const types = [...new Set(values.map(value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:$|T)/u.test(value)
        ? 'date' : typeof value))]
      const numbers = values.filter(value => typeof value === 'number')
      return { name, types, distinct: new Set(values).size, missing: rows.length - values.length,
        ...(numbers.length && { min: Math.min(...numbers), max: Math.max(...numbers) }) }
    }) }))
}
