import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

interface Archive {
  readJson(path: string): Promise<unknown>
  readFile(path: string): Promise<Buffer>
}

// Only preview.cmd sets this for the automatic development source. Explicit test inputs stay isolated.
export async function verifyPreviewPeople(env: NodeJS.ProcessEnv, archive: Archive,
  pinPath = resolve(import.meta.dirname, '../../../scripts/zhixun-hr-preview.json')): Promise<string | undefined> {
  const project = env.ZHIXUN_HR_PREVIEW_PROJECT
  if (!project) return
  const data = join(project, 'data')
  if (env.ZHIXUN_HR_PREVIEW_FALLBACK !== '0' || !env.ZHIXUN_HR_DATA_DIR ||
      resolve(env.ZHIXUN_HR_DATA_DIR).toLowerCase() !== data.toLowerCase()) {
    throw new Error('人力预览数据目录与独立入口不一致，请检查共享插件的 data/engine。')
  }
  for (const file of ['hr-data.duckdb', 'hr-profile.duckdb']) {
    const info = await stat(join(data, 'engine', file))
    if (!info.isFile() || !info.size) throw new Error('人力预览缺少有效数据文件 ' + file)
  }
  const prefix = join('dsh', 'node_modules', 'zx-hr-profile')
  const source = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'))
  const { basic } = JSON.parse(await readFile(pinPath, 'utf8'))
  const installed = await archive.readJson(join(prefix, 'package.json')) as { name: string, version: string }
  if (installed.name !== 'zx-hr-profile' || installed.name !== source.name || !installed.version ||
      installed.version !== source.version || installed.version !== basic.version) {
    throw new Error(`人力画像版本不一致。源码 ${source.version}，清单 ${basic.version}，桌面 ${installed.version}。请重新打包并验收综合预览。`)
  }
  for (const [path, expected] of Object.entries(basic.files)) {
    const content = await archive.readFile(join(prefix, path))
    if (createHash('sha256').update(content).digest('hex') !== expected) {
      throw new Error('人力画像组件摘要不符，请重新核对预装包 ' + path)
    }
  }
  return installed.version
}
