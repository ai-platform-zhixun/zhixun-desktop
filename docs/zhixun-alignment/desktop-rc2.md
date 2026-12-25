# Zhixun Desktop migration to the Web base

English | [中文](desktop-rc2.zh.md)

**F297 · K183 · H077 · H085**  On 2026-12-24 desktop retired Memory Lite and three companions. The standard package has 5 plugins and integrated and frozen previews have 7 each. Earlier chat and plugin checks are historical. [Acceptance](verification.md)

**Desktop development and default preview**  Since 2026-12-23, use `D:/AI_Project/zhixun-desktop` on `upgrade/desktop-web-rc2-20261222` for DSH 0.3.0-rc.2. Keep 0.2.2-rc.5 at `D:/AI_Project_Dev/zhixun-desktop-legacy` for rollback and comparison only.

The desktop shortcut `DCE SUPER HARNESS` runs `preview.cmd --menu` in a normal window. Enter or 1 starts the new Windows Desktop client. Option 2 requires RESET to back up and clear preview data before launch. Option 0 cancels. Use `preview.cmd --direct` only to skip the menu explicitly. To compare versions, exit fully, open `智询 0.2.2-rc.5 回滚与对照` and choose 1. Exit again, open the default shortcut and press Enter to return to RC2. Each checkout has its own `dist/dce-super-harness/preview/local-data`. Old sessions, settings and employee keys are not copied automatically.

D04, D02, P12 · F296　The application package was reused. If the adjacent server is absent, the launcher uses the Git common directory to find the development market public key and code project. Explicit settings take priority. Plugin packaging, host interfaces, employee installations and Web are unchanged. [Desktop switch checks](verification.md)

[Customization index](README.md)

[Plan](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/upgrade/desktop-web-rc2-20261222/docs/superpowers/plans/2026-12-22-zhixun-alignment.md)

The 2026-12-22 migration preserves Desktop behavior at the backup cutoff on `upgrade/desktop-web-rc2-20261222`. Source changes, automated checks, acceptance and release are separate decisions. The existing checkout, default branch and installed client remain in place.

## Compare and recover

| Reference | Evidence |
| --- | --- |
| Previous Desktop | DSH 0.2.2-rc.5. Repository start `c824dee70`. The local snapshot `2fcdad785` on `backup/pre-web-rc2-20261222` includes working changes. Shared Office has a separate backup |
| Web | `release-0.0.1` commit `c9d271c4c` pins DSH `9c4c950c8`. The root tree matches official commit `3c8592f54` at `9b84a48b023148cdd088045346d0829b2f43b9cd` |
| Clean Desktop | `641b09b2e` shares that tree. Desktop uses React 19.3.1. The separate Web build preserves React 18 and Chrome 86 support |
| Changes | Use `git diff --stat 641b09b2e HEAD -- apps packages vendor` for new customizations and `git diff 2fcdad785 HEAD -- plugin-project` for the frozen Desktop plugins on the original machine. See [baselines](baselines.json) |

The local `zhixun-desktop-archives/pre-web-alignment-20261222-2147` archive includes source snapshots, working changes, preinstalled inputs and the previous installer. Follow its README to check hashes. The installer SHA256 is `e956780c4ff5207320c90f043adce568ce35cce1c795527317ed43e57d42b895`. Run the candidate with isolated data. If it fails, stop it, keep logs and use the existing installation. Do not point the previous client at candidate data or restore Git history without authorization.

## Scope and acceptance

- The [62 entries](customization-ledger.yaml) retain the original 652 Desktop paths. The new [288 base](base-customizations.md), [161 plugin](plugin-capabilities.md) and [80 Host](host-interfaces.md) items total 529. `targetMoves` maps relocated sources. `targetOnly` marks additions. A locator check proves presence only.
- Test employee switching across enterprise login, managed model defaults, MCP redirects, personal settings, history and workspaces. Check unauthorized calls, identity isolation and recovery after a failed exit.
- Office migrated to `tool-document`. Check general Office, Word, Excel and PowerPoint skills with synthetic materials. Open results from cards and the sidebar, save a copy, reopen, cancel and exercise corrupt and read-only files. Compare original hashes. Visual Workbench uses the native registry with normalization before authorization. Verify mixed batch rejection, project switching, saving and reopening.
- Test each workbench independently through installation, launch and removal, then verify optional integrations. Separate the pilot from development versions. See [patches](upstream-patches.yaml) for affected paths, tests and removal criteria.

