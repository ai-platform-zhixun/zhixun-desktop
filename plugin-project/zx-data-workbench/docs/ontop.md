# Ontop 从表生成本体、虚拟查询与智询复用评估

2026-12-20 · 源码与合成库实测 · [数据知识工作台 PRD](DATA-WORKBENCH-PRD.md) · [OpenMetadata 对照](openmetadata.md) · [KnowFlow Analytics 对照](feasibility.md)

## 结论与决策

**建议复用 Ontop 的标准映射和虚拟查询能力，保留智询独立的业务确认流程。** 自动建模先读取数据库声明的结构，给出可执行的表列映射和 OWL 词汇。它能沿外键回答订单连着哪个客户。订单应按业务编码还是内部编号归属、P 代表什么、明细应计几次，仍需业务证据和单独验算。

在本机，改变数据库中一笔金额后，保持同一图查询连接就能读到新值。也实际复现了三种错误。外键指错但总额仍对，无主键时相同记录合并，不同 schema 的同名客户表生成相同标识。**先验证对象身份和统计粒度，再让图承载金额计算。**

| 业务任务 | 选择 | 理由 |
| --- | --- | --- |
| 只有 CSV 和静态材料，想整理字典、画布与关系 | 沿用当前离线工作台范围 | 此版 bootstrap 直接连接 JDBC。首期无需部署 Java 引擎或模拟生产连接 |
| 已有数据库，想快速得到可检查的映射 | 在经授权的隔离环境用官方 bootstrap 做技术初稿 | 可省去逐表写映射。必须复核命名空间、唯一性、曝光范围和正式外键 |
| 多个应用希望按相同业务概念查当前数据 | 经单独授权后评估 Ontop 只读虚拟查询 | 复用映射解析、本体推理、SPARQL 到 SQL 转换与 JDBC 查询，减少重复编写查询翻译器 |
| 想回答某月签收时为何是这个数 | 保留当时数据版本、规则和核验记录 | 直接查实时图会随源数据变化，历史重现需要独立的快照或时点查询能力 |

