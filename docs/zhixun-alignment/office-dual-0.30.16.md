# Document workbench 0.30.16 ledger update

English | [中文](office-dual-0.30.16.zh.md)

2026-12-23. P07, P09 and U01. Shared plugin candidate for ai-web fb22d56. The local inventory links both ways using the IDs below. F209 and preinstall 0.21.8 are unchanged. Deploy the matching Linux engine before the Web package. Desktop installs independently.

| ID | Parents | Stage | File | Locator | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K180 | P07 U01 | Pending | `plugin/plugins/zx-office/scripts/pack-all.mjs` | `xlsx-windows` | The shared pack:all entry builds Windows first, passes source and executable digests to WSL and stops on failure. |
| K181 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `sourceHash` | Compare native files, dependency locks and configuration. Exclude target, reject links and mid-build edits. |
| K182 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `buildLinuxSheets` | Build offline with locked dependencies and require exactly one XLSX executable reported by Cargo. |
| K165 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/scripts/build-linux.mjs` | `xlsxPair` | A separately supplied Linux binary is for debugging only. Verify all three hashes in the paired build manifest. |
| K166 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/scripts/verify-packages.mjs` | `verifyPair` | Rehash both packaged executables and current source. Archived pairs use their own receipt. |
| K167 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/tests/xlsx-pair.mjs` | `recalc_cells` | Test a synthetic workbook for leading zeros, stale cache, recalculation after edits, error values and source integrity. |
| K168 | P07 U01 | Pending | `plugin/plugins/zx-office/tests/preview-web.mjs` | `zhixun-office-preview` | The Windows trial installs only the target Web package with test identity, separate Linux storage and no live model. Closing exits the trial and retains user files. |
| H081 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `linuxCargo` | The build host calls local WSL Cargo with offline sources and lock file. Fail closed without an old binary fallback. |
| H082 | P07 U01 | Pending | `plugin/plugins/zx-office/tests/preview-web.mjs` | `staticOfficeFixture` | A temporary host grant connects to the Linux service with origin and certificate checks. Release processes and certificates on exit and isolate each workspace. |

Both archived executables were tested with the same workbook. Changing the input changed the result from 15 to 27. The Web trial used test identity, mock Java and a partial kernel. Full DSH entry, enterprise identity and independent production Linux deployment remain unverified. Printing is excluded. See docs/verification/SHARED-PACKAGES.md in the shared plugin.

The former build rows now use K180, K181 and K182. Resolve former IDs by branch. [ID migrations and checks](maintenance.md)
