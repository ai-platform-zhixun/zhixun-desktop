# 从数据表到业务语义图的可行性

2026-12-20 · [返回数据知识工作台 PRD](DATA-WORKBENCH-PRD.md)

**可以形成一张有范围、可核对的数据语义图。** 建图的技术已经有公开实现。要把“这两列能连”提升为“这笔收入归哪位客户”，还需要能排除错误解释的业务事实。即使有无限算力，只给两套解释完全相容的一份数据，也无法从中唯一选出企业的真实约定。

| 想得到什么 | 最少需要什么 | 能做到哪一步 |
| --- | --- | --- |
| 结构图 | 限定范围的表、列、约束 | 自动呈现声明关系。无外键时只给线索 |
| 候选业务语义图 | 结构、统计、用词、典型查询 | 建议业务实体、粒度、关系角色、字段含义、聚合和可疑点 |
| 可复核的业务语义图 | 再加适用条款、代码版本、能区分候选的样本与裁决 | 在已验证范围内解释口径、演算结果、追溯证据和影响。缺口仍然可见 |
| 完整企业语义和全量运行血缘 | 还需要覆盖运行分支、调度、数据批次、动态查询及跨系统身份 | 现有证据无法承诺自动还原，首期不以此作为验收目标 |

## KnowWork 做了什么

以下为厂商对商业版智能问数的说明，未在商业环境实测。

1. [接入数据源](https://www.knowflowchat.cn/work/docs/analytics/sources)限定允许读取的表和视图，扫描行数、空值和常用取值。可选读取 PostgreSQL 的查询统计或 MySQL 语句摘要。没有历史仍可起草。该文档说明 Doris 不读取这类历史。摘要会丢失具体常量，所以即使知道曾按状态过滤，也可能不知道采用了哪个状态。
2. [整理语义模型](https://www.knowflowchat.cn/work/docs/analytics/modeling)先把表映射为数据集，按外键、列名和查询中出现的连接条件推断关系，在源库核对。AI 补名称和说明，利用常见汇总建议指标并补找关联。还可输入已有问题与 SQL。自动起草能形成新版本，版本生成本身不能证明业务已经签认。
3. [问数介绍](https://www.knowflowchat.cn/work/docs/analytics/overview)说明如何用语义定义生成查询，结果可追溯口径、版本和 SQL。[可信查询与评测](https://www.knowflowchat.cn/work/docs/analytics/trusted-and-evaluation)把认可的查法留作对照，评测时隐藏当次考题，重新执行并比对结果。反馈修改另有验证与批准步骤。

公开材料能证明 KnowWork 提供模型树、指标、定义和关系管理。不能由此断言商业版展示了贯通制度、代码和数据库的统一图谱，也不能据此推定实际建模准确率。

## 开源源码验证了哪些环节

[KnowFlow Analytics](https://github.com/knowflow-ai/analytics) 是同团队已停止维护的开源项目。以下链接固定为本次查阅的版本。开源实现与 KnowWork 商业版分别取证。

| 可核对的实现 | 对产品的意义 |
| --- | --- |
| [列统计](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/profile.py#L106-L149)、[分类顺序](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/classify.py#L131-L213)、[模型复核](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/workflow.py#L142-L153) | 可分离统计事实、规则推断和模型复核。近似唯一可能误伤金额列，规则与模型的一致意见也不能代替样本 |
| [无外键推断](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/relation_inference.py#L54-L114)、[目标列选择](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/relation_inference.py#L167-L180) | 主要根据命名、目标键和类型给建议，分值 0.6 是固定值。检查的开源路径未发现通过数据库查询历史学习关联的实现 |
| [实体关系画布](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/web/src/pages/workbench/model-graph.tsx#L136-L176)、[关系编辑](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/web/src/pages/workbench/canvas.tsx#L309-L404) | 按字段对显示连线，区分待确认、已确认基数和多对多。可编辑关系不代表代码读写血缘已经建立 |
| [路径选择](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/analysis_topics.py#L619-L709)、[查询编译](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/semantic/s2sql_translator.py#L1344-L1395) | 有多条同样可行的路径时识别歧义。跨表求和可能重复时检查主标识，不能保证粒度时拒绝部分查询。说明图可以约束计算 |
| [关联质量报告](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/quality.py#L470-L499)、[开源运行配置](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/oss/runtime.py#L220-L225) | 覆盖率和放大倍数可测。独立版默认不强制质量报告和评测通过才允许发布，不能把功能存在当成默认保证 |

[KnowFlow SAG](https://www.knowflowchat.cn/docs/product-usage/retrieval-enhancement/sag) 另有对文档事件与实体的多跳检索。它帮助发现候选条款，无法单独证明某段代码正在生产执行，或证明一条表关联有效。

## 同类产品各自擅长什么

以下为官方资料对照，未做采购评估、安装测试或准确率排名。

| 产品 | 公开能力 | 智询可借鉴的做法 |
| --- | --- | --- |
| [Snowflake Semantic View Autopilot](https://docs.snowflake.com/en/user-guide/views-semantic/autopilot) | 从选择的表、键、不同值统计和当前角色可访问的历史查询，生成逻辑表、关系、指标及查询建议 | 最接近从库反推语义。区分“有人这样查过”和“业务认可这样算”，说明历史是否可用 |
| [Wren AI Modeling AI Assistant](https://docs.getwren.ai/cp/guide/modeling/modeling-ai-assistant) | 根据表结构和用户补充的业务用途生成表列说明，另行发现关系，复核后保存并部署 | 建模时先获得业务场景，减少无依据猜测。把命名、连线与启用拆开 |
| [OpenMetadata 血缘](https://docs.open-metadata.org/v2.1.x/how-to-guides/data-lineage/explore)与[本体和知识图谱](https://docs.open-metadata.org/v2.1.x/how-to-guides/ontology) | 沿表与列追溯数据加工，查看边上的 SQL 和任务。业务概念可映射到数据资产。该版文档将 RDF 图与本体浏览器标为测试阶段 | 将“数据从哪来”和“业务上是什么”分开，让用户从术语查到列，再回到生成它的语句 |

这三类产品分别说明自动建模、人工核对、概念映射与血缘追查有可行先例。尚未验证的是智询能否在两个现有工作台的授权范围内，把同一条业务判断、同一版代码和同一生效期的规定准确对齐。

## 合成实验说明了什么

本机 Windows、Python 3.13.5、内存 SQLite，重跑独立合成实验两项均通过。输入见 [PRD 三表样本](DATA-WORKBENCH-PRD.md#从三张表到一张语义图)。按样本预先规定 P 有效、按业务编码归属。实验采用手工查询，未使用商业产品、真实模型或智询自动建图。

| 改变一个条件 | 实测结果 | 能识别错误的证据 |
| --- | --- | --- |
| 业务编码换成内部主键 | 都命中 3 笔，筛 P 后均为 300 元。A、B 从 100、200 变成 200、100 | 订单 11 的已知归属，或按客户的对照报表 |
| 不筛状态 | 700 元，筛 P 后为 300 元 | 适用的状态码表、条款与排除的订单 13 |
| 筛 P 后直接连明细 | 400 元，仅核实明细存在时为 300 元 | 订单 11 的两行明细和每单一次的计量约定 |

因此，建议试点优先寻找能推翻候选的最小反例。后续以陌生表、缺证、版本错配和撤权测试衡量真实能力。准确率、人工投入与工作台联动效果尚无实测结论。
