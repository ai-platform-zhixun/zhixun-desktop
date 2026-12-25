# Versions, coverage and open discrepancies

F304 / F305 · [P15 · HR packaging](portrait-pack.md) · The root Windows pilot includes all nine dimensions. Employee preinstallation stays unchanged.

English | [中文](versions.zh.md)

**Desktop development and default preview**  Since 2026-12-23, use `D:/AI_Project_Dev/zhixun-desktop-rebuild` on `upgrade/desktop-web-rc2-20261222` for DSH 0.3.0-rc.2. Keep 0.2.2-rc.5 for rollback and comparison only.

**F296 / F297 · Local Windows preview**  Default package SHA256 `9a0ab9c9c4981698d8e2e94d64ee4b63738e292dae1ce9a66c375f8152d3cc5d`, rollback `23ac872d277748f023dac7ea4251d400437d43ffb71ef58181bc1a30e3966c0c`. Process FileVersion identifies the base. Settings shows product version 0.1.0. The 0.2.2-rc.5 entries below are historical.

**Shared register · 2026-12-24**  62 parents, 565 details and 893 links. Base F001–F297, plugins K001–K183, host H001–H085. The 512 original rows are joined by 31 RC2 and 22 shared Office additions. Check applicability and acceptance by version. [ID migrations and checks](maintenance.md)

Review the 0.21.8 preload, frozen RC2 development package 0.30.0 and shared Office candidates separately. [0.30.16 paired builds](office-dual-0.30.16.md) · [0.30.17 independent builds](office-independent-0.30.17.md) · [Post-test retention](office-retention.md)

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Features](product-capabilities.md) · [Verification](verification.md)

## Reference versions

The inventory captures committed code and local changes on 2026-12-22. Verify development, bundle inputs, tested installers and live versions separately. The employee installer digest and production Web revision are unknown.

