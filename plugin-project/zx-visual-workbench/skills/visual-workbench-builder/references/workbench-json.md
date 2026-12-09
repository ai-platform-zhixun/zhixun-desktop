# workbench.json 结构规范

工作台项目文档（`WorkbenchDoc`，定义见 `zx-visual-workbench/src/shared/types.ts`）：

```json
{
  "id": "wb-employee-profile",
  "name": "员工画像工作台",
  "description": "员工信息、关键历练、能力评价、成果绩效",
  "version": "1.0.0",
  "theme": { "mode": "dark", "accent": "#4c8dff", "density": "comfortable" },
  "pages": [
    {
      "id": "page-1",
      "name": "总览",
      "layout": "grid",
      "filters": [{ "id": "f1", "label": "部门", "field": "dept", "options": ["数据平台部"], "defaultValue": "" }],
      "blocks": [
        {
          "id": "b1",
          "componentId": "widget.employee-info",
          "title": "员工信息",
          "x": 0, "y": 0, "w": 6, "h": 8,
          "props": { "showMetrics": true },
          "style": { "accent": "#4c8dff" },
          "binding": {
            "sourceId": "ds-employee",
            "mapping": { "label": "name", "category": "title", "group": "dept" },
            "transforms": [{ "op": "limit", "count": 20 }]
          }
        }
      ]
    }
  ],
  "dataSources": [
    {
      "id": "ds-employee",
      "name": "员工模拟数据",
      "kind": "inline",
      "rows": [{ "name": "林晓", "title": "技术总监", "dept": "数据平台部" }],
      "classification": "internal"
    }
  ],
  "interactions": [
    {
      "id": "i1",
      "source": "b1",
      "event": "filter",
      "target": "b2",
      "enabled": true,
      "action": { "kind": "filter", "field": "category", "valueFrom": "value" }
    }
  ],
  "dependencies": { "widget.employee-info": "1.0.0" },
  "updatedAt": ""
}
```

## 布局规则

- `layout: "grid"`：12 列网格，`w`（1-12 列宽）× `h`（行高单位），按 (y, x) 顺序排列。
- `layout: "rows"`：纵向单列，w/h 仅作最小高度参考。

## 联动动作

`action.kind`：`filter`（field + valueFrom）、`selection`（valueFrom）、`drilldown`（dimensionFrom）、`refresh`、`navigate`（pageFrom）。

## 数据源

`kind`：`inline`（行内模拟数据）、`mock-file`、`http`（`endpointId` 已登记标识）、`mcp`（`mcpToolId`）。凭证永不入库。
