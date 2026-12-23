# Document workbench cleanup ledger for both build targets

English | [中文](office-retention.zh.md)

2026-12-23. P07, P09, U01. Apply shared plugin commit `026c725ffa8a4da6fbabdff54dbee54c7967f296` before checking this ledger. The [paired build process](../../../zhixun-plugin/plugins/zx-office/docs/architecture/SHARED-PACKAGES.md) for development candidate 0.30.17 changes only local teardown. The base, host interfaces, permissions, preinstalled version and production release status are unchanged.

| ID | Parents | Stage | File | Locator | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K174 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/verify-web.mjs` | `ZX_OFFICE_TEST_ARCHIVES` | Run after successful Web verification and teardown. Skip explicit archives, nested checks and single-editor runs. |
| K175 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/verify-dual.mjs` | `await finish?.()` | Run once after the last package check for both hosts. Skip historical pairs and failed runs. |
| K176 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/desktop-test.mjs` | `finishRuntime` | Require a closed local candidate preview and an unchanged installer. Exclude published and external integrated packages. |
| K177 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `rollbackVersion` | Use the previous accepted report digest for rollback. Before receipts exist, retain the nearest lower paired version. Keep current, newer and pinned versions. |
| K178 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `async function retire` | Reclaim staged files only by matching their relative paths and SHA-256 against the same release. Preserve archives, Linux manifests, offline inputs and evidence. |
| K179 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/runtime-retention.mjs` | `async function references` | Check runtime references in acceptance scripts and documents. Keep pinned, active, linked, changed or unverifiable files. Cleanup warnings leave the verdict unchanged. |

## Local verification on 2026-12-23

- Windows and WSL Ubuntu ran pack:all, verify:web and verify:dual successfully offline. The 0.30.17 receipt matches the SHA-256 of the comparison report. The original 0.30.17 archives remain in release/paired/0.30.17. The three files in each set passed their own digest checks.
- npm.cmd test passed 441 tests, including 16 retention tests. The two Linux process tests skipped on Windows passed on Ubuntu. The desktop repository passed 63 tests covering installer retention, pilot cleanup and packaging stages.
- An isolated replay of real archives removed both 0.30.15 staging trees and kept the manifest, 12 release files and the 0.30.16 and 0.30.17 directories. All 1,629 files in the local rollback version matched. A controlled run with simulated child processes showed a single final cleanup after four Web checks and a successful final comparison. Failure and historical paired checks triggered none.
- The build used a working tree with concurrent Word changes. The backup commit excludes them. Full Windows candidate installer preview and the enterprise Linux production environment were outside this run.
