/** Developer build only. All dependencies must already be in the approved local stores. */
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
const run=(name,...args)=>execFileSync(process.execPath,['--liftoff-only',join(import.meta.dirname,name+'.mjs'),...args],{
  cwd:import.meta.dirname,stdio:'inherit',windowsHide:true,
  env:{...process.env,DO_NOT_TRACK:'1',CODEGRAPH_NO_UPDATE_CHECK:'1',CODEGRAPH_TELEMETRY:'0',GRAPHIFY_BACKEND:'none'},
})
run('slim')
if(process.argv.includes('--compare')){
  run('trial','sample')
  run('build-comparison')
}
for(const project of ['server','desktop']) run('trial',project)
run('build-impact')
