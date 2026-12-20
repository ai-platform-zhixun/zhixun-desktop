/** The editor iframe is hidden until the file opens. Its host must own the prompt. */
export function askRecovery(port:MessagePort, name:string, newer:boolean) {
  const modal=document.createElement('dialog')
  modal.className='zx-reply-dialog zx-recovery-dialog'
  modal.setAttribute('aria-labelledby','zx-recovery-title')
  modal.setAttribute('aria-describedby','zx-recovery-detail')
  const title=document.createElement('strong')
  title.id='zx-recovery-title'
  title.textContent='发现未保存的文档'
  const detail=document.createElement('p')
  detail.id='zx-recovery-detail'
  detail.textContent=`“${name}”有未保存的草稿。`+(newer?
    '原文件比草稿更新。恢复后建议另存为，以免覆盖原文件。':
    '恢复后可以先核对内容，再决定是否保存。')
  const footer=document.createElement('div')
  modal.append(title,detail,footer)
  document.body.append(modal)
  let done=false
  const cancel=()=>finish(2)
  const timer=window.setTimeout(cancel,230000)
  function finish(choice:0|1|2){
    if(done)return
    done=true
    window.clearTimeout(timer)
    port.postMessage(choice)
    port.close()
    modal.close()
    modal.remove()
  }
  function button(label:string, action:()=>void){
    const node=document.createElement('button')
    node.type='button'
    node.textContent=label
    node.onclick=action
    footer.append(node)
    return node
  }
  const back=button('取消',cancel)
  const discard=button('放弃草稿',()=>{
    title.textContent='确定放弃未保存的草稿？'
    detail.textContent=`放弃后将删除“${name}”的恢复副本，打开原文件。此操作无法撤销。`
    footer.replaceChildren(back)
    button('确认放弃',()=>finish(1)).className='zx-discard'
    back.focus()
  })
  discard.className='zx-secondary'
  button('恢复草稿',()=>finish(0))
  modal.oncancel=event=>{event.preventDefault();cancel()}
  modal.onclose=cancel
  try { modal.showModal() } catch { cancel() }
  return cancel
}

/** The home view is visible while its editor is hidden. Escape never authorizes a save. */
export function askBeforeNew(name:string){
  return new Promise<'save'|'copy'|'cancel'>(resolve=>{
    const modal=document.createElement('dialog')
    modal.className='zx-reply-dialog zx-recovery-dialog'
    const title=document.createElement('strong')
    title.textContent='保存当前修改？'
    modal.setAttribute('aria-label',title.textContent)
    const detail=document.createElement('p')
    detail.textContent='“'+name+'”有未保存的修改。另存为可以保留原文件。'
    const actions=document.createElement('div')
    for(const [action,label] of [['cancel','取消'],['copy','另存为并新建'],['save','保存并新建']]){
      const button=document.createElement('button')
      button.type='button'
      button.textContent=label
      button.onclick=()=>modal.close(action)
      actions.append(button)
    }
    modal.append(title,detail,actions)
    modal.onclose=()=>{
      modal.remove()
      resolve(modal.returnValue==='save'||modal.returnValue==='copy'?modal.returnValue:'cancel')
    }
    document.body.append(modal)
    try{modal.showModal()}catch{modal.remove();resolve('cancel')}
  })
}
