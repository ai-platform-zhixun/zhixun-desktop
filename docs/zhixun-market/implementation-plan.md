# Zhixun enterprise market implementation plan

English | [中文](implementation-plan.zh.md)

## Goal and scope

Deliver an enterprise resource market in the existing DCE SUPER HARNESS Windows client. Employees use the Market Pro interface. Administrators publish resources and policies through the console and Zhixun administration endpoints. The independently deployed `zhixun-server` provides the enterprise catalog, artifacts, configuration, releases, status reporting, and audit. The local Windows installer has verified a plugin from approved publication and employee installation through emergency withdrawal of a specific version. [Operations and troubleshooting](operations.md)

Windows preinstalls `dsh-market-pro` built from the original Market Pro 1.22.4 source. The employee market reads published Desktop Pro listings, plus signed artifacts, skills, and keyless MCP templates according to department access. Listings have a details view. Installation requires exact-version approval and a verified artifact. [Current preinstallation manifest](../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) · [Windows market verification](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs) · [Host admission](../../apps/desktop-host/src/managed-settings.ts)

## Project ownership and reuse

| Location | Responsibility |
| --- | --- |
| `zhixun-desktop/plugin-project/dsh-market-pro/` | Original Market Pro source and enterprise client entry. Supplies market navigation, catalog, search, and the installation dialog. |
| `zhixun-desktop/plugin-project/zx-market/` | Enterprise Host catalog, signed artifact verification, ordinary configuration confirmation, and deactivation compiled into the `dsh-market-pro` preinstall archive. |
| `zhixun-server/vendor/desktop-pro/` | `/admin` opens the Desktop Pro console. The console stores its records in `desktop-pro-state.json`. Use the Zhixun administration command to review archives. Administration MCP can also prepare department publication and exact-version withdrawal for confirmation in the console. |
| `zhixun-desktop/apps/desktop/src/` | Fetch, verify, and persist emergency policies. Supervise Host shutdown and restart. Continue to own the existing Windows software upgrade flow. |
| `zhixun-desktop/apps/desktop-host/src/enterprise-market/` | Receive emergency policy requests from Desktop. The market plugin verifies signatures, controls installation, stops live entries, and filters loads at startup. |
| Sibling project `zhixun-server/src/` | Deploy independently with one instance and file storage. It owns the catalog, authorization, artifacts, configuration, releases, monitoring, and audit. HTTP and administration MCP use the same business services. Store deployment configuration, private keys, runtime data, and artifacts in the deployment directory. |
| `zhixun-server/packages/protocol/` | The server maintains the versioned shared protocol. Desktop and plugins consume the same version and use the same contract fixtures. Define catalog entries, artifact references, signed withdrawal policies, and execution acknowledgments first. |

