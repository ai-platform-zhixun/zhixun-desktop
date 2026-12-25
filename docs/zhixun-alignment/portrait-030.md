# People Insights 0.1.30 readings across nine dimensions

English | [中文](portrait-030.zh.md)

## Scope and implementation

P15, K197, H090, H091. Shared plugin 57e176e builds on 2804436. See plugins/zx-hr-profile/docs/reading-030.md in the shared repository. This isolated Windows RC2 candidate leaves the combined preview and shipping preset unchanged. F303 keeps existing entry and packaging rules. No change to base switches, permissions or route registration.

The employee overview and nine readings run on demand with the selected model. For each scoped simulation snapshot the workbench merges primary assignment intervals by department and relates training to project roles. Projects, tasks and personal documents are separate. Organization readings compare company and role tenure, rotation and retirement plans, qualification and assessment coverage, and complete months of per-person and per-workday hours. Only intent, controlled categories and numbers reach the model. Names, departments, project and task text stay local. Citation and number checks cannot guarantee the accuracy of every inference. Open individual sources from the reading.

## Upgrade and verification

Install and verify the separate hr-studio-030.py adapter before installing the plugin. H091 retains the read-only simulation identity and reads project_month, training and monthly in sim36. Retry failed reads, cancel on scope change and isolate the cache. Retain adapter 027 for previous candidates. H090 preserves model selection, permissions and teardown. Check sources, numbers and tenure headlines at completion. Classic dashboards do not call a model.

Windows with Node 24.22.2 passed npm.cmd run typecheck, npm.cmd test with 87 tests, npm.cmd run pack:release, node scripts/verify-evidence.mjs and node scripts/snapshot-check.mjs. Standalone Electron opened an employee from the directory, generated a live reading and opened four sources. scripts/verify-readings.mjs exercised five employee and four organization dimensions plus controls with a development model. A cold start and a stream interruption required retries. Career, staffing and organization hours came closest to the reference. Six readings still need better synthesis, inference boundaries or more specific follow-up. Outputs are kept locally. Combined desktop, Web, Linux production and release remain unverified.

Package zx-hr-profile-0.1.30.tgz has SHA256 EDE3F9C6AD871A7CB4B3DA12BBA76536636E449A9D6CAC7437E08197DDF28F05.
