# P15 · Windows packaging for People Insights

P15 · F305 K197 K199 K200 H089 H091 · 1.0.57 · beaec5a · The roster keeps the workbench theme and table. Names open employee profiles. Group, unit and department navigation on the left replaces search and filter controls. Source upgrades no longer block the accepted preview. 1.0.57 · RegisterV2 in PortraitSession.tsx uses scoped unit and department paths. LocalRoster.tsx loads page photos. The bridge.mjs and portrait_v2.py readers check the local snapshot. Feitai jobSkills matches declarations to requirements by job ID. preview-pilot.ts calls verifyPreviewPeople in preview-hr.ts for the shared path and two nonempty data files only, failing before reset if absent.  package-windows-preview.mjs checks versions and hashes during packaging and acceptance. Startup ignores source versions and build pins. Update the plugin and scripts/zhixun-hr-preview.json before switching the verified local database and integrated package. Keep access controls, tags and a rollback snapshot. Windows RC2 integrated-GajqNr and menu option 1 passed duplicate department name isolation, pagination on return, theme and Feichuang checks. Eight plugins. Executable SHA-256 4acc20283c269e71e265379c100fd007da1408bf63eb09a4499319a5eb697372. Plugin main merge e7c6131. Development preview only. Web and Linux production remain unverified.

P15 · F305 K197 K199 K200 H089 H091 · 1.0.55 · be8564a · The Windows integrated preview and standalone entry share data/engine. Normal startup checks the database files, source version, pins, installed version and client and service digests. preview.cmd · apps/desktop/scripts/preview-hr.ts · verifyPreviewPeople runs before reset or launch and releases staging on failure. Update the shared plugin and scripts/zhixun-hr-preview.json first. Verify both candidate and menu option 1. Preserve local data and tags. Monthly fixtures require explicit selection. Windows RC2 integrated-SprScJ and the default executable match SHA-256 7744658e127cdc2e2394e2ddf68e11c250b0e711dd34b9c1fc2f17a212755308. Eight plugins and menu option 1 verified. Plugin main merge 563a963. Local development only. Web and Linux production remain unverified.

P15 · F305 K197 K199 K200 H089 H091 · [Organization structure and staffing](portrait-insight.md) · 1.0.53 · 57249d6

Use plugin 57249d6a5a53ecff0af97bd04bc7362365665def with Windows RC2 96e806b54 and the updated pins. scripts/zhixun-hr-preview.json fixes archive 85a81294ad1de60158eb7439527fda73f668a405a68de67d25d27ff9fea71c23. The package excludes source data and planning files. Keep 1.0.49 for rollback. Parallel 1.0.54 and its December records remain standalone.

Plugin 57249d6 passed 272 tests with the synthetic snapshot, standalone Electron and 15 viewport widths. Candidate integrated-ppN5Kk and menu option 1 match SHA-256 03a8b44ed085f748366943f695bc434f1de81037fd727a598685eff32b22eba8. Checks cover 7 units, 16 departments, 4 roles, 3 years, 4 staff groupings, chat, 7 employee dimensions and cleanup. Web and Linux await validation. Development only.

P15 · F305 K197 K199 K200 H089 H091 · [Staffing, workload and delivery in organization profiles](portrait-insight.md) · 1.0.49 · 2026-12-28

Windows RC2 build baseline be6a502af. Plugin revisions 6ecb8cd, b3d99f8 and 1b33d82. Pin 1.0.49 archive SHA-256 966f458c61daed88742a3c715c59c4fe66388af8d928844768e7a858fb2b0b43. Retested end-of-page navigation before accepting integrated-FiyeL3. Only the local monthly data path uses the 55-table fixture. Retain 1.0.47 with its 53-table fixture for rollback. Exclude the independent 1.0.50 through 1.0.52 builds and their local data.

All 268 plugin tests and standalone Electron checks passed for b3d99f8 and 1b33d82. The synthetic 55-table fixture covered 72 organizations and 224 navigation actions. integrated-FiyeL3 and menu option 1 matched SHA-256 67bf7cdd58614144bcaae99d334ff6210da32f71a82fe8ea4fd1c1baed33dc4f. Accepted for Windows development. Web and Linux remain unverified. Unreleased.

P15 · F305 K197 K199 K200 H089 H091 · [Topic navigation in organization insights](portrait-insight.md) · 2026-12-28

