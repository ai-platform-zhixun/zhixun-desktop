import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkOfficeEntry, officeFile, officeNames, type OfficeEntry } from '../src/office-inventory.ts'

/** Assemble only the four packaged assets. Uploaded names never determine output paths. */
export function prepareOfficeInventory(root: string, manifest?: string): OfficeEntry[] | undefined {
  const manager = join(root, 'node_modules', '@michengai', 'dsh-skills-manager', 'package.json')
  const baseline = existsSync(manager) && JSON.parse(readFileSync(manager, 'utf8')).zhixunOfficeBaseline === 1
  const selected = manifest ? JSON.parse(readFileSync(manifest, 'utf8')).skills as (OfficeEntry & { content: string })[] | undefined : undefined
  if (selected === undefined && !baseline) return undefined
  if (!baseline) throw new Error('desktop: build the Office baseline skills manager before packaging managed Skills')
  if (selected !== undefined && (!Array.isArray(selected) || selected.length !== officeNames.length)) throw new Error('desktop: incomplete Office selection')
  return officeNames.map(name => {
    const file = officeFile(root, name)
    if (!selected) {
      const bytes = readFileSync(file)
      return checkOfficeEntry({ name, version: '0.1.0', sha256: createHash('sha256').update(bytes).digest('hex') }, bytes)
    }
    const item = selected.find(row => row.name === name)
    if (!item || typeof item.content !== 'string') throw new Error('desktop: missing Office selection ' + name)
    const bytes = Buffer.from(item.content, 'base64')
    const entry = checkOfficeEntry(item, bytes)
    writeFileSync(file, bytes)
    return entry
  })
}
