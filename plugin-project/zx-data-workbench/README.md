# 业务本体工作台

[桌面 0.3.0-rc.2 候选适配](../../docs/zhixun-alignment/desktop-rc2.zh.md)　在新版桌面声明 React 19 兼容，保留本机离线资源和独立 Python 工作进程。5 项测试与构建通过。新版整机独立运行及可选联动待验收。

[产品需求](docs/DATA-WORKBENCH-PRD.md) · [开发与验收](docs/development.md)

本文只说明 0.1.3 的隔离验证。现行方向为[服务端运行 QwenPaw-Data，客户端独立封装](docs/development.md#服务端方案的客户端封装计划)。以下命令不能启动新方案。

Windows x64 开发验证包。安装后从智询工作台列表打开。只允许合成材料，不用于生产。

## 使用

本机已有候选包时可运行 [preview-desktop.cmd](preview-desktop.cmd)。脚本启动该候选包，不替换默认桌面快捷方式。

Windows x64 选择兼容的智询开发版，在主页面的工作台列表中打开“业务本体工作台”。未显示时先展开“更多工作台”。图标为三个相连的蓝、绿、紫节点。开发包随附读取引擎。运行时不要求其他工作台、外部 Python 或单独启动目录服务。

### 不知道表名时，从业务问题开始

1. 点击“体验 AI 选表”，选择“按客户核对订单金额”。在本机合成 PostgreSQL 库测试时选择“连接 PostgreSQL”，输入目标、库名、模式、端口及只读凭据。点击“查看可用表”。此时只读表名。若已知表名，勾选“我知道表名，直接导入”可跳过目录和推荐。
2. 勾选允许模型看到的表，核对目标、模型和全部已选表名，再点“请 AI 推荐”。不要在目标中填写密码、连接串或个人信息。没有模型时可直接手选。独立浏览器预览对 PostgreSQL 只支持手工选择，只有合成样本可用开发模型。
3. 核对核心表和理由。若助手提出问题，选择“是”会追加可选表，“否”只保留核心表，“暂不确定”不记录结论。再手工调整勾选。点击“导入所选表”才会读取字段、替换当前项目。导入前可以关闭。一次最多 40 张表、500 列。业务目标、已答的范围问题及实际来源表会保存在本机。
4. 导入后可点“请 AI 找疑点”，核对提问范围，再点“请助手提问”。选中一项就保存该条业务规则，可从右侧撤销。没有适用项可暂不回答。保存手上修改后用“继续追问”补充其他规则。回答不改动数据库或固定试算。撤销规则不会回滚已采纳的对象定义。
5. 点击“AI 归纳”，在确认页检查结构、目标和已确认规则。模型建议只进入对照页。规则对应的来源字段随项目保存，可继续核对和修改对象。不要把模型的解释当作核账结果。

### 已有范围时直接建模

1. 载入六表样本、输入已知 PostgreSQL 表名或导入 OpenMetadata Table 精简快照。换源成功会覆盖当前草稿。
2. 导入只生成结构草稿。点击“AI 归纳”预览要提交的结构，点“开始归纳”才发送。已有项目从“使用指南”回看流程，已采纳过建议时点“再次归纳”。无模型时点“手工整理”。
3. 对照 AI 建议和原稿，选择“保留原稿”或“采纳为草稿”。采纳会整组替换，保存前点“撤回采纳”可回到采纳前的状态。校验失败时保留原稿，可在确认页重新发起或关闭后手工调整。
4. 选择一个对象，在右侧修改定义和关系。可将客户档案并入客户。切换“来源表”查看主键和实际外键。业务关系均是候选。
5. 保存并重开。只有内置六表完整样本启用固定公式核对。比较 code 与 id 两条路径，确认客户 A 和 B 的金额是否与凭证相符。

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

同样的隔离启动命令可以将 `tests/guide.py` 换成 `tests/connection.py`，验证选表流程。请指定新的空白预览端口。未带 `--live` 时不需要模型凭据。带 `--live` 时用真实模型依次验证选表、追问和归纳。

安装了本地 PostgreSQL 命令行工具时，执行以下集成测试。它在本模块 .work 下启动临时回环数据库，使用随机端口和合成表，测试后关闭并清理。模型由本地替身提供，不使用外部服务。

```powershell
python -X utf8 tests/directory.py --bin D:/PostgreSQL/18/bin
```

## 构建与复验 Windows 候选包

从本模块运行以下命令。生成隔离预装清单并沿用客户端的正式打包脚本。本测试目录不作正式发布用途。

```powershell
npm.cmd run pilot
Set-Location ../..
$pilot = Join-Path (Get-Location) 'apps/desktop/.desktop-build/ontology-013'
$env:DSH_DESKTOP_PLUGINS_MANIFEST = "$pilot/plugins.json"
$env:DSH_DESKTOP_ONTOLOGY_DRAWER = "$pilot/dsh-worktable-0.1.13.tgz"
$env:DSH_DESKTOP_PILOT_DELIVERY_DIR = "$pilot/delivery"
pnpm.cmd run package:desktop:win:x64:pilot
node plugin-project/zx-data-workbench/scripts/desktop.mjs
```

实际宿主模型验收可在仓库根目录执行 `node plugin-project/zx-data-workbench/scripts/desktop.mjs --live`。仅限获准的开发环境，并需已有 MIMO_API_KEY。脚本只选择内置订单样本，先检查宿主所选的开发模型。默认不带此参数的验收不调用模型。

## 构建输入

- 本地工具目录沿用固定版本的 KnowFlow Analytics Python 源码、ModelGraph、布局、画布样式、UI 适配及 JS 依赖锁。上游提交 921cb75d8a354d6b03b56fb7325b97b05caced50。构建时适配节点图例与多行定义高度。运行时不加载旧研究程序。
- OpenMetadata 6818e729e4f0ff4f9cc59d7b128f64ae9a440627 的离线 Schema 子集以本地核验文件为准。目录中的表只接受已裁剪且通过校验的结构。快照中的描述、行数据、扩展约束不进入本体。
- Ontologiq 5a087250f5ee0c7ab354d27fbafd53694a8ec366 的 packages/core/src/ontologiq/data_tests.py 存于工具目录 ontology-dev。scripts/prepare.py 检查 SHA-256 并提取三个 SQL 检查及其必要辅助函数。检查只供合成测试。PostgreSQL 适配使用工具目录 ontology-dev/pg 中的 psycopg 3.3.10 二进制驱动。
- 构建资源按本机开发资料规则单独存放。新机器须先取得该离线构建输入，Git 检出本身不能重建程序。正式分发前还需完成传递依赖许可清单、签名与升级验收。
