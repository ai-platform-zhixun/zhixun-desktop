# Windows desktop development preview

English | [中文](windows-development.zh.md)

F304, F305 · D03, D04 · 2026-12-24

The shortcut reads the active executable at `dist/dce-super-harness/DCE SUPER HARNESS.exe`. Two RC2 packages can carry different workbench versions. Keep the minimal workbench acceptance packages separate. Windows pilot builds now default to the target's persistent `unsigned-artifacts` directory. An explicit `DSH_DESKTOP_PILOT_DELIVERY_DIR` still controls the output. Employee installation, the standard manifest, the research ZIP and production deployment stay independent.

## Assembly and acceptance

Use the local offline toolchain and Node 24 at the Windows x64 desktop root. Prepare the shared Office archive and matching comparison.json, the HR, code and visualization packages, and the registered drawer. The PowerShell block restores the process environment on exit.

```powershell
& {
  $dir = Join-Path $PWD ('apps/desktop/.desktop-build/review-' + [guid]::NewGuid().ToString('N'))
  node --import tsx scripts/zhixun-development-preview.mjs $dir
  if ($LASTEXITCODE) { throw '预览清单生成失败' }
  $vars = Get-Content (Join-Path $dir 'environment.json') -Raw | ConvertFrom-Json -AsHashtable
  $saved = @{}
  try {
    foreach ($key in $vars.Keys) {
      $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
      [Environment]::SetEnvironmentVariable($key, $vars[$key], 'Process')
    }
    pnpm.cmd run package:desktop:win:x64:pilot
    if ($LASTEXITCODE) { throw '候选包构建失败' }
    Get-FileHash (Join-Path $dir 'desktop/DCE SUPER HARNESS.exe')
  } finally {
    foreach ($key in $saved.Keys) {
      [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process')
    }
  }
}
```

Compare all eight packages with the manifest. Check the Office panel digest, the Zhixun mark and all four titles. Use an isolated profile and skip sign-in. Visit Word, Excel and PPT home pages. Word must offer template search and file actions without a chat composer or an unsolicited dialog. Open the HR workbench from the drawer. Restart to verify both startup preferences. Check temporary directory cleanup. Retain the previous installer and user data. Promote only the verified bytes, checking for intervening changes first.

Run `node --test apps/desktop/tests/desktop-pilot.node.test.mjs scripts/zhixun-alignment/tests/development-preview.spec.ts`. Both changes affect assembly only. Plugin permissions, host interfaces and runtime dependencies remain unchanged.
