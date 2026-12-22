import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const archive = new URL('../vendor/mnemon-inputs-0.5.44.tgz', import.meta.url)
export const upstreamArchiveSha256 = 'de2de6725e76b97761b830cdf68ee2b81c879f6554a1fdc7e2ddcfb402d79922'

let checkedBytes

function runTar(args) {
  if (checkedBytes === undefined) {
    const bytes = readFileSync(archive)
    if (createHash('sha256').update(bytes).digest('hex') !== upstreamArchiveSha256) {
      throw new Error('Pinned Mnemon input archive failed SHA256 verification.')
    }
    checkedBytes = bytes
  }
  return execFileSync('tar.exe', args, { input: checkedBytes, maxBuffer: 8 * 1024 * 1024, windowsHide: true })
}

export function extractUpstream(directory) {
  runTar(['-xzf', '-', '-C', directory])
}

export function readUpstreamFile(name) {
  return runTar(['-xOzf', '-', name]).toString('utf8').replaceAll('\r\n', '\n')
}
