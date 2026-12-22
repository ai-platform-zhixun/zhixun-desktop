# DSH Market Pro 源码审查

[English](market-source-audit.md) | 中文

初版本地预览复用 MIT 许可的 DSH Market Pro 1.22.4。下表保留当时的复用和适配范围。 [原版项目](https://github.com/bruc3van/dsh-market-pro) · [当前接入状态](../implementation-plan.zh.md)

| 处置 | 复用和替换内容 |
| --- | --- |
| 保留 | 原 `MarketSection`、`SkillsView`、`McpView`、侧栏导航和组件样式，保留卡片、搜索、分类、分页及详情交互。 |
| 替换 | 公网插件目录、精选 Skills 和精选 MCP 数据改为现有 Host 的本地清单。插件卡片使用批准的本地图标。 |
| 删除 | 原 Host 的公网目录加载、市场遥测、AI 选型注册、个人推广、仓库链接和分享入口不进入当前客户端入口。 |
| 延后 | 原通用安装器可接收 npm 或 Git 规格，技能安装器包含远程归档下载，MCP 配置可写入和探测服务。这些流程须在后续阶段接入企业授权及实际批准制品。 |
