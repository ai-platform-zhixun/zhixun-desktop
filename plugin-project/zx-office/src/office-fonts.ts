const family='HarmonyOS Sans SC'
const faces=[['Regular',400],['Bold',700]] as const
const url=(name:string)=>'/__office-fonts/'+name+'.ttf'

export function fontAsset(path:string){
  const face=faces.find(([name])=>url(name)===path)
  return face?'HarmonyOS_Sans_SC_'+face[0]+'.ttf':undefined
}

export function fontStyle(enabled:boolean){
  if(!enabled)return ''
  const rules=faces.map(([name,weight])=>
    `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:local("${family} ${name}"),url("${url(name)}") format("truetype")}`)
  return '<style id="zx-office-fonts">'+rules.join('')+'</style>'
}

export function editorFonts(system:readonly string[]|null,enabled:boolean){
  const names=system??[]
  return enabled&&!names.some(name=>name.toLowerCase()===family.toLowerCase())?[family,...names]:names
}

export function isOfficeCjkFont(name:string){
  return /^HarmonyOS Sans SC(?: Regular| Bold)?$/i.test(name.normalize('NFKC'))
}