## Windows verification

Use Node 24.24.0 and pnpm 11.28.5. Prepare the offline store, [pinned plugin archives](../../apps/desktop/config/windows-packaging/pilot-inputs.json), shared Office project and plugin builds. Start a fresh PowerShell session in this checkout. Check missing inputs against the cache and use the locked Electron version.

```powershell
$env:ZHIXUN_OFFICE_SOURCE = 'D:\AI_Project\zhixun-plugin\plugins\zx-office'
$env:DSH_DESKTOP_PLUGIN_ROOT = Join-Path $PWD 'plugin-project'
node scripts/link-office.mjs
pnpm.cmd install --offline --frozen-lockfile
pnpm.cmd run build:artifacts
pnpm.cmd run build:desktop
pnpm.cmd run typecheck
node scripts/zhixun-alignment/verify-baselines.ts
node scripts/zhixun-alignment/verify-ledger.ts
node scripts/zhixun-alignment/verify-upstream.ts
node --test scripts/zhixun-alignment/tests/*.spec.ts
node --test apps/desktop/tests/*.test.mjs
node scripts/verify-workbench-lifecycle.mjs
node --import tsx scripts/zhixun-alignment/verify-bundles.mjs
```

Before `pnpm.cmd run package:desktop:win:x64:pilot` prepare Electron 44.11.5, Node 24.22.3, offline Python packages and the .NET SDK and NuGet dependencies for Windows helpers. The pilot pins Office 0.21.8 and Worktable 0.1.12. Temporary candidates require specific names, versions and SHA256 hashes. The old sidebar uses the new split Session interfaces. Archives stay intact and the Host still checks compatibility.

## Integrated preview variants

Prepare Skills Manager 0.1.3 and offline dependencies, then run npm.cmd run pack:release in Code Workbench and Visual Workbench. Both previews add those workbenches. The integrated preview retains the pilot Office and Worktable versions. The frozen variant also needs the original Office 0.30.0 and Worktable 0.1.13 archives. Do not substitute later shared builds. Each variant passed layout, Host import and client entry checks for eight plugins and thirteen archives. These checks do not exercise rendering or user actions.

```powershell
$folder = Join-Path $PWD 'apps/desktop/.desktop-build/integration-evidence'
try {
  $env:DSH_DESKTOP_PLUGINS_MANIFEST = Join-Path $folder 'preview-plugins.json'
  node scripts/zhixun-preview-manifest.mjs $env:DSH_DESKTOP_PLUGINS_MANIFEST
  node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --integrated
  $env:DSH_DESKTOP_PLUGINS_MANIFEST = Join-Path $folder 'frozen-plugins.json'
  node scripts/zhixun-preview-manifest.mjs $env:DSH_DESKTOP_PLUGINS_MANIFEST --frozen
  node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --integrated --frozen
} finally {
  Remove-Item Env:DSH_DESKTOP_PLUGINS_MANIFEST -ErrorAction SilentlyContinue
}
```

## Host and browser regression

