import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const officeNames = ['office', 'office-docx', 'office-pptx', 'office-xlsx'] as const
export interface OfficeEntry { name: string; version: string; sha256: string }

export function officeFile(root: string, name: string): string {
  if (!officeNames.some(key => key === name)) throw new Error('desktop: unrecognized Office Skill')
  return join(root, 'node_modules', '@deepseek-ai', 'dsh-skill-office', 'assets', name, 'SKILL.md')
}

export function checkOfficeEntry(entry: OfficeEntry, bytes: Buffer): OfficeEntry {
  const { name, version, sha256 } = entry
  if (!officeNames.some(key => key === name) || typeof version !== 'string' || !/^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/u.test(version)
    || createHash('sha256').update(bytes).digest('hex') !== sha256 || !bytes.length || bytes.length > 2 * 1024 * 1024) {
    throw new Error('desktop: invalid packaged Office Skill or content digest')
  }
  return { name, version, sha256 }
}

/** Rehash the same read-only documents consumed by the Office provider. */
export function readOfficeInventory(root: string): OfficeEntry[] | undefined {
  const rows = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).zhixunOfficeSkills as OfficeEntry[] | undefined
  if (rows === undefined) return undefined
  if (!Array.isArray(rows) || rows.length > officeNames.length || new Set(rows.map(row => row.name)).size !== rows.length) {
    throw new Error('desktop: invalid Office inventory')
  }
  for (const name of officeNames) {
    if (!rows.some(item => item.name === name) && existsSync(officeFile(root, name))) throw new Error('desktop: undeclared Office Skill ' + name)
  }
  return rows.map(entry => checkOfficeEntry(entry, readFileSync(officeFile(root, entry.name))))
}
