# Zhixun feature index

C02 · F054 · F306–F314 · H008–H009　[OpenCode Go development preview](opencode-go.md)　MiMo remains the default. Chat and workbenches can select DeepSeek V4.1 Flash.

F304 / F305 · [P15 · HR packaging](portrait-pack.md) · The root Windows pilot includes all nine dimensions. Employee preinstallation stays unchanged.

P07–P10 K194–K195 · [Zhixun branding in Office 0.30.21](../../plugin-project/zx-office/docs/architecture/OFFICE-BRAND.md). Both clients share a local home mark. Recheck the digest and editor titles on upgrades. K162 and K163 remain for frozen archives. Base and host APIs are unchanged.

A09 · C02 · D03 · F298–F301 · H087　[Standalone Windows research edition](research-edition.md)　Skip opens the local workspace. Set the model in model.json.

P07–P10 K190–K193 · [Office 0.30.20 operation permissions](../../plugin-project/zx-office/docs/verification/OFFICE-AUTHORITY.md). Read requests deny writes. Preserve native tools and per-run checks on upgrade. Verify replay and saving. Base, host API and preinstall unchanged. Production pending.

P07 K188 and P08 K189 · [Office 0.30.19 development checks](../../plugin-project/zx-office/docs/verification/WORD-FONT-PICKER.md). Windows raises the native picker briefly. Explicit font requests change only the selected runs. Retest cancellation, stale ranges, tracking and reopening after upgrades. No base, host API or preinstall changes. Focused RC2 preview checks passed. Production remains open.

P07, P09, U01 · Single-user candidate 0.30.18. K184 through K187 and H086 cover Windows and Linux x64 engines, native programs and DSH lifecycle. Verify the archive, configure ZX_OFFICE_BUNDLE and install the matching Web package. Desktop preinstallation and base are unchanged. [Deployment and acceptance](../../../../AI_Project/zhixun-plugin/plugins/zx-office/docs/architecture/SINGLE-USER-WEB.md)

English | [中文](product-capabilities.zh.md)

**F297 · K183 · H077 · H085**  Desktop P05 is retired. Exclude Memory Lite and its three companions from subsequent installations. Preserve session history, existing data and host event validation. [Acceptance](verification.md)

D04, D02, P12 · F296　**Desktop development and default preview**  Since 2026-12-23, use `D:/AI_Project/zhixun-desktop` on `upgrade/desktop-web-rc2-20261222` for DSH 0.3.0-rc.2. Keep 0.2.2-rc.5 at `D:/AI_Project_Dev/zhixun-desktop-legacy` for rollback and comparison only. The shortcut shows a menu. Enter or 1 launches the new desktop client. The application package was reused. If the adjacent server is absent, the launcher uses the Git common directory to find the development market public key and code project. Explicit settings take priority. Plugin packaging, host interfaces, employee installations and Web are unchanged.

**Shared register · 2026-12-25**  63 parents, 594 details and 940 links. Base F001–F305, plugins K001–K198, host H001–H091. The 512 original rows are joined by 41 RC2, 35 Office and 6 shared HR additions. Check applicability and acceptance by version. [ID migrations and checks](maintenance.md)

Review the 0.21.8 preload, frozen RC2 development package 0.30.0 and shared Office candidates separately. [0.30.16 paired builds](office-dual-0.30.16.md) · [0.30.17 independent builds](office-independent-0.30.17.md) · [Post-test retention](office-retention.md)

A01, P07 and D03 cover packaged branding, titles and runtime dependencies. Optional P03 guides and P14 profile isolation were fixed. All 17 targeted checks ran. C01 traffic came from the Host configuration poller. F295 disables it separately. See [Desktop migration](desktop-rc2.md).

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Versions and risks](versions.md) · [Scenarios](parity-cases.md)

Search by name or symptom. Look up IDs in the ledger. The first column points to sources, notes or tests. Tests describe intended coverage. See the [verification log](verification.md) for actual results. Update both the ledger and this index together.

**Find details.** Search [base customizations](base-customizations.md), [plugin capabilities](plugin-capabilities.md) and [host interfaces](host-interfaces.md) for a parent ID. Ledger details list reverse links. One feature may span several registers and one interface may serve several features.

