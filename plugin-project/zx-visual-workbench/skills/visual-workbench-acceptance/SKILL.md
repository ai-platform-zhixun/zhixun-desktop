---
name: visual-workbench-acceptance
description: 验收数图工作台的图表数值、画布操作、AI 作用范围、历史版本和智询 Windows 安装包。用于工作台研发验收及发布核对。
---

# 数图工作台发布验收

以仓库中的 `AGENTS.md`、`README.zhixun.md` 和插件目录 `docs/PRODUCT-BACKLOG.md` 确认当前交付范围。使用 [验收记录](templates/acceptance.md) 逐项记录预期、实测和证据。待定或缺证据的事项保持待验收状态。

1. 在插件目录运行 `npm run build`、`npm test`、`npm run pack:release`。本机已安装的 Chromium 通过 `ZX_EDITOR_CHROMIUM` 提供给浏览器测试，检查对应测试有实际运行。需要单独归档 Skill 时运行 `npm run pack:skills`。
2. 核对插件版本和 Windows 预装清单。回到仓库根目录运行 `python scripts/verify-offline-archives.py --desktop --layout`，按智询离线打包流程生成安装包并计算 SHA256。
3. 从该安装包运行真实智询桌面。把 SHA256 放入 `ZX_VISUAL_DESKTOP_EXPECTED_SHA256`，检查对应预览启动日志中的安装包哈希。按更改范围运行 [桌面和数据用例](references/scenarios.md)。隔离验收仅操作本轮配置和进程。
4. 将浏览器、模拟 AI、真实模型及实际客户端结果分别记录。安装包内的主页、画布、草稿审阅、数据计算或版本回放只有对应操作和预期值全部核对后才标记通过。