- Run `pnpm.cmd exec vitest run --retry 0 --config vitest.e2e.config.ts apps/cli/tests/web-agent-presets.e2e.ts`. All 55 checks passed, covering enterprise Standard mode, branded prompts, managed model selection, new sessions, switching and Host restart. No live model calls were made. Desktop uses its own remote-config dependency. Tests distinguish PowerShell and Bash and use a synthetic value for search registration.
- Run `pnpm.cmd run build:web`, set `DSH_PLAYWRIGHT_EXECUTABLE_PATH` to an existing browser and `DSH_SNAPSHOT=replay`, then run `pnpm.cmd exec vitest run --config vitest.web.config.ts apps/web/tests/enterprise-workspace-migration.e2e.ts`. Both legacy directory cases passed with the local Chromium build 1217 against the Desktop repository test frontend.
- In Governance run `npm.cmd run pack:offline` and `npm.cmd run verify:pilot`. For Ontology run `npm.cmd run pack:release` and `npm.cmd run pilot`. Set `DSH_DESKTOP_PLUGINS_MANIFEST` to the respective output plugins.json and run `node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --workbench=zx-governance` from the repository root or use `--workbench=zx-data-workbench`. Each manifest passed layout, Host import and client entry checks for seven plugins and eleven archives. Start a fresh shell before checking the default pilot.

### Desktop plugin activation

On 2026-12-23 the Windows Chromium build 1217 probe loaded Desktop metadata, the deployment overlay and actual plugin archives in an isolated profile. The managed skill library and fixed Standard mode were active. Requests to external browser origins were blocked. Any inactive selected plugin fails the run. The temporary Host uses replay mode with synthetic data and no employee key.

Run `pnpm.cmd run build:web` and point `DSH_PLAYWRIGHT_EXECUTABLE_PATH` at an installed Chromium executable. Add `--browser` to each `verify-bundles.mjs` command above. Unset `DSH_DESKTOP_PLUGINS_MANIFEST` for the default pilot and keep the matching manifest and flags for each other variant. See the [browser test](../../apps/web/tests/zhixun-pilot.e2e.ts).

- The first probe caught legacy root access in the memory plugin. Candidate assembly now uses the Cordis `Context.root` symbol. The main plugin and its three extensions activated. The original tarball remains intact.
- The pilot, integrated, frozen development, Governance and Ontology runs created a first Session, filled and cancelled all five Office examples, opened and cancelled the file picker, saved a synthetic personal preference, returned from Personal and opened Office home. The integrated and frozen development runs also switched to Visual and Code.
- Governance opened and returned. One parallel run exceeded 15 seconds waiting for the first Session. Two isolated runs passed. Allow 45 seconds for the first load with all plugins and require a successful Session. Ontology disappeared when its embedded React DOM conflicted with Host React. After sharing Host React and React DOM it loaded the six-table sample and returned.
- The browser scaffold now preserves the deployment preset. Previously its default removed fixed mode and left a preset tool waiting for a disabled plugin manager. The change is confined to tests and retains deployment permissions.

### Office editor and recovery

- Verify each original SHA256 before [adapting Office](../../apps/desktop/scripts/pilot-candidate-office.ts) in scratch storage. Stop on unexpected input. Retire each transformation after testing the corresponding native plugin release.
- Pilot Office 0.21.8 requires an embedded engine. With `DSH_OFFICE_ELECTRON` unset, the browser test requires a 503 error, a disabled Create button and another request after Refresh. Previously the end of the recent-file lookup enabled creation even on failure. A successful embedded launch still needs packaged Desktop.
- For frozen Office 0.30.0 use the frozen manifest above. In an isolated test process set `DSH_OFFICE_ELECTRON` to the absolute path of a local preview Electron executable and run `node --import tsx scripts/zhixun-alignment/verify-bundles.mjs --integrated --frozen --browser`. Clear the variable afterwards. Optionally set `ZHIXUN_PILOT_SCREENSHOTS` to a local evidence directory. Allow only the scaffold origin and the loopback editor origin returned by this launch.
- Windows, Chromium 1217 and the Electron 44.7.0 preview engine loaded empty history and the model catalog. Word accepted text in a new draft, Excel rendered a new grid and PowerPoint showed the notes field. All three returned to Office home. Checked conversation and Office home at 1200 × 760 dark and 1440 × 900 light. No files were saved or live models used. Opening in installed Office applications, system clipboard interoperability and Electron 44.11.5 are pending.
- Use `modelController.catalog()` for model selection. Treat a missing first-use history directory as empty and propagate permission and other errors. Adapt both archives to asynchronous Electron 44 clipboard methods and test image, HTML and slide markers in memory.

### Workbench isolation

