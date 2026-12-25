# P15 Employee and organization ribbon

English | [中文](portrait-ribbon.zh.md)

## Implementation and upgrade

Shared plugin 0.1.38 development commit 5a28979 precedes this desktop record. K197 mounts src/ProfileRibbon.tsx in the intelligent profile view of src/Organization.tsx. The initial tab matches the profile. Switching tabs preserves the person, organization, dimension and draft. Employee commands cover searches by tag, position, person and task, talent comparison, performance analysis and talent review. Organization commands cover workforce planning, staffing structure optimization, team assembly and workload diagnosis. All eleven buttons are disabled and send no data or model requests.

The plugin reuses its Word-style two-row layout in src/workspace.css. The previous dimension commands, visualization, save topic, more menu and ribbon date refresh have been removed. The classic dashboard, chart actions and conversation remain. A collapsed chat reopens from the upper left of the canvas. Upgrade the plugin independently of Office. F302–F305 navigation and installation stay unchanged. H088–H091 registration, snapshots, model access, connector and permissions stay unchanged. Removing controls does not revoke access.

## Verification

Windows RC2 with Node 24.22.2 passed npm.cmd run typecheck and all 143 tests under npm.cmd test. See plugins/zx-hr-profile/docs/special-ribbon.md in the shared repository. Run node scripts/portrait-electron.mjs with HR_LAYOUT=ribbon. Standalone Electron passed checks with synthetic data at 1366, 760 and 360 pixels covering both themes, order, disabled state, keyboard navigation, no extra requests, draft retention, dashboard and roster return. That round covered the standalone window only.

## Default Windows preview

Plugin default branch merge d133cbd and desktop main commit 55a0a7d7b record this change. The isolated 5a28979 source passed type checking, 142 tests and standalone Electron verification. The earlier workspace count of 143 included a parallel test. Local demo portraits were preserved when 0.1.38-portraits.4 replaced 0.1.37-portraits.4. The other seven plugin versions stayed unchanged. No demo assets were uploaded.

An isolated Windows RC2 integrated preview verified all eight plugins, profile client and host digests, 21 skill and reference files, retired components, branding and the Word home without a chat box. The drawer opened both profiles. The four and seven commands were disabled, old controls absent, input preserved and roster return successful. The shortcut and rollback package were retained. Preview data paths, sizes and timestamps were unchanged. Model, Web/Linux and employee release remain unverified. Installer SHA256 is 9a4fd8c35c97feba0dee197dce307d26a04388062c4e4b2ad6da7bce13c4e98d.
