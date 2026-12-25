# Zhixun customizations

F304 / F305 · [P15 · HR packaging](portrait-pack.md) · The root Windows pilot includes all nine dimensions. Employee preinstallation stays unchanged.

English | [中文](README.zh.md)

**Desktop development and default preview**  Since 2026-12-23, use `D:/AI_Project_Dev/zhixun-desktop-rebuild` on `upgrade/desktop-web-rc2-20261222` for DSH 0.3.0-rc.2. Keep 0.2.2-rc.5 for rollback and comparison only.

The desktop shortcut `DCE SUPER HARNESS` runs `preview.cmd --menu` in a normal window. Enter or 1 starts the new Windows Desktop client. Option 2 requires RESET to back up and clear preview data before launch. Option 0 cancels. Use `preview.cmd --direct` only to skip the menu explicitly. To compare versions, exit fully, open `智询 0.2.2-rc.5 回滚与对照` and choose 1. Exit again, open the default shortcut and press Enter to return to RC2. Each checkout has its own `dist/dce-super-harness/preview/local-data`. Old sessions, settings and employee keys are not copied automatically.

**Shared register · 2026-12-24**  62 parents, 565 details and 893 links. Base F001–F297, plugins K001–K183, host H001–H085. The 512 original rows are joined by 31 RC2 and 22 shared Office additions. Check applicability and acceptance by version. [ID migrations and checks](maintenance.md)

Review the 0.21.8 preload, frozen RC2 development package 0.30.0 and shared Office candidates separately. [0.30.16 paired builds](office-dual-0.30.16.md) · [0.30.17 independent builds](office-independent-0.30.17.md) · [Post-test retention](office-retention.md)

Find changes to upstream DSH, source locations, verified versions and records to update.  The 2026-12-22 inventory separates committed code from work in progress.

**Start with the three registers.** Look up [base customizations](base-customizations.md), [plugin capabilities](plugin-capabilities.md) and [host interfaces](host-interfaces.md) to separate host behavior, plugin responsibilities and their connections. Follow parent IDs for requirements, versions and verification.

## Where to start

| Question | Reference |
| --- | --- |
| Is native plugin management disabled? | Compare F010 through F014, F085 and F086 with enterprise paths K017, K018 and H044 through H053 |
| What changed for employees? | Search the [feature index](product-capabilities.md) by name, symptom or ID |
| Which problem and files does a change cover? | Search the [ledger](customization-ledger.yaml) by ID or repository path for the requirement, behavior, evidence and checks |
| Which files changed, appeared or disappeared? | Look up paths in the [upstream comparison](upstream-diff.json) at the recorded revisions, then search the ledger |
| Which versions are in development or bundled? | See [versions and coverage](versions.md) for 12 plugin directories and the preview blocker |
| Why do desktop and Web differ? | Compare host and backend roles for the same task in the [scenario table](parity-cases.md) |
| Can plugins run independently? | Check [plugin boundaries](plugin-contracts.md) and the [workbench lifecycle](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-workbench-lifecycle.md) |
| What passed? | The [verification log](verification.md) separates past evidence, current findings, candidates and releases |
| How do I record a change or retirement? | Follow the [maintenance procedure](maintenance.md) |
| What changed and how can I compare? | [Desktop migration](desktop-rc2.md) · [Next review](upgrade-runbook.md) |

## Two ways to search

**Start with a user question.** If a document conversation is missing from main chat history, check workspace filtering in A05, file reopening in P07 and the [Office conversation rules](../../plugin-project/zx-office/docs/architecture/CONVERSATIONS.md). Search by filename and keyword. Results must open the correct editor and original file. Files created in main chat retain their conversation. Never substitute another file of the same name if access fails.

**Start with a source path.** For `packages/client/ui-chat/src/client/apply.ts`, find A03, then check related workspace, persistence and Web history records. Run this in PowerShell from the desktop repository with Node 24 and the locked js-yaml version.

```powershell
node -e "const fs=require('node:fs'),yaml=require('js-yaml');const q=process.argv[1];const list=yaml.load(fs.readFileSync('docs/zhixun-alignment/customization-ledger.yaml','utf8')).entries;const hits=list.filter(x=>JSON.stringify(x).includes(q));for(const x of hits)console.log(x.id,x.title,x.behavior,x.evidence);if(!hits.length)process.exitCode=1" "packages/client/ui-chat/src/client/apply.ts"
```

Alternatively, run `rg -n 'A03|会话|ui-chat/src/client/apply.ts' docs/zhixun-alignment`. If the search misses, try the parent directory, package name and module docs. Investigate gaps before drawing conclusions about missing features.

## Record ownership

The ledger owns IDs and paths. Module documents own business rules. A covers employee entry points, B office foundations, C execution, D desktop governance, P plugins, W Web, S enterprise services, T engineering and U local changes at capture. The first 62 records include support and pending work. A shipped feature count requires separate evidence. Track the Web Java service, desktop Host and governance service separately.

The user decides major changes. Ledger recommendations, tests and earlier plans confer no permission to implement, migrate, recover data or release.
