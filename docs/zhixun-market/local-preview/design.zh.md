# 智询市场本地预览设计

[English](design.md) | 中文

本地预览在现有 DCE SUPER HARNESS 客户端中提供离线浏览。员工市场沿用 DSH Market Pro 的布局、样式和详情弹窗，读取本地数据。插件工程位于 `plugin-project/zx-market/`。

- `zhixunMarket/browse` 返回目录资源的展示字段和本地可用性。`zhixunMarket/listSkills` 从当前 Host 的技能注册表读取已发现技能。客户端仅显示资源描述、状态及版本，文件路径和哈希由 Host 持有。
- 版本化的 `dist/resources/manifest.json` 记录三类资源的稳定 ID、版本、来源、相对制品路径、大小和 SHA-256。构建从当前预装清单收集 5 个插件和 18 项技能。首批资源中没有企业批准的 MCP 模板。
- 本地预览使用当前企业配置和本机客户端壳。Windows 安装包使用现有 Bundle 补丁与归档机制。市场正式预装、安装恢复和企业端点策略见 [企业版实施方案](../implementation-plan.zh.md)。
