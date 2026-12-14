import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from 'js-yaml'
import { basicOfficeOverlay } from '../scripts/basic-office-overlay.mjs'

const example = [
  '- id: llm-pi-ai',
  '  config:',
  '    providers:',
  '      legacy:',
  '        apiKeyEnv: DEV_KEY',
  '      dce-litellm:',
  '        apiKeyEnv: DCE_LITELLM_API_KEY',
  '        baseURL: https://models.example.test/v1',
  '        models:',
  '          - id: team-default',
  '          - id: team-fast',
  '- id: agent-default-model',
  '  config:',
  '    provider: legacy',
  '    model: local-legacy',
  '    managedPreferenceFile: selected-model.json',
].join('\n')

test('the basic edition uses the employee gateway and its first approved model', () => {
  const [gateway, defaults] = load(basicOfficeOverlay(example))
  assert.deepEqual(Object.keys(gateway.config.providers), ['dce-litellm'])
  assert.deepEqual(defaults.config, {
    provider: 'dce-litellm', model: 'team-default', managedProviders: ['dce-litellm'],
    managedPreferenceFile: 'selected-model.json',
  })
})

test('a configured employee gateway can change the approved default safely', () => {
  const [gateway, defaults] = load(basicOfficeOverlay(example, { baseURL: 'https://other.example.test/v1/', model: 'team-fast' }))
  assert.equal(defaults.config.model, 'team-fast')
  assert.equal(gateway.config.providers['dce-litellm'].baseURL, 'https://other.example.test/v1')
  assert.throws(() => basicOfficeOverlay(example, { model: 'unknown' }), /offered by the employee gateway/u)
  assert.throws(() => basicOfficeOverlay(example, { baseURL: 'https://user:pw@other.example.test/v1' }), /without credentials/u)
})
