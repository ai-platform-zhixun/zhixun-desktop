/** Plugin entries accepted by the Windows development preview composer. */
interface PreviewEntry {
  name: string
  version: string
  artifact?: string
  artifactOverride?: string
}

/** Merge current Office, worktable drawer and HR entries into an independent manifest. */
export function combinePreview(
  base: { edition: string, plugins: PreviewEntry[] },
  hr: { plugins: PreviewEntry[] },
  version: string,
): { edition: string, plugins: PreviewEntry[] }

/** Prepare the reviewed local archives and return absolute packaging inputs. */
export function prepareDevelopmentPreview(output: string): Promise<Record<string, string>>