Market Pro is the reference for the employee interface and local deactivation. Desktop Pro is the reference for Ed25519 signatures, canonical JSON, configuration synchronization, and acknowledgments. Pin upstream commits and record licenses before porting code. Desktop Pro synchronizes its own `web` Profile. Integrate DCE SUPER HARNESS deactivation and load admission into the managed `desktop` Profile. Device registration and the model gateway retain their existing owners. LiteLLM continues to provide model access. [Market Pro deactivation source](https://github.com/bruc3van/dsh-market-pro/blob/master/src/installed.ts) · [Desktop Pro signing source](https://github.com/bruc3van/dsh-desktop-pro/blob/main/packages/protocol/src/signing.ts) · [Desktop Pro plugin synchronization source](https://github.com/bruc3van/dsh-desktop-pro/blob/main/src/main/enterprise/plugin-sync.ts) · [DCE SUPER HARNESS Host startup](../../apps/desktop-host/src/index.ts)

Run development locally. The server injects fixed employee, department, and administrator fixtures. Business logic consumes the authorization context resolved by the server. Use two sample departments to verify server-side isolation. A future adapter supplies the common enterprise identity integration.

## Server technology and Linux deployment

`zhixun-server` uses Node.js and TypeScript with native HTTP and project-maintained shared validators. DCE SUPER HARNESS connects over HTTP and JSON. Both sides verify compatibility against a versioned protocol and shared fixtures.

| Part | Technology and responsibility |
| --- | --- |
| Language and runtime | Use TypeScript and Node.js 24. Verify the Linux release and CPU architecture on the actual deployment platform. [Node.js 24 platform requirements](https://github.com/nodejs/node/blob/v24.x/BUILDING.md#platform-list) |
| HTTP | Use `node:http` for administration, employee catalog, and client acknowledgment endpoints. Follow the Desktop Pro routing approach and centralize request body size limits, timeouts, authentication entry points, and error responses. [Desktop Pro HTTP source](https://github.com/bruc3van/dsh-desktop-pro/blob/main/apps/server/src/http.ts) |
| JSON and validation | Maintain TypeScript types, runtime validators, and request and response fixtures in `packages/protocol`. Server and Desktop share the validation rules. Contract tests verify field, version, and signature handling. [Desktop Pro validation source](https://github.com/bruc3van/dsh-desktop-pro/blob/main/packages/protocol/src/validation.ts) |
| Storage and signing | Use JSON snapshots and artifact directories in one instance. Replace market state and audit records atomically. Use Node.js `crypto` for Ed25519 and SHA-256. Verify Server signing and Desktop signature verification against the same fixtures. |
| Administration MCP | Use Streamable HTTP from the TypeScript MCP SDK for administration queries, draft registration, and requests awaiting administrator confirmation. [Administration MCP](../../../zhixun-server/README.md#本机管理-mcp) |

Prepare the application package, pinned runtime dependencies, and open-source license inventory for the target Linux host. Verify startup, installation, and resource management with public network access disconnected. Follow the local development rules when downloading third-party components or installing an environment.

<a id="emergency-withdrawal-and-ordinary-configuration"></a>

## Emergency withdrawal and ordinary configuration

Employees confirm **ordinary configuration** before artifacts are downloaded or changes are applied. A separately authorized administrator triggers **emergency withdrawal** for a plugin ID and exact version, with the option to block the entire package. The same change removes the affected version from the catalog, rejects direct downloads, and publishes an independent signed policy. The server records the actor, affected version, policy sequence, and time.

The Desktop main process verifies the signature and persists the policy before notifying the Host. The Host checks admission before installation, loading, and new invocations. A recorded block persists across restarts. Ordinary configuration and older policies cannot clear it. Only an authorized, valid policy with a newer sequence can lift the block.

Use the native deactivation path first for running instances. When plugin cleanup fails, exceeds its deadline, or leaves child processes, Desktop confirms that every process in the old Windows Job has exited before restarting the Host with the persisted policy. Startup excludes affected versions before loading. The status stays failed or pending until confirmation. Archive removal and disk cleanup can follow confirmed deactivation.

The administration interface records pending client acknowledgment, deactivated, and failed states. Report deactivated only after the client confirms the affected instance has stopped and the block is in effect. Keep offline clients pending and show their last online time. Check the emergency policy version every 30 seconds and download the complete signed policy when the version changes. The pilot target is to confirm deactivation within 2 minutes of the administrator publishing the block for online terminals that can reach the market service. Keep overdue terminals pending or failed and record their actual status. If the business requires delivery within seconds, evaluate long polling for emergency policies alone.

**Offline behavior** continues to enforce verified cached blocks. Administrators can require runtime authorization for an enterprise plugin version when publishing it. An authorization is valid for 24 hours after the server last issued it. Clients reuse the existing policy check to renew every 2 minutes online. A running Desktop can use an authorized plugin offline until expiry. At expiry, Desktop replaces the Host process tree running the plugin and prevents reloading it. Relaunching Desktop requires a fresh online authorization. Enabled versions still in scope can resume after reconnection. Emergency blocks take precedence.

Revoke any affected credentials when a plugin credential leaks. Use the minimum software version policy when an installed client cannot isolate the plugin. Manage resource block policies and software versions independently.

## Delivery stages and acceptance

### Stage 0 · Pin the existing baseline and first interfaces

- [x] Record the local preview, upstream versions and commits, Windows delivery entry points, native plugin service, Host shutdown entry point, and development environment in the sibling `zhixun-server/README.md`. The existing offline archives passed verification. Linux deployment validation uses Node.js 24.
- [x] Define the initial resource catalog, artifact references, signed withdrawal policies, and acknowledgments in the sibling `zhixun-server/packages/protocol/` directory. Server and Desktop share the protocol and verification fixtures in `examples/plugin-lifecycle.json`.
- [x] Define authorization context for local employee, department, and administrator fixtures and the requests and responses for upload, review, publication, and withdrawal. Verify the same plugin version across `examples/admin-lifecycle.json` and the employee-side fixture.

### Stage 1 · Deliver the enterprise market and emergency withdrawal

- [x] The local Server provides native HTTP endpoints for publication, the catalog, downloads, signed withdrawal policies, and acknowledgments. The existing market Host connects to the remote catalog. Verified visibility after publication, direct download denial across departments, catalog removal on withdrawal, and persistence of blocks across restart.
- [x] Local administration commands support uploading an archive, recording approval separately, publishing to selected departments, and blocking an exact version for Windows integration tests.
- [x] The local administration interface and employee market cover upload, approval, version publication, catalog, details, download, installation, emergency withdrawal, and acknowledgment for one plugin. The Windows integration installer verified delivery and execution of a private dependency in the main archive.
- [x] Preinstall `zx-market` on Windows and connect the remote catalog and controlled Host installation. Verify 22 skills and department authorization, details, and artifact verification for keyless MCP templates.
- [x] Verify live deactivation, Host replacement, and process-tree exit using the same DCE SUPER HARNESS Windows installer. Verify rejection of tampered signatures, older policies from the server, ordinary configuration overrides, and offline loads with altered cached approvals. Focused tests verify a `failed` receipt on unconfirmed isolation and `deactivated` after recovery.
- [x] Verify catalog, detail, and direct download isolation with two sample departments. Use two isolated Windows Desktop Profiles on one machine to verify online deactivation, pending offline status, and acknowledgment after reconnecting.

Local acceptance used installer SHA-256 `dff8c8ef274affa0856cbb01e150dc261bb819940deaf67c4d66f6ace646a76a`. Policy 1 was published on 2026-12-08 at 21:37:38.978 China Standard Time. The online deactivation receipt arrived at 21:38:02.647, 23.669 seconds later. [Windows installer verification script](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs).

### Stage 2 · Deliver ordinary enterprise configuration

In Scene packs → Employee configuration, administrators select an organization-wide or departmental audience and approved versions of plugins or Skills. In Plugins & skills → Enterprise configuration, employees review and confirm the proposed changes. The server stores configuration and receipts in `market-state.json`. The Host enforces emergency policy and release approval before installation.

- [x] Add organization-wide and departmental Profiles, change previews, conflict rejection, signed DesiredState, and configuration acknowledgments. Download artifacts after employee confirmation and apply configuration idempotently. Emergency policies take priority over ordinary configuration.
- [x] Verify that canceling preserves local state, applying the same version twice installs it once, a partial failure preserves the last successful Revision, and ordinary configuration cannot restore an emergency-blocked resource.

Local acceptance uses the Windows installer with SHA-256 `8a9fec144ceb055ac008d06d5f12e76e7c7f35a90fed40c2a157451cc11fa94a`. The browser check publishes a department profile from Employee configuration. The packaged desktop check covers deferral, application, repeat-version recognition, and ordinary configuration receipts after an emergency block. [Windows installer smoke](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)

### Stage 3 · Add client monitoring

- [x] Verify instance ID, last online time, client and runtime versions, configuration Revision, and failure summaries. Terminal monitoring uses the existing policy checks and appears under Devices and enrollment → Zhixun terminal monitoring. Windows installer `7bd2b4bf8f832c473bbef171eab3bd30ac31390c81c776facfe8a67b66c965a8` verified heartbeat status and version reporting from two terminals.
- [x] Review terminal heartbeat and diagnostic fields. The heartbeat sends the instance ID, application and runtime versions, and policy sequence. The console uses existing receipts to show the configuration revision, processing status, failed resource IDs, and emergency withdrawal failure codes. [Terminal monitoring](../../apps/desktop/src/enterprise-market/sync.ts)

Distribute the Windows client installer through the standard distribution channel for manual updates. Local API checks cover feed responses and minimum version policy. The 11 isolated installer checks cover ordinary replacement, locked files, recovery, and preservation of a skill file in `local-data` during promotion and rollback. [Installer directory checks](../../apps/desktop/scripts/smoke-installer-directories.ps1)

### Stage 4 · Add AI administration and MCP

- [x] Local administration MCP uses the same administrator role and queries as administration HTTP. It covers plugin releases, employee configuration, terminal monitoring, and receipts for a specific withdrawn version. A local MCP client and HTTP returned the same terminal record, with administrator access and employee denial verified. [Administration MCP verification](../../../zhixun-server/test/admin-mcp.test.ts)
- [x] Administration MCP registers plugin drafts. The audit records the source, administrator, and upload ID. MCP library → Administration MCP → Recent plugin registrations shows progress. Verification covers retrying with the same upload ID and linking the draft to artifact verification, review, and publication.
- [x] Administration MCP uses a dedicated credential to prepare publishing, emergency withdrawal, and employee configuration rollback. An administrator reviews the audience and resource changes and confirms under MCP library → Administration MCP → Management actions. Verification covers state before and after confirmation, retries, and the audit record. Rollback publishes a new signed configuration requiring employee confirmation and remains subject to emergency restrictions.

### Stage 5 · Complete acceptance

- [x] Verify department configuration confirmation, plugin installation, Skill installation and removal, MCP test connections, departmental isolation, and emergency withdrawal receipts in two isolated local instances of the current delivery installer. The online terminal acknowledged withdrawal 5.391 seconds after policy publication. Offline pending state, reconnection, and admission after restart were verified. [Windows installer verification](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)
- [x] Verify employee configuration rollback and administration MCP confirmation locally. Eleven Windows installer directory checks covered replacement, recovery, and retention of `local-data`. Six Desktop preview data checks passed. Both server data directories were recovered from an isolated backup, verifying the catalog, artifact hash, signatures, configuration, and departmental access. [Server backup and recovery](../../../zhixun-server/README.md)
- [x] The delivery installer SHA-256 is `e464f020cf9b48d1db44c7501322142b59ae159573ecf2d76408c61a9b6e55e8`. Eleven preinstallation archives passed verification. [Zhixun Windows delivery workflow](../../README.zhixun.md)
- [x] Verify 24-hour offline authorization for enterprise plugin versions marked by an administrator. The packaged test used a 55-second authorization and confirmed that the Host and the detached test child process had exited within 165 milliseconds of expiry. An offline restart remained blocked and reconnection restored a version that was still authorized. [Windows installer verification](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)

<a id="production-release-checklist"></a>

## Production release checklist

Stage 5 closes local acceptance. For production delivery, configure and check the enterprise market, model gateway, and desktop updates independently. A single `zhixun-server` can provide both the market and software updates through their respective endpoints. The model gateway enforces access to models.

The local Windows installer `724ab4bec948f7f5522408a8c43142fd9f6ceb7c31f8dbe606dd0c95d7eac0b3` verified that the workspace opens and Plugins & skills shows a configuration error when the market address is invalid and the Host project also contains a `.env` file. Signed enterprise package acceptance remains in the checklist below. [Windows installer verification](../../apps/desktop/tests/enterprise-market-windows-smoke.mjs)

- [x] The signed enterprise packaging workflow writes the fixed internal IP address and port, organization ID, and verification public key to `resources/enterprise-market.json`. Desktop uses that resource for policy synchronization and Host market requests. An older market address in the launch environment cannot override it. Installer directory tests verify replacement, rollback to the corresponding resource version, and retention of `local-data`. The launch environment supplies the employee credential separately until central identity integration. [Client configuration](../../apps/desktop/README.md#enterprise-market-policy)
- [x] Show market configuration errors in Plugins & skills. Allow the workspace to open when the market is unreachable and let chat follow model gateway availability. Explain market connection or configuration problems and pause resource changes that require the server. Keep verified blocks and runtime authorization in force. Host replacement can interrupt ongoing work. Isolate managed plugin processes further if tasks must continue during deactivation.
- [ ] Configure the fixed internal IP address and port of the HTTPS update source in signed Windows packages. Use two signed releases to verify update checks, downloads, publisher verification, installation confirmation, recovery, and retention of `local-data`. Show that updates cannot be checked temporarily when the source is unreachable. If no mandatory requirement is known, keep the current version usable and retry. The local acceptance package is updated by manually replacing the installer. [Software update publishing and IP migration](../../../zhixun-server/README.md#终端监控与软件发布源)
- [ ] Persist the last confirmed minimum client version locally. A client below that requirement keeps the upgrade screen and workspace restriction through network loss and restart. Verify disconnecting and restarting after confirmation, then downloading and installing an eligible version after reconnection. The current mandatory update decision is process-local. [Mandatory update policy](../../apps/desktop/README.md#mandatory-update-policy)
- [ ] Integrate central identity. The release administrator verifies employee department isolation, administrator authorization, and client updates through the actual HTTPS endpoints. The current development entry point uses loopback and test identities. [Production access and troubleshooting](operations.md#connections)
