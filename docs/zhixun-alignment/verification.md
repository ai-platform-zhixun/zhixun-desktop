# Verification log

F304 / F305 · [P15 · HR packaging](portrait-pack.md) · The root Windows pilot includes all nine dimensions. Employee preinstallation stays unchanged.

English | [中文](verification.zh.md)

**Shared register · 2026-12-24**  62 parents, 565 details and 893 links. Base F001–F297, plugins K001–K183, host H001–H085. The 512 original rows are joined by 31 RC2 and 22 shared Office additions. Check applicability and acceptance by version. [ID migrations and checks](maintenance.md)

## Desktop launch menu and loopback on 2026-12-24

F296 · Changed the local shortcut from minimized direct launch to a normal menu window. Running its saved target and arguments showed 1 as the default. Option 0 exited cleanly. Reset was not executed. Regression coverage includes explicit menu, implicit menu and direct launch. The package, plugin selection and host interfaces are unchanged.

The isolated Windows x64 preview used package hash prefix 9a0ab9c9c498. Electron file version was 0.3.0-rc.2. Its profiles/desktop child owned the logged listener at 127.0.0.1:61010. The port varies. The upstream desktop also uses a local host and forwards startup output. Do not share tokenized URLs. This does not verify all outbound traffic.

## Desktop memory retirement on 2026-12-24

P05, D03 · F297, K013–K016, K038–K049, K156, K183, H027, H077, H085. Starting at `ef3ec80e9`. Exclude dsh-mnemon, dsh-mnemon-source-runtime, dsh-mnemon-source-documents and dsh-mnemon-strategy-default-three-tier from Windows x64 desktop and future upgrades. Remove digest approvals, build tasks, market eligibility, Cordis and ordering adapters. Keep historical archives, rollback and user data. Earlier chat repair is historical.

`node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs` now checks retirement. Standard has 5 plugins and 6 archives, frozen preview has 7 plugins and 9 archives. Other frozen inputs are identical. Both desktop integrations passed alongside 30 candidate and assembly tests and 14 alignment tests. Offline archives passed. The additional source layout check lacks sidebar dist/index.js. The sidebar was not rebuilt. Existing lint findings remain.

Windows preview SHA256 `9a0ab9c9c4981698d8e2e94d64ee4b63738e292dae1ce9a66c375f8152d3cc5d`. With ZHIXUN_DESKTOP_TEST_RESOURCES set, the check detected memory in the previous package and confirmed its absence from dependencies, runtime, archive and local market in the new one. All 36 packaged tests passed. A clean profile created no memory directory. MiMo answered 123, then 456 after a restart restored the session and draft. Welcome mode opened a different blank session. The previous More menu and memory entry disappeared in the existing profile. Its original chat resumed from 321 to 654, retaining earlier errors and prompts. A new chat returned 789. New conversations in both profiles recorded no memory sections. Digests of content and timestamps matched for all 10 original memory files.

Local isolated evidence in `AI_Project_Dev/outputs/desktop-web-rc2-20261222/retire-memory-20261224`. Local Windows preview only, unreleased. Employee data, production market and Web were outside this test.

## Desktop chat persistence fix on 2026-12-23

D03, P05 · F297 · K183 · H085　Windows x64, DSH 0.3.0-rc.2, development branch `upgrade/desktop-web-rc2-20261222`, starting commit `4b2a49685`. In an isolated profile after skipping sign-in, the previous RC2 package `3774afdad328` failed on first send with `session event "system/message" carries non-JSON-serializable data`. The turn ended in error before any system message or model request. See [plugin contracts](plugin-contracts.md) and [upgrade checks](upgrade-runbook.md).

The previous revision ran `node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs` with the local frozen dsh-mnemon 0.5.45 and actual RC2 store. The original rejected full guidance, no strategy and disabled routing. No view succeeded. The candidate wrote one event in each case. All 8 candidate tests, 14 desktop alignment tests and 36 packaged tests passed. Frozen checks covered 8 plugins and 13 archives. Packaging also required declaring the existing optional third ledger verification argument without changing runtime logic.

