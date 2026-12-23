# Host interfaces

English | [中文](host-interfaces.zh.md)

**Shared IDs.** These tables include baseline, RC2 and shared Office development entries. Query scope by ID with the [maintenance commands](maintenance.md). Field checks the pilot overlay, Config checks host allow and deny lists, and Source checks only paths and locators. The text after the dot is a regression target. Parentheses identify related test files. See [verification](verification.md) for actual coverage and results.

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Base customizations](base-customizations.md) · [Plugin capabilities](plugin-capabilities.md) · [Versions](versions.md) · [Maintenance](maintenance.md)

Check providers and consumers against current code. Host covers desktop services and internal calls. Plugins provide or register plugin entries. Optional integration requires a fallback check. Assembly only establishes manifest relationships. Verify Web and service entries per environment. Pending entries require matching versions. Internal methods carry no implicit public SDK guarantee.

Follow parent IDs for consumers and acceptance. Check registration, invocation, failure and disposal. H012 stores one source. Later registration replaces it. Disposing the earlier source must preserve the current one. H019 belongs to the optional drawer plugin. Standalone Office home access in H030 remains pending. Authorize market MCP separately from editor tools.

Follow detail IDs to parent IDs for requirements, versions and checks. Paths start with ledger repository aliases. Search for the locator in source. The last column includes required checks. See the [verification log](verification.md) for results.

## Startup, identity and models

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H001 | C01 D03 | Host | `desktop/apps/desktop-host/src/index.ts` | `loadProfileDirectory` | Host loads bundles and personal settings. Reject missing manifest | Host profile loader | Port precedence and failure handling | Source · Compare absent, valid and corrupt overlays |
| H002 | C01 A11 | Host | `desktop/apps/desktop-host/src/managed-settings.ts` | `registerInvocationGuard` | Gateway checks endpoint and arguments independently of UI | Pre-invocation guard | Guard new writers and dispose registration | Source · Call denied methods and check listener disposal |
| H003 | A01 A09 | Host | `desktop/apps/desktop/src/ipc.ts` | `employeeKey` | Optional read, reveal and save. Keep secrets out of logs | Employee identity bridge | Keep credential ownership and verification order | Source · Simulate unverified, expired and switched users |
| H004 | A09 S01 | Host | `desktop/apps/desktop/src/ipc.ts` | `employeeIdentity` | Main window reads status. Revoke old access on logout | Employee identity bridge | Keep credential ownership and verification order | Source · Simulate unverified, expired and switched users |
| H005 | A09 C02 | Host | `desktop/apps/desktop-host/src/employee-key.ts` | `readEmployeeKey` | Host credential lookup must handle missing values | Employee identity bridge | Keep credential ownership and verification order | Source · Simulate unverified, expired and switched users |
| H006 | A10 S01 | Host | `desktop/packages/client/ui-settings-general/src/types.ts` | `PersonalBridge` | Settings read, save and subscribe. Dispose on switch and preserve conflicts | Preferences and prompt bridge | Retain per-user scope and teardown | Source · Switch two identities and compare prompts |
| H007 | A10 C03 | Host | `desktop/apps/desktop-host/src/index.ts` | `installPersonalPrompt` | Install personal prompt and check isolation on identity switch | Preferences and prompt bridge | Retain per-user scope and teardown | Source · Switch two identities and compare prompts |
| H008 | C02 | Host | `desktop/apps/desktop-host/src/index.ts` | `restoreManagedPreference` | Restore managed choice and test revocation and empty catalog | Managed model selection | Align catalog and restore order | Source · Restart after model removal |
| H009 | C02 A03 | Host | `desktop/packages/client/ui-model-selection/src/client/service.ts` | `setManagedModel` | Send sessionId, provider and model. Verify rejections and actual next call | Managed model selection | Align catalog and restore order | Source · Restart after model removal |