The five full manifests include other workbenches. On 2026-12-23 we added isolated runs. Use `verify-bundles.mjs --browser` with the corresponding manifest above and the flags below. Verify the source manifest before extracting only the sidebar, drawer and target workbench. Each test starts a fresh Host. Code uses synthetic source files and Governance uses no enterprise connection. Visual includes one additional offline chart sample archive. A missing target, unknown name or missing name must fail.

| Manifest | Additional flags | Windows Chromium checks |
| --- | --- | --- |
| Integrated | `--integrated --alone=zx-visual-workbench` | Start a dashboard from the welcome page and save a built-in portrait layout as a personal template |
| Integrated | `--integrated --alone=zx-code-workbench` | Build, validate and activate an index for two TypeScript files. Reopen and check the two-file count |
| Frozen development | `--integrated --frozen --alone=zx-office` | Use the preview engine above. Read empty history and the model catalog, create files in three editors, type a synthetic Word draft and return |
| Governance | `--workbench=zx-governance --alone=zx-governance` | The rehearsal produced eight clauses and exercised ten review actions. It returned clause 26 and refused an unrelated query. Scripted judgments do not measure answer quality |
| Ontology | `--workbench=zx-data-workbench --alone=zx-data-workbench` | Load six tables and return from the offline demo. Enterprise QwenPaw-Data requires separate acceptance |

These probes cover independent activation and the listed local tasks. Packaged restart, upgrade, revocation, removal, reinstallation, data retention and complete offline workflows remain open under the workbench lifecycle `docs/zhixun-workbench-lifecycle.md`.

## Windows x64 candidate on 2026-12-23

D03 covers eight plugins and thirteen archives from the frozen snapshot, including Office 0.30.0 and Worktable 0.1.13. The pilot defaults and the existing installation remain unchanged. DSH is at 0.3.0-rc.2. The employee UI still shows product version 0.1.0. Changes to shared Office after the snapshot are excluded.

The build used Electron 44.11.5, bundled Node 24.22.3, pypdf 6.21.4, .NET SDK 10.0.405 and VS 2022 Build Tools. Offline metadata was completed from local packages and locked digests. Native helpers compiled, document round trips passed and the runtime dependencies installed offline.

Running `pnpm peers check` against the generated runtime lock reported 19 DSH package version mismatches and missing React and React DOM peers across Skills Manager, Memory, Sidebar, Code Workbench, Office and Visual Workbench. Original declarations remain intact. Verify the modules supplied by the host, standalone loading and actions for each workbench before release. This evidence update changes no base switches, plugin capabilities or host interfaces.

The unsigned Windows x64 pilot from `a8c556fc6` is 500,233,999 bytes. SHA256 `f017cff31a0fbe00059feb20e75098d8098722d2c8042b197e16765a8114098a` matched the delivered file and all four isolated preview launches. The packaged runtime passed offline test plugin installation and removal, Office skill loading, DOCX, XLSX and PPTX conversion to PDF, image rendering and recalculation.

The extracted application reports Windows file version 0.3.0-rc.2. Using the preview-only Skip action, we checked the sidebar, Personal Workbench, sample dashboard, repository picker, memory management, plugin and skill pages, and the toolbar and editable area of a blank Word document. After full exits, Last session restored the same session with an unsent synthetic draft. Welcome opened a different session without that draft. No content was sent to a model.

The isolated profile had no employee verification service and an empty enterprise catalog. In-place installation, migration of user data, full rollback and enterprise distribution remain untested. The original shortcut and data are unchanged.

## F098 connection attribution and F295 configuration policy on 2026-12-23

Compared against the isolated Windows preview at 7c3bacd49. Despite F098 setting `DSH_TELEMETRY_DISABLED=1`, the [Desktop Host](../../apps/desktop-host/cordis.patch.yml) enables remote-config by default. After reading the cache it issues GET independently of telemetry. Success schedules a refresh after about 20 minutes. Retries use 2, 5, 10, 20 and then 30 minutes with 10% jitter.

