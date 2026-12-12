import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkOfficeEntry, officeFile, officeNames, type OfficeEntry } from '../src/office-inventory.ts'

function managed(root: string) {
  const manager = join(root, 'node_modules', '@michengai', 'dsh-skills-manager', 'package.json')
  return existsSync(manager) && JSON.parse(readFileSync(manager, 'utf8')).zhixunOfficeBaseline === 1
}

/** Do not copy sample instructions to a managed runtime. Tool assets stay in place. */
export function officeAssetFilter(root: string) {
  const excluded = new Set(managed(root) ? officeNames.map(name => officeFile(root, name)) : [])
  return (file: string) => !excluded.has(file)
}

/** Fully validate an explicit selection before writing into the staging runtime. */
export function prepareOfficeInventory(root: string, manifest?: string): OfficeEntry[] | undefined {
  const selected = manifest ? JSON.parse(readFileSync(manifest, 'utf8')).skills as (OfficeEntry & { content: string })[] | undefined : undefined
  if (!managed(root)) {
    if (selected === undefined) return undefined
    throw new Error('desktop: build the Office baseline skills manager before packaging managed Skills')
  }
  const rows = selected === undefined ? [] : selected
  if (!Array.isArray(rows) || rows.length > officeNames.length || new Set(rows.map(row => row.name)).size !== rows.length) {
    throw new Error('desktop: invalid Office selection')
  }
  const checked = rows.map(item => {
    if (typeof item.content !== 'string') throw new Error('desktop: missing Office content')
    const bytes = Buffer.from(item.content, 'base64')
    const entry = checkOfficeEntry(item, bytes)
    return { entry, bytes }
  })
  for (const { entry, bytes } of checked) writeFileSync(officeFile(root, entry.name), bytes)
  return checked.map(item => item.entry).sort((a, b) => a.name.localeCompare(b.name))
}