| Component | Reference | Findings |
| --- | --- | --- |
| Upstream desktop | [dsh-v0.2.2-rc.5](https://github.com/deepseek-ai/deepseek-harness/tree/9c2670d3bce5275e0d1610272958121af87787bb), root tree `6ec0fcdcaf38bdf8ffa6675e30b036dc104a1ece` | The earliest Zhixun commit already includes customizations. Use upstream to establish the starting point |
| Zhixun desktop | [Recorded source tree](upstream-diff.json), DSH 0.2.2-rc.5 and React 18.3.1 | Four commits since the [previous baseline](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/alignment/web-release-0.0.1-20261222/docs/zhixun-alignment/baselines.md) affect only 20 paths under zx-office. Local work continues |
| Web | [Recorded release-0.0.1 revision](https://github.com/ai-platform-zhixun/ai-web/tree/c9d271c4ca7b4921489c765f951e9dcf726fefc5), site package 0.1.0, React 18.3.1 | DSH submodule 9c4c950 matches upstream 0.3.0-rc.2, root tree 9b84a48. Retain Chrome 86 support. This applies to Web only |
| Shared plugins | zhixun-plugin rules, folders and compatibility matrix | No first commit or remote at capture. At first capture plugins lived under desktop plugin-project. See the Office migration below. Dual host support requires separate verification |
| Enterprise service | Local `fff53c98d`, one commit ahead of the tracked main | Governance implementation and protocols. Upload unconfirmed. Use local paths for S records and check the ai-web Java service separately |

## Desktop differences from upstream

The [comparison](upstream-diff.json) pins both source trees. Skip identical Git subtrees. Compare mode and object ID by path elsewhere. A rename may appear as a removal and an addition. Check callers and tests before interpreting behavior, conflicts or migration cost.

| Scope | Modified | Added | Missing at original path | Total |
| --- | ---: | ---: | ---: | ---: |
| core · apps, packages, vendor | 339 | 162 | 0 | 501 |
| build · root build configuration, scripts, .github | 7 | 9 | 0 | 16 |
| support · docs, rules, editor settings, chart skills and test snapshots | 5 | 81 | 4 | 90 |
| Total | 351 | 252 | 4 | 607 |

Core covers 155 apps paths and 346 packages paths. Vendor is unchanged. Additions include 56 compiled files in 14 groups with source maps. Support includes 35 chart skill and resource paths, 46 docs paths, four root documents, one editor setting and four missing snapshots. Leave the snapshots untouched pending investigation. These counts precede this documentation update.

Groups A, B, C, D and T in the [ledger](customization-ledger.yaml) assign one primary ID to each of the 607 paths. P records plugin directories and key files. W covers 198 site src files, 63 SDK src files and 116 DSH paths from the product patch. S covers 66 files in src and packages/protocol/src. Exclude external dependencies, artifacts, screenshots, test attachments and knowledge indexes from feature counts. Validate behavior separately.

## Plugin versions

RC2 tested optional P03 zx-context 0.90.3 and P14 zx-data-workbench 0.1.5 on 2026-12-23. Neither joined the frozen preset. The table preserves the initial inventory.

Source refers to the recorded desktop tree. Local refers to package.json at capture. Bundle uses [pilot-preinstalled-plugins.json](../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json). Directory links open package metadata. Verify optional installs, development previews, basic Office and production artifacts separately from this Windows manifest.

| ID and purpose | Directory | Package | Source | Local | Bundle |
| --- | --- | --- | --- | --- | --- |
| P01 · Drawer, panel and shortcuts | [dsh-worktable](../../plugin-project/dsh-worktable/01_content/package.json) | `dsh-worktable` | 0.1.13 | 0.1.13 | 0.1.12 |
| P02 · Sidebar tools and files | [dsh-better-sidebar-original](../../plugin-project/dsh-better-sidebar-original/package.json) | `zhixun_sidebar` | 0.1.3 | 0.1.3 | 0.1.3 |
| P03 · Context usage | [dsh-context](../../plugin-project/dsh-context/package.json) | `zx-context` | 0.90.2 | 0.90.2 | Unlisted |
| P04 · Skills and personal invocation policy | [dsh-skills-manager-original](../../plugin-project/dsh-skills-manager-original/package.json) | `@michengai/dsh-skills-manager` | 0.1.0 | 0.1.0 | 0.1.0 |
| P05 · Memory Lite | [zx-mnemon](../../plugin-project/zx-mnemon/package.json) | `dsh-mnemon` | 0.5.45 | 0.5.45 | 0.5.45 |
| P06 · Enterprise market UI and Host | [dsh-market-pro](../../plugin-project/dsh-market-pro/package.json) | `dsh-market-pro` | 0.1.1 | 0.1.1 | 0.1.1 |
| P06 · Enterprise market UI and Host | [zx-market](../../plugin-project/zx-market/package.json) | `zx-market` | 0.1.0 | 0.1.0 | With dsh-market-pro |
| P07 · Documents, sheets and slides | [zx-office](../../plugin-project/zx-office/package.json) | `zx-office` | 0.29.63 | 0.29.54 | 0.21.8 |
| P11 · Charts, groups and dashboards | [zx-visual-workbench](../../plugin-project/zx-visual-workbench/package.json) | `zx-visual-workbench` | 1.8.124 | 1.8.124 | Unlisted |
| P12 · Project knowledge and graphs | [zx-code-workbench](../../plugin-project/zx-code-workbench/package.json) | `zx-code-workbench` | 0.6.1 | 0.7.1 | Unlisted |
| P13 · Candidate library and review | [zx-governance](../../plugin-project/zx-governance/package.json) | `zx-governance` | 0.2.0 | 0.6.0 | Unlisted |
| P14 · Business ontology sandbox | [zx-data-workbench](../../plugin-project/zx-data-workbench/package.json) | `zx-data-workbench` | 0.1.3 | 0.1.3 | Unlisted |

### Preview blocker

The [integration script](../../scripts/zhixun-preview-manifest.mjs) checks the drawer before the document workbench. Its first assertion failed because source 0.1.13 differs from manifest 0.1.12. Office also has three versions. Only the manifest identifies the intended bundle. The [basic Office selector](../../apps/desktop/scripts/create-basic-office-manifest.mjs) has separate skill constraints. Keep the two manifests distinct.

First establish a recoverable combination from the actual installer digest and enclosed manifest. Then choose candidate archives for the relevant changes. Verify identity, dependencies, installation, startup, reopening and rollback. Never change a version just to bypass a check. This inventory preserves the existing versions.

## Work in progress

**Office migration observation.** The parallel branch `feat/office-dual-host` appeared during classification. Desktop tree `4b36445a0647554d0bb1354627bd6d10ea46135a` declares Office 0.29.64. The local `desktop/plugin-project/zx-office` junction points to `plugin/plugins/zx-office`, which declares 0.30.0. See U01, K152 through K155 and H073. Keep the old path for the initial inventory and count the junction once. Verify delivery, host type references, bundle pins and both hosts separately. These versions refer to the plugin. Desktop DSH remains 0.2.2-rc.5.

U records capture local paths only. Desktop had 132 modified or untracked paths, including 44 for Office, 48 for governance, 28 for code knowledge and 12 for cleanup, governance docs and other work. The server had another 23. Track cross-repository interfaces, prototypes and tests separately from releases. Follow the [maintenance procedure](maintenance.md) to reconcile subsequent work. Recheck Git for current counts.

## Shared Office development records

**P07, P09, U01**  Single-user candidate 0.30.16 with ai-web fb22d56. K180 through K182, K165 through K168, H081 and H082. Install the matching Linux service before the Web package. Install the desktop package independently. Preinstall stays at 0.21.8.

**P07, P09, U01**  [K169 to K173, H083 and H084](office-independent-0.30.17.md). Shared plugin 0.30.17 is a development candidate for ai-web fb22d56. Deploy the matching Linux service before installing the Web plugin. Preinstall stays at 0.21.8.