| Scenario | Evidence |
| --- | --- |
| Instrumented original | The same Host process requested, resolved and connected. Lines 91 and 329 of `@deepseek-ai/dsh-remote-config/lib/index.js` led to `GET https://harness.deepseek.com/api/v0/config`. The local proxy mapping matched the earlier `198.18.0.86:443`. Avoid pinning policy to this address. The cache recommended stable and disabled automatic experimental plugin activation |
| Request scope | The [request](../../packages/boot/remote-config/src/request.ts) includes no chat, file or request body. The fixed endpoint can receive an anonymous installation identifier and a SHA-256 digest of an account ID when available. Mock tests cover both account states. No identifiers were logged, so their actual presence in this request remains unconfirmed |
| Same cache | Switching the diagnostic copy to the pilot patch kept settings and agent presets active. remoteConfig was absent, no public configuration request was observed and the cache timestamp remained unchanged. This service cannot schedule refreshes or retries while absent |
| Packaged cold start | An initial run exited normally after about 38 seconds for an unknown reason. It was excluded from the timed result. A fresh directory and unmodified application yielded 1260 TCP samples of the process tree over 149.94 seconds. No non-loopback connections observed and no remote configuration cache created |
| Packaged cached restart | Reused only the earlier public configuration response. No non-loopback connections observed across 467 samples over 55.01 seconds. Cache bytes and timestamp were unchanged. Both runs displayed Zhixun and exited normally |

F295 disables the component in the [pilot overlay](../../apps/desktop/resources/desktop-pilot.patch.yml). This applies to Zhixun Desktop loading that overlay. The upstream component, authorized models, enterprise updates, separate plugins, public Host interfaces and standalone Web remain unchanged. Startup sampling does not cover every protocol, user action or time. The earlier 108-second trace lacks per-connection attribution.

Start with an empty test profile, then restart with a configuration cache. Set `ZHIXUN_DESKTOP_TEST_RESOURCES` to the running package resources and run `node --test apps/desktop/tests/desktop-pilot.node.test.mjs`. Check for one disabling entry in source and package and confirm the merged Host entry stays disabled. Check actual connections and cache creation or changes separately. Unsigned Windows package SHA256 is `3774afdad3284d4387406e8407718c8271e9369e8e5031f98d384e1ef245c420`. Passed 36 packaged checks, 372 related tests, two enterprise Desktop tests and the combined eight-plugin startup. This supersedes the pending F098 finding below. No production release.

## Targeted desktop checks on 2026-12-23 (historical results)

Compared with e11ebf33a. The unsigned Windows x64 isolated preview uses DSH 0.3.0-rc.2, product 0.1.0 and frozen Office 0.30.0. Installer SHA256 is `d143a8d0475e387e8b78c201be757acc5047bafd447f9f932ace4b39a56a30e3`. The Host used its embedded renderer. Standalone Web, shared plugin sources and existing user data were untouched. No release.

All 17 previously source-only checks ran at the levels below. Four new rows F293, F294, K163 and K164 bring the total to 538. Of these, 474 concern Desktop or shared Office and 64 are outside scope. The local acceptance-17/index.html retains both rounds of evidence.

