# P15 Employee and organization ribbon

English | [中文](portrait-ribbon.zh.md)

## Implementation and upgrade

Shared plugin 0.1.38 development commit 5a28979 precedes this desktop record. K197 mounts src/ProfileRibbon.tsx in the intelligent profile view of src/Organization.tsx. The initial tab matches the profile. Switching tabs preserves the person, organization, dimension and draft. Employee commands cover searches by tag, position, person and task, talent comparison, performance analysis and talent review. Organization commands cover workforce planning, staffing structure optimization, team assembly and workload diagnosis. All eleven buttons are disabled and send no data or model requests.

The plugin reuses its Word-style two-row layout in src/workspace.css. The previous dimension commands, visualization, save topic, more menu and ribbon date refresh have been removed. The classic dashboard, chart actions and conversation remain. A collapsed chat reopens from the upper left of the canvas. Upgrade the plugin independently of Office. F302–F305 navigation and installation stay unchanged. H088–H091 registration, snapshots, model access, connector and permissions stay unchanged. Removing controls does not revoke access.

## Verification

Windows RC2 with Node 24.22.2 passed npm.cmd run typecheck and all 143 tests under npm.cmd test. See plugins/zx-hr-profile/docs/special-ribbon.md in the shared repository. Run node scripts/portrait-electron.mjs with HR_LAYOUT=ribbon. Standalone Electron passed checks with synthetic data at 1366, 760 and 360 pixels covering both themes, order, disabled state, keyboard navigation, no extra requests, draft retention, dashboard and roster return. Integrated desktop, model and Web/Linux validation remain pending. Default preview and release are unchanged.
