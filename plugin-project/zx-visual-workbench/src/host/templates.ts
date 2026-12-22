/**
 * Bundled workbench templates ship as JSON
 * documents under `dist/assets/templates` and seed the project store on first
 * load so every user can open and run them.
 */

import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import type { WorkbenchDoc, WorkbenchTemplateKind } from '../shared/types'
import { createDatasetTemplates } from '../shared/datasetTemplates'
import { PROJECT_DELIVERY_TEMPLATE } from '../shared/galleryTemplates'

import employee from './business-layouts/employee-profile.json'
import personal from './business-layouts/employee-personal-profile.json'
import organization from './business-layouts/organization-personnel-structure.json'
import composition from './business-layouts/composition-analysis.json'

// Explicit data tools use private layouts. They are never catalog entries or seeded projects.
export const employeeLayout = employee as unknown as WorkbenchDoc
export const businessLayouts = [personal, organization, composition] as unknown as WorkbenchDoc[]

export const BUSINESS_TEMPLATES = {
  personal: 'template-employee-personal-profile',
  organization: 'template-organization-personnel-structure',
  composition: 'template-composition-analysis',
} as const

export function bundledTemplateKind(id: string): WorkbenchTemplateKind {
  return id === BUSINESS_TEMPLATES.composition ? 'group' : 'workbench'
}

let cache: WorkbenchDoc[] | undefined

export function templatesDir(): string {
  return fileURLToPath(new URL('./assets/templates/', import.meta.url))
}

export function bundledTemplates(): WorkbenchDoc[] {
  return cache ?? []
}

export function templateForDraftRequest(request: string): WorkbenchDoc | undefined {
  const brief = request.trim().replace(/[。.!！]$/u, '')
  const { id, zh, en } = PROJECT_DELIVERY_TEMPLATE
  if ([zh, '生成' + zh, '生成一份' + zh, 'Create ' + en].includes(brief)) {
    return bundledTemplates().find(template => template.id === id)
  }
}

/** Loads template documents from disk once; called during host activation. */
export async function loadBundledTemplates(): Promise<WorkbenchDoc[]> {
  if (cache !== undefined) return cache
  const docs = createDatasetTemplates()
  try {
    const dir = templatesDir()
    for (const file of await readdir(dir)) {
      if (!file.endsWith('.json')) continue
      try {
        const parsed: unknown = JSON.parse(await readFile(join(dir, file), 'utf8'))
        if (typeof parsed === 'object' && parsed !== null && 'id' in parsed && 'pages' in parsed) {
          docs.push(parsed as WorkbenchDoc)
        }
      } catch {
        // Skip malformed template files; the store still accepts user projects.
      }
    }
  } catch {
    // Templates directory may be absent in stripped-down builds.
  }
  cache = docs
  return docs
}
