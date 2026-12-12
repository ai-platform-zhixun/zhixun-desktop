# DSH Market Pro source audit

English | [中文](market-source-audit.zh.md)

The initial local preview used DSH Market Pro 1.22.4 under its MIT license. The table records the reuse and adaptation decisions for that preview. [Upstream project](https://github.com/bruc3van/dsh-market-pro) · [Current integration status](../implementation-plan.md)

| Treatment | Components and behavior |
| --- | --- |
| Keep | Use the original `MarketSection`, `SkillsView`, `McpView`, sidebar navigation, and component styles. Keep cards, search, categories, pagination, and details. |
| Replace | Use the existing Host's local manifest for the public plugin catalog and the featured skill and MCP lists. Plugin cards use approved local icons. |
| Omit | The current client entry omits the original Host's public catalog loading, market telemetry, AI discovery registration, personal promotions, repository links, and sharing entry points. |
| Defer | The original general installer accepts npm or Git specifications, the skill installer downloads remote archives, and MCP configuration can write and probe servers. These operations require enterprise authorization and approved artifacts. |