Baseline 76c49a947. Tested the a69fe36 annual planning candidate for 1.0.46 with SHA-256 da26ba84454a06920a83a2dd3761061eb1b0017245f91ceed3c080b2c1313501. Next, scripts/zhixun-hr-preview.json pins the 4e77fe7 archive b62c7f0efbd421cf701c9ccd1175f0fa1add53e5b20340a2b2449c3f713400e7 for 1.0.47, including the client and 21 skill files. Verified the integrated Windows installer before promotion. Kept the previous 1.0.45 package and monthly snapshot for rollback. 3bf1860 changes test scripts only. The standalone 1.0.48 plugin is outside this package.

All 268 plugin tests and standalone Electron checks passed. The 1.0.46 integrated-OzzQWL candidate verified annual planning first. Windows RC2 integrated-q6QIdV and default menu option 1 verified three cards, on-time delivery rate, topics and drill-down for 1.0.47. Development preview only. Web and Linux remain unverified. SHA-256 46a3969c476f135618a1443d34c926c93531ee7f17366cae52aae3aebefa8ff2.

P15 · 1.0.45 · [Photo entry cards](portrait-insight.md) · F305 K197 K198

Pair plugin 88e14b9 with the Windows RC2 desktop baseline 165dc8521. scripts/zhixun-hr-preview.json pins archive bd8b7d053d5b06d384baf646613ae9a13817f3c487e785f43d12a5b3b5630abd and client 1fce6451d0517adb097530e6cd523ecb2787681604f9785ab3fe4bfd8822b4de. The index.js digest matches 1.0.44. Keep all 18 labels and 21 skill files. Run npm.cmd run pack:release --offline in the plugin, then pnpm run package:desktop:win:x64:pilot in the desktop root. Preserve local data and the previous default for rollback. The plugin has no dependency on other workbenches.

266 plugin tests and six standalone widths. Windows RC2 integrated-vIckoJ candidate and default option 1 verified one image, three entries and all four organization and seven employee dimensions. Unreleased development preview. Installer SHA-256 is 9ebbc770485bd6288b7ff43284a449163e46358e7e284beaad82b34f22b902d0. Checked one copy of src/entry-light.png in both installed clients under app.asar. Run portrait-v2-check.mjs with HR_VERIFY_LIGHT_ENTRY=1 to check buttons, three panels, the roster, the knowledge base and return navigation. Keep the 1.0.44 data and acceptance workflow.

P15 · 1.0.44 · [Organization profiles](portrait-insight.md) · F296 F304 F305 K197 K198 K200 H089 H091

First verify ad3fa58 (1.0.43) in integrated-nJehub. The previous default integrated-0854MO was accepted. Then pair 36e33c4 (1.0.44) with scripts/zhixun-hr-preview.json. Keep the V2 single archive check. The standard SHA-256 is ac04c17f361be82d9bf59ed50e5288fdb5efac57f8e44a2080373cea5e7977b2. Verify 18 labels, 21 skill files and both client and server digests. Older photo builds are excluded. The plugin runs independently of Office and Visual Workbench. Production preinstallation is unchanged.

Run pnpm run package:desktop:win:x64:pilot in the desktop root. The integrated integrated-zaBpvW candidate keeps Python and demo databases outside the installer. With no ZHIXUN_HR_DATA_DIR or ZHIXUN_HR_PYTHON override, preview.cmd prefers a complete data/monthly/engine pair and data/python/Scripts/python.exe. Incomplete inputs retain earlier lookup behavior. Keep databases and Python local, preserve local-data and keep bundled data optional.

P15 · 1.0.44 · 36e33c4. 266 tests. Checked 70 organizations and 1,532 employees. Windows RC2 integrated-zaBpvW candidate and default menu option 1 passed scope, monthly report and card checks. Unreleased. Web and Linux pending. Checked the manifest, retired P05 packages, Word landing page and Zhixun identity, Visual startup, HR knowledge base, child scopes, employee return and staging cleanup. Candidate and default SHA-256 match the accepted b4f985383f4ade8aabb12030252e0fc2e5e940f5c2aecf30915f8444cecbba3f. Run node --import tsx scripts/zhixun-development-preview.mjs --accept with the absolute candidate directory and that digest. Recheck using node --test scripts/zhixun-alignment/tests/preview-entry.spec.ts scripts/zhixun-alignment/tests/package-windows-preview.spec.ts. Earlier records follow.

P15 · K198 F305 · 1.0.41. Build both basic and local portrait archives from 7651e3a. Pin versions and hashes in `scripts/zhixun-hr-preview.json`. `scripts/package-windows-preview.mjs` verifies 16 labels and 21 skill files. Chart, left navigator and group title replace directory, trend and alerts. Run `node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts` to check rejection of stale and incomplete archives. Promote and run `--accept` only after integrated acceptance.

