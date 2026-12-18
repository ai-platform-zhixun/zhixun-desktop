/** Only the isolated Windows desktop test may invoke this acceptance path. */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {copyFile,mkdir,readFile,unlink,writeFile} from 'node:fs/promises'
import {basename,join,resolve} from 'node:path'
import {createFile,fileAction,goHome} from '../../scripts/office-actions.mjs'

const office=resolve(import.meta.dirname,'../..')
const suite=import.meta.dirname
const master=join(office,'src/templates/open-source-review/template.docx')
const sha=async file=>createHash('sha256').update(await readFile(file)).digest('hex')
const compact=s=>s.replace(/\s+/gu,'')
function evaluate(...args){
  const out=execFileSync('py',['-3','-B','评测.py',...args],{cwd:suite,windowsHide:true,encoding:'utf8'})
  return JSON.parse(out)
}
const option=(key,fallback)=>process.argv.find(arg=>arg.startsWith(key+'='))?.slice(key.length+1)??fallback

export async function verifyWordOss({page,live,installerHash,nativePicker}){
  const id=live?option('--case','F01'):'W01'
  assert.match(id,live?/^(F0[1-4]|E0[1-3]|S0[1-9]|S1[0-4])$/:/^W01$/)
  assert.ok(live||option('--case','W01')==='W01','写作场景需要 --live')
  const prompt=option('--prompt','v1')
  assert.match(prompt,/^v[1-9]\d*$/)
  const run='Word-'+id+'-'+randomUUID().slice(0,10)
  const dir=join(suite,'运行记录',run)
  const out=join(dir,'证据')
  const source=join(office,'.evidence',run+'-source.docx')
  const blank=live&&process.argv.includes('--blank')
  assert.ok(!blank||id.startsWith('S'),'主路径和缺件场景必须从母版开始')
  const events={run,id,installerHash,live,blank,steps:[],files:[]}
  const args=['start',run,'--writer',live?'Word工作台-宿主默认模型':'Word工作台-手工编辑',
    '--cases',id,'--prompt','指令/写作-'+prompt+'.txt','--split',id==='S12'?'holdout':'dev']
  if(live){
    assert.ok(id!=='S12'||process.argv.includes('--holdout'),'S12 必须显式添加 --holdout')
  }
  const config=evaluate(...args)
  const initial=config.seed_hash?join(out,'起稿.docx'):master
  await mkdir(join(office,'.evidence'),{recursive:true})
  console.log('Word acceptance',run)
  const frame=page.frameLocator('iframe.zx-office-frame:visible')
  const editor=frame.locator('.ProseMirror').first()
  const click=fileAction(page)
  const status=page.locator('.zx-status')
  const temps=[]
  const original=await sha(master)
  assert.equal(original,config.template.sha256)
  const initialHash=await sha(initial)
  const evidence=()=>writeFile(join(out,'工作台.json'),JSON.stringify(events,null,2)+'\n')
  async function checkpoint(step){
    events.steps.push(step)
    await evidence()
    console.log('Word',step)
  }
  async function save(turn,reply){
    const name=run+'-'+turn+'.docx'
    const temp=join(office,'.evidence',name)
    temps.push(temp)
    const target=join(out,name)
    await Promise.all([click('另存为'),nativePicker(temp)])
    await status.getByText('未保存',{exact:true}).waitFor({state:'hidden'})
    await status.getByText(name,{exact:false}).first().waitFor({timeout:12000})
    await copyFile(temp,target)
    const hash=await sha(temp)
    assert.equal(await sha(target),hash)
    events.files.push({name,hash,turn,reply,tables:await editor.locator('table').count()})
    await checkpoint('saved-'+turn)
    return {target,temp,hash}
  }
  try{
    let saved
    if(!blank){
      await copyFile(initial,source)
      temps.push(source)
      await Promise.all([page.getByRole('button',{name:'打开本地文件'}).click(),nativePicker(source)])
      await editor.getByText(/开源技术准入评估报告/).first().waitFor()
      assert.equal(await editor.locator('table').count(),13)
      await checkpoint('template-opened')
    }
    if(!live){
      const field=editor.getByText('【部门全称】',{exact:true}).first()
      await field.click()
      await page.keyboard.press('Home')
      await page.keyboard.press('Shift+End')
      await page.keyboard.insertText('合成评估部门')
      await editor.getByText('合成评估部门',{exact:true}).first().waitFor()
      await checkpoint('cell-edited')
      saved=await save(1)
      assert.equal(await sha(source),original)
    }else{
      if(blank){
        await createFile(page,'docs')
        await editor.waitFor()
        await checkpoint('blank-word-opened')
      }
      const composer=frame.locator('.ai-dock textarea:visible').first()
      const busy=frame.locator('html[data-zx-writing]')
      const answers=frame.locator('.ai-msg-assistant')
      for(let turn=1;;turn++){
        const task=evaluate('task',run,id)
        const readOnly=task.mode==='review'
        const partial=task.mode==='section'||task.mode==='row'
        const before=compact(await editor.innerText())
        const n=await answers.count()
        const action=readOnly?'只在对话中给出核稿意见。严禁改写文档。':
          partial?'只修改本轮指定区域。保留其他区域的占位符和全部内容。':
          blank&&turn===1?'调用 write_document 在空白文档中写入整稿，使用可编辑表格。':
          '在原有文档内完成本轮任务。保留封面、目录、各级标题及13张原生表格。不要另起一篇。'
        const msg=[
          action,task.instruction,
          ...(!readOnly&&!partial?['报告章名及附录名称如下。',...task.headings]:[]),
          task.request,...Object.values(task.materials),
        ].join('\n')
        await composer.fill(msg)
        await composer.press('Enter')
        await checkpoint('sent-'+turn)
        await busy.waitFor({state:'attached',timeout:30000})
        await busy.waitFor({state:'detached',timeout:210000})
        await answers.nth(n).waitFor({state:'attached',timeout:12000})
        const reply=await answers.last().innerText()
        events.replyState=/^出错.*(?:超时|长时间无响应)/s.test(reply)?'timeout':/^出错/.test(reply)?'error':'answered'
        const text=compact(await editor.innerText())
        events.replyCount=await answers.count()
        await checkpoint('reply-'+turn)
        assert.equal(events.replyState,'answered','模型响应失败，未进入评分')
        if(readOnly)assert.equal(text===before,true,'只读审阅改动了文档')
        const preserved=(readOnly||id==='S13'&&turn===2)&&text===before
        assert.ok(text&&(text!==before||preserved),'编辑区无有效变化')
        assert.ok(text.includes('准入评估报告')||blank&&text.includes('评估'),'报告标题丢失')
        await checkpoint((preserved?'editor-preserved-':'editor-changed-')+turn)
        saved=await save(turn,readOnly?reply:undefined)
        const result=evaluate('submit',run,id,saved.target)
        if(result.next==='review')break
      }
    }
    const body=compact(await editor.innerText())
    const tables=await editor.locator('table').count()
    await click('新建')
    await editor.waitFor()
    await editor.getByText(/引入必要性/).first().waitFor({state:'detached'})
    await goHome(page)
    await Promise.all([page.getByRole('button',{name:'打开本地文件'}).click(),nativePicker(saved.temp)])
    await editor.getByText(/引入必要性/).first().waitFor()
    assert.equal(compact(await editor.innerText())===body,true,'重开前后正文不一致')
    assert.equal(await editor.locator('table').count(),tables)
    assert.equal(await editor.evaluate(e=>e.isContentEditable),true)
    assert.equal(await sha(saved.temp),saved.hash)
    assert.equal(await sha(master),original)
    if(!blank)assert.equal(await sha(source),initialHash)
    events.originalHash=original
    await checkpoint('reopened-editable')
    if(live)assert.ok(blank?tables>0:tables===13,'保存文件表格缺失')
    else await editor.getByText('合成评估部门',{exact:true}).first().waitFor()
    events.completed=true
    await checkpoint('desktop-verified')
  }catch(error){
    events.completed=false
    events.error=error.name
    events.failedAfter=events.steps.at(-1)??'launch'
    await evidence()
    throw error
  }finally{
    for(const file of temps){
      assert.ok(basename(file).startsWith(run+'-'))
      await unlink(file).catch(err=>{if(err.code!=='ENOENT')throw err})
    }
  }
}
