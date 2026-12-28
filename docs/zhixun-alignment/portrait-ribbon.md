# P15 Employee and organization ribbon

P15 · K197 · 1.0.41 · Plugin 7651e3a. `ProfileRibbon.tsx` uses the former tag selector’s icons above labels. Back and traditional dashboard stay on the left. Chat comes first, followed by insights and four organization or five employee dimensions. Scope, filters, report mode and More share the row when available, wrapping in narrow windows. The second toolbar and home trends are retired. `Organization.tsx` sizes the staff card to its viewport. `ribbon` checks keyboard, dashboard and icon placement. `profile-height` covers 16 bounds checks.

P15 · K197 K201 · 1.0.40 · 92859db. In `src/Home.tsx`, Organization opens group insights, Employee opens the roster and HR Knowledge Base opens the tag catalog. `src/EntryArt.tsx` illustrates the three keyboard-accessible buttons with towers, a badge and a book. `src/OrganizationDesk.tsx` supports unit selection, expanded departments, search and the complete hierarchy. Returning restores the query. The roster uses compact navigation with a home action. Retired overview, all-information and placeholder actions remain absent. `HR_LAYOUT=ribbon` tests icon size, keyboard access, dimensions and the traditional dashboard return path.

P15 · K197 · 1.0.38 (302aef8). Home.tsx opens the organization directory and switches to the roster or the AI analysis engine through three illustrated buttons. ProfileRibbon.tsx exposes insights and four organization or five employee dimensions. The classic dashboard retains a return action. This replaces the welcome preview, eleven placeholders, Overview and All information. Saved topic indices remain stable. HR_LAYOUT=ribbon checks keyboard access, labels, icons, wrapping and return at 1450, 1060 and 760 pixels. The earlier navigation below is historical.

English | [中文](portrait-ribbon.zh.md)

1.0.36 · 33ba119. SignalGroups in src/InsightSignals.tsx groups profile and dimension tags in organization and employee views. When both groups exist, neutral facts and green strengths appear above yellow cautions and red alerts with warning icons. A single group omits the row name and empty space. Labels wrap at narrow widths.

1.0.34 · 0182f1a. Use the same first button in hw-top in src/Organization.tsx for organization and employee insights and dimensions. Share the icon, label and styling. Keep the accessible name 展开智询. Hide it in reports and classic dashboards.

1.0.33 · a9c26a8. Use the existing shortcut for the travel panel. Show charts, interpretation and then the map. Both depths preserve the original chart order.

1.0.32 · d3019a5. From staffing or hours, use PersonnelRollup in src/ScopeFacts.tsx to drill from unit to department and monthly employee evidence. Do not add the inclusive administrative services view twice. Unassigned people remain with their unit.

1.0.31 · bd26f4b. Filter assignments by person under organizational capability. Show more after 15. scripts/scope-links-check.mjs verifies selection on return from a profile.

1.0.30 · b7e13a2. scripts/roster-ui-check.mjs enters both units from the directory and checks role, work, feedback, results and effort on the existing five tabs.

1.0.29 · 89321c0 · src/Organization.tsx and src/Scope.tsx reset the current subject to its overview on traditional mode entry, clearing pages and evidence. Competencies is the third employee dimension. Verify navigation and full-height identity via scripts/profile-height-check.mjs. Use K199 for suggestion visibility inside chat. · Insights uses both rows of ProfileRibbon. The first row carries navigation, traditional board and category selection. Command icons sit above their labels. src/reading-density.css removes the one-line data-reading=true override. Actions and permissions stay unchanged. Run scripts/check-ribbon.mjs for the 80 px command row, 1366, 760 and 360 px widths, keyboard navigation, both themes and no-op actions. See [Insights](portrait-insight.md). The earlier 1.0.11 override is retired.

## Implementation and upgrade

Shared plugin 0.1.38 development commit 5a28979 precedes this desktop record. K197 mounts src/ProfileRibbon.tsx in the intelligent profile view of src/Organization.tsx. The initial tab matches the profile. Switching tabs preserves the person, organization, dimension and draft. Employee commands cover searches by tag, position, person and task, talent comparison, performance analysis and talent review. Organization commands cover workforce planning, staffing structure optimization, team assembly and workload diagnosis. All eleven commands use normal brightness without disabled styling or an unavailable tooltip. Hover highlights only the icon area. Clicks and keyboard activation perform no action and send no requests.

The plugin reuses its Word-style two-row layout in src/workspace.css. The previous dimension commands, visualization, save topic, more menu and ribbon date refresh have been removed. The classic dashboard, chart actions and conversation remain. A collapsed chat reopens from the upper left of the canvas. Upgrade the plugin independently of Office. F302–F305 navigation and installation stay unchanged. H088–H091 registration, snapshots, model access, connector and permissions stay unchanged. Removing controls does not revoke access.

## Verification

Windows RC2 with Node 24.22.2 passed npm.cmd run typecheck and all 143 tests under npm.cmd test. See plugins/zx-hr-profile/docs/special-ribbon.md in the shared repository. Run node scripts/portrait-electron.mjs with HR_LAYOUT=ribbon. Standalone Electron passed checks with synthetic data at 1366, 760 and 360 pixels covering both themes, order, disabled state, keyboard navigation, no extra requests, draft retention, dashboard and roster return. That round covered the standalone window only.

## Default Windows preview

Plugin default branch merge d133cbd and desktop main commit 55a0a7d7b record this change. The isolated 5a28979 source passed type checking, 142 tests and standalone Electron verification. The earlier workspace count of 143 included a parallel test. Local demo portraits were preserved when 0.1.38-portraits.4 replaced 0.1.37-portraits.4. The other seven plugin versions stayed unchanged. No demo assets were uploaded.

An isolated Windows RC2 integrated preview verified all eight plugins, profile client and host digests, 21 skill and reference files, retired components, branding and the Word home without a chat box. The drawer opened both profiles. The four and seven commands were disabled, old controls absent, input preserved and roster return successful. The shortcut and rollback package were retained. Preview data paths, sizes and timestamps were unchanged. Model, Web/Linux and employee release remain unverified. Installer SHA256 is 9a4fd8c35c97feba0dee197dce307d26a04388062c4e4b2ad6da7bce13c4e98d.

## Button brightness and click verification

Shared plugin commit 7977831 is included in 80ec4ff. Standalone Electron covered both themes and widths of 1366, 760 and 360 pixels. All seven employee and four organization commands had opacity 1. Clicks left the draft unchanged, showed no tooltip and made no profile requests. Keyboard activation performed no action. Only K197 presentation and interaction changed. Base and host interfaces are unchanged. The default Windows RC2 preview uses 0.1.39-portraits.5, superseding the 0.1.38-portraits.5 candidate. The isolated desktop test opened Profiles from the drawer and verified normal brightness, inert clicks, no additional profile requests and draft retention across all 11 buttons. The old tools were absent. Roster navigation and Word home passed. The default executable and tested installer share SHA256 24388d026ae155a9ef8e717b4c46ebac846f0f2a56a5b3670dcb13e8c8f933df. No employee release.
