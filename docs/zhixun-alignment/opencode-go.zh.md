# C02 · OpenCode Go 开发预览

[English](opencode-go.md) | 中文

## 入口和范围

Windows RC2 综合开发预览在聊天输入框的模型菜单中增加 OpenCode Go 的 DeepSeek V4.1 Flash。未保存偏好时默认使用 MiMo-V2.6-Flash。选择后用于下一次发送，支持新会话和切回 MiMo。人力画像在“选择画像模型”里独立选择，点击“智询专业解读”才调用，切换工作台模型不会保存为全局偏好。仅显示原有页面文字不代表模型调用成功。

F054、F306–F313 由 `apps/desktop/resources/desktop-pilot.patch.yml` 声明。受管目录新增 `opencode-go`，只开放 `deepseek-v4.1-flash`，保留原来的 MiMo 和企业模型。使用 OpenAI 兼容接口，从进程环境读取 `OPENCODE_API_KEY`，不写入安装包或插件。无密钥时允许列目录，调用失败时更换模型或在配置凭据后重启。H008、H009 沿用受管模型选择和偏好恢复，H090、K197 沿用插件目录和原权限。办公版过滤为企业网关，独立研发包从 model.json 读取，Web 和 Linux 未部署。

## 请求与升级

F314 位于 `packages/llm/llm-pi-ai/src/adapter.ts`。OpenCode Go 拒绝缺少 x-opencode-session 的请求。聊天传入的会话标识保持不变，只有未传会话的 OpenCode Go 调用才临时生成一次随机标识，交由 pi-ai 设置请求头。调用结束不保存标识，不使用员工号、部门名或密钥。其他路由不新增标识。无独立会话的工作台复用这个行为。升级需同时继承 F054、目录项和适配层，待上游能正确处理独立调用后用请求头回归决定是否移除 F314。

## 验收

使用项目锁定依赖和本机 Node 24。运行 `node --test apps/desktop/tests/desktop-pilot.node.test.mjs apps/desktop/tests/basic-office-overlay.node.test.mjs apps/desktop/tests/research-model.node.test.mjs` 和 `pnpm.cmd exec vitest run packages/llm/llm-pi-ai/tests/request-headers.spec.ts`。用本地模拟服务验证两次独立调用的标识不同，原会话不变、其他路由无额外头。用 `pnpm.cmd run package:desktop:win:x64:pilot` 生成独立综合候选，再从包内检查目录、聊天实际回复和工作台实际解读。验收用隔离数据和拟真统计，密钥只在进程内提供。

在旧客户端加载新配置后，聊天可选且返回随机口令，人力画像首测返回 503。上游错误为 400 MissingSessionID，直接调用也能复现。修复后的模型组件在有无会话两种情况下均返回正常结束，工时投入经插件接口一次生成成功。图像请求和生产环境不在本轮验收范围。

## Windows 预览验收 · 2026-12-25

RC2 代码 66573ac42，预览程序 SHA256 为 0becd948515fcf9048055fac8f4d7b606aca5c3292d30b98270983ffc8adfda5。独立数据目录启动综合包，跳过登录，默认 MiMo-V2.6-Flash。模型菜单共六项，选择 OpenCode Go 下的 DeepSeek V4.1 Flash 后，聊天正确返回随机口令。新会话保留选择，随后切回 MiMo。画像单独选用 DeepSeek 后，工时投入解读请求返回 200 并显示新文字，聊天偏好仍为 MiMo。两个概览和九个维度均覆盖双视角及两种模式，44 种界面组合没有逐项调用模型。

32 项版本与目录测试、196 项模型适配测试、22 项包内检查通过。切换前后已比对默认程序、回退包和原数据目录。仅更新 Windows 开发预览，未发布。
