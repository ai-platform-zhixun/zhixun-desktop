import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { conversations } from '../src/host/conversation.ts'

test('native conversations separate modes and projects and reject unrelated workspaces',async t=>{
  const base=await realpath(tmpdir())
  const storage=await mkdtemp(join(base,'zx-conversation-'))
  t.after(async()=>{
    assert.equal(dirname(await realpath(storage)),base)
    await rm(storage,{recursive:true,force:true})
  })
  const sessions=new Map()
  const host={
    workspaceRegistry:{archivedSessionIds:[],create:async path=>({id:path,path,sessionIds:[],attachSession:async()=>{}})},
    sessions:{get:id=>sessions.get(id),flush:async()=>true},
    sessionPersistence:{stat:async()=>undefined},
    sessionController:{create:async({sessionId,workspaceId})=>{
      assert.ok(!sessions.has(sessionId))
      sessions.set(sessionId,{header:{cwd:workspaceId}})
      return {sessionId}
    }},
  }
  const open=conversations({get:key=>host[key]},storage)
  const a='a'.repeat(64), b='b'.repeat(64)
  const [one,two]=await Promise.all([open(a,'demo','build'),open(a,'demo','build')])
  assert.equal(one.sessionId,two.sessionId)
  assert.notEqual(one.sessionId,(await open(a,'demo','use')).sessionId)
  assert.notEqual(one.sessionId,(await open(b,'demo','build')).sessionId)
  await assert.rejects(open(a,'demo','../'))
  sessions.get(one.sessionId).header.cwd=base
  await assert.rejects(open(a,'demo','build'),/归属/)
})