Default Windows preview SHA256 `1350fb696be34a59ca7ea916083926c054df03ed361e94597504e174bb4e08b2`. In an isolated profile MiMo-V2.6-Flash answered 123 and then 456 when asked to add 3 to each digit. Under F158 last session, a full restart restored the ID, two turns and draft. Following up returned 789. The decompressed journal recorded orders 148, 149 and 150 for history, strategy and routing, with three completed turns. Restarting in welcome mode opened a different blank session with no previous draft. After promotion, a new synthetic message in the original failed session returned 321. The earlier error remained and the new turn completed.

Local evidence in `AI_Project_Dev/outputs/desktop-web-rc2-20261222/chat-event-20261223` includes chat.jsonl, events.jsonl, before-session.json and recovery.jsonl. Desktop preview only. Employee data, production identity and Web were outside this check. Unreleased.

## Earlier default launcher switch

D04, D02, P12 · F296　The application package was reused. If the adjacent server is absent, the launcher uses the Git common directory to find the development market public key and code project. Explicit settings take priority. Plugin packaging, host interfaces, employee installations and Web are unchanged.

Windows x64. The default shortcut opened a responsive Zhixun window with file version 0.3.0-rc.2. Four child processes referenced the new profile and none referenced the old one. The rollback shortcut was byte-identical to the original and its package hash was unchanged. The launcher regression and 20 packaged tests passed. Temporary extractions were released after exit. The old user profile and live server operations were left untested.

F158 was exercised across full restarts in an isolated profile. With a prior turn, last session restored its ID and synthetic draft, while welcome opened a different blank session. With only an unsent draft and no turn, welcome can reuse that blank session and show its draft. A synthetic message after skipping sign-in produced a system/message serialization error. The later F297 check above covers repair and model response.

Scope. Both registers have 562 details and 888 parent links. All 14 desktop alignment tests passed. The full workspace check still fails on the local Web branch mismatch. Web remained unchanged. Repository-wide documentation checks also report type comparisons, word budgets, historical links, missing translations and generated catalogs. The focused results cover only this switch.

## Historical checks at catalog unification

This update covers documentation and tooling. Both languages match across worktrees and three former IDs were migrated. RC2 source checks cover 70 pilot fields, 18 managed rules and 473 locators. 112 rows include related test paths. File existence alone cannot establish behavior coverage. Desktop end-to-end and Web acceptance were outside this round.

Windows, Node 24. The verify-ledger.ts --compare run checked 652 and 607 desktop paths respectively. Both worktrees passed 14 translation pairs each. RC2 passed 13 alignment tests and 20 desktop-pilot.node.test.mjs tests. Vitest passed managed-settings (3), main-startup (209), pilot-candidate (8) and pilot-cleanup (5). The separate packageMeta.spec.ts run under plugin-project/dsh-context passed 4 tests. The legacy worktree passed 10 alignment checks including overlapping cases, counted separately.

The desktop 0.3.0-rc.2 upstream tree and frozen snapshot matched their pins. The full verify-baselines.ts check failed because the local Web branch feat/office-history-web differs from release-0.0.1. The Web worktree and branch were left unchanged.

Older entries retain counts from their respective snapshots.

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

## Shared Office development records

**P07, P09, U01**  K180 through K182, K165 through K168, H081 and H082. Both 0.30.16 executables returned 15 and 27 from one XLSX. Text, boolean, error and original file checks passed. The trial used the actual Web package and Linux engine with mock Java and a partial kernel. Full host, enterprise identity and deployment remain unverified. F209 preinstall and host checks are unchanged.

**P07, P09, U01**  [K169 to K173, H083 and H084](office-independent-0.30.17.md). See the incremental record for the independent build, three file types and paired archives. F209, preinstall and authorization entry points remain unchanged. Enterprise identity and independent Linux deployment still require acceptance.
