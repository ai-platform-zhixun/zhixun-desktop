# 开源画布独立运行验证

2026-12-20 · 研究样品 · 依据第三版制作，现行入口为[第五版 PRD](DATA-WORKBENCH-PRD.md#优先改造哪些开源实现)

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

上述单文件版只做单字段多对一核对。尚未验证企业库连接、真实模型效果、生产权限、自动发布、OpenMetadata 同步或 Ontop 实时查询。原始程序、研究源码、依赖锁定文件、测试和截图在本机开发资料的“智询设计 / 数据知识工作台原型”下，由总体设计与实施状态总览索引。

## 整合验证与未覆盖项

2026-12-21 · 独立研究样品。保留单文件版作为轻量入口。整合版使用同级 engine 目录，内置 Java 运行时、Ontop 和 H2。本地浏览器只连临时回环端口，不需要安装其他工作台。项目文件随用户保存，每次恢复都要求同一数据批次。刷新前需保存，导出含名称、筛选常量和描述，需要按业务资料管理。

| 验证点 | 实际调用与观察 | 仍有边界 |
| --- | --- | --- |
| 表和语义模型 | 沿用开源 ModelGraph、字段画像和关系候选。使用 KnowFlow 的 [工作簿读取](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/ingest/workbook.py) 导入两个工作表。拒绝重复表头，保留上一个可用模型 | CSV 或无公式 XLSX 样本。未连接生产数据库 |
| 目录和血缘 | 用 OpenMetadata [实体结构](https://github.com/open-metadata/OpenMetadata/tree/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema) 在本机校验表、术语、列血缘。示例命中 8 张表，人工确认后补空白。字段名称与说明可再编辑 | 只支持裁剪的离线 JSON 和已打包的引用。没有启动 OpenMetadata 服务、抓取血缘或回写 |
| 本体 | 智询将本批表映射成候选类，列映射成数据属性，已确认关系映射成对象属性。实际解析 OWL 得到 8 类、35 个属性、0 条已确认关系。确认订单关联后，单条查询的 OWL 含一个对象属性 | 同批次用统一标识连接画布和 Ontop。未做跨批次对齐、概念合并、上下位或业务公理推理 |
| 试算 | 复用 RevisionEditor、[SemanticTranslator](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/semantic/translator.py)，在 SQLite 执行参数化查询。未确认和错键均阻断。改成 customers.code 后按 stat=P 得到 A 100、B 200，保存后复算摘要一致 | 单列多对一，要求唯一可达路径。只保存口径与结果摘要。变更关系后重新核实 |
| 虚拟查询 | 由智询生成 R2RML 和 OWL，实际调用 Ontop 5.5.0 的 RDF4J 查询接口，将 SPARQL 改写为 SQL 并在临时 H2 取数。实例为 11→A、12→B、13→A。第 13 笔不满足试算筛选，仍属于该关系 | 单跳查当前样本，最多展示 100 条。映射针对内存视图，不能直接部署到源库 |
| 模型建议 | 使用 [AiSemanticModeller](https://github.com/knowflow-ai/analytics/blob/921cb75d8a354d6b03b56fb7325b97b05caced50/src/knowflow_analytics/modeling/ai_modeller.py) 的 single_call 模式和上游兼容网关。本机模拟接口返回名称，勾选前不修改，采纳后更新。测试请求未出现设定的明细标记值 | 无模型时仍可建模。没有验收真实模型的业务准确率，也未验证外部服务的保密措施 |
| 项目与版本 | 本机保存词典、目录、指标、复核与布局。最近 12 个版本只回退命名、说明和指标，关系集合不符时禁用恢复。重启后拒绝另一批次，同批恢复词典和已核实关系 | 不是企业发布、协作审批或权限审计 |

Windows 11、Edge 157。复制 EXE 和 engine 到临时目录，清除开发路径，在三个会话中分别检查完整流程、重启恢复和模拟模型采纳。浏览器限制在本地工作台地址，缺少会话凭证的请求返回 403。上游 49 项和本地 10 项测试通过。轻量交互原型 11 个场景回归通过。未测试全新机器安装、默认浏览器关联、生产权限和其他工作台联动。

下一阶段建议以有凭证的业务问题验收。保留同总额、错归属的反例，增加两个来源有同名表、复合业务键和跨期重算。先衡量归属错误、重复计数和人工改动，再决定扩展连接器。