P15 · K198 F305 · 1.0.40 · Plugin 92859db. Build the basic and local portrait packages offline before pinning both archives and client and server SHA-256 values in `scripts/zhixun-hr-preview.json`. `scripts/package-windows-preview.mjs` keeps 21 skill files and extends the 12 labels with HR Knowledge Base, Organization Directory, Group Trend and Monthly Alerts. `node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts` checks all 16 labels, omissions and digest mismatches for both packages. Validate in a separate directory before promotion and `--accept`. The redesign adds no plugin dependency.

K201 · 5353f83 · 1.0.39. K197 K200 H091 F305. scripts/reorganize-feichuang.py assigns 402 Feichuang staff to 14 departments. runtime/profile_queries.py counts first group hires. src/scope-insights.ts shows 10 newcomers among 20 Intelligent Products staff. Pair with FC14. Preserve the original file and personal tags. Separate results by release. Internal transfers retain group seniority. K201 · Plugin 6688a94 tests/feichuang_test.py, portrait_source_test.py, profile_coverage_test.py and 260 tests passed. Windows RC2 integrated-rCvJyv and the shortcut verified headcounts, the 50% share and staff affiliation. Local development preview only. Unreleased. Linux production pending.

P15 · K198 F305 · 1.0.38. Build the standard and local portrait archives offline from shared plugin 302aef8 before pinning their archive and module hashes in scripts/zhixun-hr-preview.json. The 21 skill files are unchanged. scripts/package-windows-preview.mjs verifies both profile entries, insights and nine dimensions in place of the two prior overviews. c3f0c37 only updates acceptance scripts and developer notes. Exercise both bundles with HR_LAYOUT=leadership. Photos and the demo database remain local.

K201 · aa75450 · 1.0.37. src/demo-rules.ts uses managedPortraitKeys to combine 21 reusable portrait observations with 15 base rules. The gallery, manager and reference picker share 36 entries, 20 for employees and 16 for organizations. The remaining 81 descriptions stay in portrait evidence. Keep historical aliases and rule dependencies on upgrade. Use each organization’s own reported share for age and retain the net increase as a headcount. K201 · Run node --test tests/portrait-tags.test.mjs for nine dimensions, evidence and boundaries. Offline Edge verified all three lists. The standalone plugin opened with 36 entries. Windows RC2 development package. The selection applies only to seed entries. Copies and newly created tags remain available. Unreleased.

K201 · 5057ff1 · 103fbe1 · In 1.0.36 Workbench.tsx opens AnalysisDemo.tsx directly on the tag gallery. Cancelling exit preserves the session. Confirming returns home and clears session changes. Keep one entry on upgrade. Retire the previous workspace and its return button. Preserve both databases and preview data. Run scripts/portrait-electron.mjs with HR_LAYOUT=engine to check five sections, 117 tags and re-entry. P15 F305 · Desktop shortcut option 1 opened the gallery directly. The Windows RC2 candidate passed field reuse across travel and finance, four-step creation, task execution and tracing two organization insights. Local session only. Unreleased. Installer SHA-256 df44d34965e5dd96077006936291f151ad1848820326ef560f85f84b76032852

1.0.36 · 33ba119. scripts/zhixun-hr-preview.json pins both archives. On upgrade run node --test tests/review-traits.test.mjs for group validity, thresholds, suggestions, negation, traits and follow-ups. Use HR_LAYOUT=profile-height with scripts/profile-height-check.mjs to check grouped labels and evidence.

1.0.35 · 5f4ab73. Check both archives against scripts/zhixun-hr-preview.json on upgrade. Run node --test tests/demo-playback.test.mjs tests/rotation.test.mjs for chat and drill timings and cancellation. With HR_LAYOUT=profile-height scripts/question-toggle-check.mjs measures time to first output and completion in organization insights and an employee dimension.

1.0.34 · 0182f1a. Verify both archives against scripts/zhixun-hr-preview.json after upgrades. Run scripts/profile-height-check.mjs with HR_LAYOUT=profile-height. Check the same left launcher on both insight pages, focus, collapse and reopen, report restoration and removal of the old control.

1.0.33 · a9c26a8. scripts/zhixun-hr-preview.json pins both packages. For upgrades use HR_LAYOUT=profile-height and scripts/profile-height-check.mjs to check the first group, map placement and count, city selection and period changes.

1.0.32 · d3019a5. Pin both archives and source in scripts/zhixun-hr-preview.json. Run npm.cmd test and data/python/Scripts/python.exe scripts/personnel-rollup.py. Check HR_LAYOUT scenarios scope-coverage, executive and roster-sample using selected employees only. Verify the integrated candidate and default executable separately.