## Conversations and file history

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H010 | A03 A06 | Host | `desktop/packages/client/ui-chat/src/client/apply.ts` | `sessions.fork` | Pass session and sequence and receive child ID. Stay on failure | Workspace fork adapter | Bind workspace service and preserve fork point → `ctx.uiWorkspace.forkSession` | Source · Compare history around fork point |
| H011 | A05 A06 | Host | `desktop/packages/client/ui-workspace/src/client/index.ts` | `uiWorkspace.deleteSession` | Pass ID after confirmation. Check files and search on failure | Session deletion API | Map events and completion | Source · Cancel, retry after failure and count events |
| H012 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/navigation.ts` | `registerWorkbenchHistory` | Office gets disposer. Single slot replaces older source. Test disposal order | Workbench history provider | Keep opaque keys, types and disposal | Source · Replace provider, dispose previous and reopen |
| H013 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `sessionIds` | Provide hidden IDs to sidebar projection. Preserve sessions | Workbench history provider | Keep opaque keys, types and disposal | Source · Replace provider, dispose previous and reopen |
| H014 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `search` | Accept query, signal and limit. Return keyed hits with optional sessionId | Workbench history provider | Keep opaque keys, types and disposal | Source · Replace provider, dispose previous and reopen |
| H015 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `open` | Reopen by opaque key. Never substitute names on missing or revoked bindings. Test shared and frozen versions separately. | Workbench history provider | Keep opaque keys, types and disposal | Source · Replace provider, dispose previous and reopen (`plugin/plugins/zx-office/tests/conversation-history.test.mjs`) |

## Panels, drawer and standalone access

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H016 | A02 P01 P07 P11 P12 P13 P14 | Host | `desktop/packages/client/ui-layout/src/client/service.ts` | `selectPanel` | Pass panel ID or null. Check unsaved work on switch | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H017 | A02 P01 | Host | `desktop/packages/client/ui-layout/src/client/service.ts` | `panelInfo` | Drawer reads current panel and disposes subscription | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H018 | P01 A02 | Host | `desktop/plugin-project/dsh-worktable/01_content/src/client/index.tsx` | `sidebar.footer.action` | Register drawer in footer slot. Remove on disable | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H019 | P01 P11 P12 P13 P14 | Plugin | `desktop/plugin-project/dsh-worktable/01_content/src/client/index.tsx` | `worktableDrawer` | Drawer provides optional hasPanel. Test standalone access without it | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H020 | P11 P01 | Optional | `desktop/plugin-project/zx-visual-workbench/src/client.ts` | `sidebar.panellist` | Verify visual fallback order 42 and no duplicate on switch | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H021 | P12 P01 U03 | Optional | `desktop/plugin-project/zx-code-workbench/src/client.tsx` | `internal/service` | Observe service changes. Check code fallback 43 and cleanup | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H022 | P13 P01 U02 | Optional | `desktop/plugin-project/zx-governance/src/client.tsx` | `internal/service` | Keep one governance entry at fallback order 44 | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H023 | P14 P01 | Optional | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `internal/service` | Check standalone ontology fallback 45 and live switch | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |

## Sidebar, skills and memory

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H024 | P02 A08 | Plugin | `desktop/plugin-project/dsh-better-sidebar-original/src/client/index.tsx` | `betterSidebar` | Sidebar publishes its service. Check availability and clear stale instances | Panel and optional drawer service | Handle availability and teardown | Source · Install alone, add drawer then check cleanup |
| H025 | P03 A11 | Optional | `desktop/plugin-project/dsh-context/src/client.ts` | `configForms` | Context integrates with forms. Check command without forms | Context settings form | Map form keys and defaults | Source · Submit and reopen form |
| H026 | P04 C03 | Plugin | `desktop/plugin-project/dsh-skills-manager-original/src/client.ts` | `skills/catalog-invalidated` | Invalidate skill catalog. Check next invocation after disable | Skill invalidation event | Map notification and disposal | Source · Change skill and count refreshes |
| H027 | P05 C03 | Retired | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-bundle` | Historical behavior only. Verify bundled sources and strategy offline. Runtime details pending | Retired with history retained | Do not reinstall, migrate plugin settings or delete user data | Source · Check three manifests, packaged dependencies, runtime and market for absence (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |

## File actions and Office runtime

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H028 | P07 A08 | Host | `desktop/plugin-project/zx-office/src/client.tsx` | `deliverables.file.actions` | Office handles file actions. Test slot cleanup and reopen | Office action and panel API | Keep standalone entry and optional sidebar | Source · Open result without sidebar then close panel |
| H029 | P07 A03 | Host | `desktop/plugin-project/zx-office/src/client.tsx` | `conversation.chat.assistant-actions` | Mount assistant actions and preserve answer after disable | Office action and panel API | Keep standalone entry and optional sidebar | Source · Open result without sidebar then close panel |
| H030 | P07 A05 | Host | `desktop/plugin-project/zx-office/src/client.tsx` | `main` | Register Office main panel. Verify file entry and standalone home without drawer | Office action and panel API | Keep standalone entry and optional sidebar | Source · Open result without sidebar then close panel |
| H031 | P07 A08 | Optional | `desktop/plugin-project/zx-office/src/client.tsx` | `sidebarPanelPreview` | Optional preview service. Verify core editing without it | Office action and panel API | Keep standalone entry and optional sidebar | Source · Open result without sidebar then close panel |
| H032 | P07 P08 P09 P10 U01 | Plugin | `plugin/plugins/zx-office/src/index.ts` | `/api/zx-office` | Verify POST JSON origin checks, no-store, cancellation and rejection | Office request bridge | Keep origin checks and abort signal | Source · Simulate invalid origin and cancellation |
| H033 | P07 P08 P09 P10 U01 | Plugin | `plugin/plugins/zx-office/src/word-client.tsx` | `officeRequest` | Combine abort and 35000 ms timeout. Keep edits on failure | Office request bridge | Keep origin checks and abort signal | Source · Simulate invalid origin and cancellation |

## Specialist workbenches

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H034 | P11 | Plugin | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `session/event` | Charts subscribe to session events. Verify ownership and cleanup | Visual session and registration | Map project scope and unsubscribe | Source · Switch project, unload and check events |
| H035 | P11 | Plugin | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `connection.fetch.register` | Inspect missing route warning and verify persistence separately | Visual session and registration | Map project scope and unsubscribe | Source · Switch project, unload and check events |
| H036 | P12 U03 | Plugin | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `connection.fetch.register` | Check code POST scope and cancellation | Code knowledge request API | Keep project scope and request shape | Source · Check request scope across two projects |
| H037 | P13 U02 | Plugin | `desktop/plugin-project/zx-governance/src/index.ts` | `connection.fetch.register` | Check governance JSON type and size. Avoid writes on failure | Governance and draft API | Retain draft rights and optional integration | Source · Mock denied draft creation standalone |
| H038 | P13 U02 | Optional | `desktop/plugin-project/zx-governance/src/client.tsx` | `requestDraftInitialization` | Pass prompt with keep policy. Do not overwrite existing draft | Governance and draft API | Retain draft rights and optional integration | Source · Mock denied draft creation standalone |
| H039 | P14 | Plugin | `desktop/plugin-project/zx-data-workbench/src/index.ts` | `fetch.register` | Use only the active profile for sample POST. Cancel old requests on switch and disposal. Return 403 without identity. Verify B cannot read drafts from A. | Data identity context | Abort and clear cache on identity change | Source · Simulate 403 and stale replies (`desktop/plugin-project/zx-data-workbench/tests/profile.test.mjs`) |

## Updates, leases and administration

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H040 | D02 S03 | Host | `desktop/apps/desktop/src/ipc.ts` | `updates` | Expose status, open and subscribe. Keep package and approval outside the page | Enterprise policy and update API | Map identity, lease and admin rights | Source · Mock expired lease and ordinary identity |
| H041 | D02 S03 | Service | `desktop/apps/desktop/src/enterprise-market/protocol/runtime-lease.ts` | `verifyRuntimeLease` | Check lease validity and offline expiry against server protocol | Enterprise policy and update API | Map identity, lease and admin rights | Source · Mock expired lease and ordinary identity |
| H042 | D02 S03 | Service | `server/src/upgrade-policy.ts` | `pluginUpgradePath` | Check device, sequence, version and effective outcome | Enterprise policy and update API | Map identity, lease and admin rights | Source · Mock expired lease and ordinary identity |
| H043 | S04 C04 | Service | `server/src/admin-mcp.ts` | `adminMcpPath` | Verify admin authorization independently of workbench MCP | Enterprise policy and update API | Map identity, lease and admin rights | Source · Mock expired lease and ordinary identity |

## Enterprise market CatalogService

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H044 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `browse` | Check catalog identity and offline access | Read-only market catalog | Retain scope and offline response | Source · Compare before and after grant and offline |
| H045 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `listSkills` | Pass abort signal and check partial lists | Read-only market catalog | Retain scope and offline response | Source · Compare before and after grant and offline |
| H046 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `installApproved` | Verify approved request, signature and installation | Market mutation API | Review grants and revocation per method | Source · Mock denial, approval and rollback |
| H047 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `listInstalled` | Compare local versions and enablement | Read-only market catalog | Retain scope and offline response | Source · Compare before and after grant and offline |
| H048 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `changeInstalled` | Check managed change and preservation on disable | Market mutation API | Review grants and revocation per method | Source · Mock denial, approval and rollback |
| H049 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `installSkill` | Check approved skill installation and cancellation | Market mutation API | Review grants and revocation per method | Source · Mock denial, approval and rollback |
| H050 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `uninstallSkill` | Verify approved removal and boolean result | Market mutation API | Review grants and revocation per method | Source · Mock denial, approval and rollback |
| H051 | P06 D02 S04 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `manageMcp` | Require approved action and verify workbench restrictions separately | Market mutation API | Review grants and revocation per method | Source · Mock denial, approval and rollback |
| H052 | P06 D02 S04 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `previewConfiguration` | Allow empty preview without applying changes | Configuration preview and confirm | Retain confirmation and expiry | Source · Change preview then submit stale data |
| H053 | P06 D02 S04 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `confirmConfiguration` | Check scope and recovery after confirmation | Configuration preview and confirm | Retain confirmation and expiry | Source · Change preview then submit stale data |

## Web application and SDK

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H054 | W01 W06 | Web | `web/zhixun/src/app/verified-identity.mjs` | `verifyIdentity` | Verify identity before management access. Test expiry on Linux backend | Browser identity and plugin loading | Map access by host version | Source · Mock missing auth and missing packages |
| H055 | W07 | Web | `web/zhixun/src/plugins/host.jsx` | `pluginHost` | Compose per identity and release on switch | Browser identity and plugin loading | Map access by host version | Source · Mock missing auth and missing packages |
| H056 | W07 | Web | `web/zhixun/src/plugins/installed-directory.mjs` | `installedDirectory` | Read authorized directory with cancellation | Browser identity and plugin loading | Map access by host version | Source · Mock missing auth and missing packages |
| H057 | W07 | Web | `web/zhixun/src/plugins/workbench-access.mjs` | `openStaticAccess` | Open static access by scope and request ID. Test timeout | Browser identity and plugin loading | Map access by host version | Source · Mock missing auth and missing packages |
| H058 | W07 | Web | `web/zhixun/src/plugins/workbench-access.mjs` | `validateBootstrap` | Validate bootstrap and scope. Reject wrong origin | Browser identity and plugin loading | Map access by host version | Source · Mock missing auth and missing packages |
| H059 | W07 | Web | `web/zhixun/src/plugins/workbench-http.mjs` | `installWorkbenchHttp` | Local option defaults off. Check disposal and unauthorized destinations | Browser identity and plugin loading | Map access by host version | Source · Mock missing auth and missing packages |
| H060 | W07 W08 | Web | `web/zhixun/src/plugins/chat-access.mjs` | `registerChatAccess` | Bind chat access to workbench and signal. Clear on revoke | Browser chat and results bridge | Retain session ownership and disposal | Source · Switch session, reopen and check teardown |
| H061 | W02 W03 W04 W07 | Web | `web/zhixun/src/plugins/chat-commands.mjs` | `chatCommands` | Verify commands, turns and revocation without cross-user results | Browser chat and results bridge | Retain session ownership and disposal | Source · Switch session, reopen and check teardown |
| H062 | W07 W08 | Web | `web/zhixun/src/plugins/chat-result-source.mjs` | `installHostResultSource` | Scope result source to identity. Skip when disabled | Browser chat and results bridge | Retain session ownership and disposal | Source · Switch session, reopen and check teardown |
| H063 | W07 W08 | Web | `web/sdk/web-sdk/src/adapters/workbench/bridge.mjs` | `connectWorkbench` | Check appId, instanceId and host origin. Reject stale instance | Browser chat and results bridge | Retain session ownership and disposal | Source · Switch session, reopen and check teardown |
| H064 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `getToken` | Cancel credential requests and stop on expiry without logging secrets | Browser token and environment API | Keep token boundaries and disposal | Source · Simulate expiry, reconnect and unsubscribe |
| H065 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `getEnvironment` | Inspect environment after identity change | Browser token and environment API | Keep token boundaries and disposal | Source · Simulate expiry, reconnect and unsubscribe |
| H066 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `subscribeEnvironment` | Subscribe to environment changes and dispose | Browser token and environment API | Keep token boundaries and disposal | Source · Simulate expiry, reconnect and unsubscribe |
| H067 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `probeEnvironment` | Probe by host origin and test mismatches | Browser token and environment API | Keep token boundaries and disposal | Source · Simulate expiry, reconnect and unsubscribe |

## Protocols and pending work

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H068 | U01 U06 | Pending | `server/packages/protocol/src/office.ts` | `OFFICE_PROTOCOL_VERSION` | Protocol 1. Check three editors and edit versus preview | Office protocol and tickets | Negotiate version and employee identity | Source · Mock wrong identity, expiry and version mismatch |
| H069 | U01 U06 | Pending | `server/src/office/access.ts` | `sameOfficePrincipal` | Check organization and principal. Reject cross-user access | Office protocol and tickets | Negotiate version and employee identity | Source · Mock wrong identity, expiry and version mismatch |
| H070 | U01 U06 | Pending | `plugin/plugins/zx-office/src/office-start.ts` | `createOfficeWebSession` | Create session from bootstrap. Test timeout and authorization before production | Office protocol and tickets | Negotiate version and employee identity | Source · Mock wrong identity, expiry and version mismatch |
| H071 | U01 U06 | Pending | `plugin/plugins/zx-office/src/office-start.ts` | `exchangeOfficeWebTicket` | Exchange ticket for tab proof and test expiry, revocation and origin | Office protocol and tickets | Negotiate version and employee identity | Source · Mock wrong identity, expiry and version mismatch |
| H072 | S05 S03 | Service | `server/src/store.ts` | `parseTerminalVersions` | Parse reported versions. Never infer missing installations | Office protocol and tickets | Negotiate version and employee identity | Source · Mock wrong identity, expiry and version mismatch |
| H073 | P07 U01 A05 | Pending | `plugin/plugins/zx-office/src/history-client.ts` | `@zx-build/dsh` | History type uses an internal host path. Verify alias, build and runtime before treating it as public | Workbench history provider | Keep opaque keys, types and disposal | Source · Replace provider, dispose previous and reopen |
| H074 | P02 D03 A06 | Host | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `@deepseek-ai/dsh-session-store` | Resolve foldSurface from the store and isSurfaceEligibleType from Session types. Stop on an unexpected input | RC2 · Session store type import | Pin exports and fold semantics | Source · Compile and compare folded session types |
| H075 | P11 C03 | Host | `desktop/packages/core/tools/src/contracts.ts` | `normalizeArguments` | Normalize before policy, preserve original calls, expose sibling names only and reject simultaneous confirmation and delivery | RC2 · Tool argument normalization | Map new argument schema and invalid inputs | Source · Replay absent and mistyped arguments |
| H076 | B01 B03 | Host | `desktop/packages/document/tool-document/src/index.ts` | `enableReaders` | Only the active Office session receives the reader tools | RC2 · Per-session reader gate | Bind reader rights per session | Source · List tools for two opposite settings |
| H077 | P05 D03 | Retired | `desktop/apps/desktop/scripts/prepare-package-set.ts` | `assertDesktopPackageAllowed` | Removed the ctx[Context.root] adapter. Fail on retired package identities or dependencies without changing user data | RC2 · Retired with history retained | Do not reinstall, migrate plugin settings or delete user data | Source · Reject stale manifests, renamed archives and dependencies (`desktop/apps/desktop/tests/pilot-candidate.spec.ts`) |
| H085 | P05 D03 | Retired | `desktop/packages/core/system-prompt/src/admission.ts` | `order: section.order` | Keep strict event validation without memory middleware. Replay history without appending memory sections to new system messages | RC2 · Retired with history retained | Do not reinstall, migrate plugin settings or delete user data | Source · Check three manifests, packaged dependencies, runtime and market for absence (`desktop/scripts/zhixun-alignment/verify-mnemon.mjs`) |
| H078 | P07 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `modelController` | Office 0.30.0 reads the Host model catalog for lists and pending drafts. Local selection must not change the default | RC2 · Office model controller | Keep host catalog and plugin selection local | Source · Check host default after local switch |
| H079 | P07 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `resolveByPath` | Allow an absent first-use Office directory when reading history. Propagate access failures and retain workspace ownership checks on writes | RC2 · History path resolver | Port first open and history restore | Source · Open twice and check for duplicates |
| H080 | P07 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `ClipboardItem` | Both Office candidates use Electron 44 asynchronous clipboard APIs for images, HTML, text and slide markers. Probe formats and retain ownership checks | RC2 · Host clipboard adapter | Map Electron support and fallback | Source · Simulate available, absent and denied API |

## Shared Office development changes

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks | Implementation | Upgrade inheritance | Automated verification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H081 | P07 P09 U01 | Pending | `plugin/plugins/zx-office/scripts/xlsx-build.mjs` | `linuxCargo` | The build host calls local WSL Cargo with offline sources and lock file. Fail closed without an old binary fallback. | Shared Office · Offline toolchain API | Pin local tools, inputs and failure exit | Source · Check failure on missing tools or lockfile (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
| H082 | P07 U01 | Pending | `plugin/plugins/zx-office/tests/preview-web.mjs` | `staticOfficeFixture` | A temporary host grant connects to the Linux service with origin and certificate checks. Release processes and certificates on exit and isolate each workspace. | Shared Office · Temporary authorization fixture | Preserve isolated roots and certificate cleanup | Source · Reject wrong origin and check cleanup |
| H083 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/composer.mjs` | `third-party/dsh` | Use bundled host excerpts for the input bar, model selection and theme. Credentials and grant lifetime remain with the host. | Shared Office · Licensed host fragments | Keep allowed files and host credential boundary | Source · Inspect file allowlist and absence of credentials |
| H084 | P07 P09 U01 | Development | `plugin/plugins/zx-office/scripts/sheets-engine.ps1` | `CARGO_NET_OFFLINE` | Compile local native sources using locked dependencies and the offline toolchain. Abort on build failure. | Shared Office · Offline toolchain API | Pin local tools, inputs and failure exit | Source · Check failure on missing tools or lockfile (`plugin/plugins/zx-office/tests/xlsx-build.test.mjs`) |
