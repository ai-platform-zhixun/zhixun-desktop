# Windows desktop development preview

English | [中文](windows-development.zh.md)

F304, F305 · D03, D04 · 2026-12-24

The shortcut reads the active executable at `dist/dce-super-harness/DCE SUPER HARNESS.exe`. Two RC2 packages can carry different workbench versions. Keep the minimal workbench acceptance packages separate. Windows pilot builds now default to the target's persistent `unsigned-artifacts` directory. An explicit `DSH_DESKTOP_PILOT_DELIVERY_DIR` still controls the output. Employee installation, the standard manifest, the research ZIP and production deployment stay independent.

## Assembly and acceptance

Use Windows x64, Node 24.22.3 or a compatible version, the offline toolchain, local archives and the matching Office comparison report. Run this command from the desktop repository root.

```powershell
pnpm.cmd run package:desktop:win:x64:pilot
```

F304 / F305 · [P15 · HR packaging](portrait-pack.md) · The root Windows pilot includes all nine dimensions. Employee preinstallation stays unchanged.

Compare all eight packages with the manifest. Check the Office panel digest, the Zhixun mark and all four titles. Use an isolated profile and skip sign-in. Visit Word, Excel and PPT home pages. Word must offer template search and file actions without a chat composer or an unsolicited dialog. Open the HR workbench from the drawer. Restart to verify both startup preferences. Check temporary directory cleanup. Retain the previous installer and user data. Promote only the verified bytes, checking for intervening changes first.

Run `node --test apps/desktop/tests/desktop-pilot.node.test.mjs scripts/zhixun-alignment/tests/development-preview.spec.ts`. Both changes affect assembly only. Plugin permissions, host interfaces and runtime dependencies remain unchanged.
