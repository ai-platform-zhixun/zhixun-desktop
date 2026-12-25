# P15 · Organization and employee profiles across nine dimensions

English | [中文](portrait-nine.zh.md)

## Implementation and inheritance

K197 and K198. Shared plugin a36ab07 was merged as 80ec4ff on feat/office-dual-host. The Windows RC2 build uses e2004aedb. Plugin source 0.1.39 produces local candidate 0.1.39-portraits.5. Keep the ribbon from 7977831 and existing readings from 8c293a8. See plugins/zx-hr-profile/docs/canvas-038.md. This replaces the organization-only review scope.

Each profile starts with an overview. Organization structure, staffing, capability and hours plus employee information, experience, competencies, achievements and effort all support concise and complete modes. Both roles use fixed snapshots. Layered.tsx reuses metrics, summaries, cards, detail tables and notes. Preserve assessment, hours comparisons and tree navigation. EmployeeOverview keeps Identity, experience, reviews, team and work patterns. GroupBoard reuses PortraitViews.Tree and WeekHeat. Face uses the existing local groups. Distinguish missing records from labeled examples and exclude examples from evidence.

Employee additions cover role start dates, cross-domain experience, review dimensions, task status by role and trip destinations. The organization gains reporting group sizes, rotation and retirement handovers, training and project coverage and monthly differences from standard hours. Reuse cached inputs. No automatic refresh, database merge or new chat actions. Retry failed details. Empty skill records offer no linked analysis.

## Assembly and verification

Only the standalone plugin and local Windows preview change. F303 through F305 retain their switches, combined assembly and release rules. H089 through H091 retain access, reads, recovery and cleanup. Build ordinary and local portrait packages separately from the same source on upgrade. Keep local assets out of Git. No other workbench is required. Retain the previous preview for rollback. Unreleased.

The isolated merged source passed npm run typecheck and 157 tests with npm test on Node 24.22.2. Set HR_FACE_PACKAGE to the local package, select layer-person and layer-org with HR_LAYOUT and run node scripts/portrait-electron.mjs. scripts/layered-check.mjs covers both roles on 22 pages, chart size, supplementary sections, narrow windows, theme samples and fixed cache use. Staff with and without skill records passed. Additional complete overviews covered headquarters, a subsidiary and a department. All 28 desktop launch and assembly tests passed. Business data, live models, Web, Linux production and employee permissions remain unverified.

2026-12-25. All 211 desktop startup tests passed. The integrated installer check verified eight plugin versions, the HR archive and 21 interpretation resources.  A subsequent isolated run of the packaged application with a test identity verified 44 page combinations. After the previous window exited, the desktop shortcut launched preview.cmd --menu. Enter selected the ordinary start. We skipped the employee key and opened the organization overview. Windows UI Automation confirmed the reading area, four organization dimensions, both levels of detail and both roles. The running app.asar matched the build. No reset was requested. An isolated preview-pilot.ts run of the same installer passed all 44 combinations, six distinct department portraits and the hours comparison. See [skill and preview acceptance](portrait-brief.md). Installer SHA256 `24388d026ae155a9ef8e717b4c46ebac846f0f2a56a5b3670dcb13e8c8f933df`. The Web baseline check found feat/office-history-web instead of release-0.0.1. The Web checkout was left untouched.
