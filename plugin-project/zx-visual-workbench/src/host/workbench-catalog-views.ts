import { getDraftComponentGuidance, type DraftComponentChoice } from '../shared/draftComponentGuidance'
import { schemaMerge } from '../shared/schema'
import type { ComponentUsage } from '../shared/componentUsage'
import type { CatalogComponent } from './session-workbench'

export interface CatalogSelection {
  componentId: string
  variant?: string
}

function activeFields<T extends { key: string; required: boolean }>(fields: readonly T[], usage?: ComponentUsage): T[] {
  return fields.filter(field => !usage?.hiddenFields?.includes(field.key)).map(field =>
    !field.required && usage?.requiredForVariant?.includes(field.key) ? { ...field, required: true } : field)
}

export function summarizeCatalogChoice(choice: DraftComponentChoice): Record<string, unknown> {
  return {
    componentId: choice.componentId,
    ...(choice.variant !== undefined && { variant: choice.variant }),
    ...(choice.name && { name: choice.name }),
    question: choice.guidance.question,
    requiredRoles: [...new Set(activeFields(choice.fields, choice.guidance.usage).filter(field => field.required).map(field => field.role))],
  }
}

export function readCatalogSelection(catalog: readonly CatalogComponent[], selection: readonly CatalogSelection[],
  view: 'compare' | 'configuration') {
  const byId = new Map(catalog.map(entry => [entry.id, entry]))
  const unique = new Map(selection.map(item => [JSON.stringify([item.componentId, item.variant]), item]))
  const components: Record<string, unknown>[] = []
  const unavailable: CatalogSelection[] = []
  for (const item of unique.values()) {
    const component = byId.get(item.componentId)
    const variant = component?.draftVariants?.find(entry => entry.id === item.variant)
    if (!component || (item.variant !== undefined && !variant)) {
      unavailable.push(item)
      continue
    }
    const guidance = variant?.guidance ?? component.draftGuidance ?? getDraftComponentGuidance(component.id)
    const name = variant?.name ?? component.name
    if (view === 'compare') {
      components.push({ ...item, name, question: guidance.question, conditions: guidance.conditions, limits: guidance.limits,
        alternatives: guidance.alternatives, example: guidance.example })
      continue
    }
    const fields = activeFields(component.fields, guidance.usage)
    const sampleReferences = component.sampleReferences?.filter(sample => sample.variant === item.variant)
      .map(({ title, difference }) => ({ title, difference }))
    components.push({ ...item, name, description: component.description, fields,
      suggestedMapping: Object.fromEntries(fields.flatMap(field => Object.hasOwn(component.suggestedMapping, field.key)
        ? [[field.key, component.suggestedMapping[field.key]]] : [])),
      ...(component.propsSchema && { propsSchema: component.propsSchema, props: schemaMerge(component.propsSchema, variant?.props) }),
      ...(component.styleSchema && { styleSchema: component.styleSchema }),
      geometry: guidance.geometry, events: component.events,
      ...(sampleReferences?.length && { sampleReferences }),
      ...(guidance.usage && { bindingNote: guidance.usage.bindingNote, ...(guidance.usage.operation && { operation: guidance.usage.operation }) }),
    })
  }
  return { total: components.length, components, ...(unavailable.length > 0 && { unavailable }) }
}
