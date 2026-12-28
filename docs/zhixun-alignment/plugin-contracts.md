# Plugin packaging and interfaces

2026-12-28 · A01 A02 A04 A05 P01 · [Desktop Home and plugin navigation](desktop-home.md). Shared plugins 3bacd9b update the desktop probes first. The host shows registered Skills, Document, HR and Visual main panels and removes disposed entries. Existing archives, permissions and cleanup contracts are unchanged. Older packages retain drawer probes.

English | [中文](plugin-contracts.zh.md)

**F297 · K183 · H077 · H085**  Desktop P05 is retired. Exclude dsh-mnemon from preloads, development selections, bundled dependencies and the local market. Remove Cordis root and prompt ordering adapters, memory sources and the three-tier strategy. Keep strict host validation and historical data.

[Index](README.md) · [Versions and packages](versions.md) · [Independent operation](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-workbench-lifecycle.md#独立运行与可选联动)

## Host responsibilities

| Boundary | References | Development and verification requirements |
| --- | --- | --- |
| Desktop assembly | [Package set](../../apps/desktop/src/product-bundles.ts), [bundle manifest](../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) | Check package name, plugin ID, version, exports, Cordis declarations, entry, resources and offline dependencies. Record build input, runtime load and installed version separately |
| Drawer and main panel | [Published panel entry](../../plugin-project/dsh-worktable/01_content/src/client/published.tsx), [lifecycle](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-workbench-lifecycle.md) | Show only registered, authorized entries. Check subscriptions and unsaved work on close, switch, disable and uninstall. Removing a shortcut preserves work |
| Conversation history | [Workbench history](../../packages/client/ui-workspace/src/client/workbench-history.ts), [Office conversations](https://github.com/ai-platform-zhixun/zhixun-plugin/blob/6764c3cc2e6488c25728d410b24ad4be8d955672/plugins/zx-office/docs/architecture/CONVERSATIONS.md) | Dedicated conversations belong to the edited object. Results may lack a regular chat ID. Return by stable identifier, never by filename alone |
| Models, skills and files | [My Zhixun](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-personal.md), [document workbench](https://github.com/ai-platform-zhixun/zhixun-plugin/blob/6764c3cc2e6488c25728d410b24ad4be8d955672/plugins/zx-office/docs/README.md) | The host supplies identity, model catalog and permissions. Local selection preserves global defaults. Keep inputs read-only, confirm output saves and disable MCP in workbenches |
| Resource admission | [Enterprise market](../zhixun-market/implementation-plan.md), [market Host](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/zx-market/README.md) | Separate catalog, signed artifacts, deployment policies and receipts. Preserve data on disable. Check employee market and general plugin management independently |
| Web pages and chat | [Plugin integration](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/web-plugins.md), [SDK](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/sdk/web-sdk/docs/api.md) | Load by identity catalog and restricted channels. Distinguish static sites, native plugins, development manifests and SDK. Stop requests and release instances on identity expiry |

## Delivery relationships

- One plugin may have multiple source directories. P06 bundles the market UI and Host adapter. P07 through P10 share a package. Verify documents, sheets and slides separately.
- Interactions between independent workbenches are optional. P11 charts must work without Office. P12 isolates projects and excludes personal indexes and notes from packages. Separate P13 rehearsals from live data. Check P14 permissions for its workbench and main chat separately.
- See [versions](versions.md) for the Office migration. Dual host support remains pending. Use tested claims in `zhixun-plugin/docs/compatibility.md`. Shared modules use public host capabilities. Avoid relative imports from another host. Browsers lack Windows Host file and subprocess privileges.
- Record host and revision, package and version, archive digest, identity and data scope, offline resources, standalone results, optional integrations, upgrade and rollback. Retain a recoverable combination. Claim support only after loading on the actual host.

## Shared Office development records

**P07, P09, U01**  K180 through K182, K165 through K168 install only zx-office. Desktop embeds the engine. Web uses a dedicated Linux service without MCP or other workbenches. H081 is a build dependency. H082 is trial-only.

**P07, P09, U01**  [K169 to K173, H083 and H084](office-independent-0.30.17.md). Install one zx-office per host. Desktop requires no Linux service. Web uses its paired service. Neither requires MCP or other workbenches.
