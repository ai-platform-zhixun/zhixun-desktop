# Word 0.30.19 selection formatting and Windows file picker ledger

English | [中文](office-word-0.30.19.zh.md)

2026-12-24. The shared plugin is `zhixun-plugin` commit `12fb589` on `feat/office-dual-host`. Build both archives first, then assemble a separate RC2 candidate on desktop baseline `6832bd093`. The local build includes concurrent changes. The plugin commit contains only this fix. See the [plugin verification record](../../plugin-project/zx-office/docs/verification/WORD-FONT-PICKER.md) for causes, commands and limits.

| ID | Parent | Status | File | Locator | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K188 | P07 | Development | `plugin/plugins/zx-office/scripts/catalog.mjs` | `ZX_DESKTOP_PICKER` | Temporarily raise the dialog only on Windows desktop when the flag is 1 and no visible parent exists. Remove the topmost flag after 2.5 seconds and dispose of the owner on exit. Check initial stacking, ownership and cancellation with --word-picker. |
| K189 | P08 | Development | `plugin/plugins/zx-office/scripts/word-font.mjs` | `setFont` | Apply a single explicit typeface to the captured selection. Preserve authorization, scope checks, undo and both font slots on upgrade. Check repeated sentences, tracked changes, Save As and reopening with --word-font --word-evidence. |

The workbench runs independently. The base and host interfaces are unchanged. Existing session, selection and local file permissions apply. On Windows 448 unit tests passed and 3 were skipped. Dual packaging and local WSL Web regression passed. Microsoft Word 16.0 opened the document read-only and confirmed FangSong in both font slots for the selected 234 characters. Both flanks retained SimSun. Text, point size and bold spans were unchanged.

The original desktop archive with SHA256 `bdabc2904fc43be25bc7a0aab583ee384030607a0468f91b39271a9eff9a7c89` excludes RC2. Only the isolated development build uses the RC2 adaptation `d47040349defdcabd177546800dec36cb1e32d3cc6c72939f4a0e7b6e5ce5c58`. Return to the existing preview when retiring this candidate. The default preview, preinstalled versions and production remain unchanged. Unreleased.

Windows x64 unsigned installer SHA256 `46c289356512e3f5ef17b855935d5d4f54f285ffae415416f850d558942a91f7`

During an isolated RC2 preview from this installer, the first Windows dialog was foreground, temporarily topmost and had a visible owner. Release and cancellation passed. Windows may leave keyboard focus in a different foreground application during background runs. An in-memory test branch added selection-font-test to the isolated desktop-test profile. Repeat requests, undo and redo, paragraph boundaries, format revisions, refusing a second revision, Save As, reopening and Word readback passed. The explicit font command made no model calls. Packaged dependencies, runtime descriptor, archive and local market passed retirement checks.

Synthetic MiMo checks covered both paper themes, scoped proofreading and subsequent typing. The original --word-review expected a translation revision with tracking off by default and timed out. The selection had been translated, leaving the adjacent sentence intact. Enabling tracking explicitly in the test confirmed scoped translation, tracked changes and saving. The original general test still needs that precondition. Employee environments and browser access to the production Linux backend remain unverified.
