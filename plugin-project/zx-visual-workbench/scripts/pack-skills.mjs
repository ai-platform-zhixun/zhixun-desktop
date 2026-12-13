/**
 * Skill packaging: archives the bundled Visual Skills from `skills/` into a
 * distributable tgz under `release/`, for copying into a DSH skills directory
 * (`$DSH_HOME/skills`) or importing through the skill administration workflow.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const pluginRoot = resolve(import.meta.dirname, '..')
const { values } = parseArgs({ options: { out: { type: 'string' } } })
const skillsDir = join(pluginRoot, 'skills')
const release = values.out === undefined ? join(pluginRoot, 'release') : resolve(values.out)
const manifest = JSON.parse(await import('node:fs').then(fs => fs.promises.readFile(join(pluginRoot, 'package.json'), 'utf8')))
const expected = ['visual-chart-builder', 'visual-ui-builder', 'visual-widget-builder', 'visual-workbench-builder', 'visual-workbench-session', 'visual-workbench-draft', 'visual-workbench-layout', 'visual-workbench-canvas', 'visual-workbench-acceptance']

const found = readdirSync(skillsDir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)
for (const name of expected) {
  if (!found.includes(name)) throw new Error(`missing skill directory: ${name}`)
  for (const required of ['SKILL.md', 'references', 'templates']) {
    if (!existsSync(join(skillsDir, name, required))) throw new Error(`skill ${name} is missing ${required}`)
  }
}

mkdirSync(release, { recursive: true })
const archive = join(release, `zx-visual-workbench-skills-${manifest.version}.tgz`)
rmSync(archive, { force: true })
execFileSync('tar.exe', ['-czf', archive, '-C', pluginRoot, 'skills'], { windowsHide: true })

const listing = execFileSync('tar.exe', ['-tzf', archive], { windowsHide: true }).toString()
const files = listing.trim().split('\n').filter(Boolean)
for (const name of expected) {
  if (!files.some(file => file.replaceAll('\\', '/').includes(`skills/${name}/SKILL.md`))) throw new Error(`archive is missing ${name}/SKILL.md`)
}
console.log(`packed ${archive} (${String(files.length)} entries)`)
