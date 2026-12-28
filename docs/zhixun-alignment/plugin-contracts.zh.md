# 插件装配与接口边界

2026-12-28 · A01 A02 A04 A05 P01 · [桌面首页与插件导航](desktop-home.zh.md)。公共插件 3bacd9b 先同步桌面验收脚本。宿主按技能、文档、人力、数图的 main 键直达，缺席隐藏，卸载移除。旧包仍可复验抽屉，归档、权限、调用及释放契约不变。

[English](plugin-contracts.md) | 中文

**F297 · K183 · H077 · H085**  桌面 P05 已退役。预装、开发选择、配套归档及本地市场均排除 dsh-mnemon。已删除 Cordis 根上下文和系统提示补序适配，不再注册来源和三层策略。宿主继续严格校验事件，历史数据原地保留。

[总目录](README.zh.md) · [精确版本与包名](versions.zh.md) · [工作台独立运行要求](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-workbench-lifecycle.md#独立运行与可选联动)

## 按宿主查责任

| 交界处 | 现有入口 | 开发与验收要保留的约束 |
| --- | --- | --- |
| 桌面装配 | [产品包集合](../../apps/desktop/src/product-bundles.ts)、[预装清单](../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json) | 核对包名、插件 ID、版本、导出、Cordis 声明、入口、随包资源与离线依赖。打包输入、运行时加载和终端实际版本分开记录 |
| 抽屉与主面板 | [已发布面板入口](../../plugin-project/dsh-worktable/01_content/src/client/published.tsx)、[生命周期规范](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-workbench-lifecycle.md) | 只显示已注册且获准的入口。关闭、切换、禁用、卸载分别检查订阅释放和未保存内容，移除快捷入口不删除作品 |
| 会话回访 | [工作台历史](../../packages/client/ui-workspace/src/client/workbench-history.ts)、[办公会话](https://github.com/ai-platform-zhixun/zhixun-plugin/blob/6764c3cc2e6488c25728d410b24ad4be8d955672/plugins/zx-office/docs/architecture/CONVERSATIONS.md) | 专属会话归属编辑对象。搜索命中可能没有普通会话 ID，按原稳定标识返回。不得根据相同文件名切换原件 |
| 模型、技能与文件 | [我的智询](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/docs/zhixun-personal.md)、[文档工作台](https://github.com/ai-platform-zhixun/zhixun-plugin/blob/6764c3cc2e6488c25728d410b24ad4be8d955672/plugins/zx-office/docs/README.md) | 宿主提供获准身份、模型目录与授权。编辑器内选择不改全局默认，输入资料只读，成果另行确认保存。工作台内 MCP 关闭 |
| 资源准入 | [企业市场](../zhixun-market/implementation-plan.zh.md)、[市场 Host](https://github.com/ai-platform-zhixun/zhixun-desktop/blob/main/plugin-project/zx-market/README.md) | 目录、签名制品、部署策略和回执分开处理。停用不删除用户数据。员工侧市场和通用插件管理入口分别核实 |
| Web 页面与问答 | [插件接入](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/zhixun/docs/web-plugins.md)、[SDK 接口](https://github.com/ai-platform-zhixun/ai-web/blob/c9d271c4ca7b4921489c765f951e9dcf726fefc5/sdk/web-sdk/docs/api.md) | 依据当前身份目录和受限通道装配。区分静态站点、原生插件、开发清单和 SDK。身份失效时停止原请求并释放原实例 |

## 交付关系

- 一个插件可有多个源码入口。P06 市场由界面和 Host 适配共同编包。P07 至 P10 共用文档工作台，文字、表格和演示分别验收。
- 独立工作台之间只允许可选增强。P11 数图不能要求先装文档工作台。P12 代码知识按项目隔离，专属索引和笔记不进制品。P13 演练与实库分开。P14 的工作台和主聊问数按各自授权核验。
- 办公迁移中的新旧位置见[版本页](versions.zh.md)，双宿主支持待验。沿用 `zhixun-plugin/docs/compatibility.md` 的实测声明。共享模块使用宿主公开能力，不从另一宿主源码目录相对导入。浏览器不具备 Windows Host 本地文件和子进程权限。
- 交付记录应包含宿主与提交、包名和版本、归档摘要、身份与数据范围、离线资源、单装结果、可选联动、升级回退结果。保留上一可恢复组合。没有真实宿主加载证据时不标记支持。

## 公共办公开发记录

**P07、P09、U01**　K180 至 K182、K165 至 K168 仍只装一个 zx-office，桌面嵌入本地引擎，Web 配套单人 Linux 服务，不需要其他工作台或 MCP。H081 是构建依赖，H082 只用于开发试用。

**P07、P09、U01**　[K169 至 K173、H083 和 H084](office-independent-0.30.17.zh.md)。只装一个 zx-office。桌面不连接 Linux 服务，Web 使用配套服务，均不需要开启 MCP 或依赖其他工作台。
