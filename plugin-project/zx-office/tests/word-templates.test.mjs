import test from 'node:test'
import assert from 'node:assert/strict'
import {categories,personalTemplate,visitLabel,wordTemplates} from '../src/word-templates.ts'
import {templates} from '../src/home-tasks.ts'

test('each Word category and every handoff from the shared shelf opens an editable outline',()=>{
  assert.equal(new Set(wordTemplates.map(item=>item.id)).size,wordTemplates.length)
  for(const category of categories.slice(1))assert.ok(wordTemplates.some(item=>item.category===category))
  for(const [title] of templates.docs)assert.equal(wordTemplates.filter(item=>item.title===title).length,1)
  for(const item of wordTemplates){
    if(item.id==='committee-minutes')assert.match(item.text,/^【注意保管】\n# 技术架构委员会\n# 会议纪要/)
    else assert.match(item.text,/^# .+\n## 一、/)
    assert.match(item.text,/【.+】/)
    assert.ok(item.text.length<100000)
  }
})

test('private templates reject blank or invalid fields and preserve user-provided text as text',()=>{
  for(const [title,body] of [['','text'],['name','  '],['name','x'.repeat(12001)],['name','a\0b']]){
    assert.throws(()=>personalTemplate(title,body))
  }
  const t=personalTemplate('  周报 ','# 周报\n<script>text</script>')
  assert.equal(t.title,'周报')
  assert.equal(t.text,'# 周报\n<script>text</script>')
})

test('old files never show a fabricated visit time',()=>{
  const now=Date.now()
  assert.equal(visitLabel(undefined,now),'')
  assert.equal(visitLabel(now+1000,now),'')
  assert.equal(visitLabel(now-600000,now),'10 分钟前')
  assert.equal(visitLabel(now-3600000,now),'1 小时前')
})
