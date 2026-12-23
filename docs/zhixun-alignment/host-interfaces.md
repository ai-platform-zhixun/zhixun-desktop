# Host interfaces

English | [中文](host-interfaces.zh.md)

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Base customizations](base-customizations.md) · [Plugin capabilities](plugin-capabilities.md) · [Versions](versions.md) · [Maintenance](maintenance.md)

Check providers and consumers against current code. Host covers desktop services and internal calls. Plugins provide or register plugin entries. Optional integration requires a fallback check. Assembly only establishes manifest relationships. Verify Web and service entries per environment. Pending entries require matching versions. Internal methods carry no implicit public SDK guarantee.

Follow parent IDs for consumers and acceptance. Check registration, invocation, failure and disposal. H012 stores one source. Later registration replaces it. Disposing the earlier source must preserve the current one. H019 belongs to the optional drawer plugin. Standalone Office home access in H030 remains pending. Authorize market MCP separately from editor tools.

Follow detail IDs to parent IDs for requirements, versions and checks. Paths start with ledger repository aliases. Search for the locator in source. The last column includes required checks. See the [verification log](verification.md) for results.

## Startup, identity and models

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H001 | C01 D03 | Host | `desktop/apps/desktop-host/src/index.ts` | `loadProfileDirectory` | Host loads bundles and personal settings. Reject missing manifest |
| H002 | C01 A11 | Host | `desktop/apps/desktop-host/src/managed-settings.ts` | `registerInvocationGuard` | Gateway checks endpoint and arguments independently of UI |
| H003 | A01 A09 | Host | `desktop/apps/desktop/src/ipc.ts` | `employeeKey` | Optional read, reveal and save. Keep secrets out of logs |
| H004 | A09 S01 | Host | `desktop/apps/desktop/src/ipc.ts` | `employeeIdentity` | Main window reads status. Revoke old access on logout |
| H005 | A09 C02 | Host | `desktop/apps/desktop-host/src/employee-key.ts` | `readEmployeeKey` | Host credential lookup must handle missing values |
| H006 | A10 S01 | Host | `desktop/packages/client/ui-settings-general/src/types.ts` | `PersonalBridge` | Settings read, save and subscribe. Dispose on switch and preserve conflicts |
| H007 | A10 C03 | Host | `desktop/apps/desktop-host/src/index.ts` | `installPersonalPrompt` | Install personal prompt and check isolation on identity switch |
| H008 | C02 | Host | `desktop/apps/desktop-host/src/index.ts` | `restoreManagedPreference` | Restore managed choice and test revocation and empty catalog |
| H009 | C02 A03 | Host | `desktop/packages/client/ui-model-selection/src/client/service.ts` | `setManagedModel` | Send sessionId, provider and model. Verify rejections and actual next call |