## Employee access and chat

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [A01 Startup and branding](../../apps/desktop/src/client/WelcomePage.tsx) | Windows welcome reads employee verification state. Icons, theme marks, uninstall art and shell branding load separately | Check first launch, invalid credentials, retry and verification |
| [A02 Shell and navigation](../../packages/client/ui-layout/src/client/AppFrame.tsx) | Desktop defaults to 13 px for new conversations and drafts. Keep explicit preferences and separate code and terminal sizes. Compact the sidebar, menus, workspace and shared controls. Layout, menus, fonts and shortcut labels changed. Settings share preference controls | Test theme defaults, overrides, keyboard steps, narrow and wide layouts. Change theme, text size and width. Check usability and state retention |
| [A03 Messages and branching](../../packages/client/ui-chat/src/client/apply.ts) | Branch at a message. Run state, end actions, links and display options changed | Branch midway with attachments. Reopen, check both histories and draft, retry failures |
| [A04 First prompt and Office tasks](../../packages/client/ui-conversation/src/client/input/office-scenes.ts) | Home and composer map writing, reading, analysis, slides and meeting notes to skills. Attachment text cannot select a task | Select and cancel each task. Check drafts, Enter and quoted triggers |
| [A05 Workspace and history](../../packages/client/ui-workspace/src/client/workbench-history.ts) | Workbench providers filter dedicated chats from main history. Search supports file IDs. Legacy directory names remain valid | Search names and content. Check ownership, missing originals and provider release on uninstall |
| [A06 Conversation storage and deletion](../../packages/api/session-controller/src/session-deletion.ts) | Changes touch directories, commands, titles, JSONL, projection cache and SQLite. Format details need review | Resume, restart, delete and search isolated copies. Preserve working files and corrupted data |
| [A07 Large sheet preview](../../packages/client/ui-sidebar-documentpreview/src/client/excel/large-xlsx.ts) | The side panel parses sheets with a worker and renders 100 by 40 blocks | Scroll between blocks, switch sheets and close early. Check columns, formulas and stale tasks |
| [A08 File cards and panel](../../packages/client/ui-sidebar-documentpreview/src/client/PanelDocumentPreview.tsx) | File actions open images, text and lazy PDFs with Office font hints and panel slots | Open two files, zoom, switch, reopen and close corrupt files. Check original digests |
| [A09 Employee keys](../../apps/desktop/src/enterprise-market/employee-sign-in.ts) | Welcome, account settings, market login and Host coordinate key changes and authentication recovery | Restart after invalid, revoked and replaced keys. Check permission reset and secret-free logs |
| [A10 My Zhixun](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-personal.md) | Six styles, nine rules and custom notes sync per account. Admins can view saved notes and manage enterprise identity. Previews stay in memory | Save, clear, conflict offline and switch accounts. Check read-only admin views, isolation and audit |
| [A11 Settings visibility](../../packages/client/ui-settings-general/src/client/SettingsRoot.tsx) | Settings simplify help and version, channel and developer rows. Authorization, error and conflict messages remain | Check employee dialogs, restricted actions and offline status |

## Office foundations

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [B01 Office file tools](../../packages/document/tool-document/src/edit-xlsx.ts) | Bundled tools read large files, query workbooks and edit targeted XLSX ranges | Filter and export synthetic data. Check original addresses, untouched cells, formulas and rejected out-of-range writes |
| [B02 Offline fonts](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-office-fonts.md) | Packaging supplies fonts and reading assets. office-kit supports previews. Check licensing and install scope separately | Check fallback, notices, saved declarations and originals without public downloads |
| [B03 Office skills](../../apps/desktop/scripts/create-basic-office-manifest.mjs) | Basic Office pins plugins and workflows. Tasks map to skills and desktop tracks resources | Reject altered test versions. Check four workflows and five task entries with matching packages |

