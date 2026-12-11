import { validateDraftExample } from '../shared/draftExamples'
import { namedDraftRelation } from '../shared/draftRelations'
import { contextualExamplePlans, inferDraftPlanId, requiresCustomTravelExample } from '../shared/draftPlans'
import { findDraftExampleScene, sceneDraftExample } from '../shared/draftSceneExamples'
import { travelDraftExample, travelExampleMatchesGoal } from '../shared/draftTravelExample'
import type { WorkbenchDoc } from '../shared/types'
import type { CatalogComponent } from './session-workbench'

/** Persist the example with the version while leaving the business binding pending. */
export function prepareDraftExamples(doc: WorkbenchDoc, catalog: readonly CatalogComponent[],
  { brief, hasSubject, hasModelExamples, requiredRelations }: { brief: string; hasSubject: boolean; hasModelExamples: boolean;
    requiredRelations?: ReadonlySet<string> }): WorkbenchDoc {
  const definitions = new Map(catalog.map(component => [component.id, component]))
  const lang = /[\p{Script=Han}]/u.test(brief || doc.name) ? 'zh' : 'en'
  return { ...doc, pages: doc.pages.map(page => {
    const context = [brief, doc.name, page.name, ...page.blocks.map(block => block.title ?? '')].join('\n')
    const plan = inferDraftPlanId(context)
    const countOnly = plan === 'travel-count'
    const travel = plan === 'travel' || countOnly
    const customTravel = travel && requiresCustomTravelExample(context)
    const scene = findDraftExampleScene(doc, page)
    const contextual = contextualExamplePlans.has(plan) || scene.id === 'attrition' || Boolean(doc.templateId)
    const requiresExample = customTravel || !travel && (hasModelExamples || hasSubject && !contextual)
    const blocks = page.blocks.map((block, index) => {
      const component = definitions.get(block.componentId)
      if (!component || block.draftExample === null) return block
      const named = validateDraftExample(namedDraftRelation(brief, component.id), component.fields, component.id)
      if (named) return { ...block, draftExample: named }
      const existing = validateDraftExample(block.draftExample, component.fields, component.id)
      if (existing && (!travel || customTravel || travelExampleMatchesGoal(existing, block.title ?? '', countOnly))) return block
      if (requiresExample || requiredRelations?.has(component.id)) return { ...block, draftExample: null }
      if (!contextual) return block
      const sample = travel ? travelDraftExample(block, lang, countOnly) : sceneDraftExample(block, component, scene, lang, index)
      if (!sample) return block
      const mapping = Object.fromEntries(component.fields.flatMap(field => {
        const column = sample.mapping[field.key]
        return column === undefined ? [] : [[field.key, column]]
      }))
      const draftExample = validateDraftExample({ rows: sample.rows, mapping }, component.fields, component.id)
      return draftExample ? { ...block, draftExample } : block
    })
    return { ...page, blocks }
  }) }
}
