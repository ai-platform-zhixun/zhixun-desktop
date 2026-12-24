# Windows 独立研发包

[English](research-edition.md) | 中文

## 范围和验收

接收方在 Windows x64 非 C 盘本地可写目录解压，直接运行 DCE SUPER HARNESS.exe，点“跳过”进入。左下角显示“研发版”，点击打开设置。首次进入无需安装 Node、填写员工 Key 或连接企业服务。研发版不提供桌面源码，不获取企业身份或市场权限。原有员工安装和开发预览保持各自的准入条件。

在 EXE 旁用 UTF-8 编辑 model.json。baseURL 为 API 根地址，常含 /v1，由客户端追加 /chat/completions。model 为服务商模型 ID，apiKey 只填密钥。优先使用 HTTPS。HTTP 会明文传输。模型须兼容 OpenAI Chat Completions，开发任务建议支持流式输出和工具调用。保存后从托盘完全退出，再启动并新建对话。配置全空时可本地使用，文件缺失或格式错误时提示修正，均不使用原有网关。密钥明文保存在本机文件中，转发时只发原始 ZIP。

## 构建与升级

| 编号 | 条件和行为 | 回归 |
| --- | --- | --- |
| D03 F298 | --research 要求 Windows x64、--pilot、--dir，生成 dshResearchEdition 标记 | package-target.spec.ts 拒绝安装包与非试点组合 |
| A09 F299 F300 | 欢迎页只提供跳过，主进程拒绝员工 Key，账户插件显示版本和通用设置 | welcome-renderer.client.spec.tsx 和 apply.client.spec.ts 核对普通版及研发版 |
| C02 F301 | 仅研发包从安装配置去掉模型路由和默认项，保留其他受管策略 | 对照成品 resources/desktop-pilot.patch.yml 和派生的 research.patch.yml |
| A09 C02 H087 | 主进程向 Host 提供 DSH_RESEARCH_API_KEY 引用及独立模型目录，退出释放进程。保持 signed-out | research-model.node.test.mjs 检查配置错误、派生文件无密钥和禁止归档个人目录。实机复验请求路径、模型、鉴权与重启 |

在 RC2 仓库使用已有离线输入和独立 DSH_DESKTOP_TARGET_BUILD_DIR。按[桌面组装说明](desktop-rc2.zh.md)生成清单并复核归档。此次复用[办公 0.30.20](office-authority-0.30.20.zh.md)的七插件组合与核准摘要。升级只继承独立研发构建，保留原始 model.json 于本机，禁止连同 local-data 打包。普通安装、默认预览和生产 Web 均不切换。

```powershell
pnpm.cmd run package:desktop:win:x64:pilot --dir --research
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
node scripts/zhixun-research-zip.mjs "$env:DSH_DESKTOP_TARGET_BUILD_DIR/unsigned-artifacts/win-unpacked" "$env:DSH_DESKTOP_TARGET_BUILD_DIR/DCE-RD.zip"
```

## 验证记录

Windows x64，DSH 0.3.0-rc.2，独立未签名开发包。源码回归覆盖打包、欢迎页、账号和单文件读取。接收方的服务商、企业现场及生产环境待验，未发布。

2026-12-24 在 Windows x64 使用 Node 24.22.2 和 pnpm 11.28.5 构建。构建机低于声明的 Node 24.22.3，离线成品内置 24.22.3。278 项 Vitest 和 39 项桌面 Node 测试通过。禁装清单及成品检查通过。ZIP 共 8,740 个文件，718,904,041 字节。SHA256 为 2bab25d613116f9134a4cc97a3ad40ede66bb55d150299ed56260869c3c5e139。解压到含中文和空格的非 C 盘目录，移除开发工具搜索路径后运行。跳过后身份为 signed-out，员工凭据为空，左下角为研发版。宽 1246 浅色及 1106、936 深色通过，窄窗需展开侧栏。在本机 HTTP 回环服务上先后使用两组模拟模型和密钥，重启后两次均核对 /v1/chat/completions、模型 ID、Bearer 和界面回复，正常退出。仅测试合成请求，未验证实际供应商的工具调用。
