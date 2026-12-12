# 智询数图草稿生成与续改实施计划

> 执行时使用 superpowers:executing-plans 逐项落地。每个复选框对应可核对的工作。产品说明见[草稿交互](../../DRAFT-DESIGN.md)、[开源引入方案](../../DRAFT-ADOPTION.md)、[选型与组合](../../DRAFT-SELECTION.md)和[草稿专项](../../PRODUCT-BACKLOG.md#41-业务草稿专项)。

**目标**　用户不提供文件，能用一句话直接生成草稿，或从一个区域开始逐步完善。每张图有业务依据，每次修改都能核对影响范围，重开后继续同一份作品。

**架构**　智询原生会话负责表达与确认，模型提出业务区域、问题与示意约束，程序完成计算、组件适配、布局和版本提交。用一份设计计划串联整个流程，每一阶段都沿用同一作品。保留 Node.js、TypeScript、React、ECharts 和 JSON 版本存储。

**范围**　仅做草稿。模板、手选组件和历史草稿都是入口。真实数据连接、SQL、发布、导出和组件库改版留在本期之外。每项开源机制的固定源码链接见[逐项引入](../../DRAFT-ADOPTION.md#逐项引入)。读相关实现后直接做数图场景，不再安排现状评估或竞品排名。

## 三次产品演示

| 演示 | 用户可以现场做什么 | 对应任务 |
| --- | --- | --- |
| 1　说清楚就画 | 明确的单图直接生成。模糊主题出现可点选的问题。选择逐步做时，先看到已确定的国内目的地，部门人均口径待选 | 1、2 |
| 2　同一份记录做完整页 | 点选分母后生成部门排名，地图和排名都能回查到同一批示意记录。换成陌生业务，仍能生成合理组合 | 3、4 |
| 3　改一处，其他不动 | 切换分母后排名反转，地图不变。只评审不保存。重开仍是刚才的版本。另用未见需求验收 | 5、6 |

## 贯穿演示的业务样例

> 做本季度出差分析。先看国内各省出差人次，再比较各部门人均出差次数。我们一步一步来。

[固定示意样本](2026-12-12-travel-example.json)有 12 名员工和 14 条虚构出差记录。以 2026 年 12 月 12 日为样例时钟，每个出差编号只出现一次，每次只去一个省。测试只将名册和明细交给计算程序，预期值仅用于断言。端到端陌生题不能向模型透露标准答案。

| 口径 | 甲部 | 乙部 | 预期第一名 |
| --- | ---: | ---: | --- |
| 部门全员 | 6 ÷ 8 = 0.75 次 | 8 ÷ 4 = 2 次 | 乙部 |
| 实际出差员工 | 6 ÷ 2 = 3 次 | 8 ÷ 4 = 2 次 | 甲部 |

地图始终为江苏 6、浙江 5、四川 3。选全员必须计入零出差员工。两次结果均以部门人数为分母，不能按明细行数计人。另将原方案的 44 人次作为容量边界，超过单表示意行上限时不得静默截断或编造合计。

## 全局约束与重点检查

- 路径均相对 `plugin-project/zx-visual-workbench`。Node.js ≥24.9.0。优先使用现有依赖、缓存和虚构样本。默认验证不请求付费模型。真实模型验证另记调用数、token 和计时。
- 开工先固定验收场景分类与评分规则，开发只使用公开样例。独立题在任务 6 运行前冻结。首次运行测试前在插件目录执行 `npm run build`，按任务 6 设置浏览器路径。组件目录或打包资源变动后重新构建。
- 保留用户原话、明确限制、手选组件与最新纠正。一个会话内可切换直出、引导、部分生成和按推荐补齐。只优化提示词、只讨论、等待用户确认或只评审时不写作品版本。
- 设计与页面实现遵守项目 huashu-design 和 unslop 规则，沿用原生会话。区域状态变化、预览与保存回执一致后才能显示完成。
- 重点检查五个风险。任务 1 防止否定被当成生成。任务 2 防止过期答案回写。任务 3 防止零出差员工遗漏。任务 4 防止目标争抢候选名额。任务 5 防止同名卡误改。任务 6 使用新业务复验。
- 每项先加失败用例，运行对应命令确认失败与预期一致，再实现并复跑。保留每项验收证据，按任务单独提交自己的变更。重大里程碑按项目规则备份，避开并行工作。原始输出留在仓库的 `dist/draft-selection`，不放在会被构建清空的插件输出目录。

## 任务 1　先完成一条从对话到单图的路径

**借鉴**　Quanthea 的提问、规划、执行和修改分工。DataRoom 的澄清清单由系统内部使用，用户只回答会改变结果的问题。

**落点**　修改 `skills/visual-workbench-draft/SKILL.md`、`src/host/gallery-draft-intent.ts` 和 `src/host/project-conversation-native.ts`。测试落在 `tests/project-conversation.test.mjs`、`tests/draft-refinement.test.mjs`。

- [ ] 固定四条输入。“只用一张图比较本季度部门出差人次”生成一张图。“做个出差看板”先给业务方向。“先别画，只讨论”零写入。“剩下按推荐补齐”保留已确认条件。
- [ ] 运行 `node --test tests/project-conversation.test.mjs tests/draft-refinement.test.mjs`。用“不要按人数，改按人次”验证最新纠正覆盖旧要求。用“只优化这段话”验证不触发制图。
- [ ] 让 `evaluateDraftTurn` 的结果明确本轮允许提问、生成、续改还是只读。仅需明确单图时直接走现有草稿工具。明确要求先选时只开放提问。相同分歧没有新信息时提供“先做已明确部分”或“稍后再做”，不能因达到轮数而自行确定分母。
- [ ] 复跑并展示四条输入的会话回答与写入次数。提交本项会话分流和测试。

## 任务 2　同一次会话里先完成一区

**借鉴**　Quanthea 的计划卡、回答状态与变更清单。复杂需求展开大纲，单图省去审批。

**落点**　新增 `src/shared/draftRegions.ts` 和 `src/client/app/DraftOutline.tsx`。修改 `src/shared/types.ts`、`src/host/gallery-workspace.ts`、`src/host/workbench-tool-schema.ts`、`src/client/app/WorkbenchGallery.tsx` 和 `src/client/app/GalleryWorkPreview.tsx`。测试落在 `tests/gallery-workspace.test.mjs`、`tests/gallery-browser.test.mjs`。

- [ ] 用贯穿样例写测试。先显示两个业务区域，只有地图有内容。部门区域提示选择分母。待定区不得产生空组件，模板和手选入口保留原有明确约束。
- [ ] 运行 `node --test tests/gallery-workspace.test.mjs tests/gallery-browser.test.mjs`，浏览器环境设置见任务 6。确认切页后旧答案无法修改新页。
- [ ] 为页面上下文增加可选的区域清单，每区有稳定标识、原话、必答项、建议、待定问题、依赖和卡片标识。已保存区域随版本保存。纯讨论计划保留在会话。旧稿没有区域信息时仍能打开，阅读不触发迁移写入。
- [ ] 点选大纲定位预览和原生会话。回答关联发问时的作品、版本、页、区域与问题标识。跳过不采用默认分母。支持先做一区、切换区域和结束引导。
- [ ] 复跑并完成演示 1。记录首张地图、待答状态、跳过和历史版本保护，提交本项。

## 任务 3　按同源记录生成可信的业务示例

**借鉴**　取 DataRoom 静态示例和 Quanthea 先确定记录粒度的思路。生成示意记录、分母校验和跨图复算由智询负责。

**落点**　新增 `src/host/draft-facts.ts`，修改 `src/host/workbench-tool-schema.ts`、`src/host/draft-aggregation.ts`、`src/host/draft-consistency.ts`、`src/shared/draftExamples.ts`。测试落在 `tests/draft-composition.test.mjs` 与 `tests/selection-checks.mjs`。

- [ ] 从固定样本读取员工与出差编号。测试两种排名、各省人数与人次的区别、重复编号、缺分母、同一人多次出差和超过 36 行。另用炉号样例验证主图复算及批号存在性。
- [ ] 运行 `node --test tests/draft-composition.test.mjs` 和 `node tests/draft-matrix.mjs --selection`。分别检查总数与各组，缺批号不能算完整交付。
- [ ] 模型提出业务粒度、取值范围和要演示的现象，程序按可重现的规则产出记录。每个业务范围共用同一份记录，卡片引用数据集与公式。分母为零时显示无法计算。超限时使用可验证的紧凑汇总或提示缩小范围，要求逐笔明细时禁止以汇总冒充明细。
- [ ] 重开并复算，在两种统计口径之间切换时保留样本。复跑并提交记录生成和校验。

## 任务 4　给每个业务问题安排合适的表达

**借鉴**　AVA 的图型条件，DataRoom 的组件摘要与按需取配置，MEDLEY 的互补视图，Mokkup 的主次层级。

**落点**　修改 `src/shared/draftBusinessCandidates.ts`、`src/shared/draftComponentGuidance.ts`、`src/host/session-tools.ts`、`src/host/session-workbench.ts`、`src/host/draft-layout.ts` 和 `src/client/app/draftPreviewLayout.ts`。测试落在 `tests/selection-local.mjs`、`tests/draft-composition.test.mjs`、`tests/echarts-library-browser.test.mjs`。

- [ ] 先测“各省放映地图和月度走势”及倒序，确保前两个推荐能覆盖地图与趋势。补测同名不同维度、单图限制、用户指定图、独立分母拼饼、无分组散点和带分支流程。
- [ ] 运行任务 3 的两条命令和 `node --test tests/echarts-library-browser.test.mjs`。区分候选缺失、组合错误、空图和显示裁切。
- [ ] 每个必答问题独立取候选，先保留用户指定项，再合并近似变体。用实际字段、单位、方向、最小尺寸筛选，批量取配置。极简、推荐和完整只影响可选内容。检查整页时逐条回看原话，避免计划漏项后自检仍通过。
- [ ] 预览验证实际图形、文字和图例。布局不足先换行。局部失败只修相关配置，不重编示例。在出差和陌生业务中完成演示 2，复跑并提交。

## 任务 5　局部续改、评审与安全保存

**借鉴**　Quanthea 的目标定位、版本差异和 json-render 的字段编辑、结构调整及结构校验。

**落点**　修改 `src/host/session-workbench.ts`、`src/host/gallery-workspace.ts`、`src/host/session-artifacts.ts`、`src/client/app/GalleryWorkPreview.tsx`。测试落在 `tests/session-host.test.mjs`、`tests/gallery-workspace.test.mjs`。

- [ ] 测试“改为只算实际出差的人”“只改标题”“检查一下”。比较修改前后记录、地图值、样式、卡片标识、其他页和保存次数。加入同名卡、并发修改、取消、写入失败与重试。
- [ ] 运行 `node --test tests/session-host.test.mjs tests/gallery-workspace.test.mjs`，确认错误不会覆盖最后一份可用草稿。
- [ ] 小改按对象与字段提交。口径变化只重算依赖项。跨区影响超出用户指定范围时先展示清单。同名且无法定位时给可选项。只评审不写版本，采纳后一次提交。预览和保存使用同一批改动，以保存回执确认完成。
- [ ] 重开后验证甲乙排名按预期反转，地图未变。复跑并提交续改与失败恢复。

## 任务 6　用陌生业务决定能否交付

**落点**　扩展 `tests/draft-three-turn.mjs` 与 `tests/gallery-acceptance.mjs`。验收记录写入 `docs/TEST-REPORT.md`。题目冻结在执行前，答案与模型输入分离。

- [ ] 准备 40 道明确新建题、10 道模糊或暂缓题、10 道局部修改题。新建题在单图、多目标、关系与空间、口径与示例四类各占 10 道。出差、炉号及其改写只算开发回归。
- [ ] 在插件目录使用本机 Chrome 实测。PowerShell 命令如下，浏览器用例被跳过时不能记作已验收。

```powershell
$env:ZX_EDITOR_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run build
node tests/draft-matrix.mjs --selection
node --test tests/gallery-browser.test.mjs tests/echarts-library-browser.test.mjs
```

- [ ] 在运行的智询客户端核对 1200、748、620 像素窗口和深浅主题。查看首个业务反馈、首图实际显示、保存后可续改三个时间。首次反馈 3 秒、普通稿 15 秒、复杂稿 30 秒为设计目标，另列点选等待和第 95 百分位耗时。
- [ ] 独立记录首轮和三轮内可用率。建议首轮至少 32/40，三轮内至少 36/40，局部续改至少 9/10。误写、错分母、示意冒充事实、误改无关区域、保存失败却报完成，任一发生都阻止放行。未运行的真实模型或客户端项目明确标为待验。
- [ ] 完成演示 3。附每项证据、受影响文件、提交号和备份位置，交付可继续编辑的草稿。
