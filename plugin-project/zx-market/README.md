# 智询市场 Host 适配

本目录实现 DCE SUPER HARNESS 的企业市场目录、签名制品校验和停用。员工端页面来自 [Market Pro 源码](../dsh-market-pro/README.zhixun.md)，两者一起编入 `dsh-market-pro` 预装包。

## 开发预览

在仓库根目录使用 Node 24.9+ 和仓库现有依赖运行。

```powershell
node plugin-project/zx-market/scripts/build.mjs
pnpm dsh web --patch apps/web/tests/pin-browse-picker.overlay.yml --patch apps/desktop/resources/desktop-pilot.patch.yml --patch plugin-project/zx-market/preview.patch.yml --no-open
```

在客户端侧栏选择「插件 · 技能」。本地预览的插件页读取 Windows 预装清单中的批准归档，技能页提供智询技能库和 Office Skill，MCP 页呈现空目录。Windows 构建使用预装清单中固定的 Market Pro 归档。仓库的 `scripts/zhixun-workspace.ps1 -Action Plugins` 同时构建市场归档和校验预装清单。 [Windows 预装清单](../../apps/desktop/config/windows-packaging/pilot-preinstalled-plugins.json)

自 2026-12-24 起，桌面 P05 已退役。本地市场不再收录 `dsh-mnemon` 和配套来源、策略。重新生成目录时仅从现行预装清单和市场批准名单的交集取包。保留已有用户数据。成品验收在桌面仓库根目录将 `ZHIXUN_DESKTOP_TEST_RESOURCES` 指向预览 resources，运行 `node --import tsx scripts/zhixun-alignment/verify-mnemon.mjs`，核对市场资源清单、应用归档和宿主依赖。

```powershell
node --test plugin-project/zx-market/test/local.test.ts
node plugin-project/zx-market/scripts/build.mjs --pack
```

浏览器验收使用 `scripts/smoke.mjs`。如仓库 Playwright 未缓存浏览器，设置 `ZX_MARKET_BROWSER` 指向本机已安装的 Chromium 或 Chrome。设置 `ZX_MARKET_SCREENSHOT_DIR` 可保存三个标签页的截图。

## 接入本地市场服务

先启动同级 `zhixun-server` 的开发服务。在启动市场预览的 PowerShell 中设置 Host 的服务地址和员工凭据。下例对应服务端文档中的财务部门测试身份。构建时从同级工程编入共享协议，运行时由 Host 发起 HTTP 请求。

```powershell
$env:ZHIXUN_MARKET_URL = 'http://127.0.0.1:4318'
$env:ZHIXUN_MARKET_TOKEN = 'zhixun-dev-finance-only'
```

远程配置下，插件页显示员工可见的版本。员工可在已安装页确认升级、停用、启用和卸载企业市场安装的插件。技能页将批准的 Skill 安装到智询个人技能库，使用技能管理器刷新现有会话可用的技能。MCP 页展示经授权的无密钥 Streamable HTTP 模板和连接地址，员工确认后可测试、连接和断开。活动 MCP 连接由当前 Host 持有。远程目录读取失败时显示错误。未配置远程地址和凭据时，Host 使用随包的本地目录。

桌面快捷方式通过仓库根目录的 `preview.cmd` 打开正式交付路径中的安装包。启动本机开发 Server 生成公钥后，快捷方式默认连接本机市场并使用财务测试身份。显式设置的市场环境变量由启动器直接传给客户端。

管理员发布时标记的企业插件版本需要运行授权。Host 在安装和加载前校验签名、终端与本次客户端启动会话、授权范围及有效期。授权到期后的暂停保留员工的启停选择。重新联网后，Host 只恢复仍获授权、员工已启用且未被紧急禁用的版本。 [离线运行规则](../../docs/zhixun-market/implementation-plan.zh.md)

## 验收 Windows 企业市场

在仓库根目录运行 `node --import tsx apps/desktop/tests/enterprise-market-windows-smoke.mjs`，从 `dist/dce-super-harness/DCE SUPER HARNESS.exe` 验收 Windows 程序。可以追加安装包路径验收隔离构建。如果指定 `ZHIXUN_TEST_INSTALLER_SHA256`，脚本会核对安装包摘要，并在解包后再次校验同一摘要。

脚本使用隔离的 Desktop Profile 与本地市场服务。验收部门发布、插件和私有依赖运行、Office Skill、MCP 模板、在线停用、离线待确认和策略跨重启保留，也检查市场配置错误时工作区仍可打开。运行目录位于 `apps/desktop/.desktop-build/test-temp/`，验收结束关闭测试进程并清理本轮目录。 [本机验收记录](../../docs/zhixun-market/implementation-plan.zh.md#production-release-checklist)

本机联调的签名策略使用 `zhixun-test` 和开发 Server 公钥。企业签名包从 `resources/enterprise-market.json` 取市场地址和验签公钥。员工确认安装时，Host 验证当前员工的精确版本批准，核对制品 SHA-256 和包身份，再挂载归档声明的 Cordis 入口。缓存归档每次启动重新验签并核对 SHA-256。私有依赖随归档的 `node_modules` 一同交付。 [客户端配置](../../apps/desktop/README.zh.md#enterprise-market-policy)

Desktop 每 30 秒检查策略序号。Host 按签名策略停止受影响的插件并保留禁用记录，下一次启动时跳过已禁用版本。管理端根据终端回执判断停用结果。离线时继续执行已验证的缓存策略和运行授权，重连后应用新策略。企业签名包配置异常时，市场显示错误，工作区仍可打开。 [企业市场运维与排障](../../docs/zhixun-market/operations.zh.md)

## 上游与本地化

基线为 [DSH Market Pro](https://github.com/bruc3van/dsh-market-pro) 1.22.4，保留其 [MIT 许可证](LICENSE)。`src/client/MarketSection.tsx`、`SkillsView.tsx` 和 `McpView.tsx` 是原页面的改造版，`src/client/styles.ts` 与上游一致。

`src/local-host.ts` 注册目录、已安装状态、批准制品操作和 MCP 模板操作。`src/local-provider.ts` 核验构建固定的清单哈希及其制品路径、大小和 SHA-256。`src/managed-runtime.ts` 管理已批准插件的版本选择、加载和停用。`src/approved-skills.ts` 管理员工技能目录中来自市场的安装。`src/approved-mcp.ts` 管理当前 Host 的批准 MCP 连接。归档解包依赖的许可证随包收录于 `dist/LICENSE.tar-stack.txt`。
