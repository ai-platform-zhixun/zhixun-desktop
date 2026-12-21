export type Card={path:string;name:string;ext:string}
export type PreviewContent={text:string;truncated?:boolean}|{image:string}
type Extract=(path:string,offset:number,maxChars:number)=>Promise<{ok:boolean;text?:string;totalChars?:number}>

// Only the editor resolves the card. The host receives no local path, grant or file bytes.
export async function previewContent<S extends {digest:string}>(card:Card,sources:S[],
  read:(source:S)=>Promise<{pieces:{text:string}[]}>,image?:string,extract?:Extract):Promise<PreviewContent>{
  if(card.path.startsWith('word:')||card.path.startsWith('sent:')){
    const source=sources.find(item=>'word:'+item.digest===card.path)
    if(!source)throw Error('附件已不可用，请重新添加。')
    const material=await read(source)
    return {text:material.pieces.map(p=>p.text).join('\n')}
  }
  if(/^(png|jpe?g|gif|webp)$/i.test(card.ext)){
    if(!image)throw Error('图片尚未就绪。')
    return {image}
  }
  const result=await extract?.(card.path,0,48000)
  if(!result?.ok||!result.text?.trim())throw Error('无法提取正文。')
  return {text:result.text,truncated:(result.totalChars??0)>result.text.length}
}
