# Zhixun market local preview baseline

English | [中文](baseline.zh.md)

The existing DCE SUPER HARNESS Windows client uses DSH 0.2.2-rc.5. The local preview baseline uses Node 24.22.2 and pnpm 11.28.5. Employee market source lives in `plugin-project/zx-market/`.

| Capability | Existing implementation |
| --- | --- |
| Client | Electron starts the Desktop Host, loads the Desktop Profile, and uses the local Web client. [Desktop Host](../../../apps/desktop-host/src/index.ts) |
| Plugins | The enterprise overlay disables native market and management entry points, and the gateway blocks the corresponding Remotes. [Enterprise configuration](../../../apps/desktop/resources/desktop-pilot.patch.yml) · [Host gateway policy](../../../apps/desktop-host/src/managed-settings.ts) |
| Skills | The Zhixun skills center ships approved skill directories in the preinstalled plugin. The Host skill registry provides skill status. [Zhixun skill library](../../../plugin-project/dsh-skills-manager-original/src/desktop-library.ts) |
| MCP | MCP Manager maintains server configuration in the Profile. Existing credential providers resolve credentials. [MCP management](../../../packages/mcp/mcp-manager/README.md) |
| Windows delivery | `package:desktop:win:x64:pilot` assembles the DCE SUPER HARNESS Windows installer from the current preinstallation manifest. [Windows preinstallation manifest](../../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) · [Delivery guide](../../../README.zhixun.md) |
