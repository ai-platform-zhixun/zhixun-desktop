# Plugin capabilities

English | [中文](plugin-capabilities.zh.md)

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Base customizations](base-customizations.md) · [Host interfaces](host-interfaces.md) · [Versions](versions.md) · [Maintenance](maintenance.md)

Use P01 through P14 for 12 source directories. Bundle means a package family in the standard manifest. Included means a dependency or shared artifact. Separate means unlisted, subject to distribution checks. Optional links must be dispensable. Runtime and preference rows describe code. Original refers to reference code with a separate enterprise adapter. Verify pending and sample work independently. Check versions for any U reference.

Check package, version, digest and exports, then test standalone before optional integrations. Verify registered sidebar IDs and missing defaults. Separate memory write permission from automatic writeback. Test Office build replacements and channels separately. Channel restrictions do not establish file support across the host.

Follow detail IDs to parent IDs for requirements, versions and checks. Paths start with ledger repository aliases. Search for the locator in source. The last column includes required checks. See the [verification log](verification.md) for results.

## Workbench access and packaging

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K001 | P01 D03 | Bundle | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `createPublishedViews` | Intersect published and available panels and check missing installs |
| K002 | P01 | Included | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `wt-development-sample` | Test the bundled sample panel separately |
| K003 | P01 P07 | Optional | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-office` | Test Office reentry and file access without drawer |
| K004 | P01 P11 | Optional | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `visualWorkbenchId` | Verify visual panel match and standalone access |
| K005 | P01 P12 | Optional | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `codeWorkbenchId` | Check code entry after uninstall |
| K006 | P01 P13 | Optional | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-governance` | Check governance revocation and duplicates |
| K007 | P01 P14 | Optional | `desktop/plugin-project/dsh-worktable/01_content/src/client/published.tsx` | `zx-data-workbench` | Sample visibility does not establish production access |
| K008 | P02 D03 | Bundle | `desktop/plugin-project/dsh-better-sidebar-original/cordis.patch.yml` | `disabled` | Skip this row if another ID enables the same package |
| K009 | P02 A11 | Bundle | `desktop/plugin-project/dsh-better-sidebar-original/src/client/index.tsx` | `betterSidebar` | Test sidebar preview, read-only access and originals after disable |
| K010 | P03 | Separate | `desktop/plugin-project/dsh-context/cordis.patch.yml` | `dsh-context` | Keep legacy ID for zx-context and check standalone command |
| K011 | P04 D03 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/cordis.patch.yml` | `skills-manager` | Verify skills catalog separately for both bundle variants |
| K012 | P04 C03 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `isLoopbackHost` | Check loopback, personal imports and disabling |
| K013 | P05 D03 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-bundle` | Verify Lite group dependencies and duplicate load |
| K014 | P05 | Included | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-source-runtime` | Check on-demand runtime recall |
| K015 | P05 | Included | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-source-documents` | Verify workspace separation for document source |
| K016 | P05 | Included | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-strategy-default-three-tier` | Test three-tier strategy and disable |
| K017 | P06 D02 | Bundle | `desktop/plugin-project/dsh-market-pro/cordis.patch.yml` | `dsh-market-pro` | Verify catalog and unauthorized view |
| K018 | P06 D02 | Included | `desktop/plugin-project/zx-market/cordis.patch.yml` | `zx-market` | Check signature and withdrawal for Host and UI bundle |
| K019 | P07 D03 | Bundle | `desktop/plugin-project/zx-office/cordis.patch.yml` | `zx-office` | One package contains three editors. Verify standalone entry |
| K020 | P07 A05 | Bundle | `plugin/plugins/zx-office/src/history-client.ts` | `registerWorkbenchHistory` | Check file history for duplicates, missing files and chat output |
| K021 | P07 A08 | Bundle | `desktop/plugin-project/zx-office/src/client.tsx` | `deliverables.file.actions` | Open results and Save As. Check original digest |
| K022 | P07 A03 | Bundle | `desktop/plugin-project/zx-office/src/client.tsx` | `conversation.chat.assistant-actions` | Check assistant actions after cleanup and reopen |
| K023 | P07 | Bundle | `desktop/plugin-project/zx-office/src/client.tsx` | `sidebarPanelPreview` | Verify editing without optional preview service |

## Context defaults

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K024 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultPlacement` | Check placement including hide, default all, and existing preferences |
| K025 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultGranularity` | Check granularity, default step, and existing preferences |
| K026 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultTimelineMode` | Check timeline, default total, and existing preferences |
| K027 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultDeltaBase` | Check delta baseline, default step, and existing preferences |
| K028 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultToolSort` | Check tool order, default count, and existing preferences |
| K029 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultFileSort` | Check file order, default lines, and existing preferences |
| K030 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `insightsEntry` | Check insights entry, default show, and existing preferences |
| K031 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `overviewAutoSteps` | Check automatic summary and off, default 100, and existing preferences |
| K032 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `defaultOverviewRange` | Check overview range, default 30d, and existing preferences |
| K033 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `fleetTab` | Check fleet tab, default show, and existing preferences |
| K034 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `sessionPanelCard` | Check session card, default show, and existing preferences |
| K035 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `balanceSource` | Check balance source, default account, and existing preferences |
| K036 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `promptPrefix` | Check prompt prefix, default "", and existing preferences |
| K037 | P03 | Separate | `desktop/plugin-project/dsh-context/src/host/config.ts` | `promptSuffix` | Check prompt suffix, default "", and existing preferences |

## Memory Lite configuration

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K038 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `storageScope` | Workspace scope set to workspaces. Check scope and actual use |
| K039 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `runtimeUserScope` | Runtime user scope set to global. Check scope and actual use |
| K040 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `userLimitBytes` | User byte limit set to 8192. Check scope and actual use |
| K041 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `memoryLimitBytes` | Memory byte limit set to 2500. Check scope and actual use |
| K042 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `lifecycleEnabled` | Lifecycle set to true. Check scope and actual use |
| K043 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `recallMode` | Guided recall set to guided. Check scope and actual use |
| K044 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `writebackMode` | Automatic writeback set to off. Check scope and actual use |
| K045 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `writeEnabled` | Write permission set to true. Check scope and actual use |
| K046 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `idleReview` | Idle review set to false. Check scope and actual use |
| K047 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `embedding` | Embedding set to false. Check scope and actual use |
| K048 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `turnBar` | Turn bar set to false. Check scope and actual use |
| K049 | P05 | Bundle | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `saveAction` | Save action set to false. Check scope and actual use |

## Office startup and local channels

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K050 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `onboardingSeen` | First run completed set to true. Verify after launch |
| K051 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `mcpEnabled` | MCP set to false. Verify after launch |
| K052 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `mcpBackground` | Background MCP set to false. Verify after launch |
| K053 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `autoUpdateCheck` | Office update checks set to false. Verify after launch |
| K054 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `autoSaveDefault` | Default autosave set to false. Verify after launch |
| K055 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `ZX_ALLOW_MCP` | Engine MCP permission set to 0. Verify after launch |
| K056 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_NO_SPARE_VIEW` | Spare view suppression set to 1. Verify after launch |
| K057 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_LANG` | Office locale set to zh-CN. Verify after launch |
| K058 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `home:` | Reject Home calls through this local channel and check originals |
| K059 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `mcp:` | Reject MCP calls through this local channel and check originals |
| K060 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `zotero:` | Reject Zotero calls through this local channel and check originals |
| K061 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `slides:font-download` | Reject Slide-font-download calls through this local channel and check originals |
| K062 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `pdf:` | Reject PDF calls through this local channel and check originals |
| K063 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `shell:open-external` | Reject External-shell calls through this local channel and check originals |
| K064 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `web-share:start` | Reject Web-sharing calls through this local channel and check originals |
| K065 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_ENGINE` | Use embedded engine at 1 without separate Electron. Test missing runtime |
| K066 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `ZX_UNIFIED_WORD` | Select by host presence and verify session ownership |
| K067 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `ZX_WORD_EVIDENCE` | Require host and explicit 1 for evidence. Isolate samples |
| K068 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `ZX_OFFICE_PYTHON` | Check configured Python before bundled fallback |
| K069 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `GENOFFICE_USER_DATA` | Check dedicated profile isolation |
| K070 | P07 U01 | Runtime | `plugin/plugins/zx-office/src/index.ts` | `ZX_TEST_DESKTOP_MANIFEST` | Check separate Electron test manifest against packaged launch |
| K071 | P07 U01 | Runtime | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_ALLOW_MCP` | Engine requires both flag and preference. Test stale settings |
| K072 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `ai:get-settings` | Allow settings read, stream, cancel, chat and style template save/list/load only |
| K073 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `cloudProjectsStorePath` | Remove cloud project handlers and check cloud entry |
| K074 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `openGenTeam` | Remove team navigation and check menu |
| K075 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `applyMainProcessProxy` | Check removed sheet and slide proxy initialization offline |
| K076 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `watchGskApiKey` | Check removal of independent credential watcher |
| K077 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `zxLocalAnchor` | Check normal and auxiliary link handling |
| K078 | P08 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `imageOnlyHtml` | Block remote image-only paste and test local files |
| K079 | P08 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `setShowLinkModal` | Remove link dialog and verify bookmark guidance |
| K080 | P08 U01 | Runtime | `plugin/plugins/zx-office/scripts/local-only.mjs` | `compareWithFile` | Compare DOCX up to 512 MB and reject stale results |

## Three editors

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K081 | P08 | Bundle | `desktop/plugin-project/zx-office/src/word-materials.ts` | `readMaterial` | Check read-only material separation |
| K082 | P08 | Bundle | `desktop/plugin-project/zx-office/src/word-selection.ts` | `ReadScope` | Test nearby, selected and document scopes |
| K083 | P08 | Bundle | `desktop/plugin-project/zx-office/src/word-proof.tsx` | `useWordProof` | Verify Chinese proofreading and incomplete replies |
| K084 | P08 | Bundle | `desktop/plugin-project/zx-office/src/word-save.ts` | `saveFailure` | Keep edits on save failure and inspect original |
| K085 | P09 | Bundle | `desktop/plugin-project/zx-office/src/sheet-authority.ts` | `permitsSheetBatch` | Test batch edits against selection authorization |
| K086 | P09 | Bundle | `desktop/plugin-project/zx-office/src/sheet-changes.ts` | `sheetChanges` | Compare values by sheet and address |
| K087 | P09 | Bundle | `desktop/plugin-project/zx-office/src/sheet-save.ts` | `awaitSheetSave` | Verify workbook identity and idle queue before save |
| K088 | P10 | Bundle | `desktop/plugin-project/zx-office/src/slides-activity.tsx` | `useSlideActivity` | Check progress events and interruption |
| K089 | P10 | Bundle | `desktop/plugin-project/zx-office/src/slides-recovery.ts` | `chooseSlideDraft` | Keep copy on dismissal. Recheck both files after choice |
| K090 | P10 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `fmb-download` | Remove font download button and check local fonts |
| K091 | P10 U01 | Hide or block | `plugin/plugins/zx-office/scripts/local-only.mjs` | `appOfTab` | Reject slide calls from other editors |

## Specialist workbenches and runtimes

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K092 | P11 | Separate | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `session/event` | Check chart session ownership on project switch |
| K093 | P11 | Separate | `desktop/plugin-project/zx-visual-workbench/src/client.ts` | `registerPanel` | Build chart groups and dashboards standalone and reopen |
| K094 | P12 U03 | Separate | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_STORAGE` | Check configured, environment and host storage precedence |
| K095 | P12 U03 | Separate | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_PROJECTS` | Explicit project list takes priority. Reject extra workspaces |
| K096 | P12 U03 | Separate | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `ZX_CODE_WORKBENCH_REPO` | Check single repository boundary and prior generations |
| K097 | P12 U03 | Pending | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `workspaceRegistry` | Resolve workspace only without fixed roots. Check exploration scope |
| K098 | P13 U02 | Separate | `desktop/plugin-project/zx-governance/src/index.ts` | `WEKNORA_BASE_URL` | Verify live endpoint isolation and offline practice |
| K099 | P13 U02 | Separate | `desktop/plugin-project/zx-governance/src/index.ts` | `ZX_GOVERNANCE_KB` | Verify candidate library access and earlier results on switch |
| K100 | P13 U02 | Pending | `desktop/plugin-project/zx-governance/src/client.tsx` | `requestDraftInitialization` | Initialize investigation only on empty draft |
| K101 | P14 | Sample | `desktop/plugin-project/zx-data-workbench/src/index.ts` | `profileContext` | Sample requires absolute profile. Verify main chat independently |
| K102 | P14 | Sample | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `verify` | Verify sample conditions without claiming production |
| K103 | P14 | Sample | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `infer` | Test inference and querying under separate scopes |
| K104 | U01 P07 | Pending | `plugin/plugins/zx-office/scripts/build-target.mjs` | `ZX_OFFICE_BUILD_TARGET` | Default windows-x64, optional linux-x64. Reject conflicting settings |
| K105 | U01 U06 | Pending | `plugin/plugins/zx-office/src/office-start.ts` | `officeWebBootstrap` | Verify bootstrap, session and ticket exchange before production |

## Sidebar preferences and limits

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K106 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `listLimit` | List cap · 1000. Check effective and legacy values |
| K107 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `createTimeoutMs` | Creation timeout in ms · 120000. Check effective and legacy values |
| K108 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `autoOpenSubagent` | Auto open subtasks · true. Check effective and legacy values |
| K109 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `autoOpenJobs` | Auto open jobs · true. Check effective and legacy values |
| K110 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksViewMode` | Task view · graph. Check effective and legacy values |
| K111 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldSettled` | Fold settled tasks · true. Check effective and legacy values |
| K112 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldBranches` | Fold branches · true. Check effective and legacy values |
| K113 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tasksAutoFoldIdle` | Fold idle tasks · true. Check effective and legacy values |
| K114 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `jobsAutoCollapse` | Collapse jobs · true. Check effective and legacy values |
| K115 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `mobileNoAutoOpen` | Suppress mobile auto open · true. Check effective and legacy values |
| K116 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `mobileDefaultTree` | Mobile default tree · true. Check effective and legacy values |
| K117 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `agentOpenTools` | Agent tool opening · false. Check effective and legacy values |
| K118 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `editorExplorer` | Editor explorer · false. Check effective and legacy values |
| K119 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `editorGitGutter` | Git gutter · true. Check effective and legacy values |
| K120 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `explorerExclude` | Exclusions · EXPLORER_EXCLUDE_DEFAULTS. Check effective and legacy values |
| K121 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `customCss` | Custom styling field · string. Check effective and legacy values |
| K122 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `htmlViewerNoSandbox` | Sandbox removal option · false. Check effective and legacy values |
| K123 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `htmlViewerDefaultUnsafe` | Unsafe mode · false. Check effective and legacy values |
| K124 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `tabsEnabled` | Tabs enabled if absent · {}. Check effective and legacy values |
| K125 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `viewersEnabled` | Viewers enabled if absent · {}. Check effective and legacy values |
| K126 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `pluginSettings` | Plugin settings · {}. Check effective and legacy values |
| K127 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideRows` | Guide row limit · 6. Check effective and legacy values |
| K128 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideOrder` | Guide order · []. Check effective and legacy values |
| K129 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideHidden` | Per-entry visibility · {}. Check effective and legacy values |
| K130 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideAlign` | Guide alignment · center. Check effective and legacy values |
| K131 | P02 | Preference | `desktop/plugin-project/dsh-better-sidebar-original/src/config.ts` | `guideTakeover` | Guide takeover · true. Check effective and legacy values |

## Skills, market and Office build

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K132 | P04 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/sidebar-entry` | Returns both and enabled. Check actual visibility |
| K133 | P04 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/enable` | Check next turn after enabling a skill |
| K134 | P04 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/disable` | Disable skill and check for fallback |
| K135 | P04 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/delete` | Restrict deletion to personal scope |
| K136 | P04 | Bundle | `desktop/plugin-project/dsh-skills-manager-original/src/index.ts` | `/trash-restore` | Verify personal trash recovery without overwrite |
| K137 | P06 | Included | `desktop/plugin-project/dsh-market-pro/scripts/build.mjs` | `zx-market` | Build delegates to enterprise Host. Check artifact separately |
| K138 | P06 | Original | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `enabled` | Original default true. Check adapter |
| K139 | P06 | Original | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `aiAssistantEnabled` | Original default true. Inspect enterprise package |
| K140 | P06 | Original | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `telemetryEnabled` | Original default true. Inspect bundled code and egress before conclusions |
| K141 | P06 | Original | `desktop/plugin-project/dsh-market-pro/src/index.ts` | `featuredRandomEnabled` | Original default true. Check enterprise landing page |
| K142 | P07 U01 | Runtime | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_OWNER_PID` | Verify engine exit after parent failure |
| K143 | P07 U01 | Runtime | `plugin/plugins/zx-office/scripts/engine.mjs` | `ZX_PARENT_ORIGIN` | Check parent origin enforcement |
| K144 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/engine.mjs` | `installWebDialogPatch` | Verify native desktop dialog cancellation |
| K145 | P07 U01 | Hide or block | `plugin/plugins/zx-office/scripts/engine.mjs` | `serveWebApi` | Verify desktop removal of generic Web API fallback |

## Governance and code work in progress

| Detail | Parents | Scope | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| K146 | U02 P13 | Pending | `desktop/plugin-project/zx-governance/src/cleaning.ts` | `checkDecision` | Check cleaning decisions against invalid input |
| K147 | U02 P13 | Pending | `desktop/plugin-project/zx-governance/src/cleaning.ts` | `finalize` | Verify unresolved items before finalizing |
| K148 | U02 P13 | Pending | `desktop/plugin-project/zx-governance/src/triage.ts` | `prioritize` | Check triage priority after review |
| K149 | U02 P13 | Pending | `desktop/plugin-project/zx-governance/src/survey.ts` | `inspections` | Check missing materials, exceptions, deadlines, amounts and fallback |
| K150 | U02 P13 | Pending | `desktop/plugin-project/zx-governance/src/assistant.ts` | `citations` | Check citation ownership and stale conclusions |
| K151 | U03 P12 | Pending | `desktop/plugin-project/zx-code-workbench/src/shared/workbench.ts` | `explore` | Check search by generation and term. Reject stale results |
| K152 | P07 U01 | Pending | `plugin/plugins/zx-office/package.json` | `zx-office` | Verify migrating package identity against versions. Compatibility pending |
| K153 | P07 U01 | Pending | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_ELECTRON` | Check explicit Electron override and missing engine |
| K154 | P07 U01 | Pending | `plugin/plugins/zx-office/src/index.ts` | `DSH_OFFICE_FONT_DIR` | Forward font directory when set and test offline fallback |
| K155 | P08 U01 | Pending | `plugin/plugins/zx-office/src/word-selection.ts` | `ReadScope` | Retest selection scope, mixed formatting and time qualifiers after migration |
| K156 | D03 P01 P02 P04 P05 P07 | Bundle | `desktop/apps/desktop/config/windows-packaging/pilot-inputs.json` | `candidates` | Four original host ranges exclude the target and sidebar imports moved. Test the derived bundles separately and retain the originals |
| K157 | P11 | Optional | `desktop/plugin-project/zx-visual-workbench/src/host/project-conversation-native.ts` | `scoped.tools.setRoot` | Bind a native registry only for the project or gallery agent. Recheck access across sessions |
| K158 | P12 U03 | Optional | `desktop/plugin-project/zx-code-workbench/src/client/Graph.tsx` | `useRef<Sigma` | Release the React 19 graph reference so the view can mount again |
| K159 | P13 U02 | Optional | `desktop/plugin-project/zx-governance/package.json` | `0.3.0-rc.2` | Run Governance with pinned Worktable 0.1.13 on the new Host. Recheck existing records and isolation |
| K160 | P14 | Optional | `desktop/plugin-project/zx-data-workbench/package.json` | `0.3.0-rc.2` | Run Ontology with Worktable 0.1.13 and Host React and React DOM. Load the six-table sample and return. Check the offline Windows worker separately |
| K161 | P07 D03 | Runtime | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeHome` | In pilot Office 0.21.8 require both completed lookup and engine readiness for creation. Keep the startup error and Refresh action on failure |
| K162 | A01 P07 D03 | Brand | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeBrand` | Use the Desktop icon on the pinned Office 0.30.0 home. Reject missing or duplicate bindings. Check both themes and all three editors |
| K163 | A01 P07 D03 | Brand | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `adaptOfficeTitle` | Only the frozen 0.30.0 candidate relabels Sheets and Slides. Reject absent or ambiguous titles and check both rendered frames. |
| K164 | P03 | Package | `desktop/plugin-project/dsh-context/package.json` | `guides/README_*.md` | Resolve eight localized guides inside the optional archive. Verify descriptions and /context and exclude legacy promotional guides. |
