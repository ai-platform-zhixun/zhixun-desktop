# 智询市场本地预览基线

[English](baseline.md) | 中文

本页记录最初联调基线。当时的 DCE SUPER HARNESS Windows 客户端使用 DSH 0.2.2-rc.5，联调使用 Node 24.22.2 和 pnpm 11.28.5，员工市场实现位于 `plugin-project/zx-market/`。当前工程归属和交付状态见 [企业版实施方案](../implementation-plan.zh.md)。

| 功能 | 现有实现 |
| --- | --- |
| 客户端 | Electron 启动 Desktop Host，加载 Desktop Profile，复用本机 Web 客户端。 [Desktop Host](../../../apps/desktop-host/src/index.ts) |
| 插件 | 企业叠加配置禁用原生市场和管理入口，网关拦截相应 Remote。 [企业配置](../../../apps/desktop/resources/desktop-pilot.patch.yml) · [Host 网关策略](../../../apps/desktop-host/src/managed-settings.ts) |
| 技能 | 智询技能中心将批准的技能目录随预装插件交付，Host 技能注册表提供技能状态。 [智询技能库](../../../plugin-project/dsh-skills-manager-original/src/desktop-library.ts) |
| MCP | MCP Manager 管理 Profile 服务器配置，凭据经现有凭据提供方解析。 [MCP 管理](../../../packages/mcp/mcp-manager/README.zh.md) |
| Windows 交付 | `package:desktop:win:x64:pilot` 按当前预装清单装配 DCE SUPER HARNESS Windows 安装包。 [Windows 预装清单](../../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) · [交付指南](../../../README.zhixun.md) |
