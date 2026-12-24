# Review before an upgrade

English | [中文](upgrade-runbook.zh.md)

**F297 · K183 · H077 · H085**  Never reinstall desktop memory, runtime or document sources, or the default three-tier strategy. Run `node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs` against the three manifests. Set ZHIXUN_DESKTOP_TEST_RESOURCES to packaged resources and repeat for the archive, runtime and local market. Reject stale manifests and renamed retired packages. Check both menus, new chats without memory injection, resumed history and retained local data with clean and existing profiles.

**Desktop development and default preview**  Since 2026-12-23, use `D:/AI_Project_Dev/zhixun-desktop-rebuild` on `upgrade/desktop-web-rc2-20261222` for DSH 0.3.0-rc.2. Keep 0.2.2-rc.5 for rollback and comparison only.

The desktop shortcut `DCE SUPER HARNESS` runs `preview.cmd --menu` in a normal window. Enter or 1 starts the new Windows Desktop client. Option 2 requires RESET to back up and clear preview data before launch. Option 0 cancels. Use `preview.cmd --direct` only to skip the menu explicitly. To compare versions, exit fully, open `智询 0.2.2-rc.5 回滚与对照` and choose 1. Exit again, open the default shortcut and press Enter to return to RC2. Each checkout has its own `dist/dce-super-harness/preview/local-data`. Old sessions, settings and employee keys are not copied automatically.

**Shared register · 2026-12-24**  62 parents, 565 details and 893 links. Base F001–F297, plugins K001–K183, host H001–H085. The 512 original rows are joined by 31 RC2 and 22 shared Office additions. Check applicability and acceptance by version. [ID migrations and checks](maintenance.md)

Export the current catalog and compare the new upstream release. For each row record upstream equivalence, configuration replay, patch migration, plugin reinstall, interface adaptation or retirement with rationale. Check regression targets and related tests. Keep gaps pending. Repeat user scenarios for each preload, candidate and runtime. The steps below describe the first upgrade.

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Maintenance](maintenance.md) · [Earlier plan](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/alignment/web-release-0.0.1-20261222/docs/superpowers/plans/2026-12-22-zhixun-alignment.md)

**Compare the frozen desktop snapshot with Web DSH 0.3.0-rc.2.** Work in the isolated checkout. Historical recovery and production release require separate authorization.

Review [base customizations](base-customizations.md), [plugin capabilities](plugin-capabilities.md) and [host interfaces](host-interfaces.md) in sequence. For each parent, justify retention, native replacement, reconfiguration, adaptation or retirement. Check visibility, runtime and permissions before standalone and interface tests. Recommend retirement only after the target passes task, recovery and data checks.

1. **Pick references.** Record original upstream, committed Zhixun, local changes, verified artifacts and target upstream separately. Check versions, revisions and root trees. Check employee installer signatures, digests and plugin combinations.
2. **Trace differences.** Compare original upstream with Zhixun and with the target. Compare Web with its own upstream. Overlap calls for review. Trace missing paths through renames, package splits and replacement APIs. Check inputs and references before removing generated files.
3. **Decide by behavior.** Summarize the requirement, current entry, upstream equivalent, host constraints, proposed owner and recovery by ID. Check public interfaces and settings first. For necessary patches, specify missing extension points, versions, tests and removal conditions. Require a canceled requirement or verified replacement before retirement.
4. **Preserve work first.** Owners verify and save local work. Only test in isolation after approval. Use synthetic samples and separate data directories. Preserve prior artifacts and user data. Follow download approval rules.
5. **Compare the same task.** Use [cross-platform scenarios](parity-cases.md) and record the same action on old and candidate versions. Verify each workbench independently before optional interactions. Check actual outcomes beyond builds, scripts and API names.
6. **Assess readiness.** Keep the verified combination if core behavior, permissions, data retention, installation, upgrade or rollback has gaps. Record failure IDs, versions and retry conditions. Distinguish implementation, development checks, on-site acceptance and release in the [verification log](verification.md).
