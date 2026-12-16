# 会话制图工具

## 查组件和真实字段

`visual_workbench_catalog` 可按需要分步调用。用 `view: "summary"` 查询业务目标，多个目标在 `query` 中按分号分开。返回组件和变体 ID、业务用途及必需角色。候选接近时用 `view: "compare"` 读取适用条件、限制和备选。确定方案后用 `view: "configuration"` 查已选项的可绑定字段、默认属性、尺寸、事件和已核验的样例差异。后两种用同一个 `selection` 数组批量传入精确的 `componentId` 和可选的 `variant`。找不到的项出现在 `unavailable`。已知且兼容的配置可直接提交。字段映射使用实际列名，多列角色按注册目录声明绑定。

`visual_workbench` 支持 `chart`、`group`、`draft`、`employee`、`template` 和画布内的 `edit`。数据可以来自当前会话附件 `source.attachmentId`、指定工作表 `source.sheet`、同一会话的成果及版本，或当前绑定项目已保存的 `source.projectSourceId`。行数组 `source.rows` 仅用于会话已提供的实际记录，并以 `source.inputName` 记录来源。

## 数据准备和试算

- 导入后先核对表头、时间、单位、缺失值、主键和粒度。区分事件明细与按天或阶段已汇总数据。
- 每张图声明 `componentId` 和对应的 `mapping`。共用数据时保持实际字段名及口径一致。必要时用 `dateBucket` 建立日、月、季、年，随后通过 `aggregate` 汇总。按人或订单去重使用 `countDistinct`，行数用 `count`。
- 柱状图和趋势图区分求和与均值。比率先确定分子与分母，再按需要的时间或分类粒度计算。无法得出有效分母时注明缺失。
- 用 `links` 指定来源组件序号、目标序号、注册事件和接收字段。交叉表点选单元格使用 `category` 和 `series` 两个事件字段，分别连接到明细的两个列。
- 主页只调用 `draft`。用 `themeMode`、`layout` 和 `charts` 指定风格、布局与组件；已选择模板时沿用模板布局。数据图显示占位，绑定数据在画布完成。

## 画布审阅

画布上下文带有工作副本序号时，用 `kind=edit`、`artifactId`、`revisionId`、`pageId` 和 `actions` 提交同一轮要求。每项给出 `type`、当前页面的 `id` 和相应参数。排序、方向、颜色、标题和尺寸可以直接调整并撤销。换型、增删、绑定、联动和排列在原画布确认。复合修改按最高风险处理。只用当前数据集，不提交原始记录。具体字段见[画布编辑](../../visual-workbench-canvas/SKILL.md)。

兼容调用可以用 `edits` 替代 `actions`。每项用 `blockId` 指定卡片，可提供 `title`、`props`、`style`、`x`、`y`、`width`、`height`，或提供已有的 `sourceId`、`mapping`、`transforms`。位置和尺寸使用画布像素。缺少工作副本序号时，用该格式生成带基准版本的候选，在结果卡打开审阅。只有用户保存后才建立正式版本。

生成工具返回 `sessionId`、`artifactId`、`revisionId`、`title`。在回复中报告实际使用的数据、计算口径和下一步操作。对验证失败说明具体字段、组件或版本。
