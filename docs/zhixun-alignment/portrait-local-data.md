# P15 · Local HR profile files

English | [中文](portrait-local-data.zh.md)

H089 H090 · af88590 · [Scoped portrait conversation](portrait-chat.md) · The file restrictions below remain the default. Explicit host opt-in via scopedChat=true permits only P1 simulated chat. Local editions, roster and semantic inference remain blocked. The installer is unchanged.

K201 49540d8 opens Data sources first. Confirm meanings on the 29 allowed tables and reuse them in employee prompt drafts. Local rules still compute hours. No model is invoked. Run engine-check.mjs for month selection, draft reload, newest-first ordering, rule evidence and portrait regression.  See plugin docs/analysis-engine.md. Preserve definitions.sqlite, which gains field_bindings on startup. No host base, permission or route changes. Windows Electron preview only. Production and distribution remain unverified.

K201 fbb769e filters four totals by employee or organization and opens the definition directly. The four-step editor replaces the six-type dialog and preserves pinned references. Use engine-check.mjs to verify audience filters, new drafts, prompt retention, evidence review and manual publication. See plugin docs/analysis-engine.md. TagAtlas.tsx and TagLibrary.tsx show counts. TagWizard.tsx, TagRules.tsx and TagViews.tsx split inputs from rules and review. AI stays draft only. Keep existing files. Standalone Windows Electron, startup and 179 local tests including concurrent work passed. Base, access, H089/H091 and preinstall unchanged. Full host and production unverified.

K201 047addd counts six tag types, selects type first and pins published upstream versions with reverse lookup. AI extraction is draft only. Check counts, composition and publication in engine-check.mjs. Check cycles, scope and version changes in tag_workflow_test.py. See plugin docs/analysis-engine.md and TagRules.tsx. H089/H091 carry references and scope, tag_workflow.py evaluates one batch. Preserve definitions.sqlite and results.duckdb. Keep local templates separate. Windows standalone Electron, 175 tests and startup passed. No base, permission or preinstall changes. Full host and production unverified.

K201 76431be limits engine navigation to tags, tasks and data sources. Open both profiles from the workbench home. AnalysisEngine.tsx receives only a back action from Workbench.tsx. Standalone Windows navigation, startup and 175 tests passed. No base, permission or H089/H091 changes.

K201 a1d1bed counts local definitions by group, type, subject and status. Filter from the chart and inspect versions inline. H089/H091 support group changes and atomic moves. Windows standalone checks cover 4 and 15 definitions, published drafts, narrow views and the wizard. Follow plugin docs/analysis-engine.md. Keep definitions.sqlite on upgrade. Group seeding runs once. Counts reuse list without employee queries. 175 tests and standalone startup passed. Base, installers and release unchanged. Production and full host unverified.

K201 · ef1b785 supersedes the five panels below. Tag management opens by default. Define, configure, validate and individually approve samples before local publication. H089 adds tag alongside analysis. H091 stores SQLite definitions and derived DuckDB results per Windows user and source path. Source stays read-only. Model prompts are draft-only. Profile education bands differ from official education records. Follow plugin docs/analysis-engine.md. Standalone Windows Electron, 175 tests and isolated workflow passed. No base, Web, installer or integrated preview change. Production, multiuser access and full host unverified.

Historical versions follow.

K201 · aa2adf8 supersedes the f163238 header. Keep only back and title. Remove small print and move date and version into task history. Source notes retain usage and limits. Profile cards lose duplicate badges and preset feedback retains its attribution. engine-check.mjs covers all five pages and source notes. Files, validation, calculations, base and host contracts unchanged.

K201 · Analysis engine development preview on the 1.0.0 baseline, shared plugin fa335c0. Home opens datasets, metrics, tags, insights and session tasks. H089 accepts only `{"op":"analysis"}` for this read. H091 returns source schemas, aggregated counts and quality checks through local Python. Only employees with one nonempty grade in each of three years qualify. Report incomplete records separately. Apply trial changes explicitly, clear tasks on exit, and clear results on error before retrying. No writes, model calls or other workbenches.

Follow plugin `docs/analysis-engine.md`. Windows standalone Electron, request tests and regression checks cover thresholds, invalid input, retry, themes, narrow view and existing entries. Base, Web, integrated preview and preinstall unchanged. Full host and production unverified.

Version 0.1.49 reads the roster, organization and employee profiles, all nine dimensions, dashboards, and local insights from `data/hr-profile.duckdb`. H089 keeps `POST /api/zx-hr-profile/v1`. H091 starts local Python in the Windows host and opens DuckDB read-only with external access and extension loading disabled. Scoped requests, tag intersections, department rosters, cancellation, throttling, and disposal use the existing entry points. Publish each replacement with a new revision. Missing or invalid input returns 503 and can be retried.

H090 returns an empty model catalog in file mode. Generation, model-assisted roster planning, and semantic model calls return 403. K197 and K200 retain the workbench entry, charts, local statistics, and rule-based answers. The archive contains the code, guides, and data-directory instructions. Keep the database on the workstation and set `ZHIXUN_HR_DATA_DIR` for an installed Windows build. Git and the package exclude data files.

