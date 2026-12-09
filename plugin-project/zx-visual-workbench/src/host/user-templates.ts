import { randomUUID } from 'node:crypto'
import type { WorkbenchDoc, WorkbenchTemplateKind } from '../shared/types'
import { checkDocumentSize } from './session-artifacts'
import { readJson, writeJson, type StorageRoot } from './storage'

interface TemplateSummary {
  id: string
  name: string
  description: string
  kind: WorkbenchTemplateKind
}

interface UserTemplate {
  meta: TemplateSummary
  doc: WorkbenchDoc
}

function templateFile(id: string): string | undefined {
  return /^custom-[0-9a-f-]{36}$/u.test(id) ? `templates/${id}.json` : undefined
}

export async function saveUserTemplate(storage: StorageRoot, sourceDoc: WorkbenchDoc, name: string, kind: WorkbenchTemplateKind, limit: number): Promise<TemplateSummary> {
  checkDocumentSize(sourceDoc, limit)
  const id = `custom-${randomUUID()}`
  const description = kind === 'group' ? '自定义组件组' : '自定义工作台'
  const doc: WorkbenchDoc = {
    id, name, description, templateId: id, version: sourceDoc.version, theme: sourceDoc.theme,
    updatedAt: new Date().toISOString(), dependencies: sourceDoc.dependencies, interactions: sourceDoc.interactions,
    pages: sourceDoc.pages.map(page => ({ ...page,
      filters: page.filters.map(({ id: filterId, label, field }) => ({ id: filterId, label, field, options: [] })),
      blocks: page.blocks.map(block => ({ ...block, binding: { ...block.binding,
        transforms: block.binding.transforms.filter(step => step.op !== 'filter' && step.op !== 'fill'),
      } })),
    })),
    dataSources: sourceDoc.dataSources.map((source, index) => ({
      id: source.id, name: `数据源 ${index + 1}`, kind: 'inline', rows: [],
      fields: [...new Set([...(source.fields ?? []), ...source.rows.flatMap(row => Object.keys(row))])],
    })),
  }
  const meta = { id, name, description, kind }
  await writeJson(storage, `templates/${id}.json`, { meta, doc })
  return meta
}

export async function listUserTemplates(storage: StorageRoot): Promise<TemplateSummary[]> {
  const templates = await Promise.all((await storage.list('templates')).map(file =>
    /^custom-[0-9a-f-]{36}\.json$/u.test(file) ? readJson<UserTemplate>(storage, `templates/${file}`) : undefined))
  return templates.filter((entry): entry is UserTemplate => entry !== undefined)
    .sort((left, right) => right.doc.updatedAt.localeCompare(left.doc.updatedAt)).map(entry => entry.meta)
}

export async function readUserTemplate(storage: StorageRoot, id: string): Promise<WorkbenchDoc | undefined> {
  const path = templateFile(id)
  return path === undefined ? undefined : (await readJson<UserTemplate>(storage, path))?.doc
}
