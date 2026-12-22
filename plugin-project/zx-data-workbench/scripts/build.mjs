import {createRequire} from 'node:module'
import {readFile,writeFile,mkdir,access} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
const root=resolve(import.meta.dirname,'..')
process.chdir(root)
const kit=process.env.ZX_ONTO_RESOURCES
if(!kit)throw Error('请按 README 设置 ZX_ONTO_RESOURCES')
const require=createRequire(join(kit,'package.json'))
const {build}=require('esbuild')
const {compile}=require('tailwindcss')
await mkdir('dist',{recursive:true})
await access('dist/ontology-worker.exe')
const read=f=>readFile(join(kit,f),'utf8')
const css=await compile('@tailwind utilities;')
const board=(await read('canvas.css'))
const skin=[await read('node_modules/@xyflow/react/dist/style.css'),css.build('flex grid items-center justify-between justify-center inline-flex whitespace-nowrap cursor-pointer flex-1 truncate gap-1 gap-2 shrink-0'.split(' ')),board].join('\n')
const opts={entryPoints:['src/client.tsx'],bundle:true,platform:'browser',target:'chrome126',jsx:'automatic',minify:true,
  nodePaths:[join(kit,'node_modules')],loader:{'.css':'text'},define:{CANVAS:JSON.stringify(skin),'process.env.NODE_ENV':'"production"'},
  alias:{'knowflow-graph':join(kit,'upstream/web/src/pages/workbench/model-graph.tsx'),'@analytics/components/ui':join(kit,'canvas-ui.tsx'),'@analytics/lib/layout':join(kit,'canvas-ui.tsx'),'@analytics/lib':join(kit,'upstream/web/src/lib')},
  plugins:[{name:'ontology-terms',setup(build){
    build.onLoad({filter:/model-graph\.tsx$/},async args=>({loader:'tsx',contents:(await readFile(args.path,'utf8')).replace('64+shown*30+(shown<fields.length?34:0)','(fields.some(f=>f.id.endsWith("#summary"))?125:70)+shown*34+(shown<fields.length?36:0)').replace('张表 ·','个节点 ·').replace("pilot?'已核实'","pilot?'关联'").replace("pilot?'新建关系'","pilot?'编辑关系'")}))
  }}]}
// Both halves of the renderer must use the Host runtime. The development kit also
// provides an older react-dom for the independent browser preview.
const client=await build({...opts,outfile:'dist/client.js',format:'cjs',external:['react','react-dom'],metafile:true,
 banner:{js:'window.__ModuleLoader__.load({id:"zx-data-workbench",factory(require){const module={exports:{}};const exports=module.exports;'},
 footer:{js:'return module.exports; }});'}})
const embedded=Object.keys(client.metafile.inputs).filter(file=>/(^|[/\\])node_modules[/\\](react|react-dom)([/\\]|$)/.test(file))
if(embedded.length)throw Error('Desktop bundle contains a private React runtime: '+embedded.join(', '))
await build({...opts,entryPoints:['scripts/entry.tsx'],outfile:'.work/preview.js',format:'iife'})
await build({entryPoints:['src/index.ts'],outfile:'dist/index.js',bundle:true,platform:'node',target:'node24',format:'esm'})
let notices='KnowFlow Analytics 921cb75d · adapted graph and metadata extraction. OpenMetadata 6818e729 · offline schemas. Ontologiq 5a087250 · only for separate tests.\n'
for(const f of ['upstream/LICENSE','openmetadata/LICENSE','node_modules/@xyflow/react/LICENSE','node_modules/@xyflow/system/LICENSE','node_modules/elkjs/LICENSE.md','node_modules/react/LICENSE','node_modules/lucide-react/LICENSE'])notices+=f+'\n'+await read(f)+'\n'
await writeFile('dist/NOTICE.txt',notices)
if(process.argv.includes('--pack')){
 await mkdir('release',{recursive:true})
 execFileSync(process.execPath,[process.env.npm_execpath,'pack','--ignore-scripts','--offline','--pack-destination','release'],{stdio:'inherit',windowsHide:true})
}
