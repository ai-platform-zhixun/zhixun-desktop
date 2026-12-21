export type Card={path:string;name:string;ext:string;zxPreviewTicket?:string}
type Extract=(path:string,offset:number,maxChars:number)=>Promise<{ok:boolean;text?:string;totalChars?:number}>
type Input={data:ArrayBuffer}|{text:string}|{image:string}

// Only the editor resolves grants. History identifiers never grant access or become native paths.
export async function previewContent<S extends {digest:string}>(card:Card,sources:S[],
  read:(source:S)=>Promise<ArrayBuffer>,image?:string,readTicket?:(id:string)=>Promise<ArrayBuffer>,extract?:Extract):Promise<Input>{
  if(card.path.startsWith('word:')||card.path.startsWith('sent:')){
    const source=sources.find(item=>'word:'+item.digest===card.path)
    if(!source)throw Error('附件已不可用，请重新添加。')
    const data=await read(source)
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
    if(digest!==source.digest)throw Error('附件已变化，请重新添加。')
    return {data}
  }
  if(/^(png|jpe?g|gif|webp)$/i.test(card.ext)){
    if(!image)throw Error('图片尚未就绪。')
    return {image}
  }
  if(/^(pdf|xlsx?|pptx?|docx?)$/i.test(card.ext)){
    if(!card.zxPreviewTicket||!readTicket)throw Error('原件不可用，请重新添加。')
    return {data:await readTicket(card.zxPreviewTicket)}
  }
  const result=await extract?.(card.path,0,48000)
  if(!result?.ok||!result.text?.trim())throw Error('无法提取正文。')
  return {text:result.text+((result.totalChars??0)>result.text.length?'\n\n仅显示前 4.8 万字。':'')}
}
