import { mkdirSync, mkdtempSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertDesktopPilotDrive } from '../../src/desktop-pilot.ts'

function pilotTempDirectory() {
  const systemTemp = realpathSync(tmpdir())
  try {
    assertDesktopPilotDrive(systemTemp)
    return systemTemp
  } catch (error) {
    // Windows commonly sets TEMP to the C drive, which the pilot cannot use.
    const fixtureTemp = fileURLToPath(new URL('../../.desktop-build/test-temp/', import.meta.url))
    assertDesktopPilotDrive(fixtureTemp)
    mkdirSync(fixtureTemp, { recursive: true })
    const resolvedTemp = realpathSync(fixtureTemp)
    assertDesktopPilotDrive(resolvedTemp)
    return resolvedTemp
  }
}

export function makeDesktopPilotTemp(prefix) {
  return mkdtempSync(join(pilotTempDirectory(), prefix))
}
