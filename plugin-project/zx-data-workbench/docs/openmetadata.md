# OpenMetadata 源码研究与业务本体工作台复用建议

2026-12-20 · 选型研究 · 对应[业务本体工作台 PRD](DATA-WORKBENCH-PRD.md)与[可行性对照](feasibility.md)。仅记录技术证据和产品建议，未决定部署或授权开发。

## 结论先行

**已有 OpenMetadata 的单位，建议沿用它做资产目录和血缘来源。智询负责把技术事实、代码实现、制度依据和业务复核串起来。** 没有平台的单位，先让同一个指标能从离线材料核实，再根据持续采集需求决定要不要引入服务。首期无需额外建设图数据库。

最容易误判的是把“能画出一条边”当成“能解释为什么这么算”。以有效订单金额为例，平台能记录订单金额来自哪一列、查询经常按哪个键连接、业务概念绑定了哪些表。即使三项全有，仍要证明每单计几次、状态 P 在何时有效、按哪个日期归属、结果如何与报表对账。把预算优先留给这几个问题。

| 优先级 | 成熟能力如何复用 | 智询还要负责 | 采用条件 |
| --- | --- | --- | --- |
| 第一 | 读已有目录的资产 ID、列路径、术语、表列血缘和常用关联。离线场景先使用经授权裁剪的快照 | 版本对齐、来源可见性、缺口提示、按项目隔离 | 能还原来源并识别缺失列。没有服务时继续使用 PRD 原始输入 |
| 第一 | 作业已发送 OpenLineage 时，优先消费已采集结果。具备授权时补读原事件中的列依赖类型 | 分开显示直接计算、过滤、连接。保留未解析项 | 能核对一个实际作业的输入输出和事件覆盖 |
| 第二 | 部署版本支持时读取原生本体、概念绑定与局部数据图，复用行业本体中的相关概念 | 本地同义词辨析、指标版本、证据与裁决 | 无本体接口时，术语和普通目录仍能使用 |
| 条件采用 | 多数据源、持续同步、跨部门共享时，在企业侧评估完整采集服务 | 测量覆盖、运行成本、权限和升级影响 | 先拿典型库与作业验证，再决定是否自建 |
| 暂缓 | OpenMetadata 服务端的 RDF 全局查询、自动推理与 AI 本体提案 | 只有出现跨本体推理任务才单独评测 | 不作为桌面安装、离线查证或生成局部图的前置条件 |

### 研究依据与成熟度

