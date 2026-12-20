# 开源画布独立运行验证

2026-12-20 · 研究样品 · 对应[第三版 PRD](DATA-WORKBENCH-PRD.md#优先改造哪些开源实现)

**在 Windows 上独立使用开源画布和规则建模可行。** 本次验证以一个可复制的 Windows 程序完成，运行时不调用其他工作台，也不要求源库服务、模型服务或图数据库。建议保留开源引擎与组件，继续验证多列关联、版本失效和权限边界。研究进度独立记录，不能折算为 A1–A17 已验收。

## 输入如何成为一条关系

1. 把 UTF-8 CSV 读取到内存 SQLite，适配 KnowFlow Analytics 的表结构输入，将其统计查询转换为 SQLite 方言。复用 [ColumnStatisticsProfiler](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/profile.py#L84-L150) 与 [RuleSemanticModeller](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/rule_modeller.py#L37-L203) 生成字段和角色候选。样本唯一性不足以证明主键，CSV 仅将名称有标识特征、非空且样本唯一的列列为候选。
2. 保留外键提案并运行[无外键推断](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/relation_inference.py#L54-L114)。复用[样本基数判断](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/quality.py#L719-L732)。展示未匹配和额外行数，业务凭证有冲突时阻止确认。
3. 将结果送入 [ModelGraph](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/web/src/pages/workbench/model-graph.tsx)。原组件和改造版共用输入。改造集中在字段折叠、目录导航、关系核对及本机存取。项目文件保存字段对、批次摘要、复核决定与布局，重开需重新提供同一批样本。

## 实测与反例

| 验证 | 结果 |
| --- | --- |
| 8 表 35 列经营样本 | 5 条样例外键，4 条无外键候选，共 9 条。中文名和键声明由合成材料给出 |
| 3 表订单核对 | 原规则将 customer_code 指向 id。全部命中，300 元总额不变，但 11 的归属与提供的凭证不符。拦截后改为 code，A 为 100，B 为 200 |
| 两份运行时输入的 CSV | shops、visits 生成 1 条候选。确认和改名后退出，跨批拒绝导入项目，同批重开再次核对成功。重复列名被拒，原模型保留 |
| 独立进程 | 只复制 EXE 至临时目录，清除开发工具搜索路径，Windows 11 与 Edge 157 下阻止浏览器访问回环地址之外的请求。两次启动、退出通过。测试由 Edge 打开本机地址，未验证系统默认浏览器关联或全新终端安装 |
| 上游及适配回归 | 字段分类、关系推断、分阶段建模 49 项通过，其中模型为测试替身。另有 6 项本地适配测试通过。补入 tzdata 解决 Windows 缺少 UTC 时区导致的建模测试失败 |

验证版只做单字段多对一核对。尚未验证企业库连接、真实模型效果、生产权限、自动发布、OpenMetadata 同步或 Ontop 实时查询。原始程序、研究源码、依赖锁定文件、测试和截图在本机开发资料的“智询设计 / 数据知识工作台原型”下，由总体设计与实施状态总览索引。