## Models and execution

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [C01 Standard mode](../../apps/desktop/resources/desktop-pilot.patch.yml) | The pilot fixes standard mode and disables other presets, generic plugin management and selected telemetry. RC2 Desktop separately disables the public configuration poller | Verify old messages and entries on restart. Check the telemetry switch, remote configuration service and isolated startup traffic separately |
| [C02 Models and gateway](../../packages/client/ui-settings-models/src/client/ManagedModelsSection.tsx) | Deployment supplies defaults and preferences. Client shows managed models. Gateway and adapters validate configuration | Check actual models on next turn and new chat, revocation, empty catalogs and local overrides |
| [C03 Prompts and subtasks](../../packages/skill/tool-skill/src/office-scenes.ts) | Prompts support deployment identity. Skills handle Office, workspace dependencies and media. Subtasks and development context changed | Compare tools for direct input, quotes and subtasks. Retry after disabling without unauthorized materials |
| [C04 MCP and endpoints](../../packages/mcp/mcp-client/tests/egress.spec.ts) | Management, transport, outbound checks and viewer classification changed. Workbenches disable MCP | Check permitted chat endpoints, blocked addresses, redirects and workbenches. Reject unauthorized fallback |

## Enterprise desktop and delivery

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [D01 Windows permissions](../../packages/sandbox/sandbox-windows-acl/src/acl.ts) | Sandbox, ACLs, tokens, native calls, subprocesses and permission settings changed. Review individual policies | Use normal accounts on writable and read-only paths. Cancel and check process exit, writes and files |
| [D02 Market sync and updates](../../docs/zhixun-market/operations.md) | Startup and sync use protocols, signatures, leases and receipts. Update coordinator prompts mandatory updates | Check invalid signatures, emergency disable, disconnection, failed updates, restart, receipts and recovery |
| [D03 Plugin assembly](../../scripts/zhixun-preview-manifest.mjs) | Manifest, core packages, product bundle and preview serve distinct roles. Preview compares pins, sources and archives | Check manifests and digests. Stop on version mismatch. Test each workbench with only the sidebar and drawer before integration, revocation and reload |
| [D04 Installation and recovery](../../apps/desktop/scripts/package-target.ts) | Windows assembly covers launcher, Host, IPC, directories, runtime preparation, isolated preview and cleanup | Use one candidate to install, fail startup, retry, uninstall and roll back. Preserve user folders and active packages |

