# 业务本体工作台

[产品需求](docs/DATA-WORKBENCH-PRD.md) · [开发与验收](docs/development.md)

Windows x64 开发验证包。安装后从智询工作台列表打开。只允许合成材料，不用于生产。

## 使用

本机已有候选包时可运行 [preview-desktop.cmd](preview-desktop.cmd)。脚本启动该候选包，不替换默认桌面快捷方式。

Windows x64 选择兼容的智询开发版，在主页面的工作台列表中打开“业务本体工作台”。未显示时先展开“更多工作台”。图标为三个相连的蓝、绿、紫节点。开发包随附读取引擎。运行时不要求其他工作台、外部 Python 或单独启动目录服务。

1. 载入六表样本，或使用仅有读取权限的本机 PostgreSQL 账号输入数据库、模式和表名。也可导入 OpenMetadata Table 精简快照。换源成功会覆盖当前草稿。
2. 导入只生成结构草稿。点击“AI 归纳”预览要提交的结构，点“开始归纳”才发送。已有项目从“使用指南”回看流程，已采纳过建议时点“再次归纳”。无模型时点“手工整理”。
3. 对照 AI 建议和原稿，选择“保留原稿”或“采纳为草稿”。采纳会整组替换，保存前点“撤回采纳”可回到采纳前的状态。校验失败时保留原稿，可在确认页重新发起或关闭后手工调整。
4. 选择一个对象，在右侧修改定义和关系。可将客户档案并入客户。切换“来源表”查看主键和实际外键。业务关系均是候选。
5. 保存并重开。只有内置样本启用固定公式核对。比较 code 与 id 两条路径，确认客户 A 和 B 的金额是否与凭证相符。

## 开发环境

本机已具备 Node.js 24、Windows x64、Python 3.13、智询仓库依赖和预先核验的本地开源构建输入。构建不拉取网络资源。代码不依赖相邻插件的源码或服务。

```powershell
Set-Location D:\AI_Project\zhixun-desktop\plugin-project\zx-data-workbench
$env:ZX_ONTO_RESOURCES='D:\AI_Project_Dev\智询设计\数据知识工作台原型'
pwsh -File scripts/worker.ps1
npm.cmd run pack:release
node ../../node_modules/typescript/bin/tsc -p tsconfig.json
npm.cmd test
node tests/integration.mjs
npm.cmd run dev
```

预览默认在本机 4179 端口打开服务，浏览器访问本机回环地址即可。预览与智询客户端使用相同组件和后端，分别保存草稿。默认关闭独立预览模型。在隔离环境设置 ZX_ONTO_SAMPLE_AI=1 且进程有已授权的 MIMO_API_KEY 时，只可对内置合成样本启用该预览模型。正式客户端通过宿主选取模型，插件不读取模型密钥。预览时可运行 `python -X utf8 tests/browser.py`。该脚本会替换本机预览草稿，仅限测试环境。

使用已安装 Playwright 和 Edge 的本机测试环境，从本模块另开终端复验引导。先选择未使用的端口，避免读到以前的草稿。下列命令使用隔离的合成样本，不调用模型。

```powershell
$env:ZX_ONTO_PORT = '4191'
$env:ZX_ONTO_SAMPLE_AI = '0'
$preview = Start-Process -FilePath node -ArgumentList 'scripts/preview.mjs' -WindowStyle Hidden -PassThru
try {
  Start-Sleep -Seconds 2
  if ($preview.HasExited) { throw '无法启动测试预览' }
  python -X utf8 tests/guide.py --port $env:ZX_ONTO_PORT
  if ($LASTEXITCODE) { throw '引导验收失败' }
} finally {
  if (-not $preview.HasExited) { $preview.Kill() }
  Remove-Item Env:ZX_ONTO_PORT, Env:ZX_ONTO_SAMPLE_AI
}
```

有开发授权和模型凭据时将上述开关改为 1 并在测试命令末尾加 `--live`。脚本先在浏览器模拟一次结构校验失败，随后重试一次真实模型。预期输出 PASS 和请求顺序。

## 构建与复验 Windows 候选包

从本模块运行以下命令。生成隔离预装清单并沿用客户端的正式打包脚本。本测试目录不作正式发布用途。

```powershell
npm.cmd run pilot
Set-Location ../..
$pilot = Join-Path (Get-Location) 'apps/desktop/.desktop-build/ontology-012'
$env:DSH_DESKTOP_PLUGINS_MANIFEST = "$pilot/plugins.json"
$env:DSH_DESKTOP_ONTOLOGY_DRAWER = "$pilot/dsh-worktable-0.1.13.tgz"
$env:DSH_DESKTOP_PILOT_DELIVERY_DIR = "$pilot/delivery"
pnpm.cmd run package:desktop:win:x64:pilot
node plugin-project/zx-data-workbench/scripts/desktop.mjs
```

## 构建输入

- 本地工具目录沿用固定版本的 KnowFlow Analytics Python 源码、ModelGraph、布局、画布样式、UI 适配及 JS 依赖锁。上游提交 921cb75d8a354d6b03b56fb7325b97b05caced50。构建时适配节点图例与多行定义高度。运行时不加载旧研究程序。
- OpenMetadata 6818e729e4f0ff4f9cc59d7b128f64ae9a440627 的离线 Schema 子集以本地核验文件为准。目录中的表只接受已裁剪且通过校验的结构。快照中的描述、行数据、扩展约束不进入本体。
- Ontologiq 5a087250f5ee0c7ab354d27fbafd53694a8ec366 的 packages/core/src/ontologiq/data_tests.py 存于工具目录 ontology-dev。scripts/prepare.py 检查 SHA-256 并提取三个 SQL 检查及其必要辅助函数。检查只供合成测试。PostgreSQL 适配使用工具目录 ontology-dev/pg 中的 psycopg 3.3.10 二进制驱动。
- 构建资源按本机开发资料规则单独存放。新机器须先取得该离线构建输入，Git 检出本身不能重建程序。正式分发前还需完成传递依赖许可清单、签名与升级验收。
