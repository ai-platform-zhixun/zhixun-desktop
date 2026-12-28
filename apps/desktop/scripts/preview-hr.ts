import { stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

// The builder verifies the archive against its pins. A later source edit must not
// prevent the previously accepted executable from starting during the next build.
export async function verifyPreviewPeople(env: NodeJS.ProcessEnv): Promise<boolean> {
  const project = env.ZHIXUN_HR_PREVIEW_PROJECT
  if (!project) return false
  const data = join(project, 'data')
  if (env.ZHIXUN_HR_PREVIEW_FALLBACK !== '0' || !env.ZHIXUN_HR_DATA_DIR ||
      resolve(env.ZHIXUN_HR_DATA_DIR).toLowerCase() !== data.toLowerCase()) {
    throw new Error('人力预览数据目录与独立入口不一致，请检查共享插件的 data/engine。')
  }
  for (const file of ['hr-data.duckdb', 'hr-profile.duckdb']) {
    const info = await stat(join(data, 'engine', file))
    if (!info.isFile() || !info.size) throw new Error('人力预览缺少有效数据文件 ' + file)
  }
  return true
}
