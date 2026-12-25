# P15 · 各维度人力汇报

[English](portrait-brief.md) | 中文

公共插件 893c78f 为早期汇报实验。后续 4e70e89 + aee1a0f 使用 0.1.38 页面直接展示文案，桌面基线 00d0579eb。此次采用页面规则，不再调整技能。按工作台整体升级，权限、快照和服务路由沿用现状。

K197 由 src/Layered.tsx 调用 src/dimension-brief.ts，按当前范围与角色展示九个维度和两个概览。总结一句，知悉只留关键事实，关注可省略。src/ReadingBody.tsx 将原有三字段映射到可见段落。无跟进事项不填默认草稿。员工以任务角色和经历说明用人或培养，组织区分轮岗与退休重合、培训与项目、总工时与日均时长。离线演示 scripts/demo-page.jsx 复用页面文案，仅在演示顶栏说明离线示例。aee1a0f 让解读栏只显示 AI 标记，切换角色或主动生成后仍然如此。

H090 仍只由主动生成调用。模型回复若要求例行查资料则保留原文，页面汇报不写入模型缓存。H089、H091 权限和释放不变。F303 底座未改，无新增开关。原默认未生成摘要和固定行动提示由此替代。切换视角无需连接模型或其他工作台。

Windows、Node 24.22.2、插件 4e70e89 独立源码通过 npm.cmd run typecheck 和 npm.cmd test 共 145 项。按插件 docs/canvas-038.md 运行 node scripts/build-demo.mjs 和 node scripts/check-demo.mjs，Chrome 验证十一页、两种模式和两种角色共 44 种组合，示例按钮前后文字一致。拟真素材及文字证据留本机。未替换桌面预览，整机与 Linux 生产待验收，未发布。

## 专业判断与依据

插件 54c9c43 调整 K197 汇报，区分用人、发展及相应依据。src/dimension-brief.ts 结合技能与实践，比较连续考核和完整月份，分开说明总工时、每日投入和人员分布。scripts/demo-content.js 去除与原生图卡重复的示例。仍为页面解读，未改变 H090 或技能。Windows 工作区类型检查与 150 项测试通过，Chrome 复验 44 种组合及组织切换。详见插件 docs/dimension-brief.md。未发布。