## Workbenches and plugins

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [P01 Workbench drawer](../../plugin-project/dsh-worktable/01_content/src/client/published.tsx) | Published panels populate the drawer. Personal workbench illustrates delivery. Registration and version govern visibility, pinning and order | Enable one workbench. Check toggle, restart and order. Removing shortcuts preserves work |
| [P02 Sidebar](../../plugin-project/dsh-better-sidebar-original/cordis.patch.yml) | Bundled zhixun_sidebar provides a sidebar service and editing and preview resources. Check actual enterprise availability | Test installed entries, read-only files, exit, reopen and disabling without changing originals |
| [P03 Context](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/dsh-context/README.md) | dsh-context ships as zx-context with legacy configuration and /context. Absent from bundle manifest | Install separately, check usage and old preferences, disable and verify chat |
| [P04 Skills](../../plugin-project/dsh-skills-manager-original/README.zhixun.md) | Host settings manage classification, imports and invocation. Basic Office uses a separate approval list | Check import, disable, manual calls and account isolation. Record manifest version |
| [P05 Memory Lite](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/zx-mnemon/README.md) | Retired in RC2. Exclude the memory plugin and three companions while retaining history and local data | Check all manifests and the package, reject stale inputs, inspect menus and resume an old session without injection |
| [P06 Employee market](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/zx-market/README.md) | dsh-market-pro provides UI and zx-market the Host adapter in one artifact. Host and service coordinate signatures, catalog and disable | Check department change, invalid signatures, version withdrawal and receipt failures. Keep revoked versions disabled |
| [P07 Documents and reopening](../../plugin-project/zx-office/docs/architecture/CONVERSATIONS.md) | One file per editor with read-only materials. File IDs bind chats. Local model choice preserves host defaults. Includes mind map cards and file handling | Open chat output, close, search, reopen and Save As. Preserve working copy and ownership on locks, read-only and missing originals Check the Windows picker stacking, release, cancellation and single-use file grants. |
| [P08 Word revisions](../../plugin-project/zx-office/docs/verification/WORD-PILOT.md) | Selection assistance, templates, sources, proofreading, revisions and save. Committed fixes cover paragraph marks and Chinese proofreading | Mix manual and model edits, accept and reject, verify in Word. Distinguish incomplete responses from clean results Check the saved font, exact character bounds and neighboring styles. |
| [P09 Excel checks](../../plugin-project/zx-office/docs/verification/EXCEL-EVALUATION.md) | Editor tracks state, sources, edits and saving. Unsaved, partial and successful writes differ. Preview is separate | Analyze unsaved edits. Sample formulas and addresses. Report partial failures accurately |
| [P10 Slides and recovery](../../plugin-project/zx-office/docs/architecture/SHEETS-AND-SLIDES.md) | Slide editor owns activity, progress and recovery while sharing container and file saving | Cancel save, interrupt and recover. Verify order, text and editable objects in the target application |
| [P11 Charts](../../plugin-project/zx-visual-workbench/docs/PRODUCT-DESIGN.md) | Single charts, component groups and dashboards have distinct entries. Projects retain data, works and versions | Create independently, edit, switch, reopen and revisit versions. Protect employee data from examples |
| [P12 Code knowledge](../../plugin-project/zx-code-workbench/docs/CODE-WORKBENCH-PRD.md) | Knowledge is separate from source and bound to authorized projects. Build, use and generations remain distinct. The project explorer, drawer and fallback entry share the code mark. Office search requires matching definitions and a direct call within the project. Desktop indexing skips junctions | Check Office search and Word context offline, including line numbers and cache reload. Retain earlier generation after cancellation or failure. Stop reading on revocation |
| [P13 Data governance](../../plugin-project/zx-governance/docs/weknora.md) | Separate offline practice from approved WeKnora candidates. Retain task and original ownership. See U02 for local changes | Practice disconnected. Check live versions and permission. Block publication after revocation |
| [P14 Business ontology](../../plugin-project/zx-data-workbench/docs/development.md) | Isolated sample. Standalone QwenPaw-Data and managed chat queries are proposals with separate authorization. Deployment unconfirmed | Test workbench alone and main chat without it. Check scope, definitions, delegation and revocation |
| [P15 People Insights](plugin-capabilities.md) | [Standalone insights](portrait-insight.md) · K200 · 0.1.47. Attention cards highlight titles and key figures. Workload arrows indicate equivalent increases or decreases across consecutive complete months. The first three headquarters departments and employees have Insights at the top of each dimension and after every chart group, with evidence, simulated regeneration and suggested dimension questions. · [Scoped portrait conversation](portrait-chat.md) · F315 K199 H092 · 0.1.40 · Single scoped composer with suggestion chips and bottom-following stream. No general tools. Run scoped.client.spec.tsx and conversation-check.mjs for selection, stop and scroll. [Employee and organization ribbon](portrait-ribbon.md) · K197, 11 full-brightness buttons with no action. [Shared icons and department photos](portrait-faces.md) · K198 · 0.1.37-portraits.4. [Scope and reading checks](portrait-037.md) [0.1.39 overviews and nine dimensions](portrait-nine.md) · 80ec4ff reuses K198 portraits. See layered-check.mjs. 0.1.37 Independent development candidate. Complete organization paths, a separate parent rollup, extended schedules and role-based skill readings. Check verify-coverage.mjs and verify-skill-package.mjs across 44 variants. [Assignments and development](portrait-decision.md) 0.1.37-decision.1 independent candidate. [Three-paragraph readings](portrait-sections.md) 0.1.37-sections.1 independent candidate. [HR briefings by dimension](portrait-brief.md) 0.1.39 bundled skills 8c293a8 · 0.1.38 · 54c9c43 local demo. [Layered profiles and fixed snapshots](portrait-036.md) 0.1.36 Standalone candidate. [Advisory wording](portrait-advisory.md) 0.1.36-advisory.1 keeps interpretations advisory. [P15 Organization startup 0.1.35](portrait-035.md) [Examples](portrait-034.md) 0.1.34 adds 27 examples across nine guides. [Reading guides](portrait-033.md) 0.1.33 reserves guides for readings and checks dimension and content. [P15 Organization network 0.1.32](portrait-032.md) 0.1.31 adds nine methods for evidence-based readings, separating skill use from delivery and adoption. Desktop preview 0.1.29 includes compact typography and preloading. Use compact layouts and cap the home heading at 30 px. Preload the first directory page on workbench entry and show the Zhixun loading indicator while waiting. Filter by unit, department or management group and customize columns by hand or with the selected model. Reuse scoped snapshots across nine dimensions. Support four organization and five employee dimensions. Use six traditional layouts without model access. In intelligent profiles, open the reporting tree, compare work hours by scope, switch an individual chart and analyze selected cards together. Keep WeKnora reads scoped. Send the HR role with each model call. Without a model, retain statistics. | Check 27 scoped dimensions and 78 chart groups with HR_LAYOUT=dimension-insights. Check all 62 pages, the six photos, two shared icons and navigation from the organization chart. Check categorical statements, commands, overview fields and partial output. Check example isolation, attribution and comparison cases. Check each guide in the model input, non-reading exclusions and mismatched files. Check routing, role boundaries, intersections and local drill-down. Verify citations across nine dimensions, repeated appointments, intersections, scope changes and work periods. Standalone 0.1.30 interprets assignments, project roles and cohort intersections. Check 12 complete rows at 1366 × 768. Verify a single warm-up, cache reuse, loading feedback, directory filters, scoped cache, manual refresh, plan validation and roundtrip. Check both themes at 1366 × 768, three unit tabs, employee drill-down and return, reporting levels, peer workloads, single-chart isolation, linked model analysis and missing-model behavior. |

