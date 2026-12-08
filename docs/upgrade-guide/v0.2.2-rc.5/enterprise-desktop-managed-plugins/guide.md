---
kind: upgrade-guide
description: "The enterprise Windows desktop loads only plugins selected at packaging time and removes user plugin management."
---

# Enterprise Desktop plugin management

English | [中文](guide.zh.md)

## Change

The enterprise Windows desktop loads the bundles selected in its packaged runtime's `package.json` under `dsh.profile.bundles`. The Plugins page, plugin discovery and creation menus, and runtime management commands are unavailable. Existing user-installed files stay on disk and the desktop no longer activates them. Personal preferences and conversations remain available.

## Migration

1. For the deployment build, install the approved packages into the Desktop runtime during packaging and list the bundles to activate in `dsh.profile.bundles` in the runtime project manifest.
2. Launch the rebuilt enterprise application. Check that a preinstalled capability works and that the sidebar and Settings offer no plugin management entry.

## Developer quick start

Work from the repository root on Windows x64 with Node.js 24.9 or later and the repository's pinned pnpm version. Use a development checkout for integration.

1. **Enable a bundled plugin.** Find its entry in the shipped configuration. Edit the matching ID in the [enterprise desktop overlay](../../../../apps/desktop/resources/desktop-pilot.patch.yml) and set `disabled: false` for a plugin approved for the employee build. Supply configuration through that row. Keep the plugin installer, discovery, and creator entries disabled.
2. **Add a package to the build.** For a first-party workspace package, add it to the production dependency graph rooted at [the CLI](../../../../apps/cli/package.json) and [Desktop Host](../../../../apps/desktop-host/package.json). For a standalone plugin, add its loader entry to the enterprise overlay. For a bundle with a `dsh.bundle.patch` declaration, add its package name to the bundle list used by the development and packaging manifests in [Desktop project metadata](../../../../apps/desktop/src/project-manager.ts). Committing the dependency and lockfile lets release builds select the same package version.
3. **Check and package.** Run the local preflight below. If you already have a branded development preview, restart it to load the changed overlay. Use the [Windows pilot packaging procedure](../../../../apps/desktop/packaging/README.md) to build the employee installer.

```powershell
pnpm run package:desktop:win:x64:pilot --check
```

The preflight checks the local configuration and toolchain. Validate plugin behavior in the rebuilt pilot by invoking the feature once, checking that the sidebar and Settings offer no plugin management entry, and checking that conversations and personal settings remain usable.

## Release workflow

When multiple developers maintain the same plugin set, keep approved package versions and activation settings under source control. Review changes together and build them into the employee installer. If several distributions need different plugin sets, use one versioned manifest per distribution to drive both preview and packaging.