K200 K201 F305 · 1.0.31 · bd26f4b. scripts/zhixun-hr-preview.json pins both archives with portraits.5. Run scope-coverage and executive on the standalone plugin, then roster-sample on the candidate and default previews for five tabs, performance evidence, reporting and follow-up questions. Windows development only. Unreleased.

K200 K201 · 1.0.30 · b7e13a2. F305 pins both archives, shipped files and guides in scripts/zhixun-hr-preview.json. HR_LAYOUT=roster-sample checks only two directory entries across five tabs in the standalone, candidate and default builds.

P15 K199 K200 F305 · 1.0.29 · 89321c0. Pin basic and portrait archives in scripts/zhixun-hr-preview.json after building both. Verify independently before executive and profile-height on candidate and default Windows previews. Retain the RC2 entry and local data.

P15 · K197 K200 K201 F305 · 1.0.28 · 46f476b. Build basic and portraits.5 packages, then pin versions, Competencies and checksums in scripts/zhixun-hr-preview.json. Test independently and run executive and profile-height on candidate and default RC2. Preserve shortcut and local-data.

P15 · K197 F305 · 1.0.27 · fe39746. Verify both archives before updating scripts/zhixun-hr-preview.json. Run HR_LAYOUT=profile-height on the candidate and default builds. Launcher, data isolation and permissions remain unchanged.

P15 · K197 K199 K200 K201 F305 · 2026-12-27. Build both shared archives from 1.0.26 · a70371f, then check scripts/zhixun-hr-preview.json and the nine view resources before the combined Windows build. Basic SHA-256 `1ef809eb7eca42f9b210f4397e060d0c00d0a6c32bd30382a465a2772049f4fa`, 1.0.26-portraits.5 `2823ca4ff50622ebe2fe363d84b7bc3eac07d2db0fbb7deffabd6e532d89789d`. Verify [collapsed chat and colors](portrait-insight.md). Local preview only. Preserve existing data and the previous accepted build.

P15 · K197 K199 K200 F305 · 2026-12-27. Build both shared plugin archives from 1.0.25 · 540b185 first. Verify nine views, scripts and digests against scripts/zhixun-hr-preview.json before the combined Windows build. Retest [rotations and progress](portrait-insight.md). Basic SHA-256 `dd4cafbb428043c6b523c690f045e0ae827fedaab067410c0643a7f108d69711`, 1.0.25-portraits.5 `024d4ad0dc83a2c86fd19260631479fe700b94e8f4476e58642f361ab395911d`. Local development only. Skip mismatched candidates and keep existing data and the accepted fallback.

P15 · K200 K197 F305 · [360 feedback and nine dimensions](portrait-insight.md) · Plugin 76136b2. scripts/zhixun-hr-preview.json pins the new dimension name, hr-competency guide and examples, ordinary and portrait builds. Integrated preview uses the portrait build. Existing local data stays read-only and outside Git.

1.0.24 · `064b6c6be3bb4190623f8c620615eeeda0770648ad754a3c0b1ea3b60bae0560` · 1.0.24-portraits.5 · `c080ef1d08ad25c8a8481fdc100f0526e7b9194c9e0729e0f481a1a3084dbc65`

P15 · K200 K197 F305 · [Department and employee insights](portrait-insight.md) · 2026-12-27. Check 1.0.23 and 1.0.23-portraits.5 against plugin commit cf74f8b. scripts/zhixun-hr-preview.json pins both archives and their client and runtime digests. Windows RC2 integrates the portrait version. Keep K201 and the two database boundaries. Compare both depths with the 1.0.16 panels and verify navigation from composition to employee contribution. Stop replacement on a digest mismatch. See [development preview](windows-development.md).

P15 · K200 K197 F305 · [Management readings and emphasis](portrait-insight.md) · 2026-12-27. Shared plugin 45afd2f retains K201 shared sources from 1.0.21. Verify 1.0.22 and 1.0.22-portraits.5, then pin the source and file hashes in scripts/zhixun-hr-preview.json. The integrated preview uses the portrait package. Tag criteria, both databases and host permissions remain unchanged. Check panel order at both depths with the single contribution title mapping. On any hash mismatch, keep the accepted build. See the [development preview](windows-development.md) for desktop status.

P15 · [Analysis engine](portrait-local-data.md) · 2026-12-27. K201 · 642ddc6 · P15 F305 Windows RC2 preview upgrades 1.0.20 to 1.0.21-portraits.5, preserving both databases and preview data. Configure travel and finance examples under Data sources and reuse their fields. Build plugin 642ddc6 first and pin both archives in scripts/zhixun-hr-preview.json. Candidate integrated-olY02E and the desktop shortcut use the same artifact. Checked eight plugins, P05 exclusion, Office home pages and branding. Menu option 1, two organization reviews, task #72, both results and source references passed. Verified both program directories released after exit. 233 plugin and 29 preview tests passed. SHA256 19db50de2514dc9504190953612a264874037540623304f9c062943c324f34e1. Local examples only. No live MCP or production release.