## Web site and SDK

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [W01 Web identity](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/tests/login-entry.test.mjs) | Local and IAM paths verify identity before restoring a tab. Java controls access. Linux integration pending | Check invalid links, expiry, organization switch, logout and return for stale plugins, subscriptions and identity |
| [W02 Web drafts](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/src/conversation/composer/composer-draft.mjs) | DSH owns editing and undo. Site assembles quotes, file rules and models. SDK handles eligibility and drafts | Check selection, quotes and attachment ownership across chats. Recheck sending after revocation |
| [W03 Web messages](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/architecture.md) | Java records project to messages and turns. Follow-ups and approvals are separate. Charts and Mermaid appear inline. Trace availability depends on settings | Interrupt, repeat events, expire approval and break charts. Keep new messages and readable text |
| [W04 Web history](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/scripts/verify-branches.cjs) | Site and SDK handle history, branches, unread state, panes and navigation. Shared desktop storage unconfirmed | Delete parent, retry, switch panes and reopen. Check drafts, focus and ownership |
| [W05 Web files](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/src/files/preview/preview.jsx) | Panel maps Java-authorized documents, sheets, slides, PDF, images and text by type and structure. Workers handle expensive tasks | Test expiry, corruption, oversized sheets, switching and zoom. Stop stale rendering and prevent leaks |
| [W06 Web preferences](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/src/settings/site-settings.jsx) | Personal and assigned skills merge across pages and save by revision. Memory and admin entries use Web identity | Switch accounts, edit concurrently and retry. Check preferences, skills and access without cross-account writes |
| [W07 Web plugins](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/web-plugins.md) | Site loads native or static workbenches by identity and installed catalog through a restricted chat bridge. Hidden entries remain closed | Close pages and switch users. Check disposal, stale tokens, permissions and disabled development manifest |
| [W08 Web chat SDK](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/sdk/web-sdk/docs/api.md) | Core, service adapters and workbench channels separate DOM, React and Vue bindings and check result ownership. Host paths stay internal | Check standalone and workbench integration, stale results, cancellation and cleanup |
| [W09 Web shell](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/upstream/README.md) | Pinned DSH and patch retain React 18.3.1 and Chrome 86 targets. Layout, controls, gestures, startup and themes changed | Replay patch, verify dependencies and build. Test interactions and offline assets in Chrome 86 and modern browsers |

## Enterprise services

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| **S01 Organization and preferences** · `zhixun-server/docs/employee-personal.md` | Admin login, employee identity, notes and enterprise access have separate privileges. Admins view desktop preferences read-only | Reject member admin requests. Check isolation and audit on admin views |
| **S02 Market approvals** · `zhixun-server/docs/console-capabilities.zh.md` | Uploads, review, versions, catalog and distribution distinguish withdrawal, emergency version removal and package disable | Use two departments, invalid archives and expired versions. Check approval, revocation, receipts and actual installation |
| **S03 Release monitoring** · `zhixun-server/docs/client-release-flow.zh.md` | Service tracks candidates, versions, policy, heartbeat and leases. Upload, staging, publication and client activation differ | Reject invalid packages. Check staged rollout, recovery, rollback and installed version |
| **S04 Configuration and MCP** · `zhixun-server/src/admin-mcp.ts` | Scenario packages, organization settings, admin APIs and approvals are separate. Admin MCP has independent privileges | Block unauthorized or unconfirmed drafts. Check scoped reading after publish and rollback |
| **S05 Governance storage** · `zhixun-server/docs/production-storage.zh.md` | Desktop Pro console, service, storage and shared protocols include offline dependencies. Check ai-web Java services separately | Check settings and admin access after restart. Test backup, recovery and integrity in isolation away from production |

