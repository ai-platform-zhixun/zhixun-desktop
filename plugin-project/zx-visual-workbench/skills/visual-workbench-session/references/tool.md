# 会话制图工具

## 查组件和真实字段

`visual_workbench_catalog` 接受可选的 `query`、`kind`、`limit`。查回 `id`、`fields`、`suggestedMapping`、`propsSchema`、`styleSchema` 和 `events`。字段映射中的值使用实际列名。多列角色使用注册目录声明的多字段能力。

`visual_workbench` 支持 `chart`、`group`、`draft`、`employee`、`template` 和画布内的 `edit`。数据可以来自当前会话附件 `source.attachmentId`、指定工作表 `source.sheet`、同一会话的成果及版本，或当前绑定项目已保存的 `source.projectSourceId`。行数组 `source.rows` 仅用于会话已提供的实际记录，并以 `source.inputName` 记录来源。

## 数据准备和试算

- 导入后先核对表头、时间、单位、缺失值、主键和粒度。区分事件明细与按天或阶段已汇总数据。
- 每张图声明 `componentId` 和对应的 `mapping`。共用数据时保持实际字段名及口径一致。必要时用 `dateBucket` 建立日、月、季、年，随后通过 `aggregate` 汇总。按人或订单去重使用 `countDistinct`，行数用 `count`。
- 柱状图和趋势图区分求和与均值。比率先确定分子与分母，再按需要的时间或分类粒度计算。无法得出有效分母时注明缺失。
- 用 `links` 指定来源组件序号、目标序号、注册事件和接收字段。交叉表点选单元格使用 `category` 和 `series` 两个事件字段，分别连接到明细的两个列。
- 主页只调用 `draft`。用 `themeMode`、`layout` 和 `charts` 指定风格、布局与组件；已选择模板时沿用模板布局。数据图显示占位，绑定数据在画布完成。

## 画布审阅

`edit` 需要 `artifactId`、`revisionId`、`pageId` 和 `edits`。每个条目用 `blockId` 指定当前页的卡片。可修改 `title`、`props`、`style`、`x`、`y`、`width`、`height`，或提供已保存的 `sourceId`、`mapping`、`transforms`。位置和尺寸使用工作区像素，保留未修改卡片。工具输出含基准版本。用户打开结果卡，在画布中应用并保存时才建立正式版本。对换图、增删组件和变更联动，说明影响后引导用户在画布完成。

生成工具返回 `sessionId`、`artifactId`、`revisionId`、`title`。在回复中报告实际使用的数据、计算口径和下一步操作。对验证失败说明具体字段、组件或版本。
