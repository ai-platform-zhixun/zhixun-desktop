/** Pinned local inputs for the developer-only Windows candidate. */
interface HRArchive {
  version: string
  sha256: string
  files: Record<string, string>
}
interface HRPreview {
  source: string
  views: string[]
  skills: Record<string, string>
  basic: HRArchive
  portraits?: HRArchive
}
type Environment = Record<string, string | undefined>
export const pins: HRPreview
export function mode(env: Environment): 'explicit' | 'integrated'
export function validate(entry: HRArchive, files: Record<string,string>, views: string | readonly string[]): void
export function stagePeople(project: string, output: string): Promise<HRArchive>
export function prepare(output: string): Promise<{env: Record<string,string>, entry: HRArchive}>
export function localTools(env: Environment, directory?: string): Environment
export function verifyInstaller(installer: string, entry: HRArchive): Promise<{
  source: string
  version: string
  archiveSha256: string
  installerSha256: string
  views: string[]
  files: Record<string,string>
}>