## Engineering support

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| [T01 Compiled output](../../packages/test-support/llm-replay/src/index.ts) | 14 TypeScript sources correspond to 56 JS, declaration and mapping files in tests and model extensions | Check source maps, rebuilds and offline references. Preserve until reproducible |
| [T02 Bundled Web entry](../../apps/web/tests/enterprise-workspace-migration.e2e.ts) | Launch page, client build and enterprise workspace migration tests changed. ai-web ships independently | Check startup and legacy workspaces per host. Run browser integration separately |
| [T03 Engineering checks](../../scripts/check-design-sync.ts) | Root lock, design checks, preview, packaging and offline scripts support delivery | Test changes with and without module evidence, offline archive validation and useful errors |
| [T04 Chart authoring skills](../../.agents/shared/chart-catalog/component-spec.md) | Two development skills and examples share a chart catalog, renderer and component spec. Employee availability is separate | Check both styles, references, offline rendering, licensing and release records |
| [T05 Missing snapshots](../../snapshots/AGENTS.md) | RC2 includes all three session fixtures and one renderer fixture missing from the old tree | Exercise the reader and compare with the clean base without restoring history |
| [T06 Rules and documentation](../../README.zhixun.md) | Editor launch settings, project instructions, market docs, upgrade guides and workbench plans | Resolve conflicts against implementation and module rules. Link older proposals to current docs and check links |

## Parallel changes

These groups reflect the workspace at capture. For uncommitted evidence check the repository and relative path locally. U05 also has a historical backup.

| ID and feature | Implementation or change | What to check |
| --- | --- | --- |
| **U01 Office runtimes** · `plugin-project/zx-office/docs/verification/OFFICE-DUAL-RUNTIME.md` | Local constraints, modes, Linux build, instances and sessions changed. Source and local package versions differ. Counts cannot establish order | Check save, reopen, read-only rejection and user isolation on one candidate. Record Linux separately |
| **U02 Corpus cleanup** · `plugin-project/zx-governance/docs/governance-prd.md` | Local cleanup, routing, investigation, assistance, prototypes and lifecycle notes await release evidence | Invalidate old conclusions after source changes. Retain review history and support manual work on service failure |
| **U03 Code exploration** · `plugin-project/zx-code-workbench/tests/explorer.test.mjs` | Project entry, graph canvas, exploration data and browser checks remain outside the pinned tree | Check generation and directory binding after project switches. Keep original question on lookup failure |
| **U04 Installer retention** · `docs/pilot-installer-retention.md` | Series, acceptance, references and retention markers govern candidates. Affects cleanup and workbench tests | Check isolated failures, active packages, long-term markers and rollback points |
| **U05 Earlier comparison** · `docs/zhixun-alignment/baselines.md` | Earlier branch preserves plans and checks. Local copies were uncommitted. Passing these checks cannot freeze desktop | Compare branches, submodules and pins. Detect a wrongly selected branch |
| **U06 Server Office changes** · `packages/protocol/src/office.ts` | Pending protocol, gateway, access, document, instance, listener, proxy and WebSocket changes. Deployment and production integration unknown | Reject cross-user and unauthorized requests. Check ownership and instance release on retry. Protect originals |

## Shared Office development records

**P07, P09, U01 update**  K180 through K182, K165 through K168 and H081 through H082 cover shared builds, Excel parity and the single-user Web trial. The legacy development path links to the shared project. Preinstallation remains separately pinned.

**P07, P09, U01**  [K169 to K173, H083 and H084](office-independent-0.30.17.md). Local engine builds retain existing desktop and Web entry points.

**P07, P09, U01**  [K174 to K179](office-retention.md) cover post-acceptance cleanup. Only older build copies verified byte for byte against the packages are eligible.
