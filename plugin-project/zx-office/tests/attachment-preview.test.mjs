import test from 'node:test'
import assert from 'node:assert/strict'
import {previewContent} from '../src/attachment-preview.ts'

test('a history card needs an exact live grant, never a filename or a native path fallback',async()=>{
  const path='word:'+'a'.repeat(64)
  const card={name:'通知.docx',path,ext:'docx'}
  const read=async source=>({pieces:[{text:source.name},{text:'只读正文'}]})
  const source={name:card.name,digest:path.slice(5)}
  assert.deepEqual(await previewContent(card,[source],read),{text:'通知.docx\n只读正文'})
  await assert.rejects(previewContent(card,[{...source,digest:'b'.repeat(64)}],read),/重新添加/)
  await assert.rejects(previewContent({...card,path:'sent:0'},[source],read),/重新添加/)
  await assert.rejects(previewContent(card,[source],async()=>{throw Error('changed')}),/changed/)
})

test('only cached image data or bounded extracted text can leave the editor',async()=>{
  const card={name:'预算.pdf',path:'D:/personal/预算.pdf',ext:'pdf'}
  const read=async(path,offset,size)=>{
    assert.deepEqual([path,offset,size],[card.path,0,48000])
    return {ok:true,name:card.name,text:'单价',totalChars:48001}
  }
  assert.deepEqual(await previewContent(card,[],null,undefined,read),{text:'单价',truncated:true})
  await assert.rejects(previewContent(card,[],null,undefined,async()=>({ok:false})))
  assert.deepEqual(await previewContent({...card,ext:'png'},[],null,'data:image/png;base64,YQ=='),{image:'data:image/png;base64,YQ=='})
})
