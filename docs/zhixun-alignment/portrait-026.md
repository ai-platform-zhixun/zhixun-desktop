# HR profile 0.1.26 traditional boards and intelligent analysis cards

English | [中文](portrait-026.zh.md)

## Desktop scope

P15, K197, H090, H091 and F303. Windows 0.3.0-rc.2, desktop base 38e9c4a11, shared plugin d362e39. Continues [the insights layout and default instructions](portrait-025.md). See the plugin's `plugins/zx-hr-profile/docs/leadership-026.md` for design and page checks. Deploy the local read-only `hr-studio-026.py` matching the digest in `src/bridge.mjs` before loading the plugin. Keep 017 for the prior version. Reuse drawer 0.1.15, permissions and model selection. Bundled ECharts supports independent operation. Only the development archive changes under F303. No shell switches, official preload, host protocol or Web changes.

## User scenarios

- Traditional mode keeps four organization dimensions and five employee dimensions. ClassicBoard, EmployeeBoard, BoardViz and boards.css supply six overview layouts. The group shows headcount, five-year changes, structure, education and effort. Units switch among staffing and attendance, age and tenure, and education, specialization and career development. Departments show priorities, staffing, rotations, hours and paged reviews. Open an employee by name and return. Traditional mode has no assistant or model calls.
- Intelligent profiles show units, departments, heads, deputies and staff by recorded roles. PortraitViews and PeerWork distinguish peer units from staff within a department. Tile changes one chart or selects multiple cards for the same subject. When requested, generation.ts submits restricted aggregates and HR instructions to the selected model. Advice appears below related data. Raw records stay local. Scope changes cancel stale requests. Statistics remain available without a model.
- H091 is limited to simulated snapshots. Annual data is partial and only one full week is available. Where reporting links, photos, schedules or standard hours are missing, mark absent relationships, use initials and show measured hours. Do not infer lateness, utilization or performance. Overseas history, business functions, party branches, family links, promotion rules and role transition forecasts are not inferred from images.

## Verification evidence

Type checking, packaging and 29 targeted tests passed. Archive SHA256 `6dc05bc3b4dc6ca037fac24f4d2569e36af6cccbd532bb166862c707ba0e8682`. Windows Electron covered six layouts in both themes, opening an employee and returning at 1366 × 768, plus hierarchy, linked cards and workloads at 1440 × 900. Run `scripts/portrait-electron.mjs` with HR_LAYOUT set to boards, tree or linked. Add HR_LIVE=1 for linked. The development model changed the status ring to columns without changing the staff movements card and returned recommendations across age and staffing.

Ledger and legacy mirror checks passed. The Web checkout is at fb22d56 on feat/office-history-web. The branch assertion in verify-baselines.ts failed. Separately confirmed release-0.0.1 and its local remote reference c9d271c, DSH submodule 9c4c950c and source tree 9b84a48b match the pinned values. Production untested and unreleased.

The Windows 0.3.0-rc.2 combined development preview includes HR 0.1.26 (plugin d362e39). Verified eight preloads, HR entry and script digests, Word home and branding, retired component checks, boards and theme switching. Retained the prior build and user directory. SHA256 f0b90b19d7fe6b8e28732e2380ff9ac38bb33606f86b369dc02169a7c9bd2951

Companion acceptance commit a87f981. HR_LAYOUT=boards covered all six installed layouts at 1280 × 782 without horizontal or vertical overflow. The employee, department and group return path passed. Initial group prefetch returned HTTP 503, then a read succeeded with 200. Unit, department, roster and employee reads returned 200. Initial read availability remains a known issue.
