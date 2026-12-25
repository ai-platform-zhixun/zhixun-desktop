# Maintaining the customization ledger

English | [中文](maintenance.zh.md)

**Desktop development and default preview**  Since 2026-12-23, use `D:/AI_Project/zhixun-desktop` on `upgrade/desktop-web-rc2-20261222` for DSH 0.3.0-rc.2. Keep 0.2.2-rc.5 at `D:/AI_Project_Dev/zhixun-desktop-legacy` for rollback and comparison only.

Keep current IDs in the RC2 ledger. Mirror records only in the old checkout. Before replacing the default package, verify catalog.desktopDevelopment, both hashes, launchers, separate data roots and cleanup.

## Shared IDs and upgrade inheritance

On 2026-12-24 the merged register contains 63 parents and 590 details. Parents carry requirements, versions and acceptance. Rows cover implementation, inheritance and automation. A detail may have multiple parents. Desktop branches share IDs, rows and migrations while keeping distinct trees, historical differences and acceptance evidence.

| Former feat/office-dual-host ID | Former locator | Shared ID | Retained RC2 meaning |
| --- | --- | --- | --- |
| K162 | xlsx-windows | K180 | K162 Office branding adaptOfficeBrand |
| K163 | sourceHash | K181 | K163 Sheets and Slides titles adaptOfficeTitle |
| K164 | buildLinuxSheets | K182 | K164 Localized context guides guides/README_*.md |

Resolve historical references by branch and locator. Avoid global replacement. Only the three former Office build records moved. catalog.migrations preserves aliases, catalog.officeIncrements identifies Office additions, targetOnly marks RC2 additions and targetMoves records updated paths and symbols. Allocate the next ID above catalog.highWater for that series, update both ledgers and compare branches. Keep retired rows with replacement, version and rationale.

1. Record mechanism, condition, value and source for each switch, entry, guard and change. Separate UI visibility from access. Identify plugin installation, provider, caller and teardown.
2. Check upstream behavior for each row. Replay configuration, verify standalone plugins, adapt interfaces and port required native changes. Retire replaced changes after equivalence tests. Keep path and symbol moves in the ledger.
3. Field, Config and Source cover 70 pilot fields, 18 managed keys or invocation rules and 482 source locators respectively. Deployment parameters and long prompts get presence checks only. Text after the dot gives the regression target. Parentheses point to related scripts. Add executable assertions or state gaps and scenarios on every change. Record runtime environment, commands, results and evidence separately by version.

Use Node 24 and the pinned js-yaml in either desktop root to look up details and parents. When both worktrees exist, compare the other root.

```powershell
node scripts/zhixun-alignment/catalog.ts --id K180
node scripts/zhixun-alignment/catalog.ts --id P07
node scripts/zhixun-alignment/catalog.ts --compare 'D:/AI_Project_Dev/zhixun-desktop-legacy'
node --test scripts/zhixun-alignment/tests/catalog.spec.ts
```

Omit arguments to check this copy. --json exports Chinese rows with parents, migrations and scope. Run node scripts/zhixun-alignment/verify-ledger.ts from the RC2 root for full local source and pinned object checks. Resolve test paths by ledger alias with desktop pointing to RC2. Review assertions then run node --test for .test.mjs or pnpm exec vitest run for .spec.ts in the owning repo. Use module instructions for standalone fixtures.

Historical evidence remains here. The [Desktop 0.3.0-rc.2 migration](desktop-rc2.md) records the new scope, checks and outstanding acceptance.

[Index](README.md) · [Ledger](customization-ledger.yaml) · [Features](product-capabilities.md) · [Design checks](../../README.zhixun.md#功能交付验收)

Run this command in the RC2 root to check historical paths, reverse links and shared details across both worktrees. The two baselines cover 652 and 607 desktop paths respectively.

```powershell
node scripts/zhixun-alignment/verify-ledger.ts --compare 'D:/AI_Project_Dev/zhixun-desktop-legacy'
```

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