研究基线为[官方稳定版 5.5.0](https://github.com/ontop/ontop/releases/tag/ontop-5.5.0)，源码固定在 [bb19404](https://github.com/ontop/ontop/tree/bb194040057aaae60e713aca819dd8302394bcf0)。下文区分上游实现、本机观察和智询建议。未变更产品范围、授权或部署。

## 一次建模，两份产物

```mermaid
flowchart LR
    subgraph B["初始化"]
        DB["库表、类型、主外键"] -->|JDBC 元数据| M["OBDA 映射"]
        M -->|提取声明| O["OWL 类和属性"]
    end
    subgraph Q["按问题查询"]
        P["SPARQL 问题"] --> I["本体改写与映射展开"]
        I --> S["生成 SQL"]
        S --> R["关系数据库执行"]
        R --> V["还原标识、值或图"]
    end
    M --> I
    O --> I
    H["另行核准的口径与概念层级"] -.->|补充映射及公理| I
```

**最关键的顺序是先生成映射，再提取本体声明。** OWL 文件说明有哪些类、属性以及后来补入的公理。OBDA 映射说明每种事实从哪些行、哪些列获得，主体标识怎样生成。自动生成的 OWL 不包含整库实例。只有声明文件时，不能据此查到订单 11 的客户。见 [OntopBootstrap.java 44–89](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/client/cli/src/main/java/it/unibz/inf/ontop/cli/OntopBootstrap.java#L44-L89)、[DirectMappingEngine.java 117–141](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingEngine.java#L117-L141)、[MappingOntologyUtils.java 26–76](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/util/MappingOntologyUtils.java#L26-L76)。

### 数据库到本体的实际步骤

| 步骤 | 5.5.0 实现 | 对业务的含义 |
| --- | --- | --- |
| 读取结构 | 通用 JDBC 提供器枚举表和视图，读取列、主键、唯一索引、外键。具体覆盖受数据库适配器和可见范围影响。[AbstractDBMetadataProvider.java 106–120](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/db/rdb/src/main/java/it/unibz/inf/ontop/dbschema/impl/AbstractDBMetadataProvider.java#L106-L120)、[AbstractDBMetadataProvider.java 150–175](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/db/rdb/src/main/java/it/unibz/inf/ontop/dbschema/impl/AbstractDBMetadataProvider.java#L150-L175)、[AbstractDBMetadataProvider.java 223–228](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/db/rdb/src/main/java/it/unibz/inf/ontop/dbschema/impl/AbstractDBMetadataProvider.java#L223-L228)、[AbstractDBMetadataProvider.java 507–520](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/db/rdb/src/main/java/it/unibz/inf/ontop/dbschema/impl/AbstractDBMetadataProvider.java#L507-L520) | 没有看到基于取值分布、名称或 AI 自动发现外键的步骤。账号看到哪些对象，必须事先限制 |
| 枚举映射 | 引擎提取不可变元数据，过滤 INFORMATION_SCHEMA，遍历各关系。每个表产生一条基础映射，每个外键另加一条关系映射。[DirectMappingEngine.java 152–178](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingEngine.java#L152-L178)、[DirectMappingEngine.java 202–217](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingEngine.java#L202-L217) | 一个复合外键仍是一条关系。此 CLI 入口未提供按业务勾选表列的白名单，不能把系统表过滤当作业务授权 |
| 表和列 | 基础映射的源是该表的全列查询模板。目标包括记录所属的类及每列的数据属性，按数据库类型选 RDF 类型，缺省回退为字符串。[DirectMappingAxiomProducer.java 69–71](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L69-L71)、[DirectMappingAxiomProducer.java 182–207](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L182-L207) | 生成查询模板不等于初始化时复制全表。金额的数值类型不会自动带来币种、单位或合法汇总方式 |
| 主体标识 | 类 IRI 由基础命名空间和编码后的表名组成。主键列按顺序构造行 IRI。无主键时用所有列构造空白节点模板。[DirectMappingAxiomProducer.java 159–161](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L159-L161)、[DirectMappingAxiomProducer.java 238–256](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L238-L256)、[DirectMappingAxiomProducer.java 293–337](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L293-L337) | 表名部分未加入 schema。唯一索引也不能直接替代这里的主键分支。空白节点不适合长期跨批次认人或记账 |
| 外键关系 | 生成两端的标识列与等值连接，多列用 AND 组合，自引用用别名。谓词名使用来源表及外键列。[DirectMappingAxiomProducer.java 104–144](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L104-L144)、[DirectMappingAxiomProducer.java 216–227](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L216-L227)、[DirectMappingAxiomProducer.java 271–275](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingAxiomProducer.java#L271-L275) | 列的字面值与指向另一个对象的边可以同时存在。仅看谓词名无法知道目标键是否已从 CODE 改为 ID |
| 本体声明 | 按目标原子提取 OWL 类、数据属性与对象属性，写入声明公理。[MappingOntologyUtils.java 34–76](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/util/MappingOntologyUtils.java#L34-L76) | 本次未生成业务同义词、上下位关系、状态解释、领域规则或指标公式。类名相同不能证明业务对象相同 |

例如订单 11 的 customer_code 为 2，对应客户 A 的 code 为 2、id 为 1。正确映射用 CODE 做连接，却用客户主键 ID=1 构造图中的客户标识。**连接键与对象标识要分开记录。** 订单明细则同时用订单号和行号构造标识，第 11 单第 1 行与第 2 行始终可区分。

另一个容易误读的地方是离线支持。[OntopExtractDBMetadata.java 17–54](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/client/cli/src/main/java/it/unibz/inf/ontop/cli/OntopExtractDBMetadata.java#L17-L54) 可以单独导出数据库元数据。[OntopQuery.java 68–84](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/client/cli/src/main/java/it/unibz/inf/ontop/cli/OntopQuery.java#L68-L84) 的查询命令可以接收数据库元数据文件。但 [DirectMappingEngine.java 158–165](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/owlapi/src/main/java/it/unibz/inf/ontop/spec/mapping/bootstrap/impl/DirectMappingEngine.java#L158-L165) 这条自动生成路径仍直接建立 JDBC 连接。不能由此承诺原版 CLI 可以从 CSV 或离线 JSON 直接完成 bootstrap。

## 图是怎样在查询时出现的

虚拟图可以理解为一组有语义定义的数据库视图。用户按对象与关系提问，Ontop 只为本次问题选择映射、生成查询、把返回行还原为图中的标识与值。本次只用了 H2 和本地引擎。[官方说明](https://ontop-vkg.org/guide/)列出 RDFS、OWL 2 QL、Ontop 原生映射、R2RML 和大部分 SPARQL 1.1 功能。另有独立的 [OntopMaterialize.java 41–45](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/client/cli/src/main/java/it/unibz/inf/ontop/cli/OntopMaterialize.java#L41-L45) 物化命令，适合确需导出 RDF 的情形。

1. **在加载时准备映射。** 原生 OBDA 和标准 R2RML 是两种输入。解析源查询与目标表达式，转换为映射断言，再检查属性种类与类型。见 [OntopQuery.java 64–78](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/client/cli/src/main/java/it/unibz/inf/ontop/cli/OntopQuery.java#L64-L78)、[R2RMLMappingParser.java 50–65](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/r2rml/src/main/java/it/unibz/inf/ontop/spec/mapping/parser/impl/R2RMLMappingParser.java#L50-L65)、[SQLPPMappingConverterImpl.java 60–96](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/sql/core/src/main/java/it/unibz/inf/ontop/spec/mapping/pp/impl/SQLPPMappingConverterImpl.java#L60-L96)、[MappingOntologyComplianceValidatorImpl.java 52–72](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/core/src/main/java/it/unibz/inf/ontop/spec/mapping/validation/impl/MappingOntologyComplianceValidatorImpl.java#L52-L72)。
2. **把已有的本体知识用到映射上。** 默认饱和器沿类、对象属性和数据属性的层级扩展可用映射。例如，已声明“有效订单属于交易”时，交易查询可以利用有效订单的映射。扩展的是查找事实的规则，无需把每一笔交易预先写入另一座库。见 [mapping-default.properties 46–49](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/core/src/main/resources/it/unibz/inf/ontop/injection/mapping-default.properties#L46-L49)、[DefaultMappingTransformer.java 92–130](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/core/src/main/java/it/unibz/inf/ontop/spec/mapping/transformer/impl/DefaultMappingTransformer.java#L92-L130)、[TMappingSaturatorImpl.java 89–134](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/core/src/main/java/it/unibz/inf/ontop/spec/mapping/transformer/impl/TMappingSaturatorImpl.java#L89-L134)。
3. **将问题转为内部查询树。** RDF4J 解析后的查询进入 IQ 中间表示。处理器先查缓存，再翻译、改写、简化和展开。默认配置关闭存在性推理，不能据此宣称任意 OWL 推理均可用。见 [RDF4JQueryTranslatorImpl.java 93–124](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/core/kg-query/src/main/java/it/unibz/inf/ontop/query/translation/impl/RDF4JQueryTranslatorImpl.java#L93-L124)、[QuestQueryProcessor.java 68–107](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/reformulation/core/src/main/java/it/unibz/inf/ontop/answering/reformulation/impl/QuestQueryProcessor.java#L68-L107)、[reformulation-default.properties 6–10](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/reformulation/core/src/main/resources/it/unibz/inf/ontop/injection/reformulation-default.properties#L6-L10)。
4. **替换成真实数据来源。** 默认采用两阶段展开，第一轮后仍未解析的节点才进入第二轮。随后优化、规划，拆分数据库能执行的部分与需要在返回时处理的表达式，生成原生 SQL。见 [kg-query-default.properties 10–13](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/core/kg-query/src/main/resources/it/unibz/inf/ontop/injection/kg-query-default.properties#L10-L13)、[TwoPhaseQueryUnfolder.java 42–59](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/core/kg-query/src/main/java/it/unibz/inf/ontop/query/unfolding/impl/TwoPhaseQueryUnfolder.java#L42-L59)、[QuestQueryProcessor.java 106–125](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/reformulation/core/src/main/java/it/unibz/inf/ontop/answering/reformulation/impl/QuestQueryProcessor.java#L106-L125)、[SQLGeneratorImpl.java 91–117](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/reformulation/sql/src/main/java/it/unibz/inf/ontop/answering/reformulation/generation/impl/SQLGeneratorImpl.java#L91-L117)。
5. **执行并重建结果。** JDBC 执行 SELECT，按类型和构造表达式恢复 RDF 绑定。默认缓存以查询及上下文为键，缓存的是可执行查询。它没有把订单金额固定在第一次结果上。见 [SQLQuestStatement.java 185–207](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/system/sql/core/src/main/java/it/unibz/inf/ontop/answering/connection/impl/SQLQuestStatement.java#L185-L207)、[JDBCTupleResultSet.java 47–90](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/system/sql/core/src/main/java/it/unibz/inf/ontop/query/resultset/impl/JDBCTupleResultSet.java#L47-L90)、[GuiceBasedQueryCache.java 20–40](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/reformulation/core/src/main/java/it/unibz/inf/ontop/answering/reformulation/impl/GuiceBasedQueryCache.java#L20-L40)、[reformulation-default.properties 52–55](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/engine/reformulation/core/src/main/resources/it/unibz/inf/ontop/injection/reformulation-default.properties#L52-L55)。

**跟踪一次真实查询。** 测试按订单的客户关系找到客户名称，过滤 P，按名称汇总金额。实际生成的 SQL 只取订单与客户两表，用 CUSTOMER_CODE 对 CODE，过滤 STAT，按 TITLE 分组并对 AMT 求和。未访问明细表。若问题额外展开到每行明细，同一笔订单可能返回多次，实测总额从 300 变为 400。查询引擎遵循指定关系，无法替业务人员决定一张订单应该计几次。

## 合成库实测

Windows、JDK 25、官方 CLI 5.5.0、H2 2.2.220。通过 CLI 执行自动建模和查询，通过同一发行包的 RDF4J 接口读取 SQL 计划、执行 SPARQL 和复查更新。未启动独立图数据库或接入企业数据。[上游 H2 测试](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/test/docker-tests/src/test/java/it/unibz/inf/ontop/docker/BootstrapTest.java#L27-L31)也覆盖了基础外键查询，本次另行构造业务反例。

用 [PRD 三表案例](DATA-WORKBENCH-PRD.md#从三张表到一张语义图)，另加一张无主键的流水表。订单 11、12、13 的金额分别为 100、200、400。已知 11 归 A、12 归 B，13 状态 X。预期口径为仅统计有明细的 P 订单，每单一次。客户 A 的 ID 为 1、CODE 为 2，客户 B 的 ID 为 2、CODE 为 1。两名客户的主键和业务编码故意交叉，使错键仍然能够匹配。

| 改动或问题 | 实际结果 | 判定 |
| --- | --- | --- |
| 仅明细声明外键，未声明订单指向客户 | 4 个类、12 个数据属性、1 个对象属性、5 条映射。旧映射查客户边返回零行 | 缺映射不能解释为客户不存在。数据库后来补键也要刷新映射 |
| 订单补充指向客户 CODE 的外键 | 仍为 4 类、12 数据属性，变为 2 个对象属性、6 条映射。按 P 分组得 A 100、B 200 | 结构直接决定关系，业务名和有效性尚需另定 |
| 错把订单外键声明到客户 ID | 数据库接受，图查询得到 A 200、B 100，合计仍为 300 | 外键合法、全量命中、总额正确都不能证明分户正确 |
| 同一连接反复执行同一查询，另一个 JDBC 连接修改并提交订单 11，随后还原 | A 依次为 100、130、100，B 始终为 200。未重新生成映射 | 证明这次读取随已提交数据变化。未验证不同隔离级别、复制延迟或结构变更自动感知 |
| 无主键表含完全相同的 30 两行及 20 一行 | SQL 为 3 行、合计 80。直接映射查询为 2 个主体、合计 50。加独立主键后重建，回到 3 个主体、80 | 对可重复事件必须验证行身份。此行为和上游 [RDB2RDFTest.java 86–93](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/test/rdb2rdf-compliance/src/test/java/RDB2RDFTest.java#L86-L93) 排除的重复空白节点案例相符 |
| 两个 schema 均含 CUSTOMERS，ID=1 各指 A 与 Z | 两人获得相同主体地址。三行只有两个不同主体。仅将第二张表的主体模板加入 ALT 路径段，三行成为三个主体 | 来源范围要进入记录标识。同名类可以指向统一概念，实例合并另须显式授权与身份依据 |
| 两个 P 订单有三行明细 | 直接连接明细求和为 400。自定义映射用存在性条件，A 100、B 200，合计 300 | 业务口径应指定订单粒度。即使两个订单金额相同也必须分别计入，不能按金额去重 |
| 只给自定义 R2RML，再另加一条子类公理 | 两次均能查到有效订单。查询上位类 Transaction 时，从零行变成订单 11、12 | 业务筛选由映射给出，层级推理由 OWL 公理提供。物理表不需要另建交易表 |
| 空值和复合标识 | 三张订单仅一笔有备注，查备注只返回该值。四条明细得到四个不同的复合行标识 | 无值与零值需区分，复合标识要保留所有分量 |

### 两个直接影响产品恢复流程的异常

- 带存在性子查询的手写 R2RML 最初未声明客户名的输出类型，加载时报 UnknownDatatypeException。为该属性明确指定字符串后成功。类型不能推断时应指到对应映射和列，不能把整批失败当成空集。见 [MappingDatatypeFillerImpl.java 127–149](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/core/src/main/java/it/unibz/inf/ontop/spec/mapping/transformer/impl/MappingDatatypeFillerImpl.java#L127-L149)、[mapping-default.properties 7–9](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/mapping/core/src/main/resources/it/unibz/inf/ontop/injection/mapping-default.properties#L7-L9)。
- 对无上位类规则且无匹配映射的查询，正常执行返回零行。另取 SQL 预览时遇到 EMPTY 计划，接口抛出异常。源码预期构造节点下有原生节点，见 [OntopRepositoryConnectionImpl.java 623–639](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/binding/rdf4j/src/main/java/it/unibz/inf/ontop/rdf4j/repository/impl/OntopRepositoryConnectionImpl.java#L623-L639)。应显示“无可预览的执行计划”，单独报告真实查询状态。

## 智询怎么复用

| 能力 | 成熟来源 | 建议处理 | 首次验收 |
| --- | --- | --- | --- |
| 批量发现表列和已声明关系 | [OpenMetadata](openmetadata.md) 的目录与血缘，或 Ontop 的技术映射 | 已有目录直接沿用。获准试验时可在企业侧用 Ontop 生成初稿。关系出现过两次仍算同一数据库事实 | 同一来源、同一外键不重复计票。查得出两端字段及实际连接条件 |
| 找出数据库没有声明的业务关系 | [KnowFlow Analytics](feasibility.md#开源源码验证了哪些环节)的候选建模思路、历史使用与样本 | 智询补充候选排序、角色辨析和反例。保留原始映射与人工修订，自动重建不覆盖裁决 | 错键分组颠倒时阻止确认，不能只显示总额 |
| 从字段形成稳定业务词汇 | OWL 类和属性、[R2RML](https://www.w3.org/TR/r2rml/) 的逻辑表、主体模板和谓词映射 | 可复用标准表达，单独维护本地业务标识、来源标识、定义版本和映射修订。读取映射与执行其中的 SQL 分开授权 | 同名表碰撞与重复事件可检出。换表但概念不变时只重验相关映射 |
| 按概念获取实例 | Ontop 引擎自带解析、映射展开、推理及 SQL 生成 | 后续优先接入获准的只读引擎。避免另写通用 SPARQL 编译器。对稳定单一指标直接与已有 SQL 方案比较 | 同一问题逐笔、分组、总额吻合。测计划大小、延迟、数据库负载及权限差异 |
| 编辑画布、核证、签收和追溯 | 智询本地工作台 | 自研领域映射、影响提示与核对记录。允许直接使用获准的 SQL 文本、条款与码表，联查其他工作台可选 | 其余工作台未安装时仍可独立核对并保存，旧结果携带当时依据 |

### 画布中应当分开的三个动作

1. **确认对象是谁。** 同一“客户”概念可以映射多个来源。内部先按来源实例、库、schema、表和完整主键区分记录，再依据有证据的业务身份决定是否合并。没有稳定身份的流水需另行提供可重现的行键，否则禁止按实例签收总额。
2. **确认一条边怎么走。** 画布同时展示“业务含义、连接字段、主体标识、条件、角色、基数、适用时点”。当前版本与上版比较连接表达式和字段路径，不能只比较名称或 MAPPING-ID 序号。变更时先给出多算、漏算和分户差额。
3. **确认规则在哪里生效。** “P 且有明细”放在获准的取数规则中，“有效订单属于交易”交给本体。上游生成的声明先进入候选区。规则、映射、数据及条款各自有版本，复核通过后才允许引用。

### 引入条件和停止条件

- **首期离线。** 不增加数据库连接、Java 运行时或任何工作台依赖。先把上面三种错误纳入合成验收。若收到 OBDA 或 R2RML，建议仅经明确范围评审后支持静态读取，不执行用户交来的映射、脚本或外部引用。P0 继续使用已定义的离线输入。
- **获准后小范围试点。** 选择一个业务域和两种真实库方言，以企业侧预授权视图限制数据范围。只接收审核过的映射。按实际用户授权检验查询、导出、缓存与撤权，记录可访问列、计划、超时和取消结果。虚拟查询仍会访问源库，不能由“没有整库复制”推导出“没有数据外流或性能风险”。
- **决定是否部署。** 与已有 SQL 或报表查询对照同一批问题。先保证没有错误归属、重复计数和越权。再比较新问题需要手写的查询数、换表后的修订工时、P95 延迟和数据库负载。如果主要诉求只是查字段、找血缘、验口径，保留本地模型即可。只有跨多个问题复用同一概念和映射能明显减少维护，才有理由长期运行 Ontop。

[上游许可文件](https://github.com/ontop/ontop/blob/bb194040057aaae60e713aca819dd8302394bcf0/LICENSE.txt)标示 Apache 2.0。若后续分发，另行核对第三方组件、JDBC 驱动、JDK 和离线归档。此次官方压缩包与另取的 H2 共约 49.24 MB。此数不含 JDK，也不是客户端增量安装体积。

**验证边界。** 本次未测试企业数据库、自然语言问数、跨库联邦、生产权限隔离、并发、长期性能、嵌入智询或完整标准符合性。两个 schema 的同名冲突来自同一 H2 实例。测试只证明列出的版本、输入和路径。研究记录不等于实施或上线决定。
