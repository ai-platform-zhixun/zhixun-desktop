import {lstatSync,readFileSync,realpathSync,symlinkSync} from 'node:fs'
import {resolve,join} from 'node:path'

// Only link an empty checkout slot. A previous working tree may contain
// an employee's templates, uncommitted edits or offline release archives.
export function linkOffice(root=resolve(import.meta.dirname,'..')) {
  const target=resolve(root,process.env.ZHIXUN_OFFICE_SOURCE || '../zhixun-plugin/plugins/zx-office')
  const legacy=join(root,'plugin-project/zx-office')
  const source=JSON.parse(readFileSync(join(target,'package.json'),'utf8'))
  if(source.name!=='zx-office'||!source.scripts?.['pack:desktop'])throw Error('公共仓库缺少 zx-office 桌面构建入口')
  if(!lstatSync(legacy,{throwIfNoEntry:false}))symlinkSync(target,legacy,process.platform==='win32'?'junction':'dir')
  if(realpathSync(legacy)!==realpathSync(target))throw Error('旧目录仍有独立内容，已停止。请核对本地改动和离线资料。')
  return target
}
if(import.meta.main)console.log(linkOffice())
