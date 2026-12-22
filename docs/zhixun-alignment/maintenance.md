# Maintaining the customization ledger

English | [中文](maintenance.zh.md)

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Features](product-capabilities.md) · [Design checks](../../README.zhixun.md#功能交付验收)

## Each delivery

Review [base customizations](base-customizations.md), [plugin capabilities](plugin-capabilities.md) and [host interfaces](host-interfaces.md) on every change. List all relevant F, K and H identifiers in ledger details. Put parent IDs in the second column of each row. Allocate the next unused ID per register and reuse a single row for shared behavior. Distinguish plugin services from host guarantees.

Record each switch, hidden entry, permission limit and change separately with condition, value, version, source file, locator and test. Cover plugin origin, identity, packaging, standalone and optional integration. For interfaces specify provider, consumer, call conditions, failure and disposal. Keep both paths and effective state after migration. Preserve retired IDs with a searchable replacement or retirement record. Explain unaffected registers in delivery notes. Commit both languages, pairing records and ledger together.

1. **Find the record.** Search by feature, plugin ID or path. Check requirements, implementation, prior results and open issues. Keep stable IDs. Allocate the next unused ID in the group for a new item. Describe the user task and prohibited behavior. Confirm major changes to direction, authorization or scope first.
2. **Update during development.** Maintain the module PRD or current design, ledger and feature index for additions, changes, removals, defaults, permissions, upgrades, recovery and compatibility. Retain old paths and replacement IDs after moves. Retirements keep the ID, reason and data policy. Never recycle IDs. Record internal refactoring, tests, dependencies and tooling under the relevant ID with the reason behavior stays unchanged. Edit existing records for documentation only.
3. **Distinguish versions.** Track pending work under U or a linked change with project, branch, state and next check. After commit, record the revision locally, use the source tree in desktop maintenance docs and associate the change with its feature. Retain evidence. Separate bundles, candidates, installed versions and production. Update [versions](versions.md) and affected comparisons when environments or baselines change. Preserve verified trees and commits instead of substituting a moving HEAD.
4. **Attach evidence.** Update the [verification log](verification.md) and module records. Connect scenarios, environments, outcomes and recovery by ID. Check [cross-platform cases](parity-cases.md) and [plugin boundaries](plugin-contracts.md) where relevant. For multiple repositories, track versions, order and pending deployments. When product code lands first, cite its tree in the ledger and include the ledger ID in its commit or delivery notes.
5. **Review before commit.** Run `git diff --cached --name-status`, `git diff --name-status` and `git ls-files --others --exclude-standard` to separate staged, local and untracked work. Account for all paths and exclude parallel tasks. Stage only this task. Desktop and server use `node scripts/check-design-sync.ts --staged`, then `--base` with the parent of the first delivery commit. Use the existing Web and plugin checks in each project.
6. **Close the review.** Compare each record with current behavior. Flag missing entries, ownership or evidence as pending. Verify Phil-Ko before authorized GitHub backup. Keep unrelated modules untouched and exclude raw verification material, employee files and secrets.

## Fields and scope

- Search by `id` and `title`. Use `category` for grouping, `repo` for the top-level scopes key and `targetOwner` for the responsible module. Record the task in `requirement` and observed implementation in `behavior`. Avoid speculation about motives. Use `verification` for checks, `evidence` for a starting point and `status` for evidence limits.
- `paths` are repository relative. A, B, C, D and T give each upstream difference one primary ID. Use `related` for cross references. P uses `plugins` for entire directories and records key files. W covers both src trees and uses `patches` for upstream paths inside the Web patch. S covers governance and protocol sources. U captures local observations whose paths can change.
- `disposition` suggests what to review. Check native support for reuse-upstream and policy or settings for config. Desktop-only and web-only describe host scope. Require cross-host evidence for shared-plugin and shared-patch. Specify replacements or exit criteria for retire. These values never authorize an upgrade, migration or removal.
- The [comparison](upstream-diff.json) pins a reference. When it changes, compare official and Zhixun Git trees by path, mode and object ID. List plugins separately and trace both sides of renames. Update the ledger and versions. Check that two runs agree on paths and states. Recompute for future versions.

## Read-only coverage check

Run from zhixun-desktop with all four repositories as siblings. Use Node 24, Git and the locked js-yaml package. The recorded trees and commits must exist locally. Stop and report missing objects without fetching them. When additions or retirements change the scope, update the definitions below and test a missing item. Detail checks also read the four local working trees including pending changes. Report missing sources separately from pinned path coverage.

```powershell
node scripts/zhixun-alignment/verify-ledger.ts
if ($LASTEXITCODE -ne 0) { throw 'Ledger verification failed' }
```

The initial result is `OK 62 entries 652 desktop paths 116 Web patch paths`. Duplicate IDs, missing paths, unknown dispositions and index mismatches should fail. Review current Git changes separately for pending and new paths. This check covers the pinned sources only. Validate interface semantics, UI behavior and production suitability separately. The existing design check cannot judge ledger semantics.

The initial registers also print `OK 512 details 69 pilot fields 769 links`. Check paired IDs, parents, paths, locators, reverse links, pilot fields, personal allowlist and remote denials. Check presence only for deployment fields and long prompts. Other sources only get locator checks. Manually review branches, defaults, unlisted controls and real permissions. This command is separate from CI.
