# Verification log

English | [中文](verification.zh.md)

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

2026-12-23　The isolated Host and Chromium ran the pilot, integrated, frozen development, Governance and Ontology manifests on Windows. Tests covered Office scenarios and saving synthetic memory. See [results and scope](desktop-rc2.md). Installer and production checks remain open.

[Index](README.md) · [Versions](versions.md) · [Scenarios](parity-cases.md)

## 2026-12-22 inventory

**Register checks.** The 62 entries link to 284 base, 155 plugin and 73 host or supporting interface rows, totaling 512 details with 769 relationships. The pilot overlay has 69 fields including 26 component disabled flags. Checked personal writes and managed actions. Six in-memory mutations failed as expected, covering a missing link, unknown ID, reversed switch, missing allowlist row, wrong interface parent and changed denied prefix. See [maintenance](maintenance.md). Static consistency only. No upgrade, installer, cross-host or production permission tests.

| Scope | Evidence and findings | Open checks |
| --- | --- | --- |
| Desktop files | Mapped all 607 paths differing between upstream and the recorded desktop tree. Checked plugin directories, package metadata, bundle versions and pending paths | Verify behavior, especially storage, permissions, missing snapshots and compiled output |
| D03 integrated preview | Before capture, assembly stopped at the drawer version assertion. Source was 0.1.13 and the manifest pinned 0.1.12. Office has another discrepancy | No full preview available for acceptance. Versions unchanged. Verify signed artifacts and actual clients |
| U01 and U06 Office | Local `plugin-project/zx-office/docs/verification/OFFICE-DUAL-RUNTIME.md` records Windows candidate 0.29.54 and staged Linux trials as work in progress | Coverage is partial. Verify production Web and the current full desktop package separately |
| S01 through S05 | Reviewed governance code, protocols and console notes covering 66 sources | No live connection or on-site checks of permissions, artifacts or client receipts |
| P01 through P14 | Twelve source directories. Two market directories produce one artifact. Office capabilities share a package. See [plugin relationships](plugin-contracts.md) | Dual host tests remain open. Verify optional installs and deployment per environment |

## Prior evidence

These results come from the [earlier comparison](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/alignment/web-release-0.0.1-20261222/docs/zhixun-alignment/baselines.md). This inventory did not rerun business regressions or upgrade the client.

| Scope | Recorded results | Limits |
| --- | --- | --- |
| Web c9d271c · Windows | Passed 25,980 DSH checks, patch replay, 575 site and SDK tests, type checking and Vite build. Serial rerun passed after a parallel port warning | Actual Chrome 86 and the production Linux backend remain unverified |
| W01, W04, W06 · Chrome 159 | Local build with mocks covered identity, personal memory and branching | Only scripted synthetic scenarios |
| Desktop at the earlier baseline | Three ui-chat test files passed 241 tests | Retest the current installer and employee environment separately |
| Office scenarios | [Overall verification](../../plugin-project/zx-office/docs/verification/OFFICE-VERIFICATION.md), [reopening](../../plugin-project/zx-office/docs/verification/OFFICE-CONVERSATIONS.md), [Word pilot](../../plugin-project/zx-office/docs/verification/WORD-PILOT.md), [Excel evaluation](../../plugin-project/zx-office/docs/verification/EXCEL-EVALUATION.md) | Results apply to the recorded packages, software, data and branches. Verify a full release independently |

## Adding results

Append the ID, date, requirement, repository and revision, artifact version and digest, host and backend, test identity type, synthetic input, steps, expectation, observation, recovery, evidence location and gaps. Append retests while keeping earlier failures and versions. Keep sensitive material, complete logs, user data and raw screenshots in controlled local storage.