English | [中文](portrait-pack.zh.md)

## Requirements
The root pilot command on RC2 and main must build one integrated Windows candidate with both overviews and all nine dimensions without manual assembly. Preserve employee installations, preview data, local photos and explicit test manifests. Reject missing or replaced packages and allow a retry with verified inputs.

## Design
F304 and F305 reuse the combined manifest and isolated output. K197 and K198 pin the tested HR artifacts. F303 and H089 through H091 retain existing permissions and APIs. Builds make no model or data calls. Local portraits are optional. A development package never overwrites the active shortcut.

## Implementation and tests
Test the default and explicit paths, stale artifacts and missing views. Verify client, server and skills in the installer. Build from main in an isolated workspace and test both roles across all 44 combinations. Development acceptance does not imply employee release.

## Build

Run `pnpm.cmd run package:desktop:win:x64:pilot` at the desktop repository root with the existing offline Windows x64 toolchain. Keep the public plugin repository alongside the desktop repository or set ZHIXUN_PLUGIN_ROOT and ZHIXUN_OFFICE_SOURCE. Prepare the Office pair and report, registered drawer, code and visualization inputs as described in [Windows development](windows-development.md).

scripts/package-windows-preview.mjs reads plugins/zx-hr-profile/release in the shared plugin repository. It prefers zx-hr-profile-0.1.40-portraits.5.tgz, otherwise it selects zx-hr-profile-0.1.40.tgz with generic avatars. If the archive is missing, use installed dependencies and `npm.cmd run pack:release --offline` in the shared zx-hr-profile folder. Photos, roster mappings, caches, executables and local settings stay out of Git. Packaging never refreshes snapshots or calls the model or WeKnora. A new machine still needs its data connection and fixed snapshots.

The command creates input copies, plugins.json and environment.json in apps/desktop/.desktop-build/integrated-*. The candidate is desktop/DCE SUPER HARNESS.exe. Only a passing installer gets people-verified.json. Replace invalid inputs with the approved artifacts identified by scripts/zhixun-hr-preview.json. Recheck all 44 combinations and 21 interpretation resources before changing digests and the plugin revision. Retain the previous binary, running preview, shortcut and local-data. F304 promotion remains separate.

## Scope

Explicit DSH_DESKTOP_PLUGINS_MANIFEST keeps custom and single-workbench behavior. Use `pnpm.cmd run package:desktop:win:x64:pilot:standard` for the original five-plugin pilot. The app-level command and employee manifest stay unchanged. Never distribute a local demonstration candidate to employees. A delivery override alone fails closed. H089 to H091 retain existing API, permission, cache and recovery behavior. K197 and K198 gain no runtime dependency. F304 and F305 affect assembly and verification only. The explicit standard command needs no user data migration.

Run `node --test scripts/zhixun-alignment/tests/package-windows-preview.spec.ts`. Local 7za extracts the packaged app.asar to verify the plugin identity, client, server, two overviews, nine dimensions and skill resources. The verifier removes that temporary copy. Test desktop navigation separately.

Use the system SDK when available. Offline machines can configure an absolute offlineRoot in windows-offline-tools.json under the ignored apps/desktop/.desktop-build folder. Provide dotnet/dotnet.exe, nuget and offline-feed under that root. Only the integrated build child receives these settings. An existing DOTNET_ROOT takes precedence.

## Windows verification

2026-12-25 · Windows x64 checkout bdf6c0da6 based on desktop main f56b701f0, shared plugin 80ec4ff. The normal root command built eight plugins. All 11 gates passed. Installer SHA256 `a203c6ab5c04b1de509034946ce50bc77b5535c5723639211914554d4938d0de`. Verified packaged versions, code digests, 21 resources and retired plugin exclusion. The isolated desktop passed branding, three Office home screens, both roles for both levels on two overviews and nine dimensions (44 combinations), readings, six department portraits, department hours and return to the roster. The generic avatar path passed manifest assembly for eight plugins only. Build host Node 24.22.2 emitted an engine warning. Packaged runtime 24.22.3. The active binary and data were preserved. No business data, online model or Linux checks. Unreleased.

[Local HR data in 0.1.49](portrait-local-data.md) supplies the current integrated candidate. The launcher detects the shared plugin data directory. The archive contains its README.