固定到 [2.1.2-release](https://github.com/open-metadata/OpenMetadata/releases/tag/2.1.2-release) 的 [6818e72](https://github.com/open-metadata/OpenMetadata/tree/6818e729e4f0ff4f9cc59d7b128f64ae9a440627)，下文源码链接均定位到该提交，除非另有说明。对比 [2.0.11 目录](https://github.com/open-metadata/OpenMetadata/tree/68aa5f452882572a4b7f8b66e1be7d90eacd8c02)，两版均有 LineageResource、OpenLineageResource、Python 血缘解析器。旧版未找到新版 OntologyResource、OntologyConceptResource 和原生概念绑定契约。该对比说明接口覆盖，不能证明特定部署的质量、启用状态或升级兼容。

[2.1.0 发行说明](https://github.com/open-metadata/OpenMetadata/releases/tag/2.1.0-release)列出本体接口和只读浏览器。[官方能力边界](https://docs.open-metadata.org/v2.1.x/how-to-guides/ontology)仍将本体浏览器和 RDF 知识图谱标为 Beta，商业版 Collate 的 Ontology Studio 另计。RDF 默认关闭。本体浏览器不依赖 RDF，官方本体 AI 提案接口同时需要启用 RDF 和配置模型服务。不能把官网演示中的编辑体验列作开源交付能力。

## 一张语义图由什么组成

下图用 PRD 的合成订单场景标明来源和责任。上游能提供的边仍受其版本、采集范围与权限约束。虚线表示需要智询或业务人员补充的依据。

```mermaid
flowchart LR
    subgraph OM["OpenMetadata 可提供的元数据"]
        O["订单概念"] -->|绑定| T["orders 表"]
        P["金额属性"] -->|绑定| C["orders.amt"]
        T -->|包含| C
        C -->|取值血缘| R["月报金额列"]
        K["orders.customer_code"] -->|查询中出现的关联| B["customers.code"]
    end
    subgraph ZX["智询按项目核实业务结论"]
        S["代码版本与语句"] -.->|证实按 code 连接| K
        W["有效条款和状态码表"] -.->|解释 P| F["有效且有明细的订单"]
        F -.->|每单计一次| M["有效订单金额"]
        R -.->|对账| M
        A["已知订单归属与分组金额"] -.->|独立验算| M
    end
```

这张图描述概念、资产和证据。每笔交易的实例图需要另一套数据授权、实体解析与增量同步。本次没有找到从原始业务行自动得到完整实例图的证据，也无需把客户和订单明细常驻图中。

## 业务本体是怎样建立的

### 先定义概念，再把属性落到列

1. **词义和身份。** 业务术语表可组织已有术语及其关系。原生本体另有稳定的 IRI（语义标识）和命名空间。概念可以是 SKOS 词汇、OWL 类或两者兼有，支持同义词和映射。显示名会变，不能用它合并跨系统的“客户”。见 [ontology.json 62–75](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/entity/data/ontology.json#L62-L75)、[ontologyConcept.json 60–85](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/entity/data/ontologyConcept.json#L60-L85)、[ontologyConceptType.json 5–9](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/type/ontologyConceptType.json#L5-L9)。
2. **关系和约束。** 对象属性表达“订单属于客户”，数据属性表达“订单金额”，公理描述限制、断言和来源。单位是注解，标识符只记录设计意图。声明“客户编码是标识符”无法代替真实唯一性检验，声明“元”也不会自动完成分转元。见 [ontologyProperty.json 83–146](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/entity/data/ontologyProperty.json#L83-L146)、[ontologyAxiom.json 43–71](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/entity/data/ontologyAxiom.json#L43-L71)。
3. **具体绑定。** 概念绑定资产 UUID，属性通过属性 ID 和分段列路径绑定表列。路径分段能区分“名称含点的单列”和“嵌套字段”。每个资产最多 100 个列绑定，每个概念合计最多 500 个，列路径最深 32 段。列绑定仅适用于表。支持的资产枚举未覆盖代码符号、制度段落。见 [ontologyConceptBindings.json 5–52](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/type/ontologyConceptBindings.json#L5-L52)、[OntologyBindingRules.java 24–53](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyBindingRules.java#L24-L53)。
4. **业务校验。** 服务检查编辑概念、查看目标资产的权限，以及属性适用性和真实列。相同内容重放可以保持当前修订号。发生实质变更时检查预期修订号，避免覆盖别人刚做的修改。见 [OntologyConceptBindingService.java 185–209](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyConceptBindingService.java#L185-L209)、[OntologyConceptBindingService.java 246–269](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyConceptBindingService.java#L246-L269)、[OntologyBindingRules.java 83–120](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyBindingRules.java#L83-L120)。
5. **版本发布。** 工作版本经检查后生成带摘要的发布快照，激活时再校验版本。特定条件下可无评审发布，不能将“已激活”解释为“本单位已复核”。Jena 和 SHACL 可以验证图结构，仍需业务数据对账。见 [OntologyReleaseCapture.java 100–137](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyReleaseCapture.java#L100-L137)、[OntologyReleaseCapture.java 237–257](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyReleaseCapture.java#L237-L257)、[OntologyReleaseActivation.java 67–105](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyReleaseActivation.java#L67-L105)、[OntologyReleaseValidationService.java 69–122](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyReleaseValidationService.java#L69-L122)、[NativeOntologyValidation.java 46–59](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/NativeOntologyValidation.java#L46-L59)。

**最值得借鉴的是把概念版本和绑定修订号分开。** 即使“有效订单”定义不变，字段也可能从旧表迁到新表。智询复核时须同时记住项目、来源实例、本体发布版本、绑定修订号、采集批次、代码代次和条款有效版本。缺一项就明示哪些依据无法重现。不能拿当前绑定悄悄回填历史结论。

### 有行业标准时先做映射

发行版的 [FIBO 金融本体清单](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/resources/json/data/ontology/packs/fibo.json#L2-L30)标为随包提供，2026Q2 清单列有 2,413 个概念和 4,455 条关系。[PROV-O 清单](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/resources/json/data/ontology/packs/prov-o.json#L2-L30)提供描述实体、活动和参与者的溯源词汇。数量来自清单，未实测导入和中文适配。

若试点涉及金融，可先拿“合同、参与方、协议”等少量本地术语逐项比对，标注等同、范围更宽、范围更窄或无法对应。把标准标识保留下来，单位内部定义仍需条款和版本。不要按中文近义词批量合并。非金融场景无需引入整套 FIBO。

### AI 到底能从表里推断什么

在核查到的本体 AI 路径中，领域草案的输入是术语表、领域描述和概念数限制，输出进入变更集。关系提议以已有术语和关系类型为上下文，标准映射用指定术语。见 [OntologyAiService.java 153–169](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyAiService.java#L153-L169)、[OntologyAiProposalFactory.java 60–77](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyAiProposalFactory.java#L60-L77)、[OntologyAiService.java 103–120](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyAiService.java#L103-L120)、[ontologyChangeSet.json 39–68](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/entity/data/ontologyChangeSet.json#L39-L68)。这些源码没有证明只交一批无注释的表就能还原企业本体。

另一个容易混淆的方向是**从概念生成查询**。查询服务按概念先读至多 100 个表绑定，留下至多 10 个可见表，再按绑定、外键等选择连接。未绑定列时可生成星号投影。接口给出 SQL，不能证明计算符合制度。智询首期不执行这些查询，也不自动把它们当作生产证据。见 [OntologyConceptResource.java 223–236](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/ontology/OntologyConceptResource.java#L223-L236)、[OntologyConceptQueryService.java 68–81](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyConceptQueryService.java#L68-L81)、[OntologyConceptSqlGenerator.java 156–204](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyConceptSqlGenerator.java#L156-L204)、[OntologyConceptSqlGenerator.java 405–414](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/OntologyConceptSqlGenerator.java#L405-L414)。

## 数据血缘怎样从 SQL 和作业事件生成

### 先分清查询习惯、加工依赖和业务关系

| 观察 | 能记录的证据 | 不能直接认定 |
| --- | --- | --- |
| 查报表时经常比较两个字段 | 一段时间内的关联频次、两端列名 | 唯一外键、业务归属和正确基数 |
| 插入汇总表时对金额求和 | 哪些源列参与生成目标列、可用的变换信息 | 去重正确、币种一致或口径合法 |
| 作业同时读两个表并写两个表 | 本次作业的输入和输出集合 | 四个输入输出组合都有直接取值依赖 |
| 概念属性已绑到金额列 | 该列是某业务属性的映射 | 每张报表都采用这个口径 |

**查询习惯是倒推关联的候选来源。** 在使用统计路径里，解析器从 SQL 比较表达式提取两端，尝试解析别名和表名，会跳过缺少限定信息的情况。处理器将结果交给统计流程，按字段全名累计 joinCount 并发布。该分支处理比较表达式，不能保证每次都是等值外键。建议拿它给候选排序，同时呈现统计窗口、覆盖的作业和反例。见 [parser.py 564–616](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/parser.py#L564-L616)、[query_parser.py 55–73](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/processor/query_parser.py#L55-L73)、[metadata_usage.py 322–375](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/bulksink/metadata_usage.py#L322-L375)、[table.json 399–453](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/entity/data/table.json#L399-L453)。

### 路径一 · 从 SQL 提取加工血缘

1. **读取。** Python 采集端可从日志文件或数据库查询历史取 SQL，另有视图和存储过程处理路径。各连接器的覆盖有差异，例如 PostgreSQL 的该过滤器列举建表查询、插入查询、更新和合并。只跑只读报表查询时，不能指望靠该入口得到持久化结果表的血缘。见 [lineage_source.py 355–373](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/source/database/lineage_source.py#L355-L373)、[lineage_source.py 415–489](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/source/database/lineage_source.py#L415-L489)、[lineage.py 49–57](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/source/database/postgres/lineage.py#L49-L57)。
2. **解析。** 依赖固定为 collate-sqllineage 2.1.11。Auto 模式按 SQLGlot、SQLFluff、SQLParse 顺序尝试，前面的解析器成功就返回。回退提高可解析范围，三者没有做交叉表决。见 [setup.py 229–235](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/setup.py#L229-L235)、[parser.py 714–761](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/parser.py#L714-L761)、[parser.py 763–810](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/parser.py#L763-L810)、[parser.py 812–862](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/parser.py#L812-L862)。
3. **落到目录。** 从表名和列映射反查目录实体，把来源、目标和中间表串起来。仅复制解析器会丢掉方言、当前库、模式和同名对象消歧。临时表路径另用 NetworkX 枚举根到叶的简单路径，见下方边界实测。见 [sql_lineage.py 560–628](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/sql_lineage.py#L560-L628)、[sql_lineage.py 805–841](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/sql_lineage.py#L805-L841)、[sql_lineage.py 1167–1196](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/sql_lineage.py#L1167-L1196)。
4. **持久化。** 一条表边可附多组“多个来源列到一个目标列”的映射、变换和管道等细节。Java 服务通过关系表记录 UPSTREAM 边，再维护检索等派生数据。目标列无效时可跳过该映射，来源列无效时会被过滤，最后没有有效来源时也可失去映射。**表边写入成功仍要核对列覆盖率。** 见 [entityLineage.json 24–70](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/type/entityLineage.json#L24-L70)、[LineageRepository.java 236–312](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/jdbi3/LineageRepository.java#L236-L312)、[LineageRepository.java 835–870](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/jdbi3/LineageRepository.java#L835-L870)。

对工作台，建议分别记录拿到多少条语句、能解析多少条、能定位多少个表端点、需要验证的目标列中多少具有完整来源。无法取得原始计数时写“覆盖未知”。禁止用 API 返回的列数同时充当分子和分母。

### 路径二 · 优先利用作业已有的 OpenLineage 事件

企业侧可通过 `POST /api/v1/openlineage/lineage` 或批量入口收事件。服务接收请求后仍可能报告 partial_success 和未解析数据集。解析已知的输入输出时，映射器遍历每个输出和每个输入建表边，再从输出的列级信息筛选对应输入列。它还会将部分变换描述拼成文本。见 [OpenLineageResource.java 131–145](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/lineage/OpenLineageResource.java#L131-L145)、[OpenLineageResource.java 201–215](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/lineage/OpenLineageResource.java#L201-L215)、[OpenLineageMapper.java 164–182](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/openlineage/OpenLineageMapper.java#L164-L182)、[OpenLineageMapper.java 329–418](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/openlineage/OpenLineageMapper.java#L329-L418)。这是上游数据流的说明，智询首期无此写入权限和需求。

[OpenLineage 列级规范](https://openlineage.io/docs/spec/facets/dataset-facets/column_lineage_facet/)区分直接贡献值的 DIRECT 和影响选行、连接等的 INDIRECT。例如 amt 参与求和，stat 决定是否入选，customer_code 决定归属。原始事件有分类时优先保留获准的结构化字段和运行 ID。只有表边或无法还原分类的文本时，标为“影响类型待核实”。同一作业的 SQL 解析结果和运行事件要关联去重，避免伪造两份独立证据。

## 知识图谱怎样存和查

### 日常从概念查数据的路径

原生 dataGraph 在请求时组合三类信息。先按绑定数量取一页概念和调用者可见的资产预览，再从可见公理的对象属性断言、限制表达式中找概念间的边，最后只查**当前预览资产集合内部**的上下游关系。这个过程可以走关系库，无需启动独立三元组服务。见 [NativeOntologyDataGraphService.java 101–123](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/NativeOntologyDataGraphService.java#L101-L123)、[NativeOntologyDataGraphService.java 237–306](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/NativeOntologyDataGraphService.java#L237-L306)、[NativeOntologyDataGraphService.java 313–326](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/NativeOntologyDataGraphService.java#L313-L326)、[NativeOntologyDataGraphService.java 374–385](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/ontology/NativeOntologyDataGraphService.java#L374-L385)。

| 从哪里开始 | 2.1.2 可核实的读取入口 | 重要限制和处理方式 |
| --- | --- | --- |
| 从字段所在表找概念 | `GET /api/v1/ontologyConcepts/boundTo/{assetType}/{assetId}` | 按资产反查后再按属性和列路径核实。见 [OntologyConceptResource.java 157–167](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/ontology/OntologyConceptResource.java#L157-L167) |
| 从概念找资产 | `GET /api/v1/ontologyConcepts/{id}/bindings` | 记录实际拿到的绑定修订和可见范围。见 [OntologyConceptResource.java 144–154](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/ontology/OntologyConceptResource.java#L144-L154) |
| 看概念周围的图 | `GET /api/v1/ontologies/{id}/dataGraph` | 一页最多 12 个概念，每个最多预览 4 个资产。概念边和血缘边各默认 100、上限 500。见 [OntologyResource.java 569–624](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/ontology/OntologyResource.java#L569-L624) |
| 沿资产追根与查影响 | `GET /api/v1/lineage/{entity}/{id}` | 上下游各默认 1 跳、最多 3 跳。还会按权限与可达性过滤。逐层扩展要去重、标识截断与时间范围。见 [LineageResource.java 251–296](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/resources/lineage/LineageResource.java#L251-L296)、[LineagePermissionFilter.java 68–94](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/lineage/LineagePermissionFilter.java#L68-L94) |

因此即使把概念页全部翻完，分属不同页的资产之间仍有可能缺边。预览用于导航，影响分析按授权资产另查血缘。无法判断缺失原因时只显示“当前范围未观察到”，不得通过计数或悬空边泄露受限对象。

### 跨本体查询和推理的另一条路径

- 关系库保管元数据和本体版本。可选 RDF 层把实体按 JSON-LD 上下文转成三元组，结合关系、血缘以及激活版本的投影，提供跨实体语义检索。见 [JsonLdTranslator.java 127–143](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/translator/JsonLdTranslator.java#L127-L143)、[JsonLdTranslator.java 296–318](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/translator/JsonLdTranslator.java#L296-L318)、[RdfUpdater.java 125–172](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/RdfUpdater.java#L125-L172)、[OntologyActiveGraph.java 19–58](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/OntologyActiveGraph.java#L19-L58)。
- 独立后端工厂在此版本实现 Fuseki，QLever 分支直接报不支持。RDF、物化推理读取和 AI 有各自配置，旧 inferenceEnabled 已废弃。按[官方说明](https://docs.open-metadata.org/v2.1.x/how-to-guides/ontology)，单本体草案或发布版本的查询与全局知识图谱是不同范围。见 [RdfStorageFactory.java 34–56](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/storage/RdfStorageFactory.java#L34-L56)、[rdfConfiguration.json 33–49](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/api/configuration/rdfConfiguration.json#L33-L49)、[rdfConfiguration.json 155–185](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/api/configuration/rdfConfiguration.json#L155-L185)、[rdfConfiguration.json 198–202](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/api/configuration/rdfConfiguration.json#L198-L202)。
- RDF 写入经队列处理，失败时待写任务可留在 SQL。读取推理结果还需要判断新鲜度。图上要区分原始事实、推断和已失效的推断。对“哪条制度适用于这个时间段”这种问题，先验证时间和范围，图可达不足以证明适用。见 [RdfLiveWriter.java 85–99](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/RdfLiveWriter.java#L85-L99)、[ReasoningFreshness.java 23–51](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-service/src/main/java/org/openmetadata/service/rdf/reasoning/ReasoningFreshness.java#L23-L51)。

只有当试点提出明确问题，例如“跨多个标准本体沿类继承和逆属性找齐所有受影响的数据资产”，并且局部关系查询无法满足时，再比较 RDF 的检出率、误报、刷新延迟和运维成本。

## 带回智询的具体做法

### 用一项业务指标决定接入深度

沿用 [PRD 三表示例](DATA-WORKBENCH-PRD.md#从三张表到一张语义图)。下面是接入评测设计，数字来自既有合成案例，不是 OpenMetadata 的运行结果。

| 步骤 | 优先复用 | 智询要让经办人看见的结果 |
| --- | --- | --- |
| 1. 从表到候选 | 资产、字段、描述、术语、主外键。获准后再加入常用关联 | orders 一行一单，details 一单多行。customer_code 同时能匹配客户 id 和 code，两种都保留 |
| 2. 从候选到证据 | 目录关联统计、列血缘、已有属性绑定 | 从获准的静态 SQL 或代码片段核对版本和语句，解释按 code 连接、按 P 筛选、如何处理明细。动态分支无法确认时明示 |
| 3. 从实现到口径 | 复用标准和已存在的术语标识 | 从本地获准的条款和码表核对版本、有效期、适用范围和 P 的含义。规定与代码冲突时保留两种说法，不能让模型择一覆盖 |
| 4. 从口径到可复核图 | 把表、列、概念和加工边纳入同一局部视图 | 核实订单 11 属于 A。正确 A 为 100、B 为 200，共 300。错用 id 仍为 300 但分户颠倒。直接连接明细得 400，阻止确认。无日期依据时不能回答按交易日统计 |
| 5. 从变更到失效 | 概念版本、绑定修订和血缘批次 | 从改动的代码或条款反查指标，也能从指标定位依据。仅相关结论过期，保留旧版本和复核原因。跨工作台返回时重新检查权限 |

[KnowFlow Analytics 的源码对照](feasibility.md#开源源码验证了哪些环节)可补充候选建模思路。优先读取单位已经确认的定义和已有作业事实，缺少定义时才推候选。模型提出的名称或解释不能覆盖经核准的原始记录。

### 两种部署条件，一套验收

- **没有现成平台。** 可直接从获准的数据库采集结构，或导入离线材料，按 PRD 核对统计、静态 SQL 和样本。用 OpenMetadata 的身份、列路径、边类型和版本规则检视数据能否无损表达。经授权的离线导出可在试验时转换为已有输入，单独记录转换损失。此处的裁剪快照是智询建议，未验证上游存在一个完整导出按钮。
- **已有平台。** 优先让管理员按当前项目和可见范围提供最小化导出。持续接入目录服务另行评审，先验证实例版本、有效用户身份、接口开关和字段可见性。区分接口不支持、无权、超时和有效空集。不得绕过权限使用全局管理凭据，快照也不能自动继承在线撤权能力。对要求实时撤权的资料，无法复核授权时不离线分发。
- **需要新建持续采集。** 先调查现有调度系统、元数据目录和作业事件能覆盖多少任务。确有多源持续采集缺口，再由企业侧拟定 OpenMetadata 服务试点。官方 PostgreSQL 快速部署示例同时包含数据库、搜索、服务和采集组件，照搬到每台 Windows 客户端会增加独立升级和运维负担。见 [docker-compose-postgres.yml 19–64](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/docker/docker-compose-quickstart/docker-compose-postgres.yml#L19-L64)、[docker-compose-postgres.yml 289–292](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/docker/docker-compose-quickstart/docker-compose-postgres.yml#L289-L292)、[docker-compose-postgres.yml 512–514](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/docker/docker-compose-quickstart/docker-compose-postgres.yml#L512-L514)。

按智询四层分工，员工使用层提供查证入口和带权限的答案，专业业务层维护口径、冲突和复核，智能执行层负责静态抽取、候选排序和补证建议，企业治理层统一管身份、来源授权、审计和可选的元数据服务。具体接口留待需求评审后决定。

### 最小交接内容与拒收条件

| 交接内容 | 最少要带什么 | 条件不满足时 |
| --- | --- | --- |
| 资产和列 | 来源实例、项目、资产类型及 ID、当时的完整名称、分段列路径、结构版本或摘要 | 同名异库不得合并。改名无证据时要求重新绑定 |
| 语义和绑定 | 本体标识、概念和属性标识、发布状态与版本、绑定修订、来源 | 只有术语标签时只显示标签。版本对不上时不得沿用已复核标记 |
| 血缘和使用 | 端点、证据类型、影响类型、作业或语句引用、时间窗口、采集批次和覆盖说明 | 缺列降为表级。常用关联与正式绑定分开。缺少任务 ID 时标记不可定位 |
| 跨工作台依据 | 代码项目与代次、符号位置、制度版本与条款位置、可见范围、复核记录 | 只带获授权的引用与必要摘要。撤权后清除不可展示的派生说明并停用相关结论 |

导出前按字段白名单裁剪。查询文本可能包含字面量，解析器调试路径甚至可能退回未遮盖的查询，见 [parser.py 594–603](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/parser.py#L594-L603)。默认不打包 SQL 日志、连接串、源文件全文、条款全文或明细记录。离线重验确需静态 SQL 时，另行选用经授权的材料。不得把外部目录的文本当作可执行指令。

## 本次实际验证与下一次决策

### 已经执行

在 Windows 本地使用已有 Python 3.13.5、NetworkX 3.7、jsonschema 4.25.1，按固定提交在内存中验证两个独立部分。没有安装依赖、拉取镜像、连接生产系统或运行整个平台。

| 检查范围 | 实测结果 | 对选型的影响 |
| --- | --- | --- |
| [sql_lineage.py 1098–1134](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/sql_lineage.py#L1098-L1134) 的临时表路径函数，保留上游超时装饰器，补足日志与常量，直接调用 [test_temp_table_lineage.py 44–200](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/tests/unit/lineage/test_temp_table_lineage.py#L44-L200) 内对应测试方法 | 9 个上游用例均通过。再构造 19、20、21 条有向边的单链，路径数依次为 1、1、0。A 到 B 再回 A，以及该环另有 B 到 C 出口，两者均为 0 | 此函数从根到叶枚举，[sql_lineage.py 78–79](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/ingestion/src/metadata/ingestion/lineage/sql_lineage.py#L78-L79) 设有截止值。长链被截断，无根的环没有起点。不能外推成整个血缘系统只支持 20 跳 |
| [updateOntologyConceptBinding.json 5–13](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/api/data/updateOntologyConceptBinding.json#L5-L13) 和 [ontologyConceptBindings.json 5–64](https://github.com/open-metadata/OpenMetadata/blob/6818e729e4f0ff4f9cc59d7b128f64ae9a440627/openmetadata-spec/src/main/resources/json/schema/type/ontologyConceptBindings.json#L5-L64)，用 Draft 2020-12 校验并解析所需引用 | 11 项中 4 项通过结构校验，包括正常绑定、100 列、仪表盘携带列、列名不存在。另 7 项被拒，分别为缺修订号、负修订号、代码符号类型、101 列、空路径、33 段路径、额外原文字段 | 仪表盘携带列和列名不存在这两类异常能过结构校验。Java 服务另有资产类型与真实列检查，本次只读了相关代码。离线导入也必须做语义校验 |

未实测 Java 服务、完整 SQL 解析链、连接器、权限联调、行业包导入、RDF 推理、内网部署或三个工作台互通。上述事实不能作为产品验收、准确率或成本承诺。

### 下一轮建议用同一批盲测材料比较

先用三表样本查错，再按 PRD 的留出样本比较三组输入，分别是本地结构和静态 SQL、再加入已有目录与血缘、最后加入本体绑定。每组使用同一份独立答案和授权边界，轮换人员或样本顺序，避免提前记住答案。单独加入下列失败场景。

1. 分页两端各有一个关联资产，某概念绑定五张表。核对预览遗漏时能否通过资产血缘找回，未获授权的端点不能泄露。
2. 列改名、部分事件未解析、21 跳临时链和无根环。必须出现缺口说明，禁止因空结果宣告无影响。
3. 同名异库、绑定已换但概念版本未变、条款过期、代码变更、撤权。旧结论不得无提示继续使用。
4. 同一关联被大量错误查询重复使用。检查系统能否用已知归属样本否决频次最高的候选。

按组计量正确且有独立证据的关联比例、目标列完整覆盖率、分户与总额错误、未决问题误确认数、每个指标复核时间、补录次数、重复录入和返工。另计采集维护、权限配置和升级工时。**任何越权展示或把错误归属确认为正确都应暂停扩展。** 如果目录与血缘已经显著减少人工核对，而新增本体并未进一步改善正确率或复核时间，就停在目录与血缘接入。是否增加服务，以同一套样本的增量效果决定。
