---
kind: upgrade-guide
description: "智询将上下文插件包改为 zx-context，并通过 /api/zx-context/ 提供插件接口。"
---

# 智询上下文插件包改为 `zx-context`

[English](guide.md) | 中文

## 变更

智询预装的上下文插件包由 `dsh-context` 改为 `zx-context`。插件请求使用 `/api/zx-context/`。配置入口 ID 仍为 `dsh-context`，升级后可继续使用已保存的偏好。

## 迁移

1. 智询桌面端使用企业安装包升级。打开会话，运行 `/context`，确认能看到上下文统计。
2. 手动安装到 Web 的用户先运行 `dsh plugin --profile web remove dsh-context`，再运行 `dsh plugin --profile web add`，参数为本地 `zx-context` 归档的路径。重启 Web 后检查 `/context`。
3. 直接调用 HTTP 接口的代码应将 `/api/dsh-context/` 改为 `/api/zx-context/`。
