/** PowerPoint uses points for fonts and EMU for geometry. Keep numbers and units together.
 * Leave room for font substitution. The final check still belongs in the target office app. */
const tokens=/[+\-−]?\d[\d,.]*(?:[%％万亿人件份笔家次册年月日天元分个项名场单本台小时]+)?|[a-zA-Z]+|./gu
const width=(s:string)=>Array.from(s).reduce((sum,c)=>sum+(
  /[A-Z%MW@]/.test(c)?.94:/[a-z0-9]/.test(c)?.64:/[\s.,:;!|]/.test(c)?.34:1.01),0)

function wrap(text:string,limit:number){
  const words:string[]=[]
  for(const word of text.match(tokens)??[]){
    if(words.length&&(/^[。，：、？！；）】”》,.:!?]/.test(word)||/[（《“【]$/.test(words.at(-1)!)))
      words[words.length-1]+=word
    else words.push(word)
  }
  if(words.some(word=>width(word)>limit))return null
  const lines:string[][]=[[]]
  for(const word of words){
    const line=lines.at(-1)!
    if(width(line.join('')+word)>limit)lines.push([word])
    else line.push(word)
  }
  for(let j=lines.length-1;j>0;j--){
    const left=lines[j-1],right=lines[j]
    while(left.length>1){
      const s=left.at(-1)!+right.join('')
      if(width(s)>limit||width(s)>width(left.join(''))-width(left.at(-1)!)&&width(right.join(''))>2.2)break
      right.unshift(left.pop()!)
    }
  }
  return lines.map(line=>line.join('').trim()).filter(Boolean)
}

export function fitText(text:string,boxWidth:number,boxHeight:number,font:number){
  if(![boxWidth,boxHeight,font].every(v=>v>0&&Number.isFinite(v))||font>200)throw Error('文字框尺寸无效')
  // Try native size first, using explicit balanced paragraphs for multi-line text.
  for(let size=font;size>=font*.80;size-=.5){
    const pieces=text.split('\n').map(t=>wrap(t,boxWidth/(size*1.035)))
    if(pieces.some(piece=>!piece))continue
    const lines=(pieces as string[][]).flat()
    if(!lines.length||lines.length*size*1.32>boxHeight+1)continue
    if(pieces.some(piece=>piece!.length>1&&[...piece!.at(-1)!].length<2))continue
    return {lines,size,changed:size!==font||lines.join('\n')!==text}
  }
  throw Error('文本框容纳不下，请缩短文字或换用其他版式')
}
