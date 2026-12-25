# Windows 桌面综合预览

[English](windows-development.md) | 中文

F304、F305 · D03、D04 · 2026-12-24

桌面快捷方式一直读取 `dist/dce-super-harness/DCE SUPER HARNESS.exe`。主程序同为 RC2 时，各工作台版本仍可不同。单工作台验收用最小清单，不可覆盖默认预览。Windows pilot 未指定交付目录时，生成在该目标持久目录的 `unsigned-artifacts` 中。显式指定 `DSH_DESKTOP_PILOT_DELIVERY_DIR` 时仍按指定目录输出。标准预装、研发 ZIP、员工安装和生产部署互不切换。

## 组装与验收

使用 Windows x64、仓库要求的 Node 24.22.3 或兼容版本，以及原有离线依赖、发布归档和办公双端对照记录。在桌面根目录运行以下命令。

```powershell
pnpm.cmd run package:desktop:win:x64:pilot
```

F304 / F305 · [P15 · 九维画像打包](portrait-pack.zh.md) · 根目录 Windows pilot 默认装配九维画像，正式预装不变。

核对安装包里的八个插件与清单一致，检查文档工作台面板摘要、智询图标和四个页面标题。用隔离数据跳过登录，进入文字、表格和演示首页。Word 首页保留模板搜索和文件入口，不能出现聊天输入框或自行弹窗。验证人力画像可从抽屉打开。重启核对启动页选项，退出后确认临时目录释放。保留旧包和用户数据，仅以实测摘要相同的程序替换快捷方式读取的文件。如其他任务已更新默认程序，先核对新文件，避免覆盖并行改动。

回归命令为 `node --test apps/desktop/tests/desktop-pilot.node.test.mjs scripts/zhixun-alignment/tests/development-preview.spec.ts`。两项变更均在构建侧，不增加插件权限、宿主接口或工作台运行时依赖。
