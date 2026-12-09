import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const root = new URL('../skills/visual-workbench-session/', import.meta.url)

test('the shipped Session Skill has a usable multi-component recipe', async () => {
  const paths = await Promise.allSettled([
    readFile(new URL('SKILL.md', root), 'utf8'),
    readFile(new URL('templates/department-overview.json', root), 'utf8'),
  ])
  assert.ok(paths.every(path => path.status === 'fulfilled'), 'missing bundled Session authoring recipe')
  const [skill, template] = paths.map(path => path.value)
  assert.match(skill, /`visual_workbench_catalog`/u)
  assert.match(skill, /`visual_workbench`/u)
  const input = JSON.parse(template)
  assert.equal(input.kind, 'group')
  assert.deepEqual(input.charts.map(chart => chart.componentId), ['dsh-context.donut', 'ui.detail-list'])
  assert.equal(input.charts[0].mapping.category, input.charts[1].mapping.label)
  assert.ok(input.source.rows.every(row => Number.isFinite(row.people)))
})