F302, F303, and F315 reuse the existing shell, layout, and conversation components. The F296 preview launcher detects the shared plugin data directory when the file exists. An explicit ZHIXUN_HR_DATA_DIR takes precedence. F304 and F305 pin the 0.1.49 archives. The file reader uses local Python 3.13, DuckDB 1.5.1, and a P1 snapshot. Validate file reads, scopes, tag intersections, all nine dimensions, search, pagination, and recovery with simulated data. Track business-data acceptance, Linux Web, and production rollout individually.

On Windows the plugin passed type checking, 172 tests, and `scripts/snapshot-check.mjs`. The migrated read-only simulation represents 1,532 employees. Electron rendered 27 dimension screens and 78 chart-group insight sections against the file, with zero model requests. Comparison with the old source covered organization and unit totals, tag intersections, the directory, department rosters, and nine dimension payloads. Some lists define explicit tie ordering. The RC2 ledger source check passed. The legacy checkout still differs at the K199/K200 catalog watermark.

Windows Preview redirects APPDATA to its isolated profile. Run `python -B scripts/prepare-file-python.py` from the shared plugin to copy the installed DuckDB into a local interpreter under `data/python`. The launcher prefers that interpreter and honors an explicit `ZHIXUN_HR_PYTHON`. Git and the package exclude the local interpreter.

The verified [Windows integrated preview](windows-development.md) is active. The installer tests covered local organization and employee insights, the directory, department navigation, and the Word home. The shortcut uses the menu. The previous installer is retained and the local profile inventory matched after replacement.

## Bundled offline workspace

Use `pnpm.cmd run package:desktop:win:x64:pilot --hr-local-data` from the Desktop root to build a private Windows x64 candidate. The build stages the current shared plugin `data/hr-profile.duckdb` byte for byte with relocatable Python 3.13 and DuckDB 1.5.1 from the workstation. The application reads `resources/zhixun-hr-profile/data` in its installation and uses the packaged interpreter. Its separate application identity and installation directory enter the local workspace without an employee key. The regular employee installation retains its existing account workflow.

Acceptance checks the candidate with a fresh application profile and a Windows-only PATH while WeKnora and PostgreSQL are stopped. Verify the runtime origin, the snapshot digest, directory navigation, and organization and employee profiles. Repeat the installation and first launch on an independently clean Windows machine when one is available. Keep the data-bearing candidate on the workstation and back up only code and documentation.

Version 0.1.50-portraits.5 passed installation and first launch in isolation on the workstation. The fresh profile used a Windows-only PATH, with no system Python available, and entered without an employee key. All seven WeKnora, PostgreSQL, and Redis containers remained stopped. Bundled Python 3.13.5 and DuckDB 1.5.1 opened the same 1,532-person simulation with a matching source-file digest. The directory, rotation filter, department and employee navigation, and both insight views passed. Model requests remained at zero and the file digest matched after the checks. The test installation was removed and the regular default preview remains in place. Independent clean-machine and production acceptance are pending.

The RC2 ledger and catalog checks passed. Comparison against the legacy worktree still reports differences in catalog IDs and the default preview digest. The legacy worktree remains available for rollback.

## 1.0.0 source version

The shared plugin's `1.0.0` manifest, lockfile, and installation guide are on `main` in `zhixun-plugin`, tagged `zx-hr-profile-v1.0.0`. The RC2 build pins the standard `1.0.0` archive and the private `1.0.0-portraits.5` candidate. Their runtime digests match their respective 0.1.50 archives. The workbench entry, host interfaces, read-only snapshot schema, and query behavior carry over.

Type checking, 172 plugin tests, and the local snapshot rerun passed. Repeated employee requests occasionally returned assessment rows with the same end date, source, and dimension in a different order. The rows and values matched after sorting.

After the user approved public distribution, the same 1,532-person simulation was added to `plugins/zx-hr-profile/data/hr-profile.duckdb` on the shared plugin's `main` branch. The GitHub digest, size, and anonymous download endpoint were verified. The release tag identifies the original source release, and the public snapshot is available on `main`.

The shared plugin's `main` branch provides 30 UTF-8 CSV files with a BOM for the same snapshot's 29 tables under `plugins/zx-hr-profile/data/csv`. The daily work-hours table is split into 750,000 and 370,091 rows to fit Excel's worksheet limit. Verification compared all 1,393,953 rows and checked the original DuckDB digest. The workbench keeps querying DuckDB and uses the existing base settings, host interfaces, and installer manifest. Both local-file regression tests passed, and the plugin archive manifest excludes the exports.

The `1.0.0-portraits.5` installer passed isolated installation, first launch, and removal on the Windows workstation. The packaged runtime and snapshot matched their digests. The fresh profile verified the directory, rotation filters, and organization and employee insights and made zero model requests. WeKnora and PostgreSQL remained stopped. Starting WSL for the post-check activated Redis under its existing restart policy. Redis was stopped and all seven containers were checked again. The installer is stored locally and the existing default preview remains active.
