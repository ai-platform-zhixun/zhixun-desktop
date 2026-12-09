# 会话制图工具

## 按用途选择组件

`visual_workbench_catalog` 支持可选的 `query`、`kind` 和 `limit`。组件记录的 `fields` 和 `events` 描述必填角色和联动事件，`suggestedMapping` 给出示例列名。字段映射使用实际来源中的列名。

## 生成和修改

`visual_workbench` 的 `kind` 选择 `chart`、`group` 或 `employee`。数据来源可使用当前会话的 `source.attachmentId`，Excel 可附 `source.sheet`。修改可复用 `source.artifactId` 对应的会话成果数据，可进一步指定版本和数据源。小型结构化数据可用 `source.rows`，并用 `source.inputName` 标明来源。

单图只绑定一个组件。图表组中每个条目带 `componentId`、可选标题及 `mapping`。用相同的实际字段连接分类图和列表。员工画像用 `employeeFields` 将 `name`、`empId`、`title`、`dept` 等角色映射到真实表头，姓名为必填。

调用成功后记录返回的 `sessionId`、`artifactId`、`revisionId` 和 `title`。进一步修改前，以原会话里用户指定的成果版本对齐编辑起点。成果中保存真实字段的计算口径及来源，供画布展示和下钻。
