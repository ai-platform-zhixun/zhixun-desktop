# Review before an upgrade

English | [中文](upgrade-runbook.zh.md)

**Shared register · 2026-12-23**  62 parents, 561 details and 885 links. Base F001–F295, plugins K001–K182, host H001–H084. The 512 original rows are joined by 27 RC2 and 22 shared Office additions. Check applicability and acceptance by version. [ID migrations and checks](maintenance.md)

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