| ID | Scenario | Result and boundary |
| --- | --- | --- |
| F093 | Offline skills | A synthetic file survived pilot reinitialization. The packaged CLI separately listed and loaded bundled Office skills. |
| F096 | User font path | Initialization kept valid absolute paths and cleared stale values on missing or relative input. |
| F098 | Telemetry and connections | The pilot forced 0 to 1 and the Host inherited 1. Both traces showed non-loopback TCP. Destination service and purpose remain unknown. |
| F101 | Managed package manager | With isolated boot IPC the Host omitted its package manager only in managed mode. The packaged CLI rejected employee installation. |
| F133 | DevTools entry | The packaged window had no menu. Sending F12 opened DevTools as currently specified. This is a visibility rule only. |
| F135 | Startup recovery | A simulated preload failure in pilot startup offered only exit, restart and diagnostics. Disabling plugins was absent. |
| F166 | Turn actions | Chat rendering tests exercised actions during generation, on stop and on completion without a live model. |
| F198 | Media errors | A mock MiMo transport checked bad files, unsupported formats and the 24 MiB boundary. Invalid input was withheld. |
| F199 | Child permissions | Nested in-process tasks exercised parent tool scope, identity propagation and denial. |
| F210 | Installation and data | Compiled and ran the NSIS path and preservation functions. Fresh D paths passed. C, occupied and ACL-denied paths failed. Synthetic local-data survived. Full uninstall remains untested. |
| F247 | Compiler outputs | In-memory legacy compilation reproduced 56 outputs across 14 groups after newline normalization. RC2 matched 20 and changed 36. Checked 28 maps. |
| F250 | Chart licenses | Both chart styles rendered offline at 720 and 1280 in both themes without overflow or requests. Traced classic MIT and the compact reference to Apache-2.0. |
| F251 | Snapshot inputs | The snapshot reader found three session inputs and one renderer fixture in the desktop tree. All matched the clean base. No history was restored. |
| F252 | Documentation and launch | Corrected launch and index references. All 1,372 local targets across 58 files resolved using the workspace mapping. External URLs were excluded. |
| K104 | Office build target | The shared build selector defaulted to Windows and required explicit Linux selection. Invalid and overlapping paths and conflicting inputs were rejected. No Web build ran. |
| H015 | File conversation history | Shared Office tests reopened a specific non-recent session and rejected stale bindings, revoked ownership and forged paths. Frozen UI replay remains separate. |
| H039 | Profile switch and disposal | Reproduced B reading the first profile's draft. Sample 0.1.5 isolates profiles, cancels requests on switch or exit and returns 403 without identity. Six tests and standalone and combined Host runs passed. |

F098 recorded nine non-loopback observations across 291 samples in about 108 seconds. During a second 32-second run with 310 samples the flagged Host had 45 established observations to one mapped address on port 443. Observations do not count requests. Correlate process, service and trigger in an isolated network before deciding policy. These traces establish neither telemetry transmission nor network isolation.

- D03, F293, K162 and K163 cover eight frozen plugins and 13 archives. Approved candidate copies retain original peer declarations and source checksums while binding Host, React and nested archives. The final runtime lock passed `pnpm peers check`. The actual Office icon matched Desktop. Sheets and Slides displayed 智询表格 and 智询演示. Word retained its filename. Two isolated launches exited and 35 resource tests passed.
- Optional P03 and K164 passed 90 shared tests for zx-context 0.90.3. All eight dictionaries resolved the correct packaged guide. This closes the single manifest defect linked to 16 rows. Individual preferences need separate checks. P14 and H039 used sandbox 0.1.5. Neither optional plugin joined the preset. Office, code, visualization and the sandbox ran separately and in combined Host checks with synthetic data.
- U04 and F294 hardened build cleanup after packaging. A change in marker identity, timestamps, length or content digest for files up to 1 MiB preserves the output, including same-length replacement. This build-only change did not require another installer.
- All five type checks passed. Across 99 files 3,005 tests passed and eight were skipped. An overlapping targeted run passed 241 tests. An extra file hit EPERM creating a Windows symlink and is excluded from the 99. WSL exercised the same snapshot implementation for files, bytes, empty directories and symlinks. Windows link permission, complete installation, migration and rollback, enterprise accounts and networks and full Office file flows remain open. The read-only workspace baseline still detects a separate Web branch mismatch.

## Desktop review on 2026-12-23 (previous round, retained for comparison)

The revised Windows x64 preview supersedes the previous candidate for testing. It is 569,535,811 bytes with SHA256 `f42fc285a104285dd24358b39e6ec91ffaa3bbc786e76b771388c4257c22b4b3`. The base is 0.3.0-rc.2, the product is 0.1.0 and frozen Office is 0.30.0. It is unsigned, uninstalled and unreleased. The existing installation and user profile remain separate.

