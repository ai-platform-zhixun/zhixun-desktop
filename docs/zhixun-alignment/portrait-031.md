# P15 Nine People Insights methods 0.1.31

English | [中文](portrait-031.zh.md)

## Scope and implementation

Shared plugin 2470be3 is a standalone Windows RC2 candidate. K197 uses methodsFor in src/methods.ts to select distinct guides from skills by card. Competency asks about decisions in practice. Contribution separates assigned roles, project participation and adoption. Other guides cover job tenure, career transitions, individual workload, cohort tenure, staffing windows, overlapping records and workday-adjusted scheduling. The evidence panel names the methods and opens details locally.

## Upgrade and boundaries

Install hr-studio-031.py matching scripts/hr-source.py before the standalone plugin and keep 030. H091 validates the adapter and reads scoped simulated WeKnora data for stages, tenure denominators and task intersections. H090 limits guides and source keys, checks numbers and selected unsupported claims, retries once and preserves local data. No account, tool permission, peer plugin or F303 preload changes. The integrated preview stays in place.

## Verification

Windows Node 24.22.2 passed npm.cmd run typecheck, npm.cmd test (93 tests), node scripts/verify-evidence.mjs (32 cards), node scripts/snapshot-check.mjs and npm.cmd run pack:release. scripts/verify-readings.mjs exercised five employee and four group methods plus two comparison readings across development model runs. scripts/portrait-electron.mjs with HR_LAYOUT=methods checked both employee actions, methods and local evidence. Simulated inputs and results stay local. Interpretations require review. Full desktop and Web/Linux production acceptance are pending. Unreleased.
