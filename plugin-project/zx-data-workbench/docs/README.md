# 业务本体工作台

简称“本体工作台”，原名“数据知识工作台”。[第五版 PRD 评审稿](DATA-WORKBENCH-PRD.md)于 2026-12-21 更新。先连接一套获准的数据库，AI 提出业务对象、关系与规则，员工补齐定义，用独立凭证验证，再保存可随业务演进的版本。兼容智询宿主仅安装本工作台即可完成本职任务。

**当前进度**　正式插件尚未开发。独立研究样品已跑过 KnowFlow 画布与试算、OpenMetadata 快照、OWL 草稿和 Ontop 样本查询。AI 只验证过模拟接口。详见[操作证据与边界](canvas-pilot.md#整合验证与未覆盖项)。沿用原技术目录，便于从旧文档访问。

| 评审问题 | 阅读入口 |
| --- | --- |
| 员工如何从一套陌生库开始 | [首期成果](DATA-WORKBENCH-PRD.md#首期边界与成果) · [六步操作](DATA-WORKBENCH-PRD.md#一项业务问题如何走完工作台) · [读取范围](DATA-WORKBENCH-PRD.md#从数据库取得可复核的事实) |
| 多张表怎样归纳成一个客户 | [AI 归纳](DATA-WORKBENCH-PRD.md#自动构建业务本体) · [业务专家复核](DATA-WORKBENCH-PRD.md#人工补充和验证) · [语义模型画布](DATA-WORKBENCH-PRD.md#语义模型画布) |
| 换系统以后哪些成果还能用 | [定义与绑定](DATA-WORKBENCH-PRD.md#一个项目如何共用一套业务本体) · [换源验收](DATA-WORKBENCH-PRD.md#换一套业务系统还剩下什么) |
| 哪些开源实现先改，哪些留待试点 | [适配清单及源码](DATA-WORKBENCH-PRD.md#优先改造哪些开源实现) · [选型实验](ONTOLOGY-SCENARIOS.md#两项开源组件试验) |
| 五种模式怎样独立运行和扩展 | [单台运行](DATA-WORKBENCH-PRD.md#独立运行的验收边界) · [后续模式](DATA-WORKBENCH-PRD.md#五种工作模式的演进) · [可选联动](ONTOLOGY-SCENARIOS.md#可选联动单独验收) |
| 如何发现总额正确、归属错误 | [三表反例](DATA-WORKBENCH-PRD.md#从三张表到一张语义图) · [六表样本](DATA-WORKBENCH-PRD.md#六表验收数据) |
| 如何判断 AI 是否真正减少返工 | [F1–F10 验收与价值试点](DATA-WORKBENCH-PRD.md#如何验收和决定是否继续) · [原有场景库](ONTOLOGY-SCENARIOS.md) |

## 研究依据

| 研究问题 | 证据 |
| --- | --- |
| KnowWork 如何建模，开源代码和同类产品各自证明了什么 | [可行性与产品对照](feasibility.md) |
| OpenMetadata 如何构建本体、血缘和知识图谱，智询先复用哪些能力 | [源码研究与复用建议](openmetadata.md) |
| Ontop 能自动生成哪些本体内容，虚拟查询何时会算错 | [源码、合成库实测与选型建议](ontop.md) |
| Foundry 如何由多张表形成业务对象，开源组件能复用到哪一步 | [业务本体、六表对照实验与开源选型](foundry-ontology.md) |

[智询工作区](../../../README.zhixun.md) · [代码知识工作台](../../zx-code-workbench/docs/README.md) · [数据治理工作台](../../zx-governance/README.md)
