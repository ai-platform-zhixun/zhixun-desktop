import { validateDraftExample } from '../shared/draftExamples'
import { namedDraftRelation } from '../shared/draftRelations'
import { contextualExamplePlans, inferDraftPlanId, requiresCustomTravelExample, type DraftPlanId } from '../shared/draftPlans'
import { findDraftExampleScene, sceneDraftExample } from '../shared/draftSceneExamples'
import { travelDraftExample, travelExampleMatchesGoal } from '../shared/draftTravelExample'
import type { DraftExample, WorkbenchDoc } from '../shared/types'
import type { CatalogComponent } from './session-workbench'

/** Persist the example with the version while leaving the business binding pending. */
export function prepareDraftExamples(doc: WorkbenchDoc, catalog: readonly CatalogComponent[],
  { brief, hasSubject, hasModelExamples, requiredRelations, pageId, layoutOnly, preset }: { brief: string; hasSubject: boolean; hasModelExamples: boolean; layoutOnly?: boolean; preset?: DraftPlanId;
    requiredRelations?: ReadonlySet<string>; pageId?: string }): WorkbenchDoc {
  const definitions = new Map(catalog.map(component => [component.id, component]))
  const lang = /[\p{Script=Han}]/u.test(brief || doc.name) ? 'zh' : 'en'
  return { ...doc, pages: doc.pages.map(page => {
    if (pageId !== undefined && page.id !== pageId) return page
    const context = [brief, doc.name, page.name, ...page.blocks.map(block => block.title ?? '')].join('\n')
    const plan = preset ?? inferDraftPlanId(context)
    const countOnly = plan === 'travel-count'
    const travel = plan === 'travel' || countOnly
    const customTravel = travel && requiresCustomTravelExample(context)
    const scene = findDraftExampleScene(doc, page)
    const contextual = preset !== undefined || contextualExamplePlans.has(plan) || scene.id === 'attrition' || Boolean(doc.templateId)
    const requiresExample = customTravel || !travel && (hasModelExamples || hasSubject && !contextual)
    const blocks = page.blocks.map((block, index) => {
      const component = definitions.get(block.componentId)
      if (!component || block.draftExample === null) return block
      const named = validateDraftExample(namedDraftRelation(brief, component.id), component.fields, component.id)
      if (named) return { ...block, draftExample: named }
      const existing = validateDraftExample(block.draftExample, component.fields, component.id)
      if (existing && (!travel || customTravel || travelExampleMatchesGoal(existing, block.title ?? '', countOnly))) return block
      if (layoutOnly && !existing && (component.kind === 'chart' || component.kind === 'process' ||
        component.id === 'ui.table' || component.fields.some(field => field.required))) {
        return { ...block, previewSample: 'component' as const }
      }
      if (requiresExample || requiredRelations?.has(component.id)) return { ...block, draftExample: null }
      if (!contextual) return block
      const sample: DraftExample | undefined = component.id === 'widget.employee-basic' && plan === 'employee-basic' ? {
        rows: [lang === 'zh'
          ? { name: '示例员工', title: '数据分析师', department: '运营部', details: '学历:本科|司龄:3年|职级:P5|工作地:杭州' }
          : { name: 'Sample employee', title: 'Data analyst', department: 'Operations', details: 'Education:Bachelor’s|Tenure:3 years|Level:P5|Location:Hangzhou' }],
        mapping: { label: 'name', category: 'title', group: 'department', detail: 'details' },
      } : travel ? travelDraftExample(block, lang, countOnly) : sceneDraftExample(block, component, scene, lang, index)
      if (!sample) return preset ? { ...block, previewSample: 'component' as const } : block
      const mapping = Object.fromEntries(component.fields.flatMap(field => {
        const column = sample.mapping[field.key]
        return column === undefined ? [] : [[field.key, column]]
      }))
      const draftExample = validateDraftExample({ rows: sample.rows, mapping }, component.fields, component.id)
      return draftExample ? { ...block, draftExample } : preset ? { ...block, previewSample: 'component' as const } : block
    })
    return { ...page, blocks }
  }) }
}
