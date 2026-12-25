# P15 Organization network and management cards 0.1.32

English | [中文](portrait-032.zh.md)

## Usage and inheritance

Windows RC2 95595487b uses shared plugin 0ebbb80 after 2470be3. See plugins/zx-hr-profile/docs/management-032.md. The organization view places up to three departments side by side. Users can filter for heads and deputies, search, expand and visit an employee. Scoped rosters are loaded on selection. Missing supervisors remain unassigned and absent photos use initials. Position levels do not imply direct reporting.

Compare units at group level, departments within a unit and individual weekly hours or daily heatmaps in a department. Switching from hours to attendance or annual travel updates the management question, chart, table and local note. A single complete week cannot establish utilization or performance. No lateness decisions without shifts and confirmed records. The nine dimensions retain per-card views and model edits with up to five linked cards. On-demand analysis replaces the group note. Traditional boards remain independent.

## Boundaries and verification

K197 uses DepartmentBranch in PortraitViews.tsx, PeerWork.tsx, management.ts and Organization.tsx. H089 retains the three-request limit. SnapshotPool in display.ts admits two concurrent background reads and cancels queued work on exit. H090 sends aggregate peer metrics via evidence.ts without names or photos. H091 retains its checked read-only hr-studio-031.py connector. F303 continues using an independent plugin and pinned drawer. F304 retains the combined preview procedure. Carry over the connector, bundled methods and client together. Roll back with the last validated combination. No new interfaces, privileges or host switches.

Node 24.22.2. Plugin typecheck and 46 targeted assertions passed. Windows Electron ran scripts/portrait-electron.mjs in tree, linked and group-note modes with HR_LIVE=1 for the latter two. Both themes covered department branches, chart changes and linked selection, annual travel, attendance questions and department hours. After bounding reads, live inference passed isolated chart replacement, joint age and status analysis and inline group feedback without duplicating the result at the top. Evidence stays in the local 032 review folder. No real supervisory links or photos were available. Not released or verified for Web production.

2026-12-25 · The Windows RC2 development preview includes HR 0.1.32 (0ebbb80). Checks covered eight preloads, HR client and server files, twelve methods, retired modules, branding and Word home. The isolated packaged client exercised branches, role filters, opening a person and returning, and switching workload measures. The shortcut retains preview.cmd --menu. File paths, sizes and modification times under the preview profile were unchanged. The previous 0.1.29 build is retained. Concurrent 0.1.33 work is outside this build. No production release. SHA256 91536584fccb5dd958cf0d57e64ad55349fd0ef94bbcd46743432190369b5de7
