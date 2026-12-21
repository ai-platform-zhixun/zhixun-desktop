# 业务本体工作台

[业务本体工作台 PRD](DATA-WORKBENCH-PRD.md)集中维护产品范围、操作流程与验收条件。先连接一套获准的数据库，AI 提出业务对象、关系与规则，员工补齐定义，用独立凭证验证，再保存可随业务演进的版本。企业在内网提供本台配套服务，员工在兼容宿主只安装本工作台即可。

**两种使用方式**　[主会话和工作台怎样共用知识](DATA-WORKBENCH-PRD.md#主会话和工作台怎样共用知识) · [MCP 与原生分析服务研究](https://github.com/ai-platform-zhixun/zhixun-server/blob/research/qwenpaw-mcp-20261221/docs/qwenpaw-mcp.zh.md) · [两入口验证计划](development.md#主会话调用与工作台独立验收)。

**已选方案**　[QwenPaw-Data 上游能力和边界](qwenpaw-data.md) · [服务端部署与授权](https://github.com/ai-platform-zhixun/zhixun-server/blob/research/qwenpaw-mcp-20261221/docs/qwenpaw-data.zh.md) · [客户端封装与验收](development.md#服务端方案的客户端封装计划)。原版尚未部署，以下 0.1.3 为历史基准。

**当前进度**　[开发版与运行步骤](../README.md) · [设计、实施与验收](development.md)。0.1.3 在 [连接时从业务问题选表](DATA-WORKBENCH-PRD.md#连接时从业务问题选表建模时追问)，导入后可确认字段口径，下一轮归纳沿用回答。独立开发环境已验证本机 PostgreSQL、OpenMetadata 表结构、真实模型和人工修订。宿主授权、生产数据和完整生命周期按验收记录判断。[研究样品](canvas-pilot.md#整合验证与未覆盖项)仅作为选型依据。

| 评审问题 | 阅读入口 |
| --- | --- |
| 哪些开源 AI 产品能直接封装 | [原版助手、源码边界与切换客户角色的实测基准](ai-products.md) |
| 员工如何从一套陌生库开始 | [首期成果](DATA-WORKBENCH-PRD.md#首期边界与成果) · [六步操作](DATA-WORKBENCH-PRD.md#一项业务问题如何走完工作台) · [读取范围](DATA-WORKBENCH-PRD.md#从数据库取得可复核的事实) |
| 多张表怎样归纳成一个客户 | [AI 归纳](DATA-WORKBENCH-PRD.md#自动构建业务本体) · [业务专家复核](DATA-WORKBENCH-PRD.md#人工补充和验证) · [语义模型画布](DATA-WORKBENCH-PRD.md#语义模型画布) |
| 换系统以后哪些成果还能用 | [定义与绑定](DATA-WORKBENCH-PRD.md#一个项目如何共用一套业务本体) · [换源验收](DATA-WORKBENCH-PRD.md#换一套业务系统还剩下什么) |
| 哪些开源实现先改，哪些留待试点 | [适配清单及源码](DATA-WORKBENCH-PRD.md#优先改造哪些开源实现) · [选型实验](DATA-WORKBENCH-PRD.md#按收益逐个试接的组件) |
| 工作台怎样独立运行，五种模式如何扩展 | [单台运行](DATA-WORKBENCH-PRD.md#独立运行的验收边界) · [后续模式](DATA-WORKBENCH-PRD.md#五种工作模式的演进) · [可选联动](DATA-WORKBENCH-PRD.md#可选联动) |
| 如何发现总额正确、归属错误 | [三表反例](DATA-WORKBENCH-PRD.md#从三张表到一张语义图) · [六表样本](DATA-WORKBENCH-PRD.md#六表验收数据) |
| 如何判断 AI 是否真正减少返工 | [F1–F18 验收与价值试点](DATA-WORKBENCH-PRD.md#如何验收和决定是否继续) · [易漏判情形](DATA-WORKBENCH-PRD.md#容易漏判的验收情形) |

## 研究依据

| 研究问题 | 证据 |
| --- | --- |
| KnowWork 如何建模，开源代码和同类产品各自证明了什么 | [可行性与产品对照](feasibility.md) |
| OpenMetadata 如何构建本体、血缘和知识图谱，智询先复用哪些能力 | [源码研究与复用建议](openmetadata.md) |
| Ontop 能自动生成哪些本体内容，虚拟查询何时会算错 | [源码、合成库实测与选型建议](ontop.md) |
| Foundry 如何由多张表形成业务对象，开源组件能复用到哪一步 | [业务本体、六表对照实验与开源选型](foundry-ontology.md) |

[智询工作区](../../../README.zhixun.md) · [代码知识工作台](../../zx-code-workbench/docs/README.md) · [数据治理工作台](../../zx-governance/README.md)
