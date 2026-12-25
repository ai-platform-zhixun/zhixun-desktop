/** The interactive preview reads the active delivery. Builds produce separate candidates. */
import { createHash, randomUUID } from 'node:crypto'
import { constants, createReadStream, existsSync } from 'node:fs'
import { access, copyFile, lstat, mkdir, rename, rm } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'

export function desktopPilotDeliveryInstaller(
  repository: string, stagingDirectory: string, installerName: string, env: NodeJS.ProcessEnv = process.env,
): string {
  const checkoutParent = dirname(repository)
  const siblingRoot = basename(checkoutParent) === '.worktrees' ? resolve(checkoutParent, '..', '..') : checkoutParent
  const bundledPlugins = existsSync(join(repository, 'plugin-project', 'dsh-better-sidebar-original', 'package.json'))
  const workspace = bundledPlugins ? repository
    : basename(siblingRoot).toLowerCase() === 'tools' ? dirname(siblingRoot) : undefined
  const localDistribution = workspace === undefined ? stagingDirectory : join(workspace, 'dist', 'dce-super-harness')
  return desktopPilotCandidateInstaller(localDistribution, installerName, env)
}

/** Keep unreviewed builds outside the active shortcut and the disposable build workspace. */
export function desktopPilotCandidateInstaller(
  persistentOutput: string, installerName: string, env: NodeJS.ProcessEnv = process.env,
): string {
  const directory = env.DSH_DESKTOP_PILOT_DELIVERY_DIR ?? persistentOutput
  if (!isAbsolute(directory) || directory.includes('\0')) {
    throw new Error('desktop pilot: DSH_DESKTOP_PILOT_DELIVERY_DIR must be an absolute directory')
  }
  return join(directory, installerName)
}

export async function desktopPilotInstallerHash(installer: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(installer)) hash.update(bytes)
  return hash.digest('hex')
}

/** Promote only the verified installer bytes, leaving the prior delivery intact on failure. */
export async function publishDesktopPilotInstaller(source: string, destination: string): Promise<string> {
  return publishVerifiedFile(source, destination)
}

export async function publishDesktopPilotPreviewArchiver(source: string, previewTools: string): Promise<void> {
  const destination = join(previewTools, '7za.exe')
  // Windows locks the shared executable while a different pilot is extracting its installer.
  const cached = await lstat(destination).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (cached?.isFile() && !cached.isSymbolicLink() &&
    await desktopPilotInstallerHash(destination) === await desktopPilotInstallerHash(source)) return
  await publishVerifiedFile(source, destination)
}

export async function desktopPilotPreviewArchiver(previewTools: string, unsignedArtifacts: string): Promise<string> {
  const cached = join(previewTools, '7za.exe')
  const legacy = join(unsignedArtifacts, '.nsis-directory-installer', '7za.exe')
  for (const path of [cached, legacy]) {
    try {
      await access(path)
      return path
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  throw new Error('Windows preview requires its local 7za.exe. Missing file: ' + cached)
}

async function publishVerifiedFile(source: string, destination: string): Promise<string> {
  const hash = await desktopPilotInstallerHash(source)
  if (resolve(source) === resolve(destination)) return hash
  const directory = dirname(destination)
  await mkdir(directory, { recursive: true })
  const staging = join(directory, `.${basename(destination)}.${randomUUID()}.tmp`)
  try {
    await copyFile(source, staging, constants.COPYFILE_EXCL)
    if (await desktopPilotInstallerHash(staging) !== hash) {
      throw new Error('desktop pilot: the staged file differs from the verified build: ' + basename(destination))
    }
    await rename(staging, destination)
    return hash
  } finally {
    await rm(staging, { force: true })
  }
}
