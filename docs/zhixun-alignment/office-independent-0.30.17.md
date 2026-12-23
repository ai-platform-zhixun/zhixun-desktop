# Document workbench 0.30.17 independent build ledger

English | [中文](office-independent-0.30.17.zh.md)

2026-12-23. P07, P09, U01. Shared plugin 0.30.17 is a development candidate for ai-web fb22d56. Deploy the matching Linux service before installing the Web plugin. Preinstall stays at 0.21.8.

| ID | Parents | Stage | File | Locator | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K169 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/dev-paths.mjs` | `../engine` | Both targets resolve the editors from one plugin workspace. Keep the desktop junction and fail on missing offline inputs. |
| K170 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/engine-sources.mjs` | `verifySources` | Validate frozen GenOffice modules, KnowWork utilities and UI excerpts by digest before compiling. Review upstream changes. |
| K171 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/engine.mjs` | `build-web-preloads.mjs` | Rebuild the Web bridge and all three preloads from source for both Windows and Linux. |
| K172 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/pack-inputs.mjs` | `third-party` | Invalidate the package pair after changes to engine sources, dependency locks, frozen inputs, templates or scripts. |
| K173 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/upstream.mjs` | `third-party/sheetjs` | Read SheetJS 0.20.3 from the plugin and preserve the browser file boundary. |
| H083 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/composer.mjs` | `third-party/dsh` | Use bundled host excerpts for the input bar, model selection and theme. Credentials and grant lifetime remain with the host. |
| H084 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/sheets-engine.ps1` | `CARGO_NET_OFFLINE` | Compile local native sources using locked dependencies and the offline toolchain. Abort on build failure. |

Shared plugin 6764c3cc2e6488c25728d410b24ad4be8d955672. The shared panel, 303 renderer and preload assets, and spreadsheet sources match 0.30.16. Windows passed 425 checks. The two Linux-only cases passed among 63 on Ubuntu. All four migration checks passed. Paired and model-free runs passed with read-only Office 16.0 checks. Concurrent local Word edits remain outside this migration commit. Web used a Java stub and a partial kernel. Enterprise identity and an independent Linux deployment need separate acceptance. See docs/verification/SHARED-PACKAGES.md in the shared plugin repository.
