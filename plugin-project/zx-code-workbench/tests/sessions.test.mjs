import assert from 'node:assert/strict'
import { realpath } from 'node:fs/promises'
import test from 'node:test'
import { AgentModel, modelSelectionProjectionDefinition } from '@deepseek-ai/dsh-agent'
import { resolveSessionModel } from '../src/host/sessions.ts'

function hostFixture(root) {
  const sessionIds = ['code-session']
  const route = { provider: 'fixture-provider', model: 'model-a' }
  const agent = {
    id: sessionIds[0],
    session: { header: { cwd: root } },
    model: { current: () => route },
  }
  const archivedSessionIds = []
  let resolutions = 0
  return {
    agent, route, archivedSessionIds, resolutions: () => resolutions,
    binding: { sessionId: agent.id, workspaceId: 'code-workspace', canonicalRoot: root },
    host: {
      workspaceRegistry: {
        get: id => id === 'code-workspace' ? { path: root, sessionIds } : undefined,
        archivedSessionIds,
      },
      sessionController: {
        resolveAgent: async () => {
          resolutions++
          return { agent }
        },
      },
    },
  }
}

test('inherits a new host selection each turn while preserving the prior route snapshot', async () => {
  const fixture = hostFixture(await realpath(process.cwd()))
  const first = await resolveSessionModel(fixture.host, fixture.binding)
  fixture.route.model = 'model-b'
  const second = await resolveSessionModel(fixture.host, fixture.binding)
  assert.deepEqual(first, { status: 'ready', selection: { provider: 'fixture-provider', model: 'model-a' } })
  assert.deepEqual(second, { status: 'ready', selection: { provider: 'fixture-provider', model: 'model-b' } })
  fixture.agent.model.current = () => undefined
  assert.deepEqual(await resolveSessionModel(fixture.host, fixture.binding), { status: 'no-model' })
})

test('refuses another workspace or a session archived during resolve before reading the model', async () => {
  const fixture = hostFixture(await realpath(process.cwd()))
  assert.deepEqual(await resolveSessionModel(fixture.host, { ...fixture.binding, workspaceId: 'other-workspace' }), { status: 'unbound' })
  assert.equal(fixture.resolutions(), 0)
  fixture.agent.model.current = () => assert.fail('An archived session model must not be read.')
  fixture.host.sessionController.resolveAgent = async () => {
    fixture.archivedSessionIds.push(fixture.binding.sessionId)
    return { agent: fixture.agent }
  }
  assert.deepEqual(await resolveSessionModel(fixture.host, fixture.binding), { status: 'unbound' })
})

test('reads the original defaults and the restored selected route from the native Agent model', async () => {
  const fixture = hostFixture(await realpath(process.cwd()))
  const projection = modelSelectionProjectionDefinition
  const events = []
  const session = {
    ...fixture.agent.session,
    append(type, data) { events.push({ type, data }) },
  }
  const defaultRoute = { provider: 'fixture-provider', model: 'model-a' }
  const selection = () => events.reduce(projection.apply, projection.init())
  fixture.agent.session = session
  fixture.agent.model = new AgentModel(selection, session, defaultRoute)
  assert.deepEqual(await resolveSessionModel(fixture.host, fixture.binding), { status: 'ready', selection: defaultRoute })
  const next = { provider: 'fixture-provider', model: 'model-b' }
  fixture.agent.model.select(next)
  fixture.agent.model = new AgentModel(selection, session, defaultRoute)
  assert.deepEqual(await resolveSessionModel(fixture.host, fixture.binding), { status: 'ready', selection: next })
  assert.deepEqual(events, [{ type: 'model/selection', data: next }])
  assert.equal(defaultRoute.model, 'model-a')
})