## Conversations and file history

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H010 | A03 A06 | Host | `desktop/packages/client/ui-chat/src/client/apply.ts` | `sessions.fork` | Pass session and sequence and receive child ID. Stay on failure |
| H011 | A05 A06 | Host | `desktop/packages/client/ui-workspace/src/client/index.ts` | `uiWorkspace.deleteSession` | Pass ID after confirmation. Check files and search on failure |
| H012 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/navigation.ts` | `registerWorkbenchHistory` | Office gets disposer. Single slot replaces older source. Test disposal order |
| H013 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `sessionIds` | Provide hidden IDs to sidebar projection. Preserve sessions |
| H014 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `search` | Accept query, signal and limit. Return keyed hits with optional sessionId |
| H015 | A05 P07 | Host | `desktop/packages/client/ui-workspace/src/client/workbench-history.ts` | `open` | Reopen by opaque key. Never substitute names on missing or revoked bindings. Test shared and frozen versions separately. |

## Panels, drawer and standalone access

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H016 | A02 P01 P07 P11 P12 P13 P14 | Host | `desktop/packages/client/ui-layout/src/client/service.ts` | `selectPanel` | Pass panel ID or null. Check unsaved work on switch |
| H017 | A02 P01 | Host | `desktop/packages/client/ui-layout/src/client/service.ts` | `panelInfo` | Drawer reads current panel and disposes subscription |
| H018 | P01 A02 | Host | `desktop/plugin-project/dsh-worktable/01_content/src/client/index.tsx` | `sidebar.footer.action` | Register drawer in footer slot. Remove on disable |
| H019 | P01 P11 P12 P13 P14 | Plugin | `desktop/plugin-project/dsh-worktable/01_content/src/client/index.tsx` | `worktableDrawer` | Drawer provides optional hasPanel. Test standalone access without it |
| H020 | P11 P01 | Optional | `desktop/plugin-project/zx-visual-workbench/src/client.ts` | `sidebar.panellist` | Verify visual fallback order 42 and no duplicate on switch |
| H021 | P12 P01 U03 | Optional | `desktop/plugin-project/zx-code-workbench/src/client.tsx` | `internal/service` | Observe service changes. Check code fallback 43 and cleanup |
| H022 | P13 P01 U02 | Optional | `desktop/plugin-project/zx-governance/src/client.tsx` | `internal/service` | Keep one governance entry at fallback order 44 |
| H023 | P14 P01 | Optional | `desktop/plugin-project/zx-data-workbench/src/client.tsx` | `internal/service` | Check standalone ontology fallback 45 and live switch |

## Sidebar, skills and memory

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H024 | P02 A08 | Plugin | `desktop/plugin-project/dsh-better-sidebar-original/src/client/index.tsx` | `betterSidebar` | Sidebar publishes its service. Check availability and clear stale instances |
| H025 | P03 A11 | Optional | `desktop/plugin-project/dsh-context/src/client.ts` | `configForms` | Context integrates with forms. Check command without forms |
| H026 | P04 C03 | Plugin | `desktop/plugin-project/dsh-skills-manager-original/src/client.ts` | `skills/catalog-invalidated` | Invalidate skill catalog. Check next invocation after disable |
| H027 | P05 C03 | Assembly | `desktop/plugin-project/zx-mnemon/cordis.patch.yml` | `mnemon-bundle` | Verify bundled sources and strategy offline. Runtime details pending |

## File actions and Office runtime

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H028 | P07 A08 | Host | `desktop/plugin-project/zx-office/src/client.tsx` | `deliverables.file.actions` | Office handles file actions. Test slot cleanup and reopen |
| H029 | P07 A03 | Host | `desktop/plugin-project/zx-office/src/client.tsx` | `conversation.chat.assistant-actions` | Mount assistant actions and preserve answer after disable |
| H030 | P07 A05 | Host | `desktop/plugin-project/zx-office/src/client.tsx` | `main` | Register Office main panel. Verify file entry and standalone home without drawer |
| H031 | P07 A08 | Optional | `desktop/plugin-project/zx-office/src/client.tsx` | `sidebarPanelPreview` | Optional preview service. Verify core editing without it |
| H032 | P07 P08 P09 P10 U01 | Plugin | `plugin/plugins/zx-office/src/index.ts` | `/api/zx-office` | Verify POST JSON origin checks, no-store, cancellation and rejection |
| H033 | P07 P08 P09 P10 U01 | Plugin | `plugin/plugins/zx-office/src/word-client.tsx` | `officeRequest` | Combine abort and 35000 ms timeout. Keep edits on failure |

## Specialist workbenches

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H034 | P11 | Plugin | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `session/event` | Charts subscribe to session events. Verify ownership and cleanup |
| H035 | P11 | Plugin | `desktop/plugin-project/zx-visual-workbench/src/index.ts` | `connection.fetch.register` | Inspect missing route warning and verify persistence separately |
| H036 | P12 U03 | Plugin | `desktop/plugin-project/zx-code-workbench/src/index.ts` | `connection.fetch.register` | Check code POST scope and cancellation |
| H037 | P13 U02 | Plugin | `desktop/plugin-project/zx-governance/src/index.ts` | `connection.fetch.register` | Check governance JSON type and size. Avoid writes on failure |
| H038 | P13 U02 | Optional | `desktop/plugin-project/zx-governance/src/client.tsx` | `requestDraftInitialization` | Pass prompt with keep policy. Do not overwrite existing draft |
| H039 | P14 | Plugin | `desktop/plugin-project/zx-data-workbench/src/index.ts` | `fetch.register` | Use only the active profile for sample POST. Cancel old requests on switch and disposal. Return 403 without identity. Verify B cannot read drafts from A. |

## Updates, leases and administration

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H040 | D02 S03 | Host | `desktop/apps/desktop/src/ipc.ts` | `updates` | Expose status, open and subscribe. Keep package and approval outside the page |
| H041 | D02 S03 | Service | `desktop/apps/desktop/src/enterprise-market/protocol/runtime-lease.ts` | `verifyRuntimeLease` | Check lease validity and offline expiry against server protocol |
| H042 | D02 S03 | Service | `server/src/upgrade-policy.ts` | `pluginUpgradePath` | Check device, sequence, version and effective outcome |
| H043 | S04 C04 | Service | `server/src/admin-mcp.ts` | `adminMcpPath` | Verify admin authorization independently of workbench MCP |

## Enterprise market CatalogService

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H044 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `browse` | Check catalog identity and offline access |
| H045 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `listSkills` | Pass abort signal and check partial lists |
| H046 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `installApproved` | Verify approved request, signature and installation |
| H047 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `listInstalled` | Compare local versions and enablement |
| H048 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `changeInstalled` | Check managed change and preservation on disable |
| H049 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `installSkill` | Check approved skill installation and cancellation |
| H050 | P06 D02 S02 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `uninstallSkill` | Verify approved removal and boolean result |
| H051 | P06 D02 S04 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `manageMcp` | Require approved action and verify workbench restrictions separately |
| H052 | P06 D02 S04 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `previewConfiguration` | Allow empty preview without applying changes |
| H053 | P06 D02 S04 | Plugin | `desktop/plugin-project/zx-market/src/local-host.ts` | `confirmConfiguration` | Check scope and recovery after confirmation |

## Web application and SDK

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H054 | W01 W06 | Web | `web/zhixun/src/app/verified-identity.mjs` | `verifyIdentity` | Verify identity before management access. Test expiry on Linux backend |
| H055 | W07 | Web | `web/zhixun/src/plugins/host.jsx` | `pluginHost` | Compose per identity and release on switch |
| H056 | W07 | Web | `web/zhixun/src/plugins/installed-directory.mjs` | `installedDirectory` | Read authorized directory with cancellation |
| H057 | W07 | Web | `web/zhixun/src/plugins/workbench-access.mjs` | `openStaticAccess` | Open static access by scope and request ID. Test timeout |
| H058 | W07 | Web | `web/zhixun/src/plugins/workbench-access.mjs` | `validateBootstrap` | Validate bootstrap and scope. Reject wrong origin |
| H059 | W07 | Web | `web/zhixun/src/plugins/workbench-http.mjs` | `installWorkbenchHttp` | Local option defaults off. Check disposal and unauthorized destinations |
| H060 | W07 W08 | Web | `web/zhixun/src/plugins/chat-access.mjs` | `registerChatAccess` | Bind chat access to workbench and signal. Clear on revoke |
| H061 | W02 W03 W04 W07 | Web | `web/zhixun/src/plugins/chat-commands.mjs` | `chatCommands` | Verify commands, turns and revocation without cross-user results |
| H062 | W07 W08 | Web | `web/zhixun/src/plugins/chat-result-source.mjs` | `installHostResultSource` | Scope result source to identity. Skip when disabled |
| H063 | W07 W08 | Web | `web/sdk/web-sdk/src/adapters/workbench/bridge.mjs` | `connectWorkbench` | Check appId, instanceId and host origin. Reject stale instance |
| H064 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `getToken` | Cancel credential requests and stop on expiry without logging secrets |
| H065 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `getEnvironment` | Inspect environment after identity change |
| H066 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `subscribeEnvironment` | Subscribe to environment changes and dispose |
| H067 | W08 | Web | `web/sdk/web-sdk/src/bridge/index.mjs` | `probeEnvironment` | Probe by host origin and test mismatches |

## Protocols and pending work

| Detail | Parents | Owner | Source | Locator or value | Behavior and checks |
| --- | --- | --- | --- | --- | --- |
| H068 | U01 U06 | Pending | `server/packages/protocol/src/office.ts` | `OFFICE_PROTOCOL_VERSION` | Protocol 1. Check three editors and edit versus preview |
| H069 | U01 U06 | Pending | `server/src/office/access.ts` | `sameOfficePrincipal` | Check organization and principal. Reject cross-user access |
| H070 | U01 U06 | Pending | `plugin/plugins/zx-office/src/office-start.ts` | `createOfficeWebSession` | Create session from bootstrap. Test timeout and authorization before production |
| H071 | U01 U06 | Pending | `plugin/plugins/zx-office/src/office-start.ts` | `exchangeOfficeWebTicket` | Exchange ticket for tab proof and test expiry, revocation and origin |
| H072 | S05 S03 | Service | `server/src/store.ts` | `parseTerminalVersions` | Parse reported versions. Never infer missing installations |
| H073 | P07 U01 A05 | Pending | `plugin/plugins/zx-office/src/history-client.ts` | `@zx-build/dsh` | History type uses an internal host path. Verify alias, build and runtime before treating it as public |
| H074 | P02 D03 A06 | Host | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `@deepseek-ai/dsh-session-store` | Resolve foldSurface from the store and isSurfaceEligibleType from Session types. Stop on an unexpected input |
| H075 | P11 C03 | Host | `desktop/packages/core/tools/src/contracts.ts` | `normalizeArguments` | Normalize before policy, preserve original calls, expose sibling names only and reject simultaneous confirmation and delivery |
| H076 | B01 B03 | Host | `desktop/packages/document/tool-document/src/index.ts` | `enableReaders` | Only the active Office session receives the reader tools |
| H077 | P05 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate.ts` | `ctx[Context.root]` | Track memory settings imports per Cordis application root. Independent instances must not share state. Reject inactive bundles |
| H078 | P07 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `modelController` | Office 0.30.0 reads the Host model catalog for lists and pending drafts. Local selection must not change the default |
| H079 | P07 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `resolveByPath` | Allow an absent first-use Office directory when reading history. Propagate access failures and retain workspace ownership checks on writes |
| H080 | P07 D03 | Host | `desktop/apps/desktop/scripts/pilot-candidate-office.ts` | `ClipboardItem` | Both Office candidates use Electron 44 asynchronous clipboard APIs for images, HTML, text and slide markers. Probe formats and retain ownership checks |
