# 数据知识工作台

2026-12-21 · [第四版 PRD 评审稿](DATA-WORKBENCH-PRD.md)。数据建模、业务建模、知识抽取、图谱探索、知识验证共用一个项目和一套业务本体。可以先定义业务、先给表、先核材料，也可从问题与用例起步。兼容宿主只安装本工作台即可完成本地任务，跨工作台联动单独验收。当前目录只收录文档，没有可安装插件。

**2026-12-21 独立整合验证。** 原单文件版保留。新增的本机目录版贯通 KnowFlow 画布与指标试算、OpenMetadata 快照校验、OWL 草稿和 Ontop 样本查询。见[操作证据与边界](canvas-pilot.md#整合验证与未覆盖项)。源码样品、可执行文件与验收截图只留在开发资料目录。尚未发布正式插件。

| 想了解什么 | 阅读入口 |
| --- | --- |
| 五种模式怎样开始、切换和保存 | [入口与流程](DATA-WORKBENCH-PRD.md#五种工作模式) · [六表贯通案例](DATA-WORKBENCH-PRD.md#一项业务问题如何走完工作台) |
| 哪些内容只维护一次，怎样避免定义和实例混用 | [共用业务本体](DATA-WORKBENCH-PRD.md#一个项目如何共用一套业务本体) · [变更与重验](DATA-WORKBENCH-PRD.md#一次确认锁定哪些依据) |
| 哪些组件有实测依据，哪些需要先试接 | [开源复用决策](DATA-WORKBENCH-PRD.md#哪些能力能直接用) · [TrustGraph 适配限制](DATA-WORKBENCH-PRD.md#知识抽取的开源适配边界) · [两项组件试验](DATA-WORKBENCH-PRD.md#两项开源组件试验) |
| 先做哪些功能，如何验收五种模式 | [分期边界](DATA-WORKBENCH-PRD.md#首期边界与成果) · [A18–A27](DATA-WORKBENCH-PRD.md#五种模式与共用本体的新增验收) |
| 交给谁使用，拿到哪些成果，怎样验收 | [产品需求文档](DATA-WORKBENCH-PRD.md) |
| 只安装本工作台能完成什么 | [独立运行的验收边界](DATA-WORKBENCH-PRD.md#独立运行的验收边界) · [可选联动单独验收](DATA-WORKBENCH-PRD.md#可选联动单独验收) |
| 如何从表得到客户、订单和归属关系 | [自动构建业务本体](DATA-WORKBENCH-PRD.md#自动构建业务本体) |
| 改一条连线怎样发现分户错误或重复计数 | [语义模型画布](DATA-WORKBENCH-PRD.md#语义模型画布) · [改线前后对照](DATA-WORKBENCH-PRD.md#一次改线应看到什么) |
| 样本查证与真实源库查询各能回答什么 | [虚拟知识图谱](DATA-WORKBENCH-PRD.md#虚拟知识图谱) · [独立试点](DATA-WORKBENCH-PRD.md#目录和虚拟查询的独立试点) |
| OpenMetadata、KnowFlow Analytics 和智询现有工作台分别能提供什么 | [复用与自研清单](DATA-WORKBENCH-PRD.md#复用与自研清单) |
| 哪些地方直接改开源项目，怎么验证确实复用了实现 | [开源实现与改造边界](DATA-WORKBENCH-PRD.md#优先改造哪些开源实现) |
| 已有目录的单位如何减少重复建模 | [离线交接与对账](DATA-WORKBENCH-PRD.md#已有目录怎样交给工作台) |
| 怎样判断接入平台是否值得 | [试点对照与决策条件](DATA-WORKBENCH-PRD.md#怎样判定复用值得继续) |
| 一张可信的数据语义图需要哪些证据 | [从三张表到一张语义图](DATA-WORKBENCH-PRD.md#从三张表到一张语义图) |
| KnowWork 如何建模，开源代码和同类产品各自证明了什么 | [可行性与产品对照](feasibility.md) |
| OpenMetadata 如何构建本体、血缘和知识图谱，智询先复用哪些能力 | [源码研究与复用建议](openmetadata.md) |
| Ontop 能自动生成哪些本体内容，虚拟查询何时会算错 | [源码、合成库实测与选型建议](ontop.md) |
| Foundry 如何由多张表形成业务对象，开源组件能复用到哪一步 | [业务本体、六表对照实验与开源选型](foundry-ontology.md) |

[智询工作区](../../../README.zhixun.md) · [代码知识工作台](../../zx-code-workbench/docs/README.md) · [数据治理工作台](../../zx-governance/README.md)