Of 62 entries, 47 concern Desktop. Nine Web and six server entries are listed for reference. All 529 previous details and five additions are accounted for. The primary evidence for 470 desktop and shared Office details covers UI (65), host (52), files (11), optional plugins (20), automated checks (121), package inspection (168), source location only (17) and one optional plugin failure linked to 16 details. The other 64 Web, cross-platform and server details are out of scope. These many-to-many links and partial checks do not give a pass rate. The local audit folder contains the per-item report and screenshots in `audit/index.html`. Raw logs stay local.

| References | Finding and change | Evidence and limits |
| --- | --- | --- |
| A01, P07, D03 · K162 | Frozen Office embedded an old home image. Only the approved candidate copy receives the desktop icon.png. Assembly requires a unique binding | The displayed image matched the packaged SHA256 at 1280×822 dark and 946×693 light. All three editors opened blank files and returned. They blocked primary and auxiliary HTTP and HTTPS clicks while preserving local anchors. The Sheets and Slides internal titles still contain GenOffice. Visible text and button hints in these views did not |
| A11 · F289, F290 | Mark the two missing description elements in recommendation and import settings for the managed stylesheet | Both old brand descriptions disappeared. The details popup, import button and DeepSeek source remain. Five settings sections, expanded fonts, six styles and nine preferences were checked. Visibility does not grant or revoke access |
| B01, B02, D03 · F291, F292 | The packaging rule recognized only integrated-preview. Both unsigned previews now select the readers and font inputs. The standard rule is unchanged | Inspected actual readers, PDF.js, revision tools and fonts. Synthetic fixtures cover DOCX, XLSX, PPTX, PDF, CSV, TXT and bad inputs. Revision checks apply to supported formats only |
| P03 · K010, K024–K037, H025 | Optional Context ships README.md alone. Seven other locale dictionaries reference omitted guides. Shared tests passed 89 and failed one at packageMeta.spec.ts line 47 | The same issue affects the evidence for 16 rows. Context is absent from this bundle. Review localized content and archive contents before shipping. Tests and original promotional materials were left intact |

The 25 patch groups cover 446 paths. Across 93 test files, 2,710 passed and seven were skipped. Five type checks passed. All 35 desktop script tests passed against the final package without skips. Digests matched for eight plugin manifests and four key scripts. Checked 69 pilot fields, memory overrides and sidebar defaults. These checks do not establish runtime permissions, network traffic or migrated preferences. Isolated sidebar source tests required mapping the split Session interface. The candidate used the actual packaging adapter. No host interface changed. Continue checks against the [interface inventory](host-interfaces.md).

Set `ZHIXUN_OFFICE_TEST_RESOURCES` to the running preview's resources folder, `ZHIXUN_OFFICE_TEST_SAMPLE_PDF` to a synthetic PDF satisfying the assertions and `DSH_DESKTOP_OFFICE_FONT_ARCHIVE` to the verified font archive. Run `node --test apps/desktop/tests/*.test.mjs` and check both failures and skips. The shortcut opened and exited with isolated data. Restart and draft evidence above belongs to the initial build. Installation, rollback, migration, employee identity, internal models, enterprise catalog, external office applications and dependency declarations remain pending. Web and shared plugin sources were untouched.

Read-only desktop tree and snapshot checks passed. The full verify-baselines.ts check stopped because the current Web branch feat/office-history-web differs from release-0.0.1. No Web branch switch, Web test or baseline change was performed.

## Earlier acceptance results

All eight build gates and five type checks passed. Across 91 files, 2,697 tests passed and seven were skipped. The 25 patch groups cover 442 paths. Desktop scripts passed 31 checks and skipped three. Office and Worktable passed offline installation, reinstallation, session isolation and legacy retention. The six pilot plugins and ten archives passed digest and layout checks. Host modules imported and client entries resolved.

On Windows the Web source replay, 575 tests, type check and build passed. Desktop compiled. See individual plugin READMEs for tests. Suites overlap. Installed Windows client, employee login, real office applications, packaged window sizes and themes, internal models and production browser access to Linux remain pending. Record evidence separately against the [parity cases](parity-cases.md) before confirming feature equivalence. Unreleased.
